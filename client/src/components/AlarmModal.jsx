import React from 'react';
import { formatExactDate } from '../utils/notes';

export default function AlarmModal({ note, onSnooze, onDismiss }) {
  if (!note) return null;

  return (
    <div className="palette-backdrop" role="alertdialog" aria-modal="true" aria-labelledby="alarmTitle">
      <div className="alarm-card glass">
        <div className="alarm-badge">🔔 Reminder</div>
        <h2 id="alarmTitle" className="alarm-heading">
          {note.title}
        </h2>
        <p className="alarm-preview">{note.content}</p>
        <p className="alarm-time">Scheduled for {formatExactDate(note.reminderAt)}</p>
        <div className="alarm-actions">
          <button type="button" className="btn btn-secondary" onClick={() => onSnooze(note)}>
            Snooze 10 min
          </button>
          <button type="button" className="btn btn-primary" onClick={() => onDismiss(note)}>
            Dismiss
          </button>
        </div>
      </div>
    </div>
  );
}
