import React, { useEffect, useMemo, useRef, useState } from 'react';

export default function CommandPalette({
  isOpen,
  notes,
  viewMode,
  onClose,
  onOpenNote,
  onNewNote,
  onOpenAsk,
  onToggleTheme,
  onToggleView,
}) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [isOpen]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const actions = [
      { label: 'Ask your notes', type: 'AI', run: onOpenAsk },
      { label: 'New note', type: 'Action', run: onNewNote },
      { label: 'Toggle Dark / Light theme', type: 'Theme', run: onToggleTheme },
      {
        label: viewMode === 'grid' ? 'Switch to List view' : 'Switch to Grid view',
        type: 'View',
        run: onToggleView,
      },
    ];

    const matchingNotes = notes
      .filter((n) => !q || n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q))
      .slice(0, 6)
      .map((n) => ({
        label: n.title,
        type: 'Note',
        run: () => onOpenNote(n),
      }));

    const matchingActions = actions.filter((a) => !q || a.label.toLowerCase().includes(q));
    return [...matchingNotes, ...matchingActions];
  }, [query, notes, viewMode, onOpenAsk, onNewNote, onToggleTheme, onToggleView, onOpenNote]);

  useEffect(() => {
    if (activeIndex >= items.length) setActiveIndex(0);
  }, [items.length, activeIndex]);

  if (!isOpen) return null;

  return (
    <div
      className="palette-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="palette-card glass">
        <div className="palette-input-row">
          <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
            <circle cx="11" cy="11" r="8"></circle>
            <path d="m21 21-4.3-4.3"></path>
          </svg>
          <input
            ref={inputRef}
            type="text"
            placeholder="Search notes or run a command..."
            autoComplete="off"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                if (items.length > 0) setActiveIndex((prev) => (prev + 1) % items.length);
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                if (items.length > 0) setActiveIndex((prev) => (prev - 1 + items.length) % items.length);
              } else if (e.key === 'Enter') {
                e.preventDefault();
                const selected = items[activeIndex];
                if (selected) {
                  onClose();
                  selected.run();
                }
              } else if (e.key === 'Escape') {
                onClose();
              }
            }}
          />
          <kbd className="kbd-hint">Esc</kbd>
        </div>
        <div className="palette-results" role="listbox">
          {items.length === 0 ? (
            <div className="palette-item">No matching notes or commands</div>
          ) : (
            items.map((item, idx) => (
              <button
                key={`${item.type}-${item.label}-${idx}`}
                type="button"
                className={`palette-item${idx === activeIndex ? ' active' : ''}`}
                onClick={() => {
                  onClose();
                  item.run();
                }}
              >
                <span>{item.label}</span>
                <span className="palette-item-type">{item.type}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
