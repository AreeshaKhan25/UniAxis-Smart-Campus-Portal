import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Receipt,
  ListPlus,
  BookOpen,
  CalendarDays,
  FileQuestion,
  Award,
  SlidersHorizontal,
  CalendarClock,
  FileSpreadsheet,
  LogOut,
  Menu,
  X,
  Bell,
  Sun,
  Moon,
  ShieldCheck,
  ClipboardCheck,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { api } from '../api/client';
import BrandLogo from './BrandLogo';

const NAV_BY_ROLE = {
  student: [
    { to: '/student', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/student/fees', label: 'Fee & Challan', icon: Receipt },
    { to: '/student/register', label: 'Course Registration', icon: ListPlus },
    { to: '/student/courses', label: 'My Courses', icon: BookOpen },
    { to: '/student/datesheet', label: 'My Date Sheet', icon: CalendarDays },
    { to: '/student/exams', label: 'Take Exam', icon: FileQuestion },
    { to: '/student/results', label: 'My Results', icon: Award },
  ],
  admin: [
    { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/admin/users', label: 'Students & Teachers', icon: Users },
    { to: '/admin/courses', label: 'Manage Courses', icon: BookOpen },
    { to: '/admin/challans', label: 'Challan Management', icon: Receipt },
    { to: '/admin/registration', label: 'Windows & Reports', icon: SlidersHorizontal },
    { to: '/admin/exams', label: 'Exams & Date Sheet', icon: CalendarClock },
    { to: '/admin/results', label: 'Publish Results', icon: FileSpreadsheet },
  ],
  teacher: [
    { to: '/teacher', label: 'Roster & Attendance', icon: ClipboardCheck, end: true },
    { to: '/teacher/exams', label: 'Online Quizzes', icon: FileQuestion },
  ],
};

export default function PortalLayout() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const navItems = NAV_BY_ROLE[user?.role] || [];

  const loadNotifications = useCallback(() => {
    if (user?.role !== 'student') return;
    api
      .get('/api/notifications/my')
      .then((res) => {
        setNotifications(res.notifications || []);
        setUnreadCount(res.unread ?? res.unreadCount ?? 0);
      })
      .catch(() => {});
  }, [user?.role]);

  useEffect(() => {
    setMobileOpen(false);
    setNotifOpen(false);
    loadNotifications();
  }, [location.pathname, user?.id, loadNotifications]);

  useEffect(() => {
    if (user?.role !== 'student') return undefined;
    const id = setInterval(loadNotifications, 30000);
    return () => clearInterval(id);
  }, [user?.role, loadNotifications]);

  const markRead = async (id) => {
    try {
      await api.patch(`/api/notifications/${id}/read`, {});
      loadNotifications();
    } catch {
      // ignore
    }
  };

  const initials = (user?.name || 'U')
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex overflow-x-hidden">
      {mobileOpen && (
        <div
          className="no-print fixed inset-0 bg-slate-950/50 backdrop-blur-xs z-40 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Clean White / Deep-Plum Sidebar with Leaf Green Active Pill & Purple Hover */}
      <aside
        className={`no-print fixed lg:sticky top-0 left-0 z-50 h-screen w-64 shrink-0 overflow-y-auto bg-[var(--bg-surface)] border-r border-[var(--border-subtle)] flex flex-col justify-between transition-transform duration-200 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="p-4">
          <div className="flex items-center justify-between px-2 py-2 mb-6">
            <Link to="/" className="group">
              <BrandLogo
                size="md"
                subtitle={`Abbottabad · ${
                  user?.role === 'admin' ? 'Admin' : user?.role === 'teacher' ? 'Faculty' : 'Student'
                }`}
              />
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="lg:hidden p-1.5 rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              aria-label="Close navigation menu"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `group flex items-center gap-3 px-3 py-2.5 rounded-full text-[13.5px] transition-all duration-200 ${
                      isActive
                        ? 'bg-[#5BA642] text-white font-bold shadow-[0_8px_18px_-4px_rgba(91,166,66,0.55)]'
                        : 'text-[var(--text-secondary)] font-medium hover:bg-[#F3EEFC] dark:hover:bg-white/6 hover:text-[#6F3BBD] dark:hover:text-[#C19FED] hover:translate-x-1'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span
                        className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 ${
                          isActive
                            ? 'bg-white text-[#5BA642] shadow-2xs'
                            : 'text-[var(--text-muted)] group-hover:text-[#6F3BBD] dark:group-hover:text-[#C19FED]'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </span>
                      <span className="truncate pr-1">{item.label}</span>
                    </>
                  )}
                </NavLink>
              );
            })}
          </nav>

          <div className="mt-6 pt-4 border-t border-[var(--border-subtle)]">
            <Link
              to="/verify-challan"
              className="group flex items-center gap-3 px-3.5 py-2.5 rounded-full text-xs font-semibold text-[var(--text-secondary)] hover:bg-[#EEF8EB] dark:hover:bg-emerald-950/35 hover:text-[#4C8F36] dark:hover:text-[#8ECE7E] hover:translate-x-1 transition-all duration-200"
            >
              <ShieldCheck className="w-4 h-4 text-[#5BA642] shrink-0 group-hover:scale-110 transition-transform" />
              <span>Verify Challan</span>
            </Link>
          </div>
        </div>

        <div className="p-4 border-t border-[var(--border-subtle)] space-y-2.5">
          <div className="flex items-center gap-3 px-2">
            <div className="w-9 h-9 rounded-full bg-[#F3EEFC] dark:bg-indigo-950 ring-2 ring-[#5BA642]/45 text-[#6F3BBD] dark:text-indigo-200 text-xs font-extrabold flex items-center justify-center shrink-0">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                {user?.name}
              </div>
              <div className="text-[11px] text-[var(--text-secondary)] tabular-nums truncate">
                {user?.rollNumber}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              logout();
              navigate('/login');
            }}
            className="w-full flex items-center gap-3 px-4 py-2 rounded-full text-xs font-semibold text-[var(--text-secondary)] hover:bg-red-50 dark:hover:bg-red-950/35 hover:text-red-600 dark:hover:text-red-400 transition-all cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="no-print sticky top-0 z-30 h-16 bg-[var(--bg-surface)]/95 backdrop-blur-md border-b border-[var(--border-subtle)] px-3.5 sm:px-6 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-indigo-400 cursor-pointer shrink-0"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F3EEFC] dark:bg-[#241C38] border border-[#E2D6F7] dark:border-[#392D58] text-[#5C2FA2] dark:text-[#C9ADEE] text-xs font-bold shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-[#5BA642]" />
              Spring 2027
            </span>
            {user?.semester && (
              <span className="hidden sm:inline-block text-xs text-[var(--text-secondary)] font-medium truncate">
                Semester {user.semester} · {user.program || user.department}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {user?.role === 'student' && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen((o) => !o);
                    if (!notifOpen) loadNotifications();
                  }}
                  className="relative p-2 rounded-full border border-[var(--border-subtle)] bg-[#F3EEFC] dark:bg-[#241C38] text-[#6F3BBD] dark:text-[#C9ADEE] hover:border-[#6F3BBD] hover:-translate-y-0.5 transition-all cursor-pointer"
                  aria-label="Notifications"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#5BA642] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="fixed sm:absolute left-3 right-3 sm:left-auto sm:right-0 top-[4.25rem] sm:top-auto sm:mt-2 sm:w-96 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-2xl p-3.5 z-50">
                    <div className="flex items-center justify-between pb-2 mb-2 border-b border-[var(--border-subtle)]">
                      <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                        Notifications ({notifications.length})
                      </span>
                      <div className="flex items-center gap-2">
                        {unreadCount > 0 && (
                          <span className="text-[11px] font-semibold text-[#5BA642]">
                            {unreadCount} unread
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => setNotifOpen(false)}
                          className="sm:hidden p-1 text-[var(--text-secondary)]"
                          aria-label="Close notifications"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    {notifications.length === 0 ? (
                      <p className="text-xs text-[var(--text-secondary)] py-4 text-center">
                        No unread notifications.
                      </p>
                    ) : (
                      <div className="space-y-2 max-h-64 overflow-y-auto">
                        {notifications.map((n) => (
                          <div
                            key={n.id}
                            onClick={() => !n.isRead && markRead(n.id)}
                            className={`p-2.5 rounded-xl border text-xs cursor-pointer transition-colors ${
                              n.isRead
                                ? 'border-transparent bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                                : 'border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/35 text-[var(--text-primary)] font-medium'
                            }`}
                          >
                            <p>{n.message}</p>
                            <span className="block text-[10px] text-[var(--text-muted)] mt-1 tabular-nums">
                              {new Date(n.createdAt).toLocaleString('en-PK', {
                                timeZone: 'Asia/Karachi',
                                dateStyle: 'medium',
                                timeStyle: 'short',
                              })}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[#6F3BBD] hover:border-[#6F3BBD] hover:-translate-y-0.5 transition-all cursor-pointer"
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main
          key={location.pathname}
          className="animate-page-in flex-1 p-3.5 sm:p-6 lg:p-8 pb-20 sm:pb-24 max-w-7xl w-full mx-auto"
        >
          <Outlet />
        </main>
      </div>
    </div>
  );
}
