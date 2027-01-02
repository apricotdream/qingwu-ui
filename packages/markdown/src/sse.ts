import {
  type EventSourceMessage,
  EventSourceParserStream,
  type StreamOptions,
} from "eventsource-parser/stream";

export { createParser } from "eventsource-parser";
export { type EventSourceMessage, EventSourceParserStream, type StreamOptions };

/** 保留原始事件名与 data。调用方决定何时解析 JSON、结束对话或处理错误。 */
export async function* readSSE(
  response: Response,
  options?: StreamOptions,
): AsyncGenerator<EventSourceMessage> {
  // 网关可能用 200 返回 JSON 业务错误，保留响应体供调用方读取。
  const type = response.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
  if (!response.ok || !response.body || type !== "text/event-stream") {
    throw new TypeError(`期待 SSE 响应，实际为 HTTP ${response.status} (${type || "无类型"})`);
  }

  const reader = response.body
    .pipeThrough(new TextDecoderStream())
    .pipeThrough(new EventSourceParserStream(options))
    .getReader();
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return;
      yield value;
    }
  } finally {
    // 消费方在 done 事件处 break 时也要停止上游读取。
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
