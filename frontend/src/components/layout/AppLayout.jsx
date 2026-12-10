import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Award,
  Bell,
  BookOpen,
  Briefcase,
  Building2,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Trophy,
  User,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { notificationsApi } from '../../api/client';
import BrandLogo from '../common/BrandLogo';

function getNavItems(user) {
  if (user?.role === 'business') {
    return [
      { name: 'Overview', to: '/dashboard', icon: LayoutDashboard },
      { name: 'My Projects', to: '/projects', icon: Briefcase },
      { name: 'Internships', to: '/internships', icon: GraduationCap },
      { name: 'Apply for Competition', to: '/competitions', icon: Trophy },
      { name: 'Payments', to: '/earnings', icon: Wallet },
      { name: 'Profile & Settings', to: '/profile', icon: Building2 },
    ];
  }
  if (user?.role === 'company') {
    return [
      { name: 'Overview', to: '/dashboard', icon: LayoutDashboard },
      { name: 'Internships', to: '/internships', icon: GraduationCap },
      { name: 'Apply for Competition', to: '/competitions', icon: Trophy },
      { name: 'Profile & Settings', to: '/profile', icon: Building2 },
    ];
  }
  if (user?.role === 'admin') {
    return [
      { name: 'Overview', to: '/dashboard', icon: LayoutDashboard },
      { name: 'Admin Console', to: '/admin', icon: ShieldCheck },
      { name: 'Profile & Settings', to: '/profile', icon: Settings },
    ];
  }
  return [
    { name: 'Overview', to: '/dashboard', icon: LayoutDashboard },
    { name: 'Learn & Practice', to: '/learn', icon: BookOpen },
    { name: 'Skill Assessments', to: '/tests', icon: Award },
    { name: 'Paid Projects', to: '/projects', icon: Briefcase },
    { name: 'My Portfolio', to: `/portfolio/${user?.id}`, icon: User },
    { name: 'Internships', to: '/internships', icon: GraduationCap },
    { name: 'Apply for Competition', to: '/competitions', icon: Trophy },
    { name: 'Earnings', to: '/earnings', icon: Wallet },
    { name: 'AI Career Assistant', to: '/ai-assistant', icon: Sparkles },
    { name: 'Profile & Settings', to: '/profile', icon: Settings },
  ];
}

export default function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [showNotif, setShowNotif] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    notificationsApi.list().then((r) => setNotifications(r.notifications || [])).catch(() => {});
  }, []);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const markAllRead = async () => {
    await notificationsApi.readAll().catch(() => {});
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
  };

  const handleSearch = (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    navigate(`/projects?q=${encodeURIComponent(searchQuery.trim())}`);
  };

  const navItems = getNavItems(user);
  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex s2e-mesh-bg s2e-grid-pattern text-slate-100">
      {mobileOpen && (
        <div className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm z-40 lg:hidden" onClick={() => setMobileOpen(false)} />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 w-64 bg-[#0B1120]/95 backdrop-blur-xl border-r border-slate-800/80 flex flex-col transition-transform duration-200 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-16 px-4 border-b border-slate-800/80 flex items-center justify-between">
          <NavLink to="/dashboard" onClick={() => setMobileOpen(false)}>
            <BrandLogo light />
          </NavLink>
          <button onClick={() => setMobileOpen(false)} className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                    isActive
                      ? 'bg-gradient-to-r from-blue-600 via-indigo-600 to-cyan-600 text-white shadow-lg shadow-blue-600/20'
                      : 'text-slate-400 hover:bg-slate-800/70 hover:text-white'
                  }`
                }
              >
                <Icon className="w-4 h-4 flex-shrink-0" />
                <span className="truncate">{item.name}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-800/80">
          <div className="p-3 rounded-2xl bg-slate-900/90 border border-slate-800 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-bold text-white truncate">{user?.name}</p>
              <p className="text-[11px] font-semibold text-cyan-400 capitalize">{user?.role}</p>
            </div>
            <button onClick={handleLogout} title="Sign Out" className="p-2 rounded-xl text-slate-400 hover:text-rose-400 hover:bg-rose-500/10">
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        <header className="h-16 sticky top-0 z-30 bg-[#0B1120]/85 backdrop-blur-xl border-b border-slate-800/80 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 max-w-xl">
            <button onClick={() => setMobileOpen(true)} className="lg:hidden p-2 rounded-xl text-slate-300 hover:bg-slate-800">
              <Menu className="w-5 h-5" />
            </button>
            <form onSubmit={handleSearch} className="relative flex-1 hidden sm:block">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search skills, projects, or competitions..."
                className="w-full pl-10 pr-4 py-2 rounded-xl s2e-input text-xs"
              />
            </form>
          </div>

          <div className="flex items-center gap-2.5">
            {user?.role === 'student' && (
              <>
                <Link to="/learn" className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600/20 border border-blue-500/30 text-blue-300 hover:bg-blue-600/30 text-xs font-bold">
                  Learn
                </Link>
                <Link to="/ai-assistant" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-purple-600 to-cyan-600 text-white text-xs font-bold shadow-sm">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">AI Advisor</span>
                </Link>
              </>
            )}

            <div className="relative">
              <button
                onClick={() => setShowNotif(!showNotif)}
                className="relative p-2 rounded-xl border border-slate-700 bg-slate-900/70 hover:bg-slate-800 text-slate-200"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-cyan-500 text-slate-950 text-[10px] font-extrabold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {showNotif && (
                <div className="absolute right-0 mt-2 w-80 bg-slate-900 rounded-2xl border border-slate-700 shadow-2xl p-3 z-50">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                    <span className="text-xs font-extrabold text-white">Notifications</span>
                    <button onClick={markAllRead} className="text-[11px] font-semibold text-cyan-400 hover:underline">
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-800">
                    {!notifications.length ? (
                      <p className="py-6 text-center text-xs text-slate-400">No notifications yet.</p>
                    ) : (
                      notifications.slice(0, 6).map((n) => (
                        <div key={n.id} className={`py-2.5 text-xs ${n.is_read ? 'opacity-60' : ''}`}>
                          <p className="font-bold text-white">{n.title}</p>
                          <p className="text-slate-400 mt-0.5">{n.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                  <Link to="/notifications" onClick={() => setShowNotif(false)} className="block text-center pt-2 border-t border-slate-800 text-[11px] font-bold text-cyan-400 hover:underline">
                    View all notifications →
                  </Link>
                </div>
              )}
            </div>

            <Link to="/profile" className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-600 to-purple-600 flex items-center justify-center text-xs font-extrabold text-white border border-white/20">
              {user?.name?.slice(0, 2).toUpperCase() || 'U'}
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
