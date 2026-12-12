import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Receipt,
  ShieldCheck,
  Printer,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  CreditCard,
  X,
} from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

export default function StudentFees() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [challan, setChallan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [paying, setPaying] = useState(false);

  const fetchChallan = async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/fees/my-challan');
      setChallan(res.challan || res);
    } catch (err) {
      toast.error(err.message || 'Unable to load challan', { onRetry: fetchChallan });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchChallan();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSimulatedPay = async () => {
    if (!challan || paying) return;
    setPaying(true);
    try {
      const res = await api.post(`/api/fees/pay/${challan.id}`, {});
      setChallan((prev) => ({
        ...prev,
        ...(res.challan || {}),
      }));
      setConfirmOpen(false);
      if (res.alreadyPaid) {
        toast.info('This challan was already marked as paid (no duplicate charge).');
      } else {
        toast.success(
          `Payment confirmed! Verification Code: ${res.challan.verificationCode}`
        );
      }
    } catch (err) {
      toast.error(err.message || 'Payment failed');
    } finally {
      setPaying(false);
    }
  };

  if (loading || !challan) {
    return <div className="h-72 rounded-2xl bg-[var(--bg-subtle)] animate-pulse" />;
  }

  const isPaid = challan.status === 'paid';
  const isRejected = challan.status === 'rejected';

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Fee &amp; Challan</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Current semester tuition challan, idempotent simulated payment, and verification receipt.
          </p>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="no-print inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-semibold hover:border-indigo-400 cursor-pointer self-start"
        >
          <Printer className="w-4 h-4" />
          <span>Print Challan Receipt</span>
        </button>
      </div>

      {user?.feeDefaulter && (
        <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-900 dark:text-red-200 flex items-start gap-3 text-sm">
          <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div>
            <strong className="font-semibold block">Account Flagged: Fee Defaulter</strong>
            <span>
              Your student record carries an unresolved prior-term defaulter hold. Even after paying current dues, contact the Accounts Office to clear your registration hold.
            </span>
          </div>
        </div>
      )}

      {/* Official Challan Voucher Card */}
      <div className="portal-card print-full p-5 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-indigo-600/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <Receipt className="w-5 h-5" />
            </div>
            <div>
              <span className="text-xs uppercase tracking-wider text-[var(--text-secondary)] font-semibold">
                {challan.term} Tuition Challan
              </span>
              <h2 className="text-lg sm:text-xl font-bold font-mono-num">{challan.challanNumber}</h2>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold uppercase self-start sm:self-auto ${
              isPaid
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                : isRejected
                ? 'bg-red-500/15 text-red-700 dark:text-red-300'
                : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
            }`}
          >
            {isPaid ? (
              <CheckCircle2 className="w-4 h-4" />
            ) : (
              <AlertTriangle className="w-4 h-4" />
            )}
            {challan.status === 'generated' ? 'Generated (Unpaid)' : challan.status}
          </span>
        </div>

        {/* 4-Metric Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 py-6 border-b border-[var(--border-subtle)]">
          <div className="p-4 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
            <span className="text-xs text-[var(--text-secondary)] block mb-1">Student</span>
            <strong className="text-sm block truncate">{user.name}</strong>
            <span className="text-xs font-mono-num text-[var(--text-secondary)]">
              {user.rollNumber}
            </span>
          </div>

          <div className="p-4 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
            <span className="text-xs text-[var(--text-secondary)] block mb-1">Total Payable</span>
            <strong className="text-xl font-bold font-mono-num text-indigo-600 dark:text-indigo-400">
              PKR {Number(challan.amount).toLocaleString()}
            </strong>
          </div>

          <div className="p-4 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
            <span className="text-xs text-[var(--text-secondary)] block mb-1">Due Date</span>
            <strong className="text-sm font-mono-num">{challan.dueDate}</strong>
            <span className="block text-[11px] text-[var(--text-muted)] mt-0.5">
              {isPaid && challan.paidAt
                ? `Paid ${new Date(challan.paidAt).toLocaleDateString('en-PK', {
                    timeZone: 'Asia/Karachi',
                  })}`
                : 'Standard deadline'}
            </span>
          </div>

          <div className="p-4 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
            <span className="text-xs text-[var(--text-secondary)] block mb-1">
              Verification Code
            </span>
            {isPaid && challan.verificationCode ? (
              <>
                <strong className="text-lg font-bold font-mono-num text-emerald-600 dark:text-emerald-400 tracking-wider">
                  {challan.verificationCode}
                </strong>
                <span className="block text-[11px] text-[var(--text-secondary)] mt-0.5">
                  Use this code to verify your challan
                </span>
              </>
            ) : (
              <span className="text-xs text-[var(--text-muted)]">
                Generated automatically upon payment
              </span>
            )}
          </div>
        </div>

        {/* Actions Footer */}
        <div className="no-print pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          {isPaid ? (
            <div className="flex items-center gap-2.5 text-xs text-emerald-700 dark:text-emerald-300 font-medium">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>
                Use this code to verify your challan: <strong className="font-mono-num">{challan.verificationCode}</strong>
              </span>
            </div>
          ) : isRejected ? (
            <div className="text-xs text-red-600 dark:text-red-400 font-medium">
              This challan was rejected by the administration and cannot be paid online. Contact Accounts Office.
            </div>
          ) : (
            <div className="text-xs text-[var(--text-secondary)]">
              Simulated payment marks your challan paid atomically and unlocks course registration &amp; exams.
            </div>
          )}

          <div className="flex items-center gap-3 shrink-0">
            {isPaid ? (
              <Link
                to={`/verify-challan?challan=${encodeURIComponent(
                  challan.challanNumber
                )}&code=${encodeURIComponent(challan.verificationCode || '')}`}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors"
              >
                <span>Verify Challan</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            ) : (
              <button
                type="button"
                disabled={isRejected || paying}
                onClick={() => setConfirmOpen(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-semibold cursor-pointer transition-colors"
              >
                <CreditCard className="w-4 h-4" />
                <span>Pay Fee Challan</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Simulated Payment Confirmation Modal */}
      {confirmOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="portal-card max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-lg font-bold">Simulated Payment</h3>
              <button
                type="button"
                disabled={paying}
                onClick={() => setConfirmOpen(false)}
                className="p-1 text-[var(--text-secondary)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-[var(--text-secondary)] mb-4">
              This simulates a verified fee payment without an external payment gateway (no real money is charged). Duplicate clicks are safely handled by atomic SQL checks.
            </p>
            <div className="p-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs space-y-1.5 mb-5">
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">Challan Number:</span>
                <strong className="font-mono-num">{challan.challanNumber}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">Amount:</span>
                <strong className="font-mono-num">
                  PKR {Number(challan.amount).toLocaleString()}
                </strong>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={paying}
                onClick={() => setConfirmOpen(false)}
                className="px-4 py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={paying}
                onClick={handleSimulatedPay}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
              >
                {paying ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Processing...</span>
                  </>
                ) : (
                  <span>Confirm Simulated Payment</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
