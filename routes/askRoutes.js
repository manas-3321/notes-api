const express = require('express');
const { askNotes } = require('../controllers/askController');

const router = express.Router();

// POST /api/ask
router.post('/', askNotes);

module.exports = router;
