/**
 * 404 handler for unknown routes.
 * Runs when no route in the app matches the incoming request.
 */
const notFound = (req, res, next) => {
  const error = new Error(`Route not found: ${req.originalUrl}`);
  error.statusCode = 404;
  next(error);
};

/**
 * Global error-handling middleware.
 * Catches errors passed via next(error) and returns a consistent JSON response.
 */
const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal Server Error';

  // Handle invalid MongoDB ObjectId errors
  if (err.name === 'CastError') {
    statusCode = 400;
    message = 'Invalid note ID format';
  }

  // Handle Mongoose schema validation errors
  if (err.name === 'ValidationError') {
    statusCode = 400;
    const messages = Object.values(err.errors).map((val) => val.message);
    message = messages.join(', ');
  }

  // Handle Multer upload errors
  if (err.name === 'MulterError') {
    statusCode = 400;
    if (err.code === 'LIMIT_FILE_SIZE') {
      message = 'File is too large (max 5 MB images, 20 MB audio, 50 MB videos)';
    } else if (err.code === 'LIMIT_FILE_COUNT') {
      message = 'Too many files uploaded at once (max 10)';
    } else {
      message = err.message;
    }
  }

  // Handle malformed JSON or oversized JSON body
  if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Invalid JSON format in request body';
  } else if (err.type === 'entity.too.large') {
    statusCode = 413;
    message = 'Request body is too large (max 100 KB)';
  }

  res.status(statusCode).json({
    success: false,
    message,
    data: null,
  });
};

module.exports = { notFound, errorHandler };
