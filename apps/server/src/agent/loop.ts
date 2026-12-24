import type { ChatCompletionMessageParam } from "openai/resources/chat/completions";
import type { ToolRegistry } from "../tools/registry.js";
import type { AgentModel, AgentResult } from "./types.js";

export async function runAgent(
  initialMessages: ChatCompletionMessageParam[],
  model: AgentModel,
  registry: ToolRegistry,
  maxIterations = 8,
): Promise<AgentResult> {
  if (!Number.isInteger(maxIterations) || maxIterations < 1)
    throw new Error("循环次数必须为正整数。");
  const messages = [...initialMessages];

  for (let iteration = 1; iteration <= maxIterations; iteration++) {
    console.info("[agent] model request", { iteration });
    const result = await model(messages, registry.definitions());
    messages.push({ ...result, role: "assistant" });
    const calls = result.tool_calls ?? [];
    console.info("[agent] model response", {
      iteration,
      toolCallCount: calls.length,
    });
    if (calls.length === 0) {
      return {
        status: "completed",
        answer: result.content,
        iterations: iteration,
        messages,
      };
    }

    for (const call of calls) {
      let content: string;
      try {
        if (call.type !== "function") throw new Error("不支持的工具类型。");
        console.info("[agent] tool start", {
          iteration,
          name: call.function.name,
        });
        content = await registry.dispatch(call);
        console.info("[agent] tool completed", {
          iteration,
          name: call.function.name,
        });
      } catch (error: unknown) {
        console.warn("[agent] tool failed", { iteration });
        content = JSON.stringify({
          error: error instanceof Error ? error.message : "工具执行失败。",
        });
      }
      messages.push({ role: "tool", tool_call_id: call.id, content });
    }
  }

  console.info("[agent] iteration limit reached", { maxIterations });
  return {
    status: "max_iterations",
    answer: null,
    iterations: maxIterations,
    messages,
  };
}
