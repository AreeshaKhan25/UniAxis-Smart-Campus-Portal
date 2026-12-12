const { rateLimit } = require('express-rate-limit');

const handler = (message) => (req, res) =>
  res.status(429).json({ error: { code: 'RATE_LIMITED', message } });

// 10 login attempts / minute per IP + identifier
const loginLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => `${req.ip}|${String((req.body && req.body.identifier) || '').toLowerCase()}`,
  handler: handler('Too many login attempts. Please wait a minute and try again.'),
  validate: { keyGeneratorIpFallback: false },
});

// 20 registration actions / minute per user id (not IP, so many users behind one NAT are fine)
const registrationLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => `u${req.user ? req.user.id : req.ip}`,
  handler: handler('Too many registration requests. Please slow down and try again in a minute.'),
  validate: { keyGeneratorIpFallback: false },
});

// 30 verify lookups / minute per IP (stops brute-forcing verification codes)
const verifyLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  handler: handler('Too many verification attempts. Please wait a minute and try again.'),
});

module.exports = { loginLimiter, registrationLimiter, verifyLimiter };
