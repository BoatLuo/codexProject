import { FormEvent, useRef, useState } from "react";
import type { ApiErrorResponse, ChatMessage } from "@ai-coding-agent/shared";

type Message = ChatMessage;

const initialMessages: Message[] = [
  {
    role: "assistant",
    content:
      "你好！我是你的 AI Coding Agent。告诉我你正在构建什么，我们可以从这里开始。",
  },
];

export default function App() {
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const content = input.trim();
    if (!content || loading) return;

    const userMessage: Message = { role: "user", content };
    const conversation = [...messages, userMessage];
    setMessages(conversation);
    setInput("");
    setLoading(true);
    setError(null);
    const assistantIndex = conversation.length;
    setMessages([...conversation, { role: "assistant", content: "" }]);
    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    try {
      const response = await fetch("/api/chat/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: conversation }),
        signal: abortController.signal,
      });
      if (!response.ok) {
        const result: ApiErrorResponse = await response.json();
        throw new Error(
          "error" in result ? result.error : "模型请求失败，请稍后重试。",
        );
      }

      if (!response.body) throw new Error("浏览器无法读取服务器的流式响应。");

      // 1、 读取流式响应
      const reader = response.body.getReader();
      // 2、 创建一个 TextDecoder 实例，用于将 Uint8Array 转换为字符串
      const decoder = new TextDecoder();
      let buffer = "";
      let finished = false;

      // 3、 定义一个函数来处理每个事件块
      const handleEvent = (rawEvent: string) => {
        let eventName = "message";
        const dataLines: string[] = [];
        for (const line of rawEvent.split(/\r?\n/)) {
          if (line.startsWith("event:")) eventName = line.slice(6).trim();
          if (line.startsWith("data:"))
            dataLines.push(line.slice(5).trimStart());
        }
        if (dataLines.length === 0) return;
        const data: unknown = JSON.parse(dataLines.join("\n"));

        if (
          eventName === "chunk" &&
          typeof data === "object" &&
          data !== null &&
          "content" in data &&
          typeof data.content === "string"
        ) {
          const chunk = data.content;
          setMessages((current) =>
            current.map((message, index) =>
              index === assistantIndex
                ? { ...message, content: message.content + chunk }
                : message,
            ),
          );
        } else if (
          eventName === "error" &&
          typeof data === "object" &&
          data !== null &&
          "error" in data &&
          typeof data.error === "string"
        ) {
          throw new Error(data.error);
        } else if (eventName === "done") {
          finished = true;
        }
      };

      //4 、循环读取流式响应，直到完成或中止
      while (!finished) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let separatorIndex = buffer.search(/\r?\n\r?\n/);
        while (separatorIndex !== -1) {
          const eventBlock = buffer.slice(0, separatorIndex);
          const separator = buffer.match(/\r?\n\r?\n/)?.[0] ?? "\n\n";
          buffer = buffer.slice(separatorIndex + separator.length);
          handleEvent(eventBlock);
          separatorIndex = buffer.search(/\r?\n\r?\n/);
        }
      }
      decoder.decode();
      if (!finished && !abortController.signal.aborted) {
        throw new Error("流式响应意外结束，请重试。");
      }
    } catch (requestError: unknown) {
      if (!abortController.signal.aborted) {
        setError(
          requestError instanceof Error
            ? requestError.message
            : "网络请求失败，请检查连接后重试。",
        );
      }
    } finally {
      if (abortControllerRef.current === abortController) {
        abortControllerRef.current = null;
        setLoading(false);
      }
    }
  }

  function stopGeneration() {
    abortControllerRef.current?.abort();
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#home" aria-label="AI Coding Agent 首页">
          <span className="brand-mark">&lt;/&gt;</span>
          <span>
            Agent<span className="brand-light">Studio</span>
          </span>
        </a>
        <span className="status">
          <span className={`status-dot${loading ? " status-dot-live" : ""}`} />
          {loading ? "正在生成" : "DeepSeek"}
        </span>
      </header>

      <section className="chat" id="home" aria-label="聊天">
        <div className="chat-heading">
          <p className="eyebrow">YOUR WORKSPACE</p>
          <h1>把想法变成代码。</h1>
          <p className="subtitle">
            描述一个问题、功能或灵感，开始一场新的对话。
          </p>
        </div>

        <div className="messages" aria-live="polite">
          {messages.map((message, index) => (
            <article
              className={`message message-${message.role}`}
              key={`${index}-${message.role}`}
            >
              <div className="avatar" aria-hidden="true">
                {message.role === "assistant" ? "&gt;_" : "你"}
              </div>
              <div className="message-body">
                <span className="message-author">
                  {message.role === "assistant" ? "Agent" : "你"}
                </span>
                <p>
                  {message.content ||
                    (loading && index === messages.length - 1 ? " " : "")}
                </p>
              </div>
            </article>
          ))}
          {loading && (
            <div className="thinking" role="status">
              <span>
                正在生成回复<span className="dots">...</span>
              </span>
            </div>
          )}
        </div>

        <form className="composer" onSubmit={sendMessage}>
          <label className="sr-only" htmlFor="prompt">
            输入你的问题
          </label>
          <textarea
            id="prompt"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }}
            placeholder="描述你想实现的功能..."
            rows={2}
            disabled={loading}
          />
          <div className="composer-footer">
            <span>Enter 发送 · Shift + Enter 换行</span>
            {loading ? (
              <button
                type="button"
                className="stop-button"
                onClick={stopGeneration}
                aria-label="停止生成"
              >
                <span className="stop-icon" aria-hidden="true" />
                停止
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim()}
                aria-label="发送消息"
              >
                <span>发送</span>
                <span aria-hidden="true">↑</span>
              </button>
            )}
          </div>
        </form>
        {error && (
          <p className="request-error" role="alert">
            {error}
          </p>
        )}
        <p className="disclaimer">
          由 DeepSeek 提供模型回复。请勿在对话中输入敏感信息。
        </p>
      </section>
    </main>
  );
}
