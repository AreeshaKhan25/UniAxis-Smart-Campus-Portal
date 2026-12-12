const { AppError } = require('./errorHandler');

const requireRole = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return next(new AppError(403, 'FORBIDDEN', 'Access denied: you do not have permission for this resource.'));
  }
  next();
};

module.exports = { requireRole };
