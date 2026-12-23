import { FormEvent, useState } from 'react';

type Message = { role: 'user' | 'assistant'; content: string };

const initialMessages: Message[] = [
  { role: 'assistant', content: '你好！我是你的 AI Coding Agent。告诉我你正在构建什么，我们可以从这里开始。' },
];

export default function App() {
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const content = input.trim();
    if (!content || loading) return;

    setMessages((current) => [...current, { role: 'user', content }]);
    setInput('');
    setLoading(true);
    // UI-only placeholder: this first version does not call the backend.
    window.setTimeout(() => {
      setMessages((current) => [...current, { role: 'assistant', content: '消息已收到。后端连接将在后续版本中接入。' }]);
      setLoading(false);
    }, 650);
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#home" aria-label="AI Coding Agent 首页">
          <span className="brand-mark">&lt;/&gt;</span><span>Agent<span className="brand-light">Studio</span></span>
        </a>
        <span className="status"><span className="status-dot" />本地演示</span>
      </header>

      <section className="chat" id="home" aria-label="聊天">
        <div className="chat-heading">
          <p className="eyebrow">YOUR WORKSPACE</p>
          <h1>把想法变成代码。</h1>
          <p className="subtitle">描述一个问题、功能或灵感，开始一场新的对话。</p>
        </div>

        <div className="messages" aria-live="polite">
          {messages.map((message, index) => (
            <article className={`message message-${message.role}`} key={`${index}-${message.role}`}>
              <div className="avatar" aria-hidden="true">{message.role === 'assistant' ? '&gt;_' : '你'}</div>
              <div className="message-body">
                <span className="message-author">{message.role === 'assistant' ? 'Agent' : '你'}</span>
                <p>{message.content}</p>
              </div>
            </article>
          ))}
          {loading && <div className="thinking" role="status"><span className="avatar agent-avatar">&gt;_</span><span>正在思考<span className="dots">...</span></span></div>}
        </div>

        <form className="composer" onSubmit={sendMessage}>
          <label className="sr-only" htmlFor="prompt">输入你的问题</label>
          <textarea
            id="prompt"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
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
            <button type="submit" disabled={loading || !input.trim()} aria-label="发送消息">
              <span>发送</span><span aria-hidden="true">↑</span>
            </button>
          </div>
        </form>
        <p className="disclaimer">当前为本地界面演示，尚未连接 AI 服务。</p>
      </section>
    </main>
  );
}
