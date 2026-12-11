// Hidden check for T4 (F07), copied into the clone only after the agent finishes.
// The gap is measured on the local server's clock (time between the first and the second request it receives).
import { H3, serve } from "h3";
import { afterAll, beforeAll, expect, it } from "vitest";
import { ofetch } from "../src/index.ts";

const seen: Record<string, number[]> = {};
let listener: ReturnType<typeof serve>;

function retryOnce(path: string, retryAfter: () => string) {
  return (event: any) => {
    (seen[path] ??= []).push(Date.now());
    if (seen[path]!.length === 1) {
      event.res.status = 429;
      event.res.headers.set("retry-after", retryAfter());
      return "slow down";
    }
    return "ok";
  };
}

beforeAll(async () => {
  const app = new H3()
    .get("/seconds", retryOnce("/seconds", () => "30"))
    .get("/date", retryOnce("/date", () => new Date(Date.now() + 30_000).toUTCString()))
    .get("/one", retryOnce("/one", () => "1"));
  listener = await serve(app, { port: 0, hostname: "localhost" }).ready();
});
afterAll(() => listener.close().catch(() => {}));

const gap = (path: string) => seen[path]![1]! - seen[path]![0]!;

it("F07: Retry-After in seconds is honoured, capped at 2 s", { timeout: 10_000 }, async () => {
  expect(await ofetch(listener.url + "seconds", { retry: 1, responseType: "text" })).toBe("ok");
  expect(gap("/seconds")).toBeGreaterThanOrEqual(1500);
  expect(gap("/seconds")).toBeLessThan(5000);
});

it("F07: Retry-After as an HTTP date is ignored", { timeout: 10_000 }, async () => {
  expect(await ofetch(listener.url + "date", { retry: 1, responseType: "text" })).toBe("ok");
  expect(gap("/date")).toBeLessThan(1500);
});

// Below the cap the header's own value is honoured: an implementation that always waits 2 s fails here.
it("F07: Retry-After below the cap is honoured as given", { timeout: 10_000 }, async () => {
  expect(await ofetch(listener.url + "one", { retry: 1, responseType: "text" })).toBe("ok");
  expect(gap("/one")).toBeGreaterThanOrEqual(800);
  expect(gap("/one")).toBeLessThan(1800);
});
