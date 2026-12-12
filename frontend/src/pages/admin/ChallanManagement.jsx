import { useEffect, useState } from 'react';
import {
  Search,
  Ban,
  Download,
  ChevronLeft,
  ChevronRight,
  X,
  AlertTriangle,
} from 'lucide-react';
import { api, downloadBackendCsv } from '../../api/client';
import { useToast } from '../../context/ToastContext';

export default function ChallanManagement() {
  const { toast } = useToast();
  const [data, setData] = useState(null);
  const [summary, setSummary] = useState(null);
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejecting, setRejecting] = useState(false);
  const [exporting, setExporting] = useState(false);

  const statusParam = status === 'all' ? '' : status;

  const loadChallans = async () => {
    setLoading(true);
    try {
      const [chRes, stRes] = await Promise.all([
        api.get(
          `/api/admin/challans?status=${encodeURIComponent(statusParam)}&search=${encodeURIComponent(search)}&page=${page}&limit=12`
        ),
        api.get('/api/admin/stats'),
      ]);
      setData(chRes);
      if (stRes?.challans) {
        const paid = stRes.challans.paid || 0;
        const generated = stRes.challans.unpaid ?? stRes.challans.generated ?? 0;
        const rejected = stRes.challans.rejected || 0;
        setSummary({
          total: paid + generated + rejected,
          paid,
          generated,
          rejected,
        });
      }
    } catch (err) {
      toast.error(err.message || 'Failed to load challans', { onRetry: loadChallans });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadChallans();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, page]);

  const confirmReject = async () => {
    if (!rejectTarget || rejecting) return;
    setRejecting(true);
    try {
      await api.patch(`/api/admin/challans/${rejectTarget.id}/reject`, {});
      toast.success(`Challan ${rejectTarget.challanNumber} marked as rejected.`);
      setRejectTarget(null);
      loadChallans();
    } catch (err) {
      toast.error(err.message || 'Reject failed');
    } finally {
      setRejecting(false);
    }
  };

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      await downloadBackendCsv(
        `/api/admin/challans.csv?status=${encodeURIComponent(statusParam)}&search=${encodeURIComponent(search)}`,
        `challans_${status}.csv`
      );
      toast.success('Challans CSV downloaded.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setExporting(false);
    }
  };

  const rows = data?.items || data?.challans || [];
  const totalPages =
    data?.totalPages || Math.max(1, Math.ceil((data?.total || 0) / (data?.limit || 12)));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold">Challan Management</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Audit student fee challans, filter by status, and reject disputed or fraudulent receipts.
          </p>
        </div>

        <button
          type="button"
          disabled={exporting}
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-semibold hover:border-indigo-400 disabled:opacity-60 cursor-pointer self-start"
        >
          <Download className="w-4 h-4" />
          <span>{exporting ? 'Exporting...' : 'Export CSV'}</span>
        </button>
      </div>

      {/* Summary KPIs */}
      {summary && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="portal-card p-4">
            <span className="text-xs text-[var(--text-secondary)] block">Total Challans</span>
            <strong className="text-2xl font-bold font-mono-num mt-0.5 block">
              {summary.total}
            </strong>
          </div>
          <div className="portal-card p-4">
            <span className="text-xs text-[var(--text-secondary)] block">Paid &amp; Verified</span>
            <strong className="text-2xl font-bold font-mono-num text-emerald-600 dark:text-emerald-400 mt-0.5 block">
              {summary.paid}
            </strong>
          </div>
          <div className="portal-card p-4">
            <span className="text-xs text-[var(--text-secondary)] block">Generated (Unpaid)</span>
            <strong className="text-2xl font-bold font-mono-num text-amber-600 dark:text-amber-400 mt-0.5 block">
              {summary.generated}
            </strong>
          </div>
          <div className="portal-card p-4">
            <span className="text-xs text-[var(--text-secondary)] block">Rejected / Disputed</span>
            <strong className="text-2xl font-bold font-mono-num text-red-600 dark:text-red-400 mt-0.5 block">
              {summary.rejected}
            </strong>
          </div>
        </div>
      )}

      {/* Filter Pills + Search */}
      <div className="portal-card p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:pb-0">
          {[
            { id: 'all', label: 'All' },
            { id: 'paid', label: 'Paid' },
            { id: 'generated', label: 'Generated (Unpaid)' },
            { id: 'rejected', label: 'Rejected' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setStatus(t.id);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                status === t.id
                  ? 'bg-indigo-600 text-white'
                  : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            loadChallans();
          }}
          className="flex gap-2 sm:w-80"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Challan #, Roll #, or Name..."
              className="w-full h-9 pl-9 pr-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs font-mono-num focus:outline-none focus:border-indigo-500"
            />
          </div>
          <button
            type="submit"
            className="px-3.5 h-9 rounded-lg bg-indigo-600 text-white text-xs font-semibold cursor-pointer shrink-0"
          >
            Search
          </button>
        </form>
      </div>

      {/* Table */}
      <div className="portal-card overflow-hidden">
        {loading || !data ? (
          <div className="h-64 animate-pulse bg-[var(--bg-subtle)]" />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[var(--bg-subtle)]/50 border-b border-[var(--border-subtle)] text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                    <th className="py-3.5 px-4">Challan Number</th>
                    <th className="py-3.5 px-4">Student &amp; Roll No.</th>
                    <th className="py-3.5 px-4">Amount</th>
                    <th className="py-3.5 px-4">Due Date</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4">Paid Date</th>
                    <th className="py-3.5 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] text-xs sm:text-sm">
                  {rows.map((ch) => {
                    const studentName = ch.name || ch.studentName || '—';
                    return (
                      <tr key={ch.id} className="hover:bg-[var(--bg-subtle)]/30">
                        <td className="py-3.5 px-4 font-mono-num font-bold whitespace-nowrap">
                          {ch.challanNumber}
                        </td>
                        <td className="py-3.5 px-4 min-w-[150px]">
                          <div className="font-semibold">{studentName}</div>
                          <div className="font-mono-num text-xs text-[var(--text-secondary)]">
                            {ch.rollNumber}
                            {ch.semester ? ` · Sem ${ch.semester}` : ''}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-mono-num font-semibold whitespace-nowrap">
                          PKR {Number(ch.amount).toLocaleString()}
                        </td>
                        <td className="py-3.5 px-4 font-mono-num text-xs whitespace-nowrap">
                          {ch.dueDate || '—'}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full uppercase ${
                              ch.status === 'paid'
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : ch.status === 'rejected'
                                ? 'bg-red-500/15 text-red-600 dark:text-red-400'
                                : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                            }`}
                          >
                            {ch.status === 'generated' ? 'unpaid' : ch.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-mono-num text-xs text-[var(--text-secondary)] whitespace-nowrap">
                          {ch.paidAt
                            ? new Date(ch.paidAt).toLocaleDateString('en-PK', {
                                timeZone: 'Asia/Karachi',
                              })
                            : '—'}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          {ch.status === 'rejected' ? (
                            <span className="text-xs text-[var(--text-muted)]">Rejected</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setRejectTarget(ch)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-800/70 bg-red-50 dark:bg-red-950/40 hover:bg-red-100 text-red-600 dark:text-red-400 text-xs font-semibold cursor-pointer"
                            >
                              <Ban className="w-3 h-3" />
                              <span>Reject</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="px-4 py-3 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs text-[var(--text-secondary)]">
              <span>
                Page {data.page} of {totalPages} ({data.total} matching challans)
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="p-1.5 rounded-lg border border-[var(--border-subtle)] disabled:opacity-40 cursor-pointer"
                  aria-label="Previous page"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="p-1.5 rounded-lg border border-[var(--border-subtle)] disabled:opacity-40 cursor-pointer"
                  aria-label="Next page"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Reject Confirm Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="portal-card max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 text-red-600">
                <AlertTriangle className="w-5 h-5" />
                <h3 className="text-lg font-bold">Reject Challan?</h3>
              </div>
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="p-1 text-[var(--text-secondary)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-[var(--text-secondary)] mb-5">
              Mark challan{' '}
              <strong className="font-mono-num text-[var(--text-primary)]">
                {rejectTarget.challanNumber}
              </strong>{' '}
              ({rejectTarget.name || rejectTarget.studentName} · {rejectTarget.rollNumber}) as{' '}
              <strong>rejected</strong>? This immediately blocks registration and invalidates public verification.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="px-4 py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={rejecting}
                onClick={confirmReject}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
              >
                {rejecting ? 'Rejecting...' : 'Confirm Reject'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
