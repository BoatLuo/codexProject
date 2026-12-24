import OpenAI from 'openai';

let client: OpenAI | undefined;

export function getDeepSeekClient(apiKey: string): OpenAI {
  if (!client) {
    client = new OpenAI({
      apiKey,
      baseURL: process.env.DEEPSEEK_BASE_URL ?? 'https://api.deepseek.com',
    });
  }
  return client;
}
