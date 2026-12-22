const mongoose = require('mongoose');
const Note = require('../models/Note');

/**
 * Helper to validate title and content from the request body.
 * Returns an error message string if invalid, or null if valid.
 */
const validateNoteInput = (title, content) => {
  if (typeof title !== 'string' || title.trim().length === 0) {
    return 'Title is required and cannot be empty';
  }
  if (title.trim().length > 100) {
    return 'Title cannot exceed 100 characters';
  }
  if (typeof content !== 'string' || content.trim().length === 0) {
    return 'Content is required and cannot be empty';
  }
  return null;
};

/**
 * @desc    Create a new note
 * @route   POST /api/notes
 */
const createNote = async (req, res, next) => {
  try {
    const { title, content } = req.body;

    // Validate required fields
    const validationError = validateNoteInput(title, content);
    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError,
        data: null,
      });
    }

    const note = await Note.create({
      title: title.trim(),
      content: content.trim(),
    });

    return res.status(201).json({
      success: true,
      message: 'Note created successfully',
      data: note,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get all notes (newest first) with optional search and pagination
 * @route   GET /api/notes?search=&page=1&limit=10
 */
const getNotes = async (req, res, next) => {
  try {
    // Parse pagination values with safe defaults
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10));
    const search = (req.query.search || '').trim();

    // Build case-insensitive search filter on title OR content
    const filter = {};
    if (search) {
      // Escape special regex characters so inputs like "C++" work safely
      const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { title: { $regex: escapedSearch, $options: 'i' } },
        { content: { $regex: escapedSearch, $options: 'i' } },
      ];
    }

    const skip = (page - 1) * limit;

    // Run count and find queries in parallel for better performance
    const [total, notes] = await Promise.all([
      Note.countDocuments(filter),
      Note.find(filter)
        .sort({ createdAt: -1 }) // Newest notes first
        .skip(skip)
        .limit(limit),
    ]);

    const totalPages = Math.ceil(total / limit);

    return res.status(200).json({
      success: true,
      message: 'Notes fetched successfully',
      data: {
        notes,
        total,
        page,
        limit,
        totalPages,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get a single note by ID
 * @route   GET /api/notes/:id
 */
const getNoteById = async (req, res, next) => {
  try {
    const { id } = req.params;

    // Reject invalid MongoDB ObjectId formats early
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid note ID format',
        data: null,
      });
    }

    const note = await Note.findById(id);
    if (!note) {
      return res.status(404).json({
        success: false,
        message: 'Note not found',
        data: null,
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Note fetched successfully',
      data: note,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update a note by ID
 * @route   PUT /api/notes/:id
 */
const updateNote = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { title, content } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid note ID format',
        data: null,
      });
    }

    const validationError = validateNoteInput(title, content);
    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError,
        data: null,
      });
    }

    // new: true returns the updated document; runValidators: true enforces schema rules
    const updatedNote = await Note.findByIdAndUpdate(
      id,
      { title: title.trim(), content: content.trim() },
      { new: true, runValidators: true }
    );

    if (!updatedNote) {
      return res.status(404).json({
        success: false,
        message: 'Note not found',
        data: null,
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Note updated successfully',
      data: updatedNote,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Delete a note by ID
 * @route   DELETE /api/notes/:id
 */
const deleteNote = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid note ID format',
        data: null,
      });
    }

    const deletedNote = await Note.findByIdAndDelete(id);
    if (!deletedNote) {
      return res.status(404).json({
        success: false,
        message: 'Note not found',
        data: null,
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Note deleted successfully',
      data: deletedNote,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createNote,
  getNotes,
  getNoteById,
  updateNote,
  deleteNote,
};
