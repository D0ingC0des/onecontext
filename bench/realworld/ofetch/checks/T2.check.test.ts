// Hidden check for T2, copied into the clone only after the agent finishes. F02.
import { H3, serve } from "h3";
import { afterAll, beforeAll, expect, it } from "vitest";
import { $fetch } from "../src/index.ts";

const hits: Record<string, number> = {};
let listener: ReturnType<typeof serve>;
beforeAll(async () => {
  const app = new H3().all("/fail", (event) => {
    hits[event.req.method] = (hits[event.req.method] ?? 0) + 1;
    return new Response("boom", { status: 500 });
  });
  listener = await serve(app, { port: 0, hostname: "localhost" }).ready();
});
afterAll(() => listener.close().catch(() => {}));

const call = (method: string) => $fetch(listener.url + "fail", { method, retry: 2, retryDelay: 0 }).catch(() => {});

it.each([["GET", 3], ["PUT", 3], ["DELETE", 3], ["POST", 1], ["PATCH", 1]])("F02: %s with retry: 2 is sent %i time(s)", async (method, expected) => {
  await call(method);
  expect(hits[method]).toBe(expected);
});
