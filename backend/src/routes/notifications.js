const router = require('express').Router();
const { query } = require('../db');
const { auth } = require('../middleware/auth');
const { requireRole } = require('../middleware/requireRole');
const { AppError, ah } = require('../middleware/errorHandler');

router.use(auth, requireRole('student'));

router.get('/my', ah(async (req, res) => {
  const { rows } = await query(
    `SELECT id, message, is_read, created_at FROM notifications WHERE student_id = $1 ORDER BY created_at DESC LIMIT 50`,
    [req.user.id]);
  res.json({
    notifications: rows.map((n) => ({ id: n.id, message: n.message, isRead: n.is_read, createdAt: n.created_at })),
    unread: rows.filter((n) => !n.is_read).length,
  });
}));

router.patch('/:id/read', ah(async (req, res) => {
  const { rowCount } = await query(
    'UPDATE notifications SET is_read = true WHERE id = $1 AND student_id = $2', [parseInt(req.params.id, 10) || 0, req.user.id]);
  if (!rowCount) throw new AppError(404, 'NOT_FOUND', 'Notification not found.');
  res.json({ ok: true });
}));

module.exports = router;
