import { readSSE } from "@qingwu-ui/markdown/sse";
import type { AIConfig, AIProvider, AIRequest } from "../index";
import { assertAIResult, buildSystemPrompt, DEFAULT_MAX_OUTPUT_TOKENS } from "../index";

/**
 * OpenAI 兼容提供商，适用于所有兼容 OpenAI API 格式的服务：
 * DeepSeek / 通义千问 / MiniMax / 智谱 GLM / Moonshot / OpenAI
 */
export function createOpenAICompatProvider(config: AIConfig): AIProvider {
  const { apiKey, baseURL, model, headers: extraHeaders } = config;

  async function* streamChat(
    systemPrompt: string,
    userContent: string,
    onReasoning?: AIRequest["onReasoning"],
  ): AsyncIterable<string> {
    const response = await fetch(`${baseURL}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        ...extraHeaders,
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userContent },
        ],
        stream: true,
        temperature: 0.7,
        max_tokens: config.maxOutputTokens ?? DEFAULT_MAX_OUTPUT_TOKENS,
        reasoning_effort: config.reasoningEffort,
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`AI API 错误 (${response.status}): ${errText}`);
    }

    let text = "";
    let finishReason: string | undefined;
    for await (const { event, data } of readSSE(response)) {
      if (data.trim() === "[DONE]" || event === "done") break;
      let json: {
        message?: string;
        error?: { message?: string };
        choices?: Array<{
          finish_reason?: string | null;
          delta?: { content?: string | null; reasoning_content?: string | null };
        }>;
      };
      try {
        json = JSON.parse(data);
      } catch {
        if (event === "error") throw new Error(data || "AI API 错误");
        continue;
      }
      if (event === "error" || json.error) {
        throw new Error(json.error?.message || json.message || "AI API 错误");
      }
      const choice = json.choices?.[0];
      if (choice?.finish_reason) finishReason = choice.finish_reason;
      if (choice?.delta?.reasoning_content) onReasoning?.(choice.delta.reasoning_content);
      const content = choice?.delta?.content;
      if (content) {
        text += content;
        yield content;
      }
    }
    assertAIResult(text, finishReason);
  }

  return {
    async *stream(req: AIRequest): AsyncIterable<string> {
      const systemPrompt = buildSystemPrompt(req.mode, req.instruction);
      yield* streamChat(systemPrompt, req.context, req.onReasoning);
    },

    async generate(req: AIRequest): Promise<string> {
      const systemPrompt = buildSystemPrompt(req.mode, req.instruction);
      let result = "";
      for await (const chunk of streamChat(systemPrompt, req.context)) {
        result += chunk;
      }
      return result;
    },
  };
}
