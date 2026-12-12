const jwt = require('jsonwebtoken');
const { AppError } = require('./errorHandler');

function auth(req, res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return next(new AppError(401, 'UNAUTHORIZED', 'Please log in.'));
  try {
    const p = jwt.verify(token, process.env.JWT_SECRET);
    req.user = { id: p.id, role: p.role };
    next();
  } catch (e) {
    next(new AppError(401, 'UNAUTHORIZED', 'Your session has expired. Please log in again.'));
  }
}

const sign = (user) => jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '8h' });

module.exports = { auth, sign };
