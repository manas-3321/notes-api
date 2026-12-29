const express = require('express');
const {
  uploadFiles,
  deleteUploadedFile,
  createNote,
  getNotes,
  getNoteById,
  updateNote,
  deleteNote,
} = require('../controllers/noteController');
const { upload } = require('../middleware/upload');

const router = express.Router();

// Upload & delete media files
router.post('/upload', upload.array('files', 10), uploadFiles);
router.delete('/upload/:filename', deleteUploadedFile);

// Routes for /api/notes
router.route('/').post(createNote).get(getNotes);

// Routes for /api/notes/:id
router.route('/:id').get(getNoteById).put(updateNote).delete(deleteNote);

module.exports = router;
