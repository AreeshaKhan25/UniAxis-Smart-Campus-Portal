import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import BrandLogo from '../components/BrandLogo';
import './AnimatedIntro.css';

export default function AnimatedIntro({
  loginPath = '/login',
  verifyPath = '/verify-challan',
}) {
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const { user } = useAuth();
  const rootRef = useRef(null);
  const vortexRef = useRef(null);
  const finaleRef = useRef(null);
  const [progress, setProgress] = useState(10);
  const [hudDone, setHudDone] = useState(false);

  const portalDest = user
    ? user.role === 'admin'
      ? '/admin'
      : user.role === 'teacher'
      ? '/teacher'
      : '/student'
    : loginPath;

  const portalLabel = user ? 'Go to Dashboard →' : 'Portal Sign In →';

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    let autoScrollRaf = null;
    let scrollTimer = null;
    let stepTimers = [];
    let isAutoScrolling = false;

    const introSteps = Array.from(root.querySelectorAll('.uc-intro-step'));
    const revealEls = Array.from(root.querySelectorAll('.uc-reveal'));

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.15 }
    );

    revealEls.forEach((el) => observer.observe(el));

    function stopAutoScroll(markDone = true) {
      isAutoScrolling = false;
      if (autoScrollRaf) cancelAnimationFrame(autoScrollRaf);
      if (scrollTimer) clearTimeout(scrollTimer);
      if (markDone) {
        setProgress(100);
        setHudDone(true);
      }
    }

    function startFullPageScroll(durationMs = 5200) {
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      if (maxScroll <= 0) {
        stopAutoScroll(true);
        return;
      }

      isAutoScrolling = true;
      const startY = window.scrollY;
      const distance = maxScroll - startY;
      const startTime = performance.now();

      function step(now) {
        if (!isAutoScrolling) return;
        const elapsed = now - startTime;
        const t = Math.min(elapsed / durationMs, 1);
        const eased = -(Math.cos(Math.PI * t) - 1) / 2;

        window.scrollTo({ top: startY + distance * eased, behavior: 'instant' });
        setProgress(Math.round(28 + t * 72));

        if (t < 1) {
          autoScrollRaf = requestAnimationFrame(step);
        } else {
          stopAutoScroll(true);
        }
      }

      autoScrollRaf = requestAnimationFrame(step);
    }

    function playFullIntro() {
      stopAutoScroll(false);
      stepTimers.forEach(clearTimeout);
      stepTimers = [];
      window.scrollTo({ top: 0, behavior: 'instant' });
      setHudDone(false);
      setProgress(10);

      introSteps.forEach((el) => el.classList.remove('is-visible'));
      revealEls.forEach((el) => {
        el.classList.remove('is-visible');
        observer.observe(el);
      });
      vortexRef.current?.classList.remove('is-animating');

      const delays = { 1: 40, 2: 140, 3: 240 };
      introSteps.forEach((el) => {
        const s = Number(el.dataset.step || 1);
        stepTimers.push(
          setTimeout(() => el.classList.add('is-visible'), delays[s] ?? 80)
        );
      });

      stepTimers.push(
        setTimeout(() => {
          vortexRef.current?.classList.add('is-animating');
          setProgress(28);
        }, 260)
      );

      scrollTimer = setTimeout(() => {
        startFullPageScroll(5200);
      }, 1800);
    }

    const onManualScroll = () => {
      if (isAutoScrolling) stopAutoScroll(true);
    };

    window.addEventListener('wheel', onManualScroll, { passive: true });
    window.addEventListener('touchstart', onManualScroll, { passive: true });

    root.__playFullIntro = playFullIntro;
    root.__skipIntro = () => {
      stopAutoScroll(true);
      revealEls.forEach((el) => el.classList.add('is-visible'));
      finaleRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    playFullIntro();

    return () => {
      stopAutoScroll(false);
      stepTimers.forEach(clearTimeout);
      observer.disconnect();
      window.removeEventListener('wheel', onManualScroll);
      window.removeEventListener('touchstart', onManualScroll);
    };
  }, []);

  return (
    <div className="uc-intro-root" ref={rootRef}>
      <div className={`uc-intro-hud ${hudDone ? 'is-done' : ''}`}>
        <div className="uc-intro-track">
          <div className="uc-intro-fill" style={{ width: `${progress}%` }} />
        </div>
        <button
          type="button"
          className="uc-skip-btn"
          onClick={() => rootRef.current?.__skipIntro?.()}
        >
          Skip Intro →
        </button>
      </div>

      <div className="uc-page-frame">
        <main className="uc-canvas">
          <div className="uc-ambient uc-ambient--top" aria-hidden="true" />
          <div className="uc-ambient uc-ambient--mid" aria-hidden="true" />
          <div className="uc-grid-lines" aria-hidden="true" />

          <header className="uc-navbar uc-intro-step" data-step="1">
            <a href="#uc-hero" className="uc-brand group">
              <BrandLogo size="sm" subtitle="COMSATS Smart Portal" />
              <span className="uc-brand-tag">CITE 2026 · Spring 2027</span>
            </a>

            <div className="uc-nav-actions">
              <button
                type="button"
                className="uc-btn uc-btn--ghost"
                onClick={toggleTheme}
                aria-label="Toggle dark and light mode"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
              <button
                type="button"
                className="uc-btn uc-btn--ghost hidden sm:inline-flex"
                onClick={() => rootRef.current?.__playFullIntro?.()}
              >
                Replay Intro
              </button>
              <button
                type="button"
                className="uc-btn uc-btn--ghost"
                onClick={() => navigate(verifyPath)}
              >
                Verify Challan
              </button>
              <button
                type="button"
                className="uc-btn uc-btn--primary"
                onClick={() => navigate(portalDest)}
              >
                {portalLabel}
              </button>
            </div>
          </header>

          <section className="uc-hero" id="uc-hero">
            <div className="uc-hero-center">
              <p className="uc-eyebrow uc-intro-step" data-step="1">
                COMSATS UNIVERSITY ISLAMABAD · ABBOTTABAD CAMPUS · CITE 2026
              </p>

              <h1 className="uc-hero-title uc-intro-step" data-step="2">
                <span className="uc-title-line">Turn Registration Chaos</span>
                <span className="uc-title-line uc-title-line--badge">
                  <span>Into</span>
                  <span className="uc-hero-badge" aria-hidden="true">
                    <img src="/uniaxis-logo.svg" alt="" />
                  </span>
                  <span>Atomic Fairness</span>
                </span>
              </h1>

              <p className="uc-hero-subtitle uc-intro-step" data-step="3">
                Peak registration-day traffic, fee verification, and limited-seat courses
                converge into row-locked PostgreSQL transactions, 8-character cryptographic
                challan codes, and zero overbooking.
              </p>
            </div>

            <div className="uc-vortex uc-intro-step" data-step="3" ref={vortexRef}>
              <div className="uc-bubble-field" aria-hidden="true">
                <div className="uc-bubble b1">Staggered Registration Slots</div>
                <div className="uc-bubble b2">Atomic Seat Claims · 0 Overbooking</div>
                <div className="uc-bubble b3 warn">Unverified Challans Blocked</div>
                <div className="uc-bubble b4 warn">Room &amp; Batch Clash Detection</div>
                <div className="uc-bubble b5">18 Credit-Hour Limit Enforced</div>
                <div className="uc-bubble b6">Semester Window Access Guard</div>
                <div className="uc-bubble b7">Server-Timed Online Assessments</div>
              </div>

              <div className="uc-core" aria-hidden="true">
                <div className="uc-core-halo" />
                <div className="uc-core-ring outer" />
                <div className="uc-core-ring inner" />
                <div className="uc-core-chip">
                  <img src="/uniaxis-logo.svg" alt="UniAxis" />
                </div>
              </div>

              <div className="uc-modules">
                {[
                  'JWT & RBAC',
                  'Challan Shield',
                  'Atomic Seats',
                  'Clash Guard',
                  'Timed MCQs',
                  'Auto CGPA',
                ].map((label, i) => (
                  <div className="uc-module-node" style={{ '--i': i }} key={label}>
                    <div className="uc-module-icon">
                      <span>M{i + 1}</span>
                      <span className="uc-check">✓</span>
                    </div>
                    <span>{label}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section className="uc-section">
            <div className="uc-section-header uc-reveal">
              <p className="uc-eyebrow">SPRING 2027 EXECUTION ENGINE</p>
              <h2 className="uc-section-title">
                Where Registration-Day Load Meets{' '}
                <span className="uc-accent">Zero Overbooking</span>
              </h2>
            </div>

            <div className="uc-dash-shell uc-reveal">
              <div className="uc-dash-kpis">
                <div className="uc-kpi">
                  <span>Seat Allocation</span>
                  <strong>0 Overbooked</strong>
                  <small>Atomic SQL UPDATE + FIFO Waitlist</small>
                </div>
                <div className="uc-kpi">
                  <span>Fee Fraud Protection</span>
                  <strong>8-Char Code</strong>
                  <small>CSPRNG verification · Idempotent pay</small>
                </div>
                <div className="uc-kpi">
                  <span>Date Sheet Guard</span>
                  <strong>Clash-Free</strong>
                  <small>Blocks room &amp; student batch overlaps</small>
                </div>
                <div className="uc-kpi">
                  <span>Transcript &amp; CGPA</span>
                  <strong>≤ 18 Credits</strong>
                  <small>Credit-weighted GPA &amp; live recalculation</small>
                </div>
              </div>
            </div>
          </section>

          <section className="uc-section">
            <div className="uc-bento">
              <article className="uc-bento-card uc-reveal">
                <div className="uc-bento-vis">
                  <span className="uc-pill">Concurrent Seat Protection</span>
                  <div className="uc-toast">
                    Seat Open → <b>Registered</b> · Full → <em>FIFO Waitlist</em>
                  </div>
                </div>
                <h3>Atomic Seat &amp; Waitlist Engine</h3>
                <p>
                  Row-level FOR UPDATE locks, conditional seat claims, partial unique
                  indexes, and automatic waitlist promotion on course drop.
                </p>
              </article>

              <article className="uc-bento-card uc-reveal">
                <div className="uc-bento-vis">
                  <div className="uc-big-num">Public Verifier</div>
                  <span className="uc-emerald-pill">Genuine · Unpaid · Invalid · Rejected</span>
                </div>
                <h3>Idempotent Fee &amp; CGPA Precision</h3>
                <p>
                  Simulated payments never double-charge. Public verification catches
                  fake paper challans while CGPA recomputes dynamically on read.
                </p>
              </article>

              <article className="uc-bento-card uc-reveal">
                <div className="uc-bento-vis">
                  <div className="uc-big-num">7 Layers</div>
                  <span className="uc-emerald-pill">Slots · 5s Cache · Rate Limits</span>
                </div>
                <h3>Load &amp; Assessment Protection</h3>
                <p>
                  Staggered slots, SQL indexes, per-user rate limits, room/student
                  clash blocking, and server-timed MCQs that never leak answer keys.
                </p>
              </article>
            </div>
          </section>

          <section className="uc-finale uc-reveal" ref={finaleRef}>
            <p className="uc-eyebrow uc-eyebrow--light">
              COMSATS UNIVERSITY ISLAMABAD · ABBOTTABAD CAMPUS · SPRING 2027
            </p>
            <h2>Chaos in. Fair registration out.</h2>
            <p>
              Sign in as a Student, Administrator, or Faculty Member — or verify any
              Spring 2027 fee challan without logging in.
            </p>

            <div className="uc-finale-actions">
              <button
                type="button"
                className="uc-btn uc-btn--finale"
                onClick={() => navigate(portalDest)}
              >
                {user ? 'Open My Portal →' : 'Sign In to Portal →'}
              </button>
              <button
                type="button"
                className="uc-btn uc-btn--finale-ghost"
                onClick={() => navigate(verifyPath)}
              >
                Verify Fee Challan
              </button>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
