import dotenv from "dotenv";
import cors from "cors";
import express from "express";
import OpenAI from "openai";
import { fileURLToPath } from "node:url";
import type { ChatMessage, ChatRequest } from "@ai-coding-agent/shared";
import { tools } from "./tools/index.js";
import { getDeepSeekClient } from "./deepseek-client.js";
import { runAgent } from "./agent/loop.js";
import { createAgentRegistry } from "./tools/registry.js";

dotenv.config({ path: fileURLToPath(new URL("../.env", import.meta.url)) });

const app = express();
const port = Number(process.env.PORT) || 3001;

app.use(cors({ origin: "http://localhost:5174" }));
app.use(express.json());

app.get("/api/health", (_request, response) => {
  response.json({ status: "ok", service: "ai-coding-agent-server" });
});

app.post("/api/agent", async (request, response) => {
  const message: unknown = request.body?.message;
  if (typeof message !== "string" || !message.trim()) {
    response.status(400).json({ error: "请提供非空的 message 字符串。" });
    return;
  }
  const apiKey = process.env.DEEPSEEK_API_KEY;
  if (!apiKey) {
    response.status(503).json({ error: "服务端尚未配置 DeepSeek API Key。" });
    return;
  }
  try {
    const client = getDeepSeekClient(apiKey);
    const result = await runAgent(
      [{ role: "user", content: message }],
      async (messages, tools) => {
        const completion = await client.chat.completions.create({
          model: "deepseek-flash",
          messages,
          tools,
          tool_choice: "auto",
        });
        const answer = completion.choices[0]?.message;
        if (!answer) throw new Error("模型未返回消息。");
        return answer;
      },
      createAgentRegistry(),
    );
    response.json(result);
  } catch {
    response.status(502).json({ error: "Agent 请求失败，请稍后重试。" });
  }
});

app.post("/api/agent/test-tool-call", async (request, response) => {
  if (process.env.ENABLE_TOOL_CALL_TEST !== "true") {
    response.sendStatus(404);
    return;
  }
  const message: unknown = request.body?.message;
  if (typeof message !== "string" || !message.trim()) {
    response.status(400).json({ error: "请提供非空的 message 字符串。" });
    return;
  }

  const apiKey = process.env.DEEPSEEK_API_KEY;
  if (!apiKey) {
    response.status(503).json({ error: "服务端尚未配置 DeepSeek API Key。" });
    return;
  }

  try {
    const client = getDeepSeekClient(apiKey);
    const completion = await client.chat.completions.create({
      model: "deepseek-flash",
      messages: [{ role: "user", content: message }],
      tools,
      tool_choice: "auto",
    });
    const result = completion.choices[0]?.message;
    if (!result) {
      response.status(502).json({ error: "模型未返回可用消息。" });
      return;
    }
    response.json({
      content: result.content,
      tool_calls: result.tool_calls ?? [],
    });
  } catch {
    response.status(502).json({ error: "模型请求失败，请稍后重试。" });
  }
});

app.post("/api/chat", async (request, response) => {
  const body: unknown = request.body;
  if (
    typeof body !== "object" ||
    body === null ||
    !("messages" in body) ||
    !Array.isArray((body as { messages?: unknown }).messages)
  ) {
    response.status(400).json({ error: "请求格式错误：messages 必须是数组。" });
    return;
  }

  const messages = (body as ChatRequest).messages;
  const allowedRoles = new Set(["system", "user", "assistant"]);
  const validMessages =
    messages.length > 0 &&
    messages.every((message: unknown) => {
      if (typeof message !== "object" || message === null) return false;
      const candidate = message as Partial<ChatMessage>;
      return (
        typeof candidate.role === "string" &&
        allowedRoles.has(candidate.role) &&
        typeof candidate.content === "string" &&
        candidate.content.trim().length > 0
      );
    });

  if (!validMessages) {
    response.status(400).json({
      error:
        "请求格式错误：至少提供一条有效的 system、user 或 assistant 消息。",
    });
    return;
  }

  const apiKey = process.env.DEEPSEEK_API_KEY;
  if (!apiKey) {
    response.status(503).json({
      error:
        "服务端尚未配置 DeepSeek API Key。请在后端环境中设置 DEEPSEEK_API_KEY。",
    });
    return;
  }

  try {
    const client = getDeepSeekClient(apiKey);
    const completion = await client.chat.completions.create({
      model: "deepseek-flash",
      messages: messages as ChatMessage[],
    });
    const content = completion.choices[0]?.message.content;

    if (typeof content !== "string" || content.length === 0) {
      response.status(502).json({ error: "模型未返回可用的回复内容。" });
      return;
    }

    response.json({ message: { role: "assistant", content } });
  } catch (error: unknown) {
    if (error instanceof OpenAI.APIError) {
      console.error("DeepSeek API request failed:", {
        status: error.status,
        name: error.name,
      });
    } else {
      console.error("DeepSeek request failed with an unexpected error.");
    }
    response.status(502).json({ error: "模型请求失败，请稍后重试。" });
  }
});

