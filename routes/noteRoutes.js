const express = require('express');
const {
  createNote,
  getNotes,
  getNoteById,
  updateNote,
  deleteNote,
} = require('../controllers/noteController');

const router = express.Router();

// Routes for /api/notes
router.route('/').post(createNote).get(getNotes);

// Routes for /api/notes/:id
router.route('/:id').get(getNoteById).put(updateNote).delete(deleteNote);

module.exports = router;
