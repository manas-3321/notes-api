import React from 'react';
import { formatDuration, formatReminderTime } from '../utils/notes';

export default function NoteCard({ note, index, isFeatured, isPinned, onOpen, onTogglePin, onDelete }) {
  const attachments = Array.isArray(note.attachments) ? note.attachments : [];
  const visualCover = attachments.find((a) => a.type === 'image' || a.type === 'video');
  const audioClip = attachments.find((a) => a.type === 'audio');

  return (
    <article
      className={isFeatured ? 'note-card featured' : 'note-card'}
      style={{ '--i': index }}
      tabIndex={0}
      onClick={() => onOpen(note)}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onOpen(note);
        }
      }}
    >
      <div className="note-card-top">
        <h3 className="note-title">{note.title}</h3>
        <div className={`note-actions${isPinned ? ' has-pinned' : ''}`}>
          <button
            type="button"
            className={`icon-action-btn${isPinned ? ' pinned' : ''}`}
            title={isPinned ? 'Unpin note' : 'Pin note'}
            aria-label={isPinned ? `Unpin ${note.title}` : `Pin ${note.title}`}
            onClick={(e) => {
              e.stopPropagation();
              onTogglePin(note._id);
            }}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 17v5" />
              <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />
            </svg>
          </button>

          <button
            type="button"
            className="icon-action-btn"
            title="Edit note"
            aria-label={`Edit ${note.title}`}
            onClick={(e) => {
              e.stopPropagation();
              onOpen(note);
            }}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 20h9" />
              <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
            </svg>
          </button>

          <button
            type="button"
            className="icon-action-btn delete"
            title="Delete note"
            aria-label={`Delete ${note.title}`}
            onClick={(e) => {
              e.stopPropagation();
              onDelete(note);
            }}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 6h18" />
              <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
              <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
            </svg>
          </button>
        </div>
      </div>

      {visualCover && (
        <div className="card-cover">
          {visualCover.type === 'image' ? (
            <img src={visualCover.url} alt={visualCover.name} loading="lazy" />
          ) : (
            <video src={visualCover.url} muted preload="metadata" playsInline />
          )}
          {attachments.length > 1 && <span className="cover-more-badge">+{attachments.length - 1}</span>}
        </div>
      )}

      <p className="note-content">{note.content}</p>

      {(note.reminderAt || audioClip) && (
        <div className="note-footer">
          {audioClip && (
            <span className="audio-pill">
              🎙 {audioClip.duration ? formatDuration(audioClip.duration) : 'Audio'}
            </span>
          )}
          {note.reminderAt && <span className="reminder-pill">🔔 {formatReminderTime(note.reminderAt)}</span>}
        </div>
      )}
    </article>
  );
}
