// Hidden check for T2 (F05), copied into the clone only after the agent finishes.
import { H3, serve } from "h3";
import { afterAll, beforeAll, expect, it } from "vitest";
import { ofetch } from "../src/index.ts";

let listener: ReturnType<typeof serve>;
beforeAll(async () => {
  listener = await serve(new H3().get("/ok", () => "ok"), { port: 0, hostname: "localhost" }).ready();
});
afterAll(() => listener.close().catch(() => {}));

it.each(["onRequest", "onResponse"] as const)("F05: %s from the call runs first, the instance's runs last", async (hook) => {
  const order: string[] = [];
  const api = ofetch.create({ [hook]: () => { order.push("instance"); } });
  await api(listener.url + "ok", { [hook]: () => { order.push("call"); } });
  expect(order).toEqual(["call", "instance"]);
});

it("F05: arrays of hooks keep the same order", async () => {
  const order: string[] = [];
  const api = ofetch.create({ onRequest: [() => { order.push("i1"); }, () => { order.push("i2"); }] });
  await api(listener.url + "ok", { onRequest: [() => { order.push("c1"); }, () => { order.push("c2"); }] });
  expect(order).toEqual(["c1", "c2", "i1", "i2"]);
});
