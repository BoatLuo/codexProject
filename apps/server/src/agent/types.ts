import type {
  ChatCompletionMessage,
  ChatCompletionMessageParam,
  ChatCompletionTool,
} from 'openai/resources/chat/completions';

export type AgentModelMessage = Pick<ChatCompletionMessage, 'content' | 'tool_calls'>;

export type AgentModel = (
  messages: ChatCompletionMessageParam[],
  tools: ChatCompletionTool[],
) => Promise<AgentModelMessage>;

export type AgentResult = {
  status: 'completed' | 'max_iterations';
  answer: string | null;
  iterations: number;
  messages: ChatCompletionMessageParam[];
};
