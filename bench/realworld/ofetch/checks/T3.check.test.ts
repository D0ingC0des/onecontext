// Hidden check for T3 (F06), copied into the clone only after the agent finishes.
import { H3, serve } from "h3";
import { afterAll, beforeAll, expect, it } from "vitest";
import { ofetch } from "../src/index.ts";

let listener: ReturnType<typeof serve>;
beforeAll(async () => {
  // Echoes the raw query string the server received.
  listener = await serve(new H3().get("/echo", (event) => event.url.search), { port: 0, hostname: "localhost" }).ready();
});
afterAll(() => listener.close().catch(() => {}));

it("F06: true is sent as 1 and false as 0, never spelled out", async () => {
  const search = await ofetch<string>(listener.url + "echo", { query: { active: true, archived: false }, responseType: "text" });
  const params = new URLSearchParams(search);
  expect(params.get("active")).toBe("1");
  expect(params.get("archived")).toBe("0");
  expect(search).not.toMatch(/true|false/);
});

it("F06: false is never omitted", async () => {
  const search = await ofetch<string>(listener.url + "echo", { query: { archived: false }, responseType: "text" });
  expect(new URLSearchParams(search).get("archived")).toBe("0");
});
