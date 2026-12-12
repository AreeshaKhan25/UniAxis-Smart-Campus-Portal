const router = require('express').Router();
const { query } = require('../db');
const { auth } = require('../middleware/auth');
const { requireRole } = require('../middleware/requireRole');
const { verifyLimiter } = require('../middleware/rateLimit');
const { AppError, ah } = require('../middleware/errorHandler');
const { verificationCode } = require('../lib/codes');

const CURRENT_TERM = 'Spring 2027';

const shape = (c) => ({
  id: c.id, challanNumber: c.challan_number, term: c.term, amount: c.amount, dueDate: c.due_date,
  status: c.status, paidAt: c.paid_at, verificationCode: c.status === 'paid' ? c.verification_code : null,
});

// Public: verify a challan by number + code. Never returns the code itself.
router.get('/verify/:challanNumber', verifyLimiter, ah(async (req, res) => {
  const num = String(req.params.challanNumber || '').trim().toUpperCase();
  const code = String(req.query.code || '').trim().toUpperCase();
  const { rows } = await query(
    `SELECT challan_number, term, amount, status, paid_at, verification_code FROM challans WHERE challan_number = $1`, [num]);
  const c = rows[0];
  if (!c) return res.json({ result: 'NOT_FOUND', challanNumber: num });
  let result;
  if (c.status === 'rejected') result = 'REJECTED';
  else if (c.status === 'generated') result = 'UNPAID';
  else result = code && c.verification_code && code === c.verification_code.toUpperCase() ? 'GENUINE_PAID' : 'INVALID_CODE';
  res.json({
    result, challanNumber: c.challan_number, term: c.term, amount: c.amount,
    ...(result === 'GENUINE_PAID' ? { paidAt: c.paid_at } : {}),
  });
}));

router.use(auth, requireRole('student'));

router.get('/my-challan', ah(async (req, res) => {
  const { rows } = await query(
    `SELECT id, challan_number, term, amount, due_date, status, paid_at, verification_code
       FROM challans WHERE student_id = $1 ORDER BY (term = $2) DESC, created_at DESC LIMIT 1`, [req.user.id, CURRENT_TERM]);
  if (!rows[0]) throw new AppError(404, 'NOT_FOUND', 'No fee challan found for you.');
  res.json({ challan: shape(rows[0]) });
}));

// Simulated payment: atomic + idempotent (conditional UPDATE on status='generated')
router.post('/pay/:challanId', ah(async (req, res) => {
  const id = parseInt(req.params.challanId, 10);
  if (!id) throw new AppError(404, 'NOT_FOUND', 'Challan not found.');
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const { rows } = await query(
        `UPDATE challans SET status = 'paid', paid_at = now(), verification_code = $3
          WHERE id = $1 AND student_id = $2 AND status = 'generated'
          RETURNING id, challan_number, term, amount, due_date, status, paid_at, verification_code`,
        [id, req.user.id, verificationCode()]);
      if (rows[0]) return res.json({ challan: shape(rows[0]), alreadyPaid: false });
      break;
    } catch (e) {
      if (e.code === '23505') continue; // code collision: retry with a new code
      throw e;
    }
  }
  const { rows } = await query(
    `SELECT id, challan_number, term, amount, due_date, status, paid_at, verification_code
       FROM challans WHERE id = $1 AND student_id = $2`, [id, req.user.id]);
  const c = rows[0];
  if (!c) throw new AppError(404, 'NOT_FOUND', 'Challan not found.');
  if (c.status === 'paid') return res.json({ challan: shape(c), alreadyPaid: true });
  if (c.status === 'rejected') throw new AppError(409, 'CHALLAN_REJECTED', 'This challan was rejected by the administration.');
  throw new AppError(409, 'PAYMENT_FAILED', 'Payment could not be completed. Please try again.');
}));

module.exports = router;