app.post("/api/chat/stream", async (request, response) => {
  const body: unknown = request.body;
  if (
    typeof body !== "object" ||
    body === null ||
    !("messages" in body) ||
    !Array.isArray((body as { messages?: unknown }).messages)
  ) {
    response.status(400).json({ error: "请求格式错误：messages 必须是数组。" });
    return;
  }

  const messages = (body as ChatRequest).messages;
  const allowedRoles = new Set(["system", "user", "assistant"]);
  const validMessages =
    messages.length > 0 &&
    messages.every((message: unknown) => {
      if (typeof message !== "object" || message === null) return false;
      const candidate = message as Partial<ChatMessage>;
      return (
        typeof candidate.role === "string" &&
        allowedRoles.has(candidate.role) &&
        typeof candidate.content === "string" &&
        candidate.content.trim().length > 0
      );
    });

  if (!validMessages) {
    response
      .status(400)
      .json({ error: "请求格式错误：至少提供一条有效消息。" });
    return;
  }

  const apiKey = process.env.DEEPSEEK_API_KEY;
  if (!apiKey) {
    response.status(503).json({
      error: "服务端尚未配置 DeepSeek API Key。请检查后端环境变量。",
    });
    return;
  }

  const abortController = new AbortController();
  let clientDisconnected = false;
  response.on("close", () => {
    if (!response.writableEnded) {
      clientDisconnected = true;
      abortController.abort();
    }
  });

  response.status(200);
  response.set({
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  response.flushHeaders();

  const sendEvent = (event: "chunk" | "done" | "error", data: unknown) => {
    if (response.writableEnded || response.destroyed) return;
    response.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  try {
    const client = getDeepSeekClient(apiKey);
    const stream = await client.chat.completions.create(
      {
        model: "deepseek-flash",
        messages: messages as ChatMessage[],
        stream: true,
      },
      { signal: abortController.signal },
    );

    for await (const part of stream) {
      const content = part.choices[0]?.delta.content;
      if (typeof content === "string" && content.length > 0) {
        sendEvent("chunk", { content });
      }
    }

    if (!clientDisconnected) sendEvent("done", { ok: true });
  } catch (error: unknown) {
    if (!abortController.signal.aborted) {
      if (error instanceof OpenAI.APIError) {
        console.error("DeepSeek stream failed:", {
          status: error.status,
          name: error.name,
        });
      } else {
        console.error("DeepSeek stream failed with an unexpected error.");
      }
      sendEvent("error", { error: "模型生成失败，请稍后重试。" });
    }
  } finally {
    if (!response.writableEnded && !response.destroyed) response.end();
  }
});

app.use(
  (
    error: unknown,
    _request: express.Request,
    response: express.Response,
    _next: express.NextFunction,
  ) => {
    if (error instanceof SyntaxError && "body" in error) {
      response.status(400).json({ error: "请求格式错误：JSON 无法解析。" });
      return;
    }
    console.error("Request handling failed.");
    response.status(500).json({ error: "服务器暂时无法处理请求。" });
  },
);

app.listen(port, () => {
  console.log(`API server listening at http://localhost:${port}`);
});
