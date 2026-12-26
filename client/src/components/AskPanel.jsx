import React, { useEffect, useRef, useState } from 'react';

const SUGGESTED_QUESTIONS = [
  'What reminders do I have coming up?',
  'Summarize my notes from this week',
  'What did I write about today?',
  'List any action items or tasks in my notes',
];

export default function AskPanel({ isOpen, onClose, onOpenNoteById }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isAsking, setIsAsking] = useState(false);

  const inputRef = useRef(null);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [isOpen]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isAsking]);

  const submitQuestion = async (rawQuestion) => {
    const question = rawQuestion.trim();
    if (!question || isAsking) return;

    setIsAsking(true);
    setInput('');
    setMessages((prev) => [...prev, { id: Date.now(), role: 'user', text: question }]);

    try {
      const res = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question }),
      });

      let data = null;
      try {
        data = await res.json();
      } catch {
        data = null;
      }

      if (!res.ok || !data?.success) {
        const errMsg = data?.message || `Could not get an answer (HTTP ${res.status}). Please try again.`;
        setMessages((prev) => [...prev, { id: Date.now() + 1, role: 'ai', text: errMsg, isError: true }]);
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          role: 'ai',
          text: data.data?.answer || "I couldn't find an answer in your saved notes.",
          sources: data.data?.sources || [],
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          role: 'ai',
          text: 'Network error: could not reach the server. Check your connection and try again.',
          isError: true,
        },
      ]);
    } finally {
      setIsAsking(false);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="ask-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="askPanelTitle"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="ask-card glass">
        <div className="ask-header">
          <div>
            <div className="ask-badge">&#10024; Ask your notes</div>
            <h2 id="askPanelTitle" className="ask-title">
              Ask anything about your journal
            </h2>
          </div>
          <div className="ask-header-actions">
            {messages.length > 0 && (
              <button
                type="button"
                className="btn btn-secondary ask-clear-btn"
                onClick={() => !isAsking && setMessages([])}
              >
                Clear
              </button>
            )}
            <button type="button" className="btn btn-icon" onClick={onClose} aria-label="Close Ask panel">
              &times;
            </button>
          </div>
        </div>

        <div className="ask-messages" aria-live="polite">
          {messages.length === 0 && !isAsking ? (
            <div className="ask-empty">
              <p className="ask-empty-desc">
                Answers are grounded strictly in your saved note titles, text, dates, and reminders.
              </p>
              <div className="ask-suggestions">
                {SUGGESTED_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    className="ask-suggestion-chip"
                    onClick={() => submitQuestion(q)}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`ask-msg ${msg.role === 'user' ? 'ask-msg-user' : 'ask-msg-ai'}${
                    msg.isError ? ' ask-msg-error' : ''
                  }`}
                >
                  <div className="ask-bubble">{msg.text}</div>
                  {msg.role === 'ai' && Array.isArray(msg.sources) && msg.sources.length > 0 && (
                    <div className="ask-sources">
                      <span className="ask-sources-label">Sources:</span>
                      {msg.sources.map((src) => (
                        <button
                          key={src._id}
                          type="button"
                          className="ask-source-link"
                          onClick={() => onOpenNoteById(src._id)}
                        >
                          {src.title || 'Untitled'}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
              {isAsking && (
                <div className="ask-msg ask-msg-ai">
                  <div className="ask-bubble ask-typing" aria-label="Searching your notes">
                    <span className="ask-typing-dot"></span>
                    <span className="ask-typing-dot"></span>
                    <span className="ask-typing-dot"></span>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </>
          )}
        </div>

        <form
          className="ask-form"
          onSubmit={(e) => {
            e.preventDefault();
            submitQuestion(input);
          }}
        >
          <div className="ask-input-wrap">
            <input
              ref={inputRef}
              type="text"
              maxLength={500}
              placeholder="Ask a question about your notes..."
              autoComplete="off"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              required
            />
            <span className="ask-char-count">{input.length} / 500</span>
          </div>
          <button type="submit" className="btn btn-primary" disabled={isAsking}>
            Ask
          </button>
        </form>
      </div>
    </div>
  );
}
