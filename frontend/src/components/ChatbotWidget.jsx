import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Bot, RotateCcw, Send, Sparkles, X } from 'lucide-react';
import { assistantAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { extractErrorMessage } from '../utils/formatters';

export default function ChatbotWidget() {
  const { user } = useAuth();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [providerLabel, setProviderLabel] = useState('Freelancer Hub Assistant');
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content:
        'Hi! I am the Freelancer Hub Assistant. Ask me about finding talent or services, choosing from 35+ domains, drafting INR (₹) project briefs or proposals, uploading your resume, or managing milestones.',
    },
  ]);

  const listRef = useRef(null);

  useEffect(() => {
    if (open && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, open, loading]);

  const quickPrompts =
    user?.role === 'client'
      ? [
          'Which skills fit a Data Analytics project?',
          'How do milestones and revisions work?',
          'How do service packages compare to custom projects?',
        ]
      : [
          'How can I strengthen my proposal cover letter?',
          'How do I publish a 3-tier service package?',
          'How do milestones and payouts work?',
        ];

  const sendMessage = async (textToSend) => {
    const trimmed = String(textToSend || input).trim();
    if (!trimmed || loading) return;

    const historySnapshot = messages;
    setMessages((prev) => [...prev, { role: 'user', content: trimmed }]);
    setInput('');
    setError('');
    setLoading(true);

    try {
      const { data } = await assistantAPI.chat({
        message: trimmed,
        history: historySnapshot,
        pageContext: location.pathname + location.search,
      });
      if (data.provider === 'groq' || data.provider === 'openai') {
        setProviderLabel('Freelancer Hub AI (Groq)');
      } else {
        setProviderLabel('Freelancer Hub Assistant');
      }
      setMessages((prev) => [...prev, { role: 'assistant', content: data.reply }]);
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to reach Marketplace Assistant right now.'));
    } finally {
      setLoading(false);
    }
  };

  const resetChat = () => {
    setError('');
    setMessages([
      {
        role: 'assistant',
        content: 'Conversation cleared. How can I help you navigate Freelancer Hub today?',
      },
    ]);
  };

  return (
    <>
      {open && (
        <section className="chatbot-panel" aria-label="Marketplace Assistant">
          <div className="chatbot-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <Sparkles size={18} color="#93c5fd" />
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>{providerLabel}</div>
                <div style={{ fontSize: '0.72rem', color: 'var(--slate-400)' }}>
                  Context: {location.pathname} &bull; {user ? `${user.role} mode` : 'visitor'}
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                onClick={resetChat}
                className="icon-btn"
                style={{ width: 30, height: 30 }}
                title="Reset conversation"
                aria-label="Reset conversation"
              >
                <RotateCcw size={14} />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="icon-btn"
                style={{ width: 30, height: 30 }}
                aria-label="Close assistant"
              >
                <X size={15} />
              </button>
            </div>
          </div>

          <div className="chatbot-messages" ref={listRef}>
            {messages.map((m, idx) => (
              <div key={idx} className={`chat-bubble ${m.role}`}>
                {m.content}
              </div>
            ))}
            {loading && (
              <div className="chat-bubble assistant" style={{ color: 'var(--slate-500)' }}>
                Thinking...
              </div>
            )}
            {error && (
              <div className="alert alert-error" style={{ marginBottom: 0, fontSize: '0.82rem' }}>
                {error}
              </div>
            )}
          </div>

          <div className="chatbot-prompts">
            {quickPrompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                className="prompt-pill"
                onClick={() => sendMessage(prompt)}
                disabled={loading}
              >
                {prompt}
              </button>
            ))}
          </div>

          <form
            className="chatbot-input-row"
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
          >
            <input
              type="text"
              className="form-control"
              style={{ padding: '8px 11px', fontSize: '0.86rem' }}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask anything about Freelancer..."
              aria-label="Message marketplace assistant"
            />
            <button
              type="submit"
              className="btn btn-primary btn-sm"
              disabled={loading || !input.trim()}
              aria-label="Send message"
            >
              <Send size={15} />
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        className="chatbot-fab"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label="Toggle Marketplace Assistant"
      >
        <Bot size={20} />
        <span>{open ? 'Close Chat' : 'Ask Assistant'}</span>
      </button>
    </>
  );
}
