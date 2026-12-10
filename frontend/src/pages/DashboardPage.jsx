import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Bell,
  BookOpen,
  Briefcase,
  CheckCircle2,
  Code2,
  FolderKanban,
  GraduationCap,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Trophy,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  assessmentsApi,
  competitionsApi,
  coursesApi,
  internshipsApi,
  notificationsApi,
  paymentsApi,
  practicalApi,
  projectsApi,
} from '../api/client';

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({
    courses: [],
    practical: [],
    assessments: [],
    projects: [],
    myProjects: [],
    payments: [],
    paymentSummary: { completed: 0, pending: 0 },
    internships: [],
    competitions: [],
    notifications: [],
  });

  useEffect(() => {
    if (!user) return;
    if (user.role === 'admin') {
      navigate('/admin', { replace: true });
      return;
    }

    Promise.all([
      coursesApi.list().catch(() => ({ courses: [] })),
      practicalApi.list().catch(() => ({ modules: [] })),
      assessmentsApi.list().catch(() => ({ assessments: [] })),
      projectsApi.list().catch(() => ({ projects: [] })),
      projectsApi.mine().catch(() => ({ projects: [] })),
      paymentsApi.list().catch(() => ({ payments: [], summary: { completed: 0, pending: 0 } })),
      internshipsApi.list().catch(() => ({ internships: [] })),
      competitionsApi.list().catch(() => ({ competitions: [] })),
      notificationsApi.list().catch(() => ({ notifications: [] })),
    ])
      .then(([c, pr, a, p, mp, pay, intern, comp, notif]) => {
        setData({
          courses: c.courses || [],
          practical: pr.modules || [],
          assessments: a.assessments || [],
          projects: p.projects || [],
          myProjects: mp.projects || [],
          payments: pay.payments || [],
          paymentSummary: pay.summary || { completed: 0, pending: 0 },
          internships: intern.internships || [],
          competitions: comp.competitions || [],
          notifications: notif.notifications || [],
        });
      })
      .finally(() => setLoading(false));
  }, [user, navigate]);

  if (loading) return <div className="p-8 text-sm text-slate-400">Loading your SaaS workspace...</div>;

  if (user.role === 'business') {
    const completed = data.myProjects.filter((p) => p.status === 'completed').length;
    const active = data.myProjects.filter((p) => ['assigned', 'in_progress', 'submitted'].includes(p.status)).length;
    return (
      <div className="space-y-6">
        <div className="s2e-card rounded-3xl p-7 bg-gradient-to-r from-blue-600/25 via-purple-600/20 to-cyan-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-cyan-300">Business & Client Portal</p>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">
              Welcome, {user.profile?.business_name || user.name}
            </h1>
            <p className="text-sm text-slate-300 mt-1">
              Post paid tasks, review verified student portfolios, host competitions, and manage 90/10 demo payouts.
            </p>
          </div>
          <div className="flex gap-2.5 flex-wrap">
            <Link to="/projects" className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 text-white font-bold text-xs">
              Manage Projects →
            </Link>
            <Link to="/competitions" className="px-4 py-2.5 rounded-xl s2e-card text-white font-bold text-xs">
              Create Competition
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            ['Posted Projects', data.myProjects.length, 'text-white'],
            ['Active / Assigned', active, 'text-cyan-400'],
            ['Completed Projects', completed, 'text-emerald-400'],
            ['Demo Spent', `₹${data.paymentSummary.completed.toLocaleString()}`, 'text-purple-300'],
          ].map(([label, val, cls]) => (
            <div key={label} className="s2e-card s2e-3d rounded-2xl p-5">
              <p className="text-xs font-semibold text-slate-400">{label}</p>
              <p className={`text-3xl font-extrabold mt-1 ${cls}`}>{val}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (user.role === 'company') {
    const mineIntern = data.internships.filter((i) => i.company_id === user.id);
    const mineComp = data.competitions.filter((c) => c.company_id === user.id);
    return (
      <div className="space-y-6">
        <div className="s2e-card rounded-3xl p-7 bg-gradient-to-r from-purple-600/25 via-blue-600/20 to-cyan-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-cyan-300">Employer & Hiring Portal</p>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">
              Welcome, {user.profile?.company_name || user.name}
            </h1>
            <p className="text-sm text-slate-300 mt-1">
              Run direct paid internships and skill-based company competitions with verified student portfolios.
            </p>
          </div>
          <div className="flex gap-2.5 flex-wrap">
            <Link to="/internships" className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 text-white font-bold text-xs">
              Paid Internships →
            </Link>
            <Link to="/competitions" className="px-4 py-2.5 rounded-xl bg-purple-600 text-white font-bold text-xs">
              Skill Competitions →
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="s2e-card s2e-3d rounded-2xl p-5">
            <p className="text-xs text-slate-400 font-semibold">Paid Internships</p>
            <p className="text-3xl font-extrabold text-white mt-1">{mineIntern.length}</p>
          </div>
          <div className="s2e-card s2e-3d rounded-2xl p-5">
            <p className="text-xs text-slate-400 font-semibold">Skill Competitions</p>
            <p className="text-3xl font-extrabold text-cyan-400 mt-1">{mineComp.length}</p>
          </div>
          <div className="s2e-card s2e-3d rounded-2xl p-5">
            <p className="text-xs text-slate-400 font-semibold">Total Applicants</p>
            <p className="text-3xl font-extrabold text-purple-300 mt-1">
              {mineIntern.reduce((s, i) => s + Number(i.applicant_count || 0), 0) +
                mineComp.reduce((s, c) => s + Number(c.applicant_count || 0), 0)}
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Student SaaS Dashboard
  const verified = user.profile?.verification_status === 'verified';
  const enrolledCourses = data.courses.filter((c) => c.enrollment);
  const completedCourses = enrolledCourses.filter((c) => c.enrollment?.status === 'completed');
  const avgCourseProgress = enrolledCourses.length
    ? Math.round(enrolledCourses.reduce((s, c) => s + Number(c.enrollment.progress_percent || 0), 0) / enrolledCourses.length)
    : 0;
  const completedPractical = data.practical.filter((m) => m.submission);
  const activeProjects = data.myProjects.filter((p) => ['assigned', 'in_progress', 'submitted'].includes(p.status));
  const completedProjects = data.myProjects.filter((p) => p.status === 'completed');
  const internApplied = data.internships.filter((i) => i.my_application).length;
  const unverifiedSkills = data.assessments.filter((a) => !a.passed);
  const weeklyActivity = [
    { day: 'Mon', hrs: completedPractical.length ? 2 : 0 },
    { day: 'Tue', hrs: enrolledCourses.length ? 3 : 1 },
    { day: 'Wed', hrs: data.assessments.some((a) => a.passed) ? 4 : 1 },
    { day: 'Thu', hrs: activeProjects.length ? 3 : 1 },
    { day: 'Fri', hrs: completedCourses.length ? 4 : 2 },
    { day: 'Sat', hrs: 2 },
    { day: 'Sun', hrs: 1 },
  ];

  const stats = [
    ['Learning Progress', `${avgCourseProgress}%`, `${enrolledCourses.length} enrolled`, BookOpen, 'text-blue-400'],
    ['Completed Courses', completedCourses.length, `${completedPractical.length} practical tasks`, CheckCircle2, 'text-emerald-400'],
    ['Verified Skills', user.verifiedBadges?.length || 0, `${unverifiedSkills.length} tests remaining`, Award, 'text-cyan-400'],
    ['Available Projects', data.projects.length, 'Open in marketplace', Briefcase, 'text-purple-400'],
    ['Active Projects', activeProjects.length, `${data.myProjects.length} total applied`, FolderKanban, 'text-sky-400'],
    ['Completed Projects', completedProjects.length, 'Portfolio verified', ShieldCheck, 'text-teal-400'],
    ['Total Earnings', `₹${data.paymentSummary.completed.toLocaleString()}`, `Pending: ₹${data.paymentSummary.pending} (Demo)`, Wallet, 'text-emerald-300'],
    ['Internships Applied', internApplied, `${data.internships.length} open roles`, GraduationCap, 'text-indigo-300'],
  ];

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="s2e-card rounded-3xl p-6 sm:p-8 bg-gradient-to-r from-blue-600/25 via-purple-600/20 to-cyan-500/20 border-cyan-500/25">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-3 py-1 rounded-full bg-white/10 text-xs font-bold text-white">
                Profile {user.profileCompletion || 75}% Complete
              </span>
              {verified ? (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 text-xs font-bold">
                  <ShieldCheck className="w-3.5 h-3.5" /> Verified Student
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/30 text-amber-200 text-xs font-bold">
                  <AlertTriangle className="w-3.5 h-3.5" /> Verification Pending
                </span>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
              Welcome back, {user.name}
            </h1>
            <p className="text-xs sm:text-sm text-slate-300">
              {user.profile?.college_name} • {user.profile?.department} ({user.profile?.year_of_study})
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Link to="/practical-tasks" className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 text-white text-xs font-bold shadow-lg shadow-blue-600/20">
              Practical Tasks
            </Link>
            <Link to="/competitions" className="px-4 py-2.5 rounded-xl bg-purple-600/30 border border-purple-400/40 text-purple-100 text-xs font-bold">
              Apply for Competition
            </Link>
            <Link to={`/portfolio/${user.id}`} className="px-4 py-2.5 rounded-xl s2e-card text-white text-xs font-bold">
              My Portfolio
            </Link>
          </div>
        </div>
      </div>

      {/* 8 Interactive Stat Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {stats.map(([label, val, sub, Icon, color]) => (
          <div key={label} className="s2e-card s2e-3d rounded-2xl p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-400">{label}</span>
              <Icon className={`w-4 h-4 ${color}`} />
            </div>
            <p className="text-2xl font-extrabold text-white mt-2">{val}</p>
            <p className="text-[11px] text-slate-400 mt-1">{sub}</p>
          </div>
        ))}
      </div>

      {/* Main 12-Col SaaS Grid */}
      <div className="grid lg:grid-cols-12 gap-6">
        {/* Left 8 Cols */}
        <div className="lg:col-span-8 space-y-6">
          {/* 1. Continue Learning + 2. Recommended Courses */}
          <section className="s2e-card rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-extrabold text-base text-white">Continue Learning & Recommended Courses</h2>
              <Link to="/learn" className="text-xs font-bold text-cyan-400 hover:underline flex items-center gap-1">
                Explore Live Courses <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              {(enrolledCourses.length ? enrolledCourses : data.courses.slice(0, 2)).map((c) => (
                <div key={c.id} className="p-4 rounded-xl bg-slate-900/70 border border-slate-800 space-y-2">
                  <span className="text-[10px] font-bold uppercase text-cyan-400">{c.category}</span>
                  <p className="font-bold text-sm text-white">{c.title}</p>
                  <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-blue-500 to-cyan-400" style={{ width: `${c.enrollment?.progress_percent || 0}%` }} />
                  </div>
                  <p className="text-[11px] text-slate-400">{c.enrollment ? `${c.enrollment.progress_percent}% completed` : 'Recommended free course'}</p>
                </div>
              ))}
            </div>
          </section>

          {/* 3. Practical Learning Tasks & 4. Upcoming Skill Assessments */}
          <div className="grid sm:grid-cols-2 gap-4">
            <section className="s2e-card rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-extrabold text-sm text-white flex items-center gap-2">
                  <Code2 className="w-4 h-4 text-cyan-400" /> Practical Learning Tasks
                </h2>
                <Link to="/practical-tasks" className="text-xs font-bold text-cyan-400 hover:underline">Open →</Link>
              </div>
              {data.practical.slice(0, 3).map((m) => (
                <div key={m.id} className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-200 truncate">{m.title}</span>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${m.submission ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-400'}`}>
                    {m.submission ? 'Done' : 'Pending'}
                  </span>
                </div>
              ))}
            </section>

            <section className="s2e-card rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-extrabold text-sm text-white flex items-center gap-2">
                  <Award className="w-4 h-4 text-purple-400" /> Skill Assessments
                </h2>
                <Link to="/tests" className="text-xs font-bold text-cyan-400 hover:underline">Take Test →</Link>
              </div>
              {data.assessments.slice(0, 3).map((a) => (
                <div key={a.id} className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-200 truncate">{a.title}</span>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${a.passed ? 'bg-cyan-500/20 text-cyan-300' : 'bg-blue-500/20 text-blue-300'}`}>
                    {a.passed ? 'Verified' : 'Project Test'}
                  </span>
                </div>
              ))}
            </section>
          </div>

          {/* 5. Available Paid Projects & 6. Active Projects */}
          <section className="s2e-card rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-extrabold text-base text-white">Available Paid Projects & Active Work</h2>
              <Link to="/projects" className="text-xs font-bold text-cyan-400 hover:underline">Marketplace →</Link>
            </div>
            {data.projects.slice(0, 3).map((p) => (
              <div key={p.id} className="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800 flex items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-sm text-white">{p.title}</p>
                  <p className="text-xs text-slate-400">{p.business_name} • {p.category}</p>
                </div>
                <div className="text-right">
                  <p className="font-extrabold text-sm text-emerald-400">₹{Number(p.budget).toLocaleString()}</p>
                  <p className="text-[10px] text-slate-400">90% Share: ₹{p.student_share}</p>
                </div>
              </div>
            ))}
          </section>

          {/* Weekly Learning Activity Chart */}
          <section className="s2e-card rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-extrabold text-sm text-white flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-cyan-400" /> Weekly Learning & Project Activity
              </h2>
              <span className="text-[11px] text-slate-400">Hours / Sessions</span>
            </div>
            <div className="grid grid-cols-7 gap-2 items-end h-28 pt-2">
              {weeklyActivity.map((d) => (
                <div key={d.day} className="flex flex-col items-center gap-1.5 h-full justify-end">
                  <div
                    className="w-full max-w-[30px] rounded-t-lg bg-gradient-to-t from-blue-600 to-cyan-400"
                    style={{ height: `${Math.max(15, d.hrs * 22)}%` }}
                  />
                  <span className="text-[10px] text-slate-400 font-semibold">{d.day}</span>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Right 4 Cols */}
        <div className="lg:col-span-4 space-y-6">
          {/* Portfolio Progress & Skills to Improve */}
          <section className="s2e-card rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-extrabold text-sm text-white">Portfolio Proof</h2>
              <Link to={`/portfolio/${user.id}`} className="text-xs font-bold text-cyan-400 hover:underline">Share →</Link>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {user.verifiedBadges?.length ? (
                user.verifiedBadges.map((b) => (
                  <span key={b} className="px-2.5 py-1 rounded-lg bg-cyan-500/15 border border-cyan-400/30 text-cyan-300 text-[11px] font-bold">
                    ✓ {b}
                  </span>
                ))
              ) : (
                <p className="text-xs text-slate-400">No verified badges yet.</p>
              )}
            </div>
            {unverifiedSkills.length > 0 && (
              <div className="pt-2 border-t border-slate-800">
                <p className="text-[11px] font-bold text-slate-400 mb-1">Recommended Skills to Verify:</p>
                <p className="text-xs text-purple-300">{unverifiedSkills.map((s) => s.skill_name).join(' • ')}</p>
              </div>
            )}
          </section>

          {/* AI Career Recommendations */}
          <section className="s2e-card rounded-2xl p-5 bg-gradient-to-br from-purple-600/15 to-blue-600/15 space-y-2.5">
            <h2 className="font-extrabold text-sm text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-purple-400" /> AI Career Recommendations
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Complete 1 more practical project test to unlock higher-budget tasks and stand out in company competitions.
            </p>
            <Link to="/ai-assistant" className="inline-block text-xs font-bold text-cyan-400 hover:underline">
              Ask AI Career Assistant →
            </Link>
          </section>

          {/* Internships & Competitions */}
          <section className="s2e-card rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-extrabold text-sm text-white flex items-center gap-2">
                <Trophy className="w-4 h-4 text-amber-400" /> Internships & Contests
              </h2>
              <Link to="/competitions" className="text-xs font-bold text-cyan-400 hover:underline">Explore →</Link>
            </div>
            {data.competitions.slice(0, 2).map((c) => (
              <div key={c.id} className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 text-xs">
                <p className="font-bold text-white">{c.title}</p>
                <p className="text-slate-400">{c.company_name} • Deadline {new Date(c.deadline).toLocaleDateString()}</p>
              </div>
            ))}
          </section>

          {/* Recent Notifications */}
          <section className="s2e-card rounded-2xl p-5 space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="font-extrabold text-sm text-white flex items-center gap-2">
                <Bell className="w-4 h-4 text-blue-400" /> Recent Notifications
              </h2>
              <Link to="/notifications" className="text-xs font-bold text-cyan-400 hover:underline">All →</Link>
            </div>
            {!data.notifications.length ? (
              <p className="text-xs text-slate-400">No recent notifications.</p>
            ) : (
              data.notifications.slice(0, 3).map((n) => (
                <div key={n.id} className="text-xs border-b border-slate-800/80 pb-2 last:border-0">
                  <p className="font-bold text-slate-200">{n.title}</p>
                  <p className="text-slate-400 truncate">{n.message}</p>
                </div>
              ))
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
