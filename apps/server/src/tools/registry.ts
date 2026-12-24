import type {
  ChatCompletionFunctionTool,
  ChatCompletionMessageFunctionToolCall,
} from "openai/resources/chat/completions";

type ToolHandler = (args: unknown) => Promise<unknown>;

export class ToolRegistry {
  private readonly entries = new Map<
    string,
    { definition: ChatCompletionFunctionTool; execute: ToolHandler }
  >();

  register(definition: ChatCompletionFunctionTool, execute: ToolHandler): void {
    const name = definition.function.name;
    if (this.entries.has(name)) throw new Error(`工具已注册：${name}`);
    this.entries.set(name, { definition, execute });
  }

  definitions(): ChatCompletionFunctionTool[] {
    return Array.from(this.entries.values(), (entry) => entry.definition);
  }

  async dispatch(call: ChatCompletionMessageFunctionToolCall): Promise<string> {
    const entry = this.entries.get(call.function.name);
    if (!entry) throw new Error("未知工具。");
    const args: unknown = JSON.parse(call.function.arguments);
    const result = await entry.execute(args);
    return JSON.stringify(result) ?? "null";
  }
}

export function createAgentRegistry(): ToolRegistry {
  const registry = new ToolRegistry();
  registry.register(
    {
      type: "function",
      function: {
        name: "get_project_info",
        description: "获取模拟的项目基本信息。",
        parameters: {
          type: "object",
          properties: {},
          additionalProperties: false,
        },
      },
    },
    async (args) => {
      if (
        typeof args !== "object" ||
        args === null ||
        Array.isArray(args) ||
        Object.keys(args).length !== 0
      ) {
        throw new Error("get_project_info 不接受参数。");
      }
      return {
        name: "AI Coding Agent",
        stack: ["TypeScript", "React", "Node.js"],
        frontend: "React + Vite",
        backend: "Express",
      };
    },
  );
  return registry;
}
