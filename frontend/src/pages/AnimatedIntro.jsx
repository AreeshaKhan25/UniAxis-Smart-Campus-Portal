import { Link, useNavigate } from 'react-router-dom';
import {
  Moon,
  Sun,
  ArrowRight,
  FileCheck2,
  BookOpen,
  CalendarDays,
  Award,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import BrandLogo from '../components/BrandLogo';
import './AnimatedIntro.css';

const SERVICES = [
  {
    icon: BookOpen,
    title: 'Course Registration',
    desc: 'Browse semester offerings, live seat counts, credit limits, and waitlist positions.',
    action: '/login',
    cta: 'Open Registration',
  },
  {
    icon: ShieldCheck,
    title: 'Fee & Challan Verification',
    desc: 'Confirm semester fee payments and verify challan receipts with an 8-character code.',
    action: '/verify-challan',
    cta: 'Verify a Challan',
  },
  {
    icon: CalendarDays,
    title: 'Date Sheets & Quizzes',
    desc: 'View conflict-checked exam schedules and take timed online course assessments.',
    action: '/login',
    cta: 'View Schedule',
  },
  {
    icon: Award,
    title: 'Results & Attendance',
    desc: 'Access semester GPA, cumulative CGPA, grading scales, and lecture attendance.',
    action: '/login',
    cta: 'Check Transcript',
  },
];

export default function AnimatedIntro({
  loginPath = '/login',
  verifyPath = '/verify-challan',
}) {
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const { user } = useAuth();

  const portalDest = user
    ? user.role === 'admin'
      ? '/admin'
      : user.role === 'teacher'
      ? '/teacher'
      : '/student'
    : loginPath;

  const portalLabel = user ? 'Open Dashboard' : 'Sign In';

  return (
    <div className="uc-home-root min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-[var(--bg-surface)]/90 backdrop-blur-md border-b border-[var(--border-subtle)]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link to="/" className="group">
            <BrandLogo size="sm" subtitle="COMSATS Abbottabad" />
          </Link>

          <div className="flex items-center gap-2 sm:gap-2.5">
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[#6F3BBD] hover:border-[#6F3BBD] cursor-pointer"
              aria-label="Toggle dark and light mode"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => navigate(verifyPath)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[#6F3BBD] text-xs font-semibold text-[var(--text-primary)] cursor-pointer"
            >
              <FileCheck2 className="w-3.5 h-3.5 text-[#5BA642]" />
              <span>Verify Challan</span>
            </button>

            <button
              type="button"
              onClick={() => navigate(portalDest)}
              className="group inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#5BA642] hover:bg-[#4C8F36] text-white text-xs font-bold shadow-[0_6px_16px_-3px_rgba(91,166,66,0.45)] hover:-translate-y-0.5 cursor-pointer"
            >
              <span>{portalLabel}</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-12">
        {/* Hero Split Section with Real Campus Photography */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 space-y-5 animate-fade-up-1">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#F3EEFC] dark:bg-[#241C38] border border-[#E2D6F7] dark:border-[#392D58] text-[#6F3BBD] dark:text-[#C9ADEE] text-xs font-bold">
              <span className="w-2 h-2 rounded-full bg-[#5BA642]" />
              <span>COMSATS University Islamabad · Abbottabad Campus</span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight leading-[1.14] text-[var(--text-primary)]">
              Student Registration, Fee Challans &amp; Academic Records
            </h1>

            <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed max-w-xl">
              Sign in to register for Spring 2027 courses, manage semester fee challans, check personalized examination date sheets, and view official transcripts.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => navigate(portalDest)}
                className="group inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#6F3BBD] hover:bg-[#5C2FA2] text-white text-sm font-bold shadow-[0_10px_24px_-6px_rgba(111,59,189,0.5)] hover:-translate-y-0.5 cursor-pointer"
              >
                <span>{user ? 'Go to My Portal' : 'Student & Staff Sign In'}</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </button>

              <button
                type="button"
                onClick={() => navigate(verifyPath)}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[#5BA642] hover:text-[#4C8F36] dark:hover:text-[#8ECE7E] text-sm font-semibold hover:-translate-y-0.5 cursor-pointer"
              >
                <FileCheck2 className="w-4 h-4 text-[#5BA642]" />
                <span>Public Challan Verifier</span>
              </button>
            </div>
          </div>

          {/* Campus Courtyard Visual Card */}
          <div className="lg:col-span-6 animate-fade-up-2">
            <div className="group relative rounded-3xl overflow-hidden border border-[var(--border-subtle)] shadow-[0_20px_50px_-12px_rgba(34,29,51,0.18)] aspect-[16/10] bg-[#1E1730]">
              <img
                src="/cui-campus-courtyard.jpg"
                alt="COMSATS Abbottabad Campus Courtyard"
                className="w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-105"
              />
              <div
                className="absolute inset-0 bg-gradient-to-t from-[#161026]/80 via-transparent to-transparent pointer-events-none"
                aria-hidden="true"
              />
              <div className="absolute bottom-4 left-4 right-4 flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/45 backdrop-blur-md border border-white/20 text-white text-xs font-semibold">
                  <MapPin className="w-3.5 h-3.5 text-[#8ECE7E]" />
                  Abbottabad Campus
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#5BA642]/95 text-white text-xs font-bold shadow-sm">
                  Spring 2027 Session Open
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* 4 Clean Interactive Portal Service Cards */}
        <section className="space-y-4 animate-fade-up-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg sm:text-xl font-bold">Academic Services</h2>
            <span className="text-xs font-semibold text-[var(--text-secondary)]">
              Spring 2027 Term
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {SERVICES.map((srv) => {
              const Icon = srv.icon;
              return (
                <div
                  key={srv.title}
                  onClick={() => navigate(srv.action === '/login' ? portalDest : srv.action)}
                  className="group portal-card portal-card-hover p-5 flex flex-col justify-between cursor-pointer"
                >
                  <div>
                    <div className="w-10 h-10 rounded-2xl bg-[#F3EEFC] dark:bg-indigo-950/70 text-[#6F3BBD] dark:text-indigo-300 group-hover:bg-[#6F3BBD] group-hover:text-white flex items-center justify-center mb-4 transition-colors duration-200">
                      <Icon className="w-5 h-5" />
                    </div>
                    <h3 className="text-sm font-bold text-[var(--text-primary)] mb-1.5">
                      {srv.title}
                    </h3>
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                      {srv.desc}
                    </p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-[var(--border-subtle)] inline-flex items-center gap-1 text-xs font-bold text-[#6F3BBD] dark:text-indigo-300 group-hover:text-[#5BA642]">
                    <span>{srv.cta}</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Panoramic Campus CTA Banner */}
        <section className="relative rounded-3xl overflow-hidden border border-[var(--border-subtle)] shadow-lg animate-fade-up-4 group">
          <img
            src="/cui-campus-hd.jpg"
            alt="COMSATS University Islamabad, Abbottabad Campus Main Block"
            className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-105"
          />
          <div
            className="absolute inset-0 bg-gradient-to-r from-[#261246]/92 via-[#4C2885]/82 to-[#261246]/75"
            aria-hidden="true"
          />
          <div className="relative z-10 p-7 sm:p-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6 text-white">
            <div className="max-w-xl">
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
                Access Your Spring 2027 Portal
              </h2>
              <p className="text-xs sm:text-sm text-purple-100/90 mt-1">
                Students, faculty members, and campus administrators can sign in using their university ID or email address.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => navigate(portalDest)}
                className="group/btn inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#5BA642] hover:bg-[#4C8F36] text-white text-xs sm:text-sm font-bold shadow-md hover:-translate-y-0.5 cursor-pointer"
              >
                <span>{user ? 'Open Dashboard' : 'Portal Sign In'}</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover/btn:translate-x-0.5" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/admin-login')}
                className="px-5 py-2.5 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-xs border border-white/25 text-white text-xs sm:text-sm font-semibold cursor-pointer"
              >
                Staff &amp; Admin
              </button>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
