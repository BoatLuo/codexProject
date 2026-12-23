export type HealthResponse = {
  status: 'ok';
  service: string;
};

export type ChatRole = 'system' | 'user' | 'assistant';

export type ChatMessage = {
  role: ChatRole;
  content: string;
};

export type ChatRequest = {
  messages: ChatMessage[];
};

export type ChatResponse = {
  message: ChatMessage;
};

export type ApiErrorResponse = {
  error: string;
};
