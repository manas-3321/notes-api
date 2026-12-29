const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const connectDB = require('./config/db');
const noteRoutes = require('./routes/noteRoutes');
const askRoutes = require('./routes/askRoutes');
const { notFound, errorHandler } = require('./middleware/errorHandler');

// Load environment variables from .env
dotenv.config();

const app = express();

// Built-in and third-party middleware
app.use(cors()); // Enable Cross-Origin Resource Sharing
app.use(express.json()); // Parse incoming JSON request bodies
const frontendDistPath = path.join(__dirname, '..', 'frontend', 'dist');
const staticFrontendPath = fs.existsSync(frontendDistPath)
  ? frontendDistPath
  : path.join(__dirname, 'public');
app.use(express.static(staticFrontendPath)); // Serve React build (or fallback public/)
app.use('/uploads', express.static(path.join(__dirname, 'uploads'))); // Serve uploaded media files

// API health check route
app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Notes App API is running',
    data: null,
  });
});

// Mount Notes API routes
app.use('/api/notes', noteRoutes);
app.use('/api/ask', askRoutes);

// 404 and global error-handling middleware (must be registered after routes)
app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

// Connect to MongoDB first, then start the HTTP server
const startServer = async () => {
  await connectDB();
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
};

startServer();
