import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  User,
  Lock,
  Eye,
  EyeOff,
  FileCheck2,
  AlertCircle,
  Sun,
  Moon,
  Shield,
  GraduationCap,
  ArrowRight,
  MapPin,
  ChevronDown,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import BrandLogo from '../components/BrandLogo';

const DEMO_ACCOUNTS = {
  student: [
    { id: 'FA24-BCS-001', pass: 'Student@123', label: 'Ayesha Malik', tag: 'Sem 6 · Paid' },
    { id: 'FA24-BCS-003', pass: 'Student@123', label: 'Sana Iqbal', tag: 'Sem 6 · Unpaid' },
    { id: 'FA24-BAI-002', pass: 'Student@123', label: 'Bilal Ahmed', tag: '17 / 18 Cr' },
    { id: 'FA25-BCS-001', pass: 'Student@123', label: 'Maryam Aslam', tag: 'Sem 4 · Closed' },
  ],
  staff: [
    { id: 'ADMIN-001', pass: 'Admin@123', label: 'Dr. Admin Officer', tag: 'Admin' },
    { id: 'TCH-001', pass: 'Teacher@123', label: 'Faculty Teacher', tag: 'Faculty' },
  ],
};

export default function Login({ defaultMode }) {
  const location = useLocation();
  const initialPortal =
    defaultMode || (location.pathname.includes('admin') ? 'staff' : 'student');

  const [portalMode, setPortalMode] = useState(initialPortal);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [shakeKey, setShakeKey] = useState(0);
  const [demoOpen, setDemoOpen] = useState(false);
  const [parallax, setParallax] = useState({ x: 0, y: 0, hovered: false });

  const { user, login } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { toast } = useToast();
  const navigate = useNavigate();

  if (user) {
    const dest =
      user.role === 'admin' ? '/admin' : user.role === 'teacher' ? '/teacher' : '/student';
    return <Navigate to={dest} replace />;
  }

  const switchPortalMode = (nextMode) => {
    setPortalMode(nextMode);
    setErrorMsg('');
    setIdentifier('');
    setPassword('');
    setDemoOpen(false);
  };

  const handlePhotoMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setParallax({ x: nx * -16, y: ny * -12, hovered: true });
  };

  const handleSubmit = async (e, overrideId, overridePass) => {
    if (e) e.preventDefault();
    const idVal = (overrideId ?? identifier).trim();
    const pwVal = overridePass ?? password;
    if (!idVal || !pwVal) {
      setErrorMsg(
        portalMode === 'staff'
          ? 'Enter your Staff ID or email and password.'
          : 'Enter your Roll Number or email and password.'
      );
      setShakeKey((k) => k + 1);
      return;
    }

    setErrorMsg('');
    setSubmitting(true);
    try {
      const loggedUser = await login(idVal, pwVal);
      if (portalMode === 'student' && loggedUser.role !== 'student') {
        setPortalMode('staff');
      }
      toast.success(`Welcome, ${loggedUser.name}`);
      if (loggedUser.role === 'admin') navigate('/admin');
      else if (loggedUser.role === 'teacher') navigate('/teacher');
      else navigate('/student');
    } catch (err) {
      setErrorMsg(err.message || 'Invalid credentials');
      setShakeKey((k) => k + 1);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] relative flex flex-col justify-center items-center p-4 sm:p-6 lg:p-10 overflow-hidden">
      {/* Subtle Ambient Glows */}
      <div
        className="fixed -top-28 -left-24 w-96 h-96 rounded-full bg-[#6F3BBD]/12 blur-3xl pointer-events-none"
        aria-hidden="true"
      />
      <div
        className="fixed -bottom-28 -right-24 w-96 h-96 rounded-full bg-[#5BA642]/12 blur-3xl pointer-events-none"
        aria-hidden="true"
      />

      {/* Minimal Top Bar */}
      <div className="relative z-20 w-full max-w-[1040px] flex items-center justify-between mb-3.5">
        <Link
          to="/"
          className="text-xs font-semibold text-[var(--text-secondary)] hover:text-[#6F3BBD] dark:hover:text-indigo-300 transition-all hover:-translate-x-0.5"
        >
          ← Home
        </Link>

        <div className="flex items-center gap-2">
          {/* Discreet Demo Selector (keeps form card completely uncluttered) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setDemoOpen((o) => !o)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[#6F3BBD] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <span>Demo Accounts</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </button>

            {demoOpen && (
              <div className="absolute right-0 mt-2 w-64 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-2xl p-2 z-50">
                {DEMO_ACCOUNTS[portalMode].map((acc) => (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => {
                      setDemoOpen(false);
                      setIdentifier(acc.id);
                      setPassword(acc.pass);
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl hover:bg-[var(--bg-subtle)] flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <div>
                      <div className="text-xs font-semibold text-[var(--text-primary)]">
                        {acc.label}
                      </div>
                      <div className="text-[11px] font-semibold tabular-nums text-[#6F3BBD] dark:text-indigo-300">
                        {acc.id}
                      </div>
                    </div>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                      {acc.tag}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            className="p-2 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[#6F3BBD] text-[var(--text-secondary)] hover:text-[#6F3BBD] cursor-pointer"
            title="Toggle Dark / Light Mode"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Clean Split-Screen Card */}
      <div className="animate-card-reveal relative z-10 w-full max-w-[1040px] min-h-[540px] rounded-3xl overflow-hidden bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-[0_22px_60px_-12px_rgba(34,29,51,0.14)] dark:shadow-[0_24px_64px_-12px_rgba(0,0,0,0.65)] grid grid-cols-1 lg:grid-cols-12">
        {/* Left Sign-In Form */}
        <div className="lg:col-span-5 p-7 sm:p-10 flex flex-col justify-between bg-[var(--bg-surface)]">
          <div className="space-y-5 animate-fade-up-1">
            <Link to="/" className="group inline-block">
              <BrandLogo size="md" subtitle="COMSATS Abbottabad" />
            </Link>

            <div className="grid grid-cols-2 p-1 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={() => switchPortalMode('student')}
                className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-full text-xs font-semibold cursor-pointer ${
                  portalMode === 'student'
                    ? 'bg-[#6F3BBD] text-white shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <GraduationCap className="w-3.5 h-3.5" />
                <span>Student</span>
              </button>
              <button
                type="button"
                onClick={() => switchPortalMode('staff')}
                className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-full text-xs font-semibold cursor-pointer ${
                  portalMode === 'staff'
                    ? 'bg-[#6F3BBD] text-white shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Shield className="w-3.5 h-3.5" />
                <span>Staff &amp; Admin</span>
              </button>
            </div>
          </div>

          <div className="my-6">
            <h1 className="text-2xl font-bold text-[var(--text-primary)] tracking-tight mb-5 animate-fade-up-2">
              {portalMode === 'staff' ? 'Staff Sign In' : 'Student Sign In'}
            </h1>

            {errorMsg && (
              <div
                key={shakeKey}
                role="alert"
                className="animate-shake mb-4 px-3.5 py-2.5 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800/70 text-red-700 dark:text-red-200 flex items-center gap-2 text-xs font-medium"
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4 animate-fade-up-3">
              <div>
                <label
                  htmlFor="identifier"
                  className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5"
                >
                  {portalMode === 'staff' ? 'Staff ID or Email' : 'Roll Number or Email'}
                </label>
                <div className="relative group">
                  <User className="w-4 h-4 text-[var(--text-muted)] group-focus-within:text-[#6F3BBD] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none transition-colors" />
                  <input
                    id="identifier"
                    type="text"
                    autoComplete="username"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder={portalMode === 'staff' ? 'ADMIN-001' : 'FA24-BCS-001'}
                    className="w-full h-11 pl-10 pr-4 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] hover:border-[#6F3BBD]/50 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] tabular-nums focus:outline-none focus:border-[#6F3BBD] focus:bg-[var(--bg-surface)] focus:ring-3 focus:ring-[#6F3BBD]/15 transition-all"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5"
                >
                  Password
                </label>
                <div className="relative group">
                  <Lock className="w-4 h-4 text-[var(--text-muted)] group-focus-within:text-[#6F3BBD] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none transition-colors" />
                  <input
                    id="password"
                    type={showPass ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full h-11 pl-10 pr-11 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] hover:border-[#6F3BBD]/50 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[#6F3BBD] focus:bg-[var(--bg-surface)] focus:ring-3 focus:ring-[#6F3BBD]/15 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((s) => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] p-1 cursor-pointer"
                    aria-label={showPass ? 'Hide password' : 'Show password'}
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between pt-0.5">
                <label className="inline-flex items-center gap-2 cursor-pointer text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded accent-[#5BA642] cursor-pointer"
                  />
                  <span>Keep me signed in</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="group w-full h-11 rounded-full bg-[#5BA642] hover:bg-[#4C8F36] disabled:opacity-60 text-white text-sm font-bold shadow-[0_8px_20px_-4px_rgba(91,166,66,0.48)] hover:shadow-[0_12px_26px_-4px_rgba(91,166,66,0.62)] hover:-translate-y-0.5 active:translate-y-0 cursor-pointer flex items-center justify-center gap-2 mt-2"
              >
                {submitting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Signing in...</span>
                  </>
                ) : (
                  <>
                    <span>Sign In</span>
                    <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                  </>
                )}
              </button>
            </form>
          </div>

          <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs animate-fade-up-4">
            <span className="text-[var(--text-muted)]">Spring 2027</span>
            <Link
              to="/verify-challan"
              className="inline-flex items-center gap-1.5 font-semibold text-[#6F3BBD] dark:text-indigo-300 hover:text-[#5BA642] group"
            >
              <FileCheck2 className="w-3.5 h-3.5" />
              <span>Verify Challan</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>
        </div>

        {/* Right Moving HD Campus Photograph with Interactive Hover Parallax */}
        <div
          onMouseMove={handlePhotoMove}
          onMouseLeave={() => setParallax({ x: 0, y: 0, hovered: false })}
          className="lg:col-span-7 relative min-h-[260px] lg:min-h-full overflow-hidden bg-[#1D162B] group"
        >
          <div
            className="absolute inset-0 transition-transform duration-300 ease-out"
            style={{
              transform: `translate3d(${parallax.x}px, ${parallax.y}px, 0) scale(${
                parallax.hovered ? 1.035 : 1
              })`,
            }}
          >
            <img
              src="/cui-campus-hd.jpg"
              alt="COMSATS University Islamabad, Abbottabad Campus"
              className="w-full h-full object-cover object-center animate-campus-pan"
            />
          </div>

          <div
            className="absolute -top-20 -right-20 w-80 h-80 rounded-full bg-amber-300/25 blur-3xl animate-sunbeam pointer-events-none"
            aria-hidden="true"
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-[#140E22]/75 via-transparent to-black/15 pointer-events-none"
            aria-hidden="true"
          />

          {/* Minimal Institutional Location Badge */}
          <div className="absolute bottom-5 left-5 right-5 z-20 flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-black/45 group-hover:bg-black/60 backdrop-blur-md border border-white/20 text-white text-xs font-semibold transition-all duration-300 group-hover:-translate-y-0.5">
              <MapPin className="w-3.5 h-3.5 text-[#8ECE7E]" />
              <span>COMSATS University Islamabad · Abbottabad Campus</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
