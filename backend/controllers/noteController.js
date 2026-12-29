const mongoose = require('mongoose');
const Note = require('../models/Note');
const { SIZE_LIMITS, classifyFile, deleteFilesByUrls } = require('../middleware/upload');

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

const SAFE_UPLOAD_URL_RE = /^\/uploads\/[a-zA-Z0-9._-]+$/;

/**
 * Sanitizes incoming attachments array from client request body.
 */
const sanitizeAttachments = (attachments) => {
  if (!Array.isArray(attachments)) return [];
  return attachments
    .filter(
      (a) =>
        a &&
        typeof a.url === 'string' &&
        SAFE_UPLOAD_URL_RE.test(a.url) &&
        !a.url.includes('..') &&
        ['image', 'video', 'audio'].includes(a.type) &&
        typeof a.name === 'string' &&
        typeof a.size === 'number'
    )
    .map((a) => ({
      url: a.url,
      type: a.type,
      name: a.name.slice(0, 200),
      size: a.size,
      duration: typeof a.duration === 'number' && Number.isFinite(a.duration) ? a.duration : null,
    }));
};

/**
 * @desc    Upload media attachments (images, videos, audio)
 * @route   POST /api/notes/upload
 */
const uploadFiles = async (req, res, next) => {
  try {
    const files = req.files || [];
    if (files.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No files were uploaded',
        data: null,
      });
    }

    const uploadedUrls = files.map((f) => `/uploads/${f.filename}`);
    const result = [];

    for (const file of files) {
      const category = classifyFile(file.mimetype, file.originalname);
      const maxBytes = SIZE_LIMITS[category];
      if (!category || file.size > maxBytes) {
        deleteFilesByUrls(uploadedUrls);
        const maxMb = Math.round(maxBytes / (1024 * 1024));
        return res.status(400).json({
          success: false,
          message: `"${file.originalname}" exceeds the ${maxMb} MB limit for ${category || 'this'} files`,
          data: null,
        });
      }

      result.push({
        url: `/uploads/${file.filename}`,
        type: category,
        name: file.originalname,
        size: file.size,
        duration: null,
      });
    }

    return res.status(201).json({
      success: true,
      message: 'Files uploaded successfully',
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Delete an uploaded file (when removed before saving)
 * @route   DELETE /api/notes/upload/:filename
 */
const deleteUploadedFile = async (req, res, next) => {
  try {
    const { filename } = req.params;
    if (!filename || filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
      return res.status(400).json({
        success: false,
        message: 'Invalid filename',
        data: null,
      });
    }

    deleteFilesByUrls([`/uploads/${filename}`]);
    return res.status(200).json({
      success: true,
      message: 'File deleted',
      data: null,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Create a new note
 * @route   POST /api/notes
 */
const createNote = async (req, res, next) => {
  try {
    const { title, content, reminderAt, attachments } = req.body;

    // Validate required fields
    const validationError = validateNoteInput(title, content);
    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError,
        data: null,
      });
    }

    let parsedReminder = null;
    if (reminderAt) {
      parsedReminder = new Date(reminderAt);
      if (Number.isNaN(parsedReminder.getTime())) {
        return res.status(400).json({
          success: false,
          message: 'Invalid reminderAt date format',
          data: null,
        });
      }
    }

    const note = await Note.create({
      title: title.trim(),
      content: content.trim(),
      reminderAt: parsedReminder,
      attachments: sanitizeAttachments(attachments),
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
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10));
    const search = (req.query.search || '').trim();

    const filter = {};
    if (search) {
      const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { title: { $regex: escapedSearch, $options: 'i' } },
        { content: { $regex: escapedSearch, $options: 'i' } },
      ];
    }

    const skip = (page - 1) * limit;

    const [total, notes] = await Promise.all([
      Note.countDocuments(filter),
      Note.find(filter)
        .sort({ createdAt: -1 })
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
    const { title, content, reminderAt, attachments } = req.body;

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

    const existing = await Note.findById(id);
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Note not found',
        data: null,
      });
    }

    const updatePayload = {
      title: title.trim(),
      content: content.trim(),
    };

    if (reminderAt !== undefined) {
      if (reminderAt === null || reminderAt === '') {
        updatePayload.reminderAt = null;
      } else {
        const parsedReminder = new Date(reminderAt);
        if (Number.isNaN(parsedReminder.getTime())) {
          return res.status(400).json({
            success: false,
            message: 'Invalid reminderAt date format',
            data: null,
          });
        }
        updatePayload.reminderAt = parsedReminder;
      }
    }

    if (attachments !== undefined) {
      const nextAttachments = sanitizeAttachments(attachments);
      const nextUrls = new Set(nextAttachments.map((a) => a.url));
      const removedUrls = (existing.attachments || [])
        .map((a) => a.url)
        .filter((url) => !nextUrls.has(url));
      if (removedUrls.length > 0) {
        deleteFilesByUrls(removedUrls);
      }
      updatePayload.attachments = nextAttachments;
    }

    const updatedNote = await Note.findByIdAndUpdate(
      id,
      updatePayload,
      { new: true, runValidators: true }
    );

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
 * @desc    Delete a note by ID (and remove its uploaded files)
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

    if (Array.isArray(deletedNote.attachments) && deletedNote.attachments.length > 0) {
      deleteFilesByUrls(deletedNote.attachments.map((a) => a.url));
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
  uploadFiles,
  deleteUploadedFile,
  createNote,
  getNotes,
  getNoteById,
  updateNote,
  deleteNote,
};
