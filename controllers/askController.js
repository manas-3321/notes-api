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

module.exports = {};
