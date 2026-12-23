const Note = require('../models/Note');

const MAX_QUESTION_LENGTH = 500;
const MAX_NOTES_CONTEXT_CHARS = 30000;
const MAX_NOTE_CONTENT_CHARS = 2500;
const GEMINI_TIMEOUT_MS = 25000;

/**
 * Format a Date or ISO value into a concise readable string (e.g., "2026-12-23 (Wed)").
 */
const formatDateForPrompt = (value) => {
  if (!value) return 'None';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'None';
  return date.toISOString();
};

/**
 * Build a bounded, text-only context block from saved notes.
 * Excludes any media attachments and truncates long notes to stay within token budgets.
 */
const buildNotesContext = (notes) => {
  const blocks = [];
  let totalChars = 0;

  for (const note of notes) {
    const id = String(note._id);
    const title = (note.title || 'Untitled').trim();
    const rawContent = (note.content || '').trim();
    const content =
      rawContent.length > MAX_NOTE_CONTENT_CHARS
        ? `${rawContent.slice(0, MAX_NOTE_CONTENT_CHARS)}... [truncated]`
        : rawContent;

    const block = [
      `[NOTE id="${id}"]`,
      `Title: ${title}`,
      `Created: ${formatDateForPrompt(note.createdAt)}`,
      `Updated: ${formatDateForPrompt(note.updatedAt)}`,
      `Reminder: ${formatDateForPrompt(note.reminderAt)}`,
      `Content: ${content}`,
      `[/NOTE]`,
    ].join('\n');

    if (totalChars + block.length > MAX_NOTES_CONTEXT_CHARS) {
      break;
    }

    blocks.push(block);
    totalChars += block.length;
  }

  return blocks.join('\n\n');
};

module.exports = {};
