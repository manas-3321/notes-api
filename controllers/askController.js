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

/**
 * POST /api/ask
 * Answers a user question using only their saved text notes via the Gemini API.
 */
const askNotes = async (req, res, next) => {
  try {
    const rawQuestion = typeof req.body?.question === 'string' ? req.body.question.trim() : '';

    if (!rawQuestion) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a question to ask your notes.',
        data: null,
      });
    }

    if (rawQuestion.length > MAX_QUESTION_LENGTH) {
      return res.status(400).json({
        success: false,
        message: `Question is too long (maximum ${MAX_QUESTION_LENGTH} characters).`,
        data: null,
      });
    }

    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    if (!apiKey) {
      return res.status(503).json({
        success: false,
        message:
          'AI assistant is not configured. Add GEMINI_API_KEY to your server .env file and restart the server.',
        data: null,
      });
    }
    // Fetch text-only fields; never load or send media attachments
    const notes = await Note.find()
      .sort({ updatedAt: -1 })
      .select('_id title content reminderAt createdAt updatedAt')
      .lean();

    if (notes.length === 0) {
      return res.status(200).json({
        success: true,
        message: 'No notes available to search.',
        data: {
          answer: "You don't have any saved notes yet, so I can't answer that.",
          sources: [],
        },
      });
    }
  } catch (error) {
    next(error);
  }
};

module.exports = { askNotes };
