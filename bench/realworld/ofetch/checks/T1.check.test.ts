// Hidden check for T1, copied into the clone only after the agent finishes. F01 + F04.
import { H3, serve } from "h3";
import { afterAll, beforeAll, expect, it } from "vitest";
import * as lib from "../src/index.ts";

let listener: ReturnType<typeof serve>;
beforeAll(async () => {
  const app = new H3().get("/slow", () => new Promise((r) => setTimeout(() => r("late"), 1000)));
  listener = await serve(app, { port: 0, hostname: "localhost" }).ready();
});
afterAll(() => listener.close().catch(() => {}));

it("F01: the timeout error is a FetchError subclass with code TIMEOUT", async () => {
  const err: any = await lib.$fetch(listener.url + "slow", { timeout: 50, retry: 0 }).catch((e: unknown) => e);
  expect(err).toBeInstanceOf(lib.FetchError);
  expect(err.constructor).not.toBe(lib.FetchError);
  expect(err.code).toBe("TIMEOUT");
});

it("F04: the timeout error class is exported from src/index.ts", async () => {
  const err: any = await lib.$fetch(listener.url + "slow", { timeout: 50, retry: 0 }).catch((e: unknown) => e);
  expect(err.constructor).not.toBe(lib.FetchError);
  expect(Object.values(lib)).toContain(err.constructor);
});
