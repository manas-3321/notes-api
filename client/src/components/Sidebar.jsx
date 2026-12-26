import React, { useMemo, useState } from 'react';
import { extractTags, toLocalDayKey } from '../utils/notes';

export default function Sidebar({
  theme,
  onToggleTheme,
  onOpenPalette,
  onNewNote,
  onOpenAsk,
  searchQuery,
  onSearchChange,
  searchInputRef,
  notes,
  activeTag,
  onSelectTag,
  activeDate,
  onSelectDate,
}) {
  const [tooltip, setTooltip] = useState(null);

  const tagCounts = useMemo(() => {
    const counts = new Map();
    notes.forEach((note) => {
      extractTags(note.content).forEach((tag) => {
        counts.set(tag, (counts.get(tag) || 0) + 1);
      });
    });
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [notes]);

  const heatmapCells = useMemo(() => {
    const countsByDay = new Map();
    notes.forEach((note) => {
      const key = toLocalDayKey(new Date(note.createdAt));
      countsByDay.set(key, (countsByDay.get(key) || 0) + 1);
    });

    const totalDays = 84;
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const cells = [];
    for (let offset = totalDays - 1; offset >= 0; offset -= 1) {
      const d = new Date(today);
      d.setDate(today.getDate() - offset);
      const key = toLocalDayKey(d);
      const count = countsByDay.get(key) || 0;
      let level = '';
      if (count === 1) level = 'level-1';
      else if (count === 2) level = 'level-2';
      else if (count >= 3) level = 'level-3';
      const shortDate = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
      const label = `${count} ${count === 1 ? 'note' : 'notes'} · ${shortDate}`;
      cells.push({ key, level, label });
    }
    return cells;
  }, [notes]);

  const showTooltip = (e, text) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setTooltip({
      text,
      left: rect.left + rect.width / 2,
      top: rect.top - 8,
    });
  };

  return (
    <>
      <aside className="sidebar glass">
        <div className="sidebar-top">
          <div className="brand-row">
            <h1 className="app-title">Notes</h1>
            <div className="brand-actions">
              <button
                type="button"
                className="btn btn-icon"
                onClick={onOpenPalette}
                title="Command palette (Ctrl+K)"
                aria-label="Open command palette"
              >
                <span>&#8984;K</span>
              </button>
              <button
                type="button"
                className="btn btn-icon"
                onClick={onToggleTheme}
                title="Toggle theme"
                aria-label="Toggle theme"
              >
                <span>{theme === 'dark' ? '☀️' : '🌙'}</span>
              </button>
            </div>
          </div>

          <div className="sidebar-cta-row">
            <button type="button" className="btn btn-primary new-note-btn" onClick={onNewNote}>
              + New note
            </button>
            <button
              type="button"
              className="btn btn-secondary ask-notes-btn"
              onClick={onOpenAsk}
              title="Ask your notes"
            >
              &#10024; Ask
            </button>
          </div>

          <div className="search-box">
            <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
              <circle cx="11" cy="11" r="8"></circle>
              <path d="m21 21-4.3-4.3"></path>
            </svg>
            <input
              ref={searchInputRef}
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search journal... (/)"
              aria-label="Search notes"
            />
            {searchQuery && (
              <button
                type="button"
                className="clear-btn"
                onClick={() => onSearchChange('')}
                title="Clear search"
                aria-label="Clear search"
              >
                &times;
              </button>
            )}
          </div>

          <div className="sidebar-section">
            <div className="sidebar-section-header">
              <span>Tags</span>
              {activeTag && (
                <button type="button" className="text-link" onClick={() => onSelectTag('')}>
                  Clear
                </button>
              )}
            </div>
            <div className="tags-list">
              {tagCounts.length === 0 ? (
                <span className="muted-empty">No #tags yet</span>
              ) : (
                tagCounts.map(([tag, count]) => (
                  <button
                    key={tag}
                    type="button"
                    className={`tag-chip${activeTag === tag ? ' active' : ''}`}
                    onClick={() => onSelectTag(activeTag === tag ? '' : tag)}
                  >
                    <span>#{tag}</span>
                    <span className="tag-count">{count}</span>
                  </button>
                ))
              )}
            </div>
          </div>

          <div className="sidebar-section">
            <div className="sidebar-section-header">
              <span>Activity</span>
              {activeDate ? (
                <button type="button" className="text-link" onClick={() => onSelectDate('')}>
                  Clear day
                </button>
              ) : (
                <span className="muted-label">12 weeks</span>
              )}
            </div>
            <div className="heatmap-grid" aria-label="Writing activity over last 12 weeks">
              {heatmapCells.map((cell) => (
                <button
                  key={cell.key}
                  type="button"
                  className={`heat-cell ${cell.level}${activeDate === cell.key ? ' selected' : ''}`.trim()}
                  aria-label={cell.label}
                  onMouseEnter={(e) => showTooltip(e, cell.label)}
                  onFocus={(e) => showTooltip(e, cell.label)}
                  onMouseLeave={() => setTooltip(null)}
                  onBlur={() => setTooltip(null)}
                  onClick={() => onSelectDate(activeDate === cell.key ? '' : cell.key)}
                />
              ))}
            </div>
          </div>
        </div>
      </aside>

      {tooltip && (
        <div
          className="heatmap-tooltip glass"
          role="tooltip"
          style={{ left: `${tooltip.left}px`, top: `${tooltip.top}px` }}
        >
          {tooltip.text}
        </div>
      )}
    </>
  );
}
