import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ShieldCheck,
  ShieldAlert,
  Clock,
  Ban,
  SearchX,
  Search,
  GraduationCap,
  ArrowLeft,
  Sun,
  Moon,
} from 'lucide-react';
import { api } from '../api/client';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import BrandLogo from '../components/BrandLogo';

const RESULT_META = {
  GENUINE_PAID: {
    badge: 'GENUINE & PAID',
    title: 'Authentic Paid Fee Challan',
    desc: 'This challan number and 8-character verification code match an official paid university record.',
    icon: ShieldCheck,
    cardCls:
      'border-emerald-300 dark:border-emerald-700/80 bg-emerald-50/70 dark:bg-emerald-950/35',
    badgeCls: 'bg-emerald-600 text-white',
    iconCls: 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300',
  },
  INVALID_CODE: {
    badge: 'INVALID CODE',
    title: 'Verification Code Mismatch',
    desc: 'A paid challan with this number exists, but the provided verification code is missing or incorrect. Treat paper receipt as unverified.',
    icon: ShieldAlert,
    cardCls: 'border-red-300 dark:border-red-800 bg-red-50/70 dark:bg-red-950/35',
    badgeCls: 'bg-red-600 text-white',
    iconCls: 'bg-red-100 dark:bg-red-900/50 text-red-700 dark:text-red-300',
  },
  UNPAID: {
    badge: 'UNPAID (GENERATED)',
    title: 'Challan Generated — Payment Pending',
    desc: 'This challan has been issued, but no payment has been recorded yet.',
    icon: Clock,
    cardCls: 'border-amber-300 dark:border-amber-700/80 bg-amber-50/60 dark:bg-amber-950/30',
    badgeCls: 'bg-amber-500 text-slate-950',
    iconCls: 'bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300',
  },
  REJECTED: {
    badge: 'REJECTED BY ADMIN',
    title: 'Disputed or Rejected Challan',
    desc: 'This fee challan was flagged and rejected by the Accounts Office. Do not accept for registration or exam entry.',
    icon: Ban,
    cardCls: 'border-red-300 dark:border-red-800 bg-red-50/70 dark:bg-red-950/35',
    badgeCls: 'bg-red-600 text-white',
    iconCls: 'bg-red-100 dark:bg-red-900/50 text-red-700 dark:text-red-300',
  },
  NOT_FOUND: {
    badge: 'NOT FOUND',
    title: 'No Matching Challan Record',
    desc: 'No challan exists with this number in university records.',
    icon: SearchX,
    cardCls: 'border-slate-300 dark:border-slate-700 bg-slate-100/70 dark:bg-slate-900/60',
    badgeCls: 'bg-slate-700 text-white',
    iconCls: 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300',
  },
};

