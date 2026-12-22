const mongoose = require('mongoose');

// Define the structure (schema) of a Note document in MongoDB
const noteSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true, // Removes leading and trailing spaces
      maxlength: [100, 'Title cannot exceed 100 characters'],
    },
    content: {
      type: String,
      required: [true, 'Content is required'],
      trim: true,
    },
  },
  {
    // Automatically adds `createdAt` and `updatedAt` fields
    timestamps: true,
  }
);

// Create and export the Note model (maps to the "notes" collection in MongoDB)
const Note = mongoose.model('Note', noteSchema);

module.exports = Note;
