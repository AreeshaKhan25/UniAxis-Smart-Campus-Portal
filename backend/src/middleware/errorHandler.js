class AppError extends Error {
  constructor(status, code, message, extra) {
    super(message);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

const notFound = (req, res) =>
  res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Route not found' } });

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err instanceof AppError) {
    return res.status(err.status).json({ error: { code: err.code, message: err.message, ...(err.extra || {}) } });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: { code: 'BAD_JSON', message: 'Malformed JSON body' } });
  }
  // Postgres constraint errors
  if (err.code === '23505') {
    return res.status(409).json({ error: { code: 'DUPLICATE', message: 'This record already exists.' } });
  }
  if (err.code === '23514') {
    return res.status(422).json({ error: { code: 'CONSTRAINT', message: 'The change violates a data rule (for example seats below enrolled count).' } });
  }
  if (err.code === '22P02' || err.code === '22007' || err.code === '22008') {
    return res.status(400).json({ error: { code: 'BAD_INPUT', message: 'Invalid input value.' } });
  }
  console.error(err);
  res.status(500).json({
    error: {
      code: 'SERVER_ERROR',
      message: 'Something went wrong. Please try again.',
      ...(process.env.NODE_ENV !== 'production' ? { detail: err.message } : {}),
    },
  });
}

// wrap async handlers
const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

module.exports = { AppError, errorHandler, notFound, ah };
