import React, { useCallback, useEffect, useState } from 'react';
import { Award, CheckCircle2, Plus, ShieldCheck, XCircle } from 'lucide-react';
import { adminApi } from '../api/client';

export default function AdminPage() {
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('students');
  const [courseForm, setCourseForm] = useState({ title: '', category: 'Web Development', description: '', difficulty: 'beginner', duration_hours: '4' });
  const [reviewScore, setReviewScore] = useState('85');
  const [reviewFeedback, setReviewFeedback] = useState('Well structured and responsive implementation.');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    const res = await adminApi.overview();
    setData(res);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const verify = async (id, status) => {
    await adminApi.verifyStudent(id, status, status === 'verified' ? 'Approved by Admin' : 'Please check college ID');
    setNotice(`Student verification updated to ${status}.`);
    await load();
  };

  const toggleUser = async (id, currentStatus) => {
    const next = currentStatus === 'active' ? 'suspended' : 'active';
    await adminApi.setUserStatus(id, next);
    setNotice(`Account status set to ${next}.`);
    await load();
  };

  const reviewSubmission = async (subId, status) => {
    await adminApi.reviewAssessment(subId, { status, score: Number(reviewScore), feedback: reviewFeedback });
    setNotice(`Project assessment marked as ${status}.`);
    await load();
  };

  const addCourse = async (e) => {
    e.preventDefault();
    await adminApi.createCourse({ ...courseForm, duration_hours: Number(courseForm.duration_hours) });
    setCourseForm({ title: '', category: 'Web Development', description: '', difficulty: 'beginner', duration_hours: '4' });
    setNotice('Course added to Free Learning catalog!');
    await load();
  };

  if (!data) return <div className="p-8 text-sm text-slate-400">Loading Admin Console...</div>;

  const { stats, students, partners, projects, payments, projectAssessments = [], reports } = data;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-white flex items-center gap-2">
          <ShieldCheck className="w-6 h-6 text-cyan-400" /> Admin Management Console
        </h1>
        <p className="text-sm text-slate-400">Verify students, approve skill badges, manage partners, courses, competitions, and 90/10 transactions.</p>
      </div>

      {notice && <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 text-xs font-semibold">{notice}</div>}

      <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
        {[
          ['Total Users', stats.total_users, 'text-white'],
          ['Verified Students', `${stats.verified_students || 0}/${stats.students || 0}`, 'text-emerald-400'],
          ['Pending Verify', stats.pending_students || 0, 'text-amber-400'],
          ['Paid Projects', `${stats.completed_projects || 0}/${stats.total_projects || 0}`, 'text-blue-400'],
          ['Competitions', stats.total_competitions || 0, 'text-purple-400'],
          ['10% Fee (Demo)', `₹${Number(stats.platform_revenue || 0).toLocaleString()}`, 'text-cyan-400'],
        ].map(([label, val, cls]) => (
          <div key={label} className="s2e-card rounded-2xl p-4">
            <p className="text-[11px] font-semibold text-slate-400">{label}</p>
            <p className={`text-2xl font-extrabold mt-1 ${cls}`}>{val}</p>
          </div>
        ))}
      </div>

      <div className="flex gap-2 flex-wrap">
        {[
          ['students', 'Students & Verification'],
          ['assessments', `Skill Badge Reviews (${projectAssessments.filter((x) => x.evaluation_status === 'pending_review').length})`],
          ['partners', 'Businesses & Companies'],
          ['courses', 'Add Course'],
          ['projects', 'Projects & Transactions'],
          ['reports', 'Reports'],
        ].map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`px-4 py-2 rounded-xl text-xs font-bold ${
              tab === key ? 'bg-gradient-to-r from-blue-600 to-cyan-500 text-white' : 's2e-card text-slate-300'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'students' && (
        <div className="s2e-card rounded-2xl overflow-x-auto">
          <table className="min-w-full text-xs">
            <thead className="bg-slate-900/80 text-slate-400 text-left">
              <tr><th className="p-3">Student</th><th className="p-3">College & ID</th><th className="p-3">Verification</th><th className="p-3">Actions</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {students.map((s) => (
                <tr key={s.id}>
                  <td className="p-3"><p className="font-bold text-white">{s.name}</p><p className="text-slate-400">{s.email}</p></td>
                  <td className="p-3"><p className="text-slate-200">{s.college_name} ({s.department})</p><p className="text-slate-400">ID: {s.student_id_code}</p></td>
                  <td className="p-3"><span className="px-2.5 py-0.5 rounded-full font-bold capitalize bg-slate-800 text-cyan-300">{s.verification_status}</span></td>
                  <td className="p-3 flex gap-2 flex-wrap">
                    {s.verification_status !== 'verified' && (
                      <button onClick={() => verify(s.id, 'verified')} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Verify
                      </button>
                    )}
                    {s.verification_status === 'pending' && (
                      <button onClick={() => verify(s.id, 'rejected')} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600/30 text-rose-200 font-bold">
                        <XCircle className="w-3.5 h-3.5" /> Reject
                      </button>
                    )}
                    <button onClick={() => toggleUser(s.id, s.account_status)} className="px-2.5 py-1 rounded-lg border border-slate-700 text-slate-200 font-semibold">
                      {s.account_status === 'active' ? 'Suspend' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'assessments' && (
        <div className="space-y-4">
          <div className="s2e-card rounded-2xl p-4 grid sm:grid-cols-2 gap-3">
            <input type="number" min="0" max="100" value={reviewScore} onChange={(e) => setReviewScore(e.target.value)} placeholder="Score (0-100)" className="px-3.5 py-2 rounded-xl s2e-input text-xs" />
            <input value={reviewFeedback} onChange={(e) => setReviewFeedback(e.target.value)} placeholder="Reviewer feedback" className="px-3.5 py-2 rounded-xl s2e-input text-xs" />
          </div>
          {!projectAssessments.length ? (
            <p className="text-xs text-slate-400">No project assessment submissions yet.</p>
          ) : (
            projectAssessments.map((sub) => (
              <div key={sub.id} className="s2e-card rounded-2xl p-5 space-y-2 text-xs">
                <div className="flex justify-between items-center">
                  <strong className="text-white text-sm">{sub.student_name} — {sub.assessment_title}</strong>
                  <span className="px-2.5 py-0.5 rounded-full bg-slate-800 text-cyan-300 font-bold capitalize">{sub.evaluation_status.replace('_', ' ')}</span>
                </div>
                <p className="text-slate-300">{sub.explanation}</p>
                <div className="flex gap-3 text-blue-400">
                  {sub.github_url && <a href={sub.github_url} target="_blank" rel="noreferrer" className="underline">GitHub Repo</a>}
                  {sub.live_url && <a href={sub.live_url} target="_blank" rel="noreferrer" className="underline">Live Demo</a>}
                </div>
                {sub.evaluation_status === 'pending_review' && (
                  <div className="flex gap-2 pt-2">
                    <button onClick={() => reviewSubmission(sub.id, 'passed')} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold">
                      <Award className="w-3.5 h-3.5" /> Pass & Award "{sub.badge_name}"
                    </button>
                    <button onClick={() => reviewSubmission(sub.id, 'needs_revision')} className="px-3 py-1.5 rounded-lg bg-rose-600/30 text-rose-200 font-bold">
                      Request Revision
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'partners' && (
        <div className="s2e-card rounded-2xl overflow-x-auto">
          <table className="min-w-full text-xs">
            <thead className="bg-slate-900/80 text-slate-400 text-left">
              <tr><th className="p-3">Organization</th><th className="p-3">Role</th><th className="p-3">Status</th><th className="p-3">Action</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {partners.map((p) => (
                <tr key={p.id}>
                  <td className="p-3 font-bold text-white">{p.org_name || p.name} <span className="font-normal text-slate-400">({p.email})</span></td>
                  <td className="p-3 capitalize text-slate-300">{p.role} • {p.org_type}</td>
                  <td className="p-3 capitalize text-cyan-300">{p.account_status}</td>
                  <td className="p-3">
                    <button onClick={() => toggleUser(p.id, p.account_status)} className="px-2.5 py-1 rounded-lg border border-slate-700 text-slate-200 font-semibold">
                      {p.account_status === 'active' ? 'Suspend' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'courses' && (
        <form onSubmit={addCourse} className="s2e-card rounded-2xl p-6 space-y-4 max-w-xl">
          <h2 className="font-extrabold text-base text-white flex items-center gap-2"><Plus className="w-4 h-4 text-cyan-400" /> Add Free Course</h2>
          <input required placeholder="Course Title" value={courseForm.title} onChange={(e) => setCourseForm({ ...courseForm, title: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl s2e-input text-sm" />
          <div className="grid grid-cols-2 gap-3">
            <input required placeholder="Category" value={courseForm.category} onChange={(e) => setCourseForm({ ...courseForm, category: e.target.value })} className="px-3.5 py-2.5 rounded-xl s2e-input text-sm" />
            <select value={courseForm.difficulty} onChange={(e) => setCourseForm({ ...courseForm, difficulty: e.target.value })} className="px-3.5 py-2.5 rounded-xl s2e-input text-sm">
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </div>
          <textarea required rows={3} placeholder="Course description..." value={courseForm.description} onChange={(e) => setCourseForm({ ...courseForm, description: e.target.value })} className="w-full p-3 rounded-xl s2e-input text-sm" />
          <button className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 text-white text-xs font-bold">Create Course</button>
        </form>
      )}

      {tab === 'projects' && (
        <div className="grid md:grid-cols-2 gap-4">
          <div className="s2e-card rounded-2xl p-5 space-y-2">
            <h2 className="font-extrabold text-sm text-white">Project Listings ({projects.length})</h2>
            {projects.map((p) => (
              <div key={p.id} className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 text-xs flex justify-between">
                <div><strong className="text-white">{p.title}</strong><p className="text-slate-400">{p.business_name} • ₹{p.budget}</p></div>
                <span className="capitalize font-bold text-cyan-400">{p.status}</span>
              </div>
            ))}
          </div>
          <div className="s2e-card rounded-2xl p-5 space-y-2">
            <h2 className="font-extrabold text-sm text-white">Demo Transactions ({payments.length})</h2>
            {payments.map((pay) => (
              <div key={pay.id} className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 text-xs flex justify-between">
                <div><strong className="text-white">{pay.project_title}</strong><p className="text-slate-400">{pay.student_name} • Student: ₹{pay.student_amount} / Fee: ₹{pay.platform_fee}</p></div>
                <span className="capitalize font-bold text-emerald-400">{pay.status}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'reports' && (
        <div className="s2e-card rounded-2xl p-6 text-xs text-slate-300">
          {!reports.length ? 'No reported content in the moderation queue.' : reports.map((r) => (
            <div key={r.id} className="p-3 border-b border-slate-800">{r.target_type} #{r.target_id} — {r.reason}</div>
          ))}
        </div>
      )}
    </div>
  );
}
