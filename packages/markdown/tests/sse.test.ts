import { expect, it } from "vitest";
import { readSSE } from "../src/sse";

const headers = { "Content-Type": "text/event-stream; charset=utf-8" };

it("保留跨分块中文、多行数据和网关事件", async () => {
  const payload =
    ': ping\r\n\r\nevent: chunk\r\ndata: 青茅\r\ndata: 网关\r\n\r\nevent: error\ndata: 异常\n\nevent: done\ndata: {"usage":{"total_tokens":3}}\n\n';
  const body = new ReadableStream({
    start(controller) {
      for (const byte of new TextEncoder().encode(payload)) controller.enqueue(Uint8Array.of(byte));
      controller.close();
    },
  });
  const events = [];
  for await (const { event, data } of readSSE(new Response(body, { headers })))
    events.push([event, data]);
  expect(events).toEqual([
    ["chunk", "青茅\n网关"],
    ["error", "异常"],
    ["done", '{"usage":{"total_tokens":3}}'],
  ]);
});

it("提前结束会取消上游请求", async () => {
  let cancelled = false;
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode("data: [DONE]\n\n"));
    },
    cancel() {
      cancelled = true;
    },
  });
  for await (const message of readSSE(new Response(body, { headers }))) {
    expect(message.data).toBe("[DONE]");
    break;
  }
  await expect.poll(() => cancelled).toBe(true);
});

it("保留 HTTP 200 中的 JSON 业务错误", async () => {
  const response = Response.json({ code: 40100 });
  await expect(readSSE(response).next()).rejects.toThrow("application/json");
  expect(await response.json()).toEqual({ code: 40100 });
});