export default function VerifyChallan() {
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const [challanNumber, setChallanNumber] = useState(searchParams.get('challan') || '');
  const [code, setCode] = useState(searchParams.get('code') || '');
  const [loading, setLoading] = useState(false);
  const [verification, setVerification] = useState(null);
  const [error, setError] = useState('');
  const { theme, toggleTheme } = useTheme();

  const backDest = user
    ? user.role === 'admin'
      ? '/admin'
      : user.role === 'teacher'
      ? '/teacher'
      : '/student'
    : '/login';

  const runVerify = async (chNum, vCode) => {
    const cleanNum = (chNum ?? challanNumber).trim();
    const cleanCode = (vCode ?? code).trim();
    if (!cleanNum) {
      setError('Please enter a challan number to verify.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = await api.get(
        `/api/fees/verify/${encodeURIComponent(cleanNum)}?code=${encodeURIComponent(cleanCode)}`
      );
      setVerification(res);
    } catch (err) {
      setError(err.message || 'Unable to verify challan right now.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const prefill = searchParams.get('challan');
    if (prefill) {
      runVerify(prefill, searchParams.get('code') || '');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const meta = verification ? RESULT_META[verification.result] || RESULT_META.NOT_FOUND : null;
  const ResultIcon = meta ? meta.icon : ShieldCheck;

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col">
      {/* Institutional Header */}
      <header className="min-h-16 py-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 sm:px-8 flex flex-wrap items-center justify-between gap-2">
        <Link to="/" className="group">
          <BrandLogo
            size="sm"
            subtitle="Abbottabad Campus · Public Fee Verification"
          />
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            className="p-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            title="Toggle Dark / Light Mode"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <Link
            to={backDest}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#6F3BBD] hover:bg-[#5C2FA2] text-white text-xs font-semibold hover:-translate-y-0.5 transition-all"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{user ? 'Back to Portal' : 'Sign In'}</span>
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-8 sm:py-12 animate-page-in">
        <div className="text-center mb-7">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EEF8EB] dark:bg-emerald-950/50 text-[#4C8F36] dark:text-[#8ECE7E] text-xs font-bold uppercase tracking-wider mb-2.5">
            <ShieldCheck className="w-3.5 h-3.5" />
            Official Receipt Verification
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold mb-1.5">Verify Fee Challan</h1>
          <p className="text-sm text-[var(--text-secondary)] max-w-lg mx-auto">
            Enter a challan number and its 8-character receipt code to check payment authenticity.
          </p>
        </div>

        {/* Verification Input Card */}
        <div className="portal-card p-5 sm:p-7 mb-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runVerify();
            }}
            className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-end"
          >
            <div className="sm:col-span-5">
              <label className="block text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)] mb-1.5">
                Challan Number
              </label>
              <input
                type="text"
                required
                value={challanNumber}
                onChange={(e) => setChallanNumber(e.target.value)}
                placeholder="Enter Challan Number"
                className="w-full h-11 px-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm font-mono-num uppercase focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="sm:col-span-4">
              <label className="block text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)] mb-1.5">
                Verification Code
              </label>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="8-character code"
                className="w-full h-11 px-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm font-mono-num uppercase focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="sm:col-span-3">
              <button
                type="submit"
                disabled={loading}
                className="w-full h-11 rounded-full bg-[#5BA642] hover:bg-[#4C8F36] disabled:opacity-60 text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer shadow-sm hover:-translate-y-0.5 transition-all"
              >
                {loading ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <Search className="w-4 h-4" />
                    <span>Verify Challan</span>
                  </>
                )}
              </button>
            </div>
          </form>

          {error && <p className="mt-3 text-xs text-red-600 dark:text-red-400">{error}</p>}
        </div>

        {/* Result Card */}
        {verification && meta && (
          <div className={`rounded-2xl border p-5 sm:p-7 transition-all ${meta.cardCls}`}>
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-black/10 dark:border-white/10">
              <div className="flex items-start gap-4">
                <div
                  className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${meta.iconCls}`}
                >
                  <ResultIcon className="w-6 h-6" />
                </div>
                <div>
                  <span
                    className={`inline-block text-[11px] font-bold tracking-wider uppercase px-2.5 py-0.5 rounded-full mb-1.5 ${meta.badgeCls}`}
                  >
                    {meta.badge}
                  </span>
                  <h2 className="text-lg font-bold">{meta.title}</h2>
                  <p className="text-sm text-[var(--text-secondary)] mt-0.5">{meta.desc}</p>
                </div>
              </div>

              {verification.amount !== undefined && (
                <div className="sm:text-right shrink-0">
                  <span className="text-xs uppercase tracking-wider text-[var(--text-secondary)] block">
                    Challan Amount
                  </span>
                  <strong className="text-2xl font-bold font-mono-num">
                    PKR {Number(verification.amount).toLocaleString()}
                  </strong>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-5 text-sm">
              <div>
                <span className="text-xs text-[var(--text-secondary)] block">Challan Number</span>
                <strong className="font-mono-num text-xs sm:text-sm">
                  {verification.challanNumber}
                </strong>
              </div>
              <div>
                <span className="text-xs text-[var(--text-secondary)] block">Term</span>
                <strong>{verification.term || '—'}</strong>
              </div>
              <div>
                <span className="text-xs text-[var(--text-secondary)] block">
                  Paid Timestamp (PKT)
                </span>
                <strong className="font-mono-num text-xs sm:text-sm">
                  {verification.paidAt
                    ? new Date(verification.paidAt).toLocaleString('en-PK', {
                        timeZone: 'Asia/Karachi',
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })
                    : '—'}
                </strong>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
