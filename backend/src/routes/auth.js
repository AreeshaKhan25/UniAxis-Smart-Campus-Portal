const router = require('express').Router();
const bcrypt = require('bcryptjs');
const { query } = require('../db');
const { auth, sign } = require('../middleware/auth');
const { loginLimiter } = require('../middleware/rateLimit');
const { AppError, ah } = require('../middleware/errorHandler');

const publicUser = (u) => ({
  id: u.id, name: u.name, rollNumber: u.roll_number, email: u.email, role: u.role,
  semester: u.semester, department: u.department, program: u.program, feeDefaulter: u.fee_defaulter,
});

router.post('/login', loginLimiter, ah(async (req, res) => {
  const identifier = String((req.body && req.body.identifier) || '').trim().toLowerCase();
  const password = String((req.body && req.body.password) || '');
  if (!identifier || !password) throw new AppError(400, 'BAD_INPUT', 'Enter your roll number (or email) and password.');
  const { rows } = await query(
    `SELECT id, name, roll_number, email, role, semester, department, program, fee_defaulter, password_hash
       FROM users WHERE lower(roll_number) = $1 OR lower(email) = $1 LIMIT 1`, [identifier]);
  const u = rows[0];
  const ok = u ? await bcrypt.compare(password, u.password_hash) : false;
  if (!ok) throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid credentials');
  res.json({ token: sign(u), user: publicUser(u) });
}));

router.get('/me', auth, ah(async (req, res) => {
  const { rows } = await query(
    `SELECT id, name, roll_number, email, role, semester, department, program, fee_defaulter
       FROM users WHERE id = $1`, [req.user.id]);
  if (!rows[0]) throw new AppError(401, 'UNAUTHORIZED', 'Please log in.');
  res.json({ user: publicUser(rows[0]) });
}));

module.exports = router;
