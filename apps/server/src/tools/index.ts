import type { ChatCompletionTool } from "openai/resources/chat/completions";

export const tools: ChatCompletionTool[] = [
  {
    type: "function",
    function: {
      name: "read_file",
      description: "读取当前 AI Coding Agent 工作区中的文本文件。",
      parameters: {
        type: "object",
        properties: {
          path: {
            type: "string",
            description: "相对工作区根目录的文件路径。",
          },
        },
        required: ["path"],
        additionalProperties: false,
      },
    },
  },
];
