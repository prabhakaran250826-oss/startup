import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Lock, MessageSquare, Plus, Search, ShieldCheck, Star, Upload } from 'lucide-react';
import { projectsApi } from '../api/client';
import { useAuth } from '../context/AuthContext';

const CATEGORIES = [
  'all', 'Website Development', 'Poster and Banner Design', 'Logo Design', 'Data Entry',
  'Social Media Management', 'Video Editing', 'Presentation Design', 'Python Programming', 'Digital Marketing',
];

export default function ProjectsPage() {
  const { user } = useAuth();
  const isBusiness = user?.role === 'business';
  const [tab, setTab] = useState('browse');
  const [projects, setProjects] = useState([]);
  const [myProjects, setMyProjects] = useState([]);
  const [filters, setFilters] = useState({ category: 'all', skill: '', maxBudget: '' });
  const [applyModal, setApplyModal] = useState(null);
  const [proposal, setProposal] = useState('');
  const [days, setDays] = useState('5');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Student active workspace modal
  const [activeWork, setActiveWork] = useState(null);
  const [deliverableUrl, setDeliverableUrl] = useState('');
  const [workNotes, setWorkNotes] = useState('');
  const [workFile, setWorkFile] = useState(null);

  // Business state
  const [showCreate, setShowCreate] = useState(false);
  const [newProj, setNewProj] = useState({
    title: '', description: '', category: 'Website Development', required_skills: 'HTML/CSS, React',
    required_badge: 'HTML & CSS Verified', budget: '2000', deadline: '',
  });
  const [selectedProj, setSelectedProj] = useState(null);
  const [applicants, setApplicants] = useState([]);
  const [reviewForm, setReviewForm] = useState({ rating: '5', comment: '' });
  const [chatMsgs, setChatMsgs] = useState([]);
  const [chatText, setChatText] = useState('');

  const load = useCallback(async () => {
    try {
      if (isBusiness) {
        const res = await projectsApi.mine();
        setProjects(res.projects || []);
      } else {
        const [allRes, mineRes] = await Promise.all([projectsApi.list(filters), projectsApi.mine()]);
        setProjects(allRes.projects || []);
        setMyProjects(mineRes.projects || []);
      }
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }, [isBusiness, filters]);

  useEffect(() => {
    load();
  }, [load]);

  const submitApply = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await projectsApi.apply(applyModal.id, { proposal, estimated_days: Number(days) });
      setApplyModal(null);
      setProposal('');
      setNotice('Application submitted!');
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const openStudentWorkspace = async (p) => {
    setActiveWork(p);
    const res = await projectsApi.messages(p.id).catch(() => ({ messages: [] }));
    setChatMsgs(res.messages || []);
  };

  const submitStudentWork = async (e) => {
    e.preventDefault();
    const fd = new FormData();
    fd.append('deliverable_url', deliverableUrl);
    fd.append('notes', workNotes);
    if (workFile) fd.append('file', workFile);
    await projectsApi.submitWork(activeWork.id, fd);
    setNotice('Deliverables submitted to the client!');
    setActiveWork(null);
    await load();
  };

  const createProject = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await projectsApi.create({
        ...newProj,
        required_skills: newProj.required_skills.split(',').map((s) => s.trim()).filter(Boolean),
        budget: Number(newProj.budget),
      });
      setShowCreate(false);
      setNotice('Project posted!');
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const openManage = async (proj) => {
    setSelectedProj(proj);
    const [appsRes, msgRes] = await Promise.all([
      projectsApi.applications(proj.id),
      proj.assigned_student_id ? projectsApi.messages(proj.id).catch(() => ({ messages: [] })) : Promise.resolve({ messages: [] }),
    ]);
    setApplicants(appsRes.applications || []);
    setChatMsgs(msgRes.messages || []);
  };

  const decide = async (appId, decision) => {
    await projectsApi.decide(selectedProj.id, appId, decision);
    await load();
    await openManage(selectedProj);
  };

  const completeProject = async (e) => {
    e.preventDefault();
    await projectsApi.complete(selectedProj.id, { rating: Number(reviewForm.rating), comment: reviewForm.comment });
    setNotice('Project marked completed and 90/10 demo payment released!');
    setSelectedProj(null);
    await load();
  };

  const sendMsg = async (e, projectId) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    await projectsApi.sendMessage(projectId, chatText);
    setChatText('');
    const res = await projectsApi.messages(projectId);
    setChatMsgs(res.messages || []);
  };

  const verifiedStudent = user?.profile?.verification_status === 'verified';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-white">{isBusiness ? 'Manage Your Projects' : 'Paid Projects Marketplace'}</h1>
          <p className="text-sm text-slate-400">Transparent 90/10 split: 90% goes to the student, 10% platform service fee.</p>
        </div>
        {isBusiness ? (
          <button onClick={() => setShowCreate(!showCreate)} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 text-white text-xs font-bold self-start">
            <Plus className="w-4 h-4" /> Post Paid Project
          </button>
        ) : (
          <div className="flex gap-2">
            <button onClick={() => setTab('browse')} className={`px-4 py-2 rounded-xl text-xs font-bold ${tab === 'browse' ? 'bg-gradient-to-r from-blue-600 to-cyan-500 text-white' : 's2e-card text-slate-300'}`}>
              Browse Projects
            </button>
            <button onClick={() => setTab('mine')} className={`px-4 py-2 rounded-xl text-xs font-bold ${tab === 'mine' ? 'bg-gradient-to-r from-blue-600 to-cyan-500 text-white' : 's2e-card text-slate-300'}`}>
              My Applications & Active ({myProjects.length})
            </button>
          </div>
        )}
      </div>

      {error && <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-400/30 text-rose-200 text-xs flex items-center gap-2"><AlertCircle className="w-4 h-4" /><span>{error}</span></div>}
      {notice && <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 text-xs font-semibold flex items-center gap-2"><CheckCircle2 className="w-4 h-4" /><span>{notice}</span></div>}

      {!isBusiness && !verifiedStudent && (
        <div className="p-4 rounded-2xl bg-amber-500/15 border border-amber-400/30 text-amber-200 text-xs flex items-center gap-2">
          <Lock className="w-4 h-4 flex-shrink-0" />
          <span>Your student verification is pending. Verified status is required before applying to paid projects.</span>
        </div>
      )}

      {isBusiness && showCreate && (
        <form onSubmit={createProject} className="s2e-card rounded-3xl p-6 space-y-4">
          <h2 className="font-extrabold text-base text-white">Post a New Paid Project</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <input required placeholder="Project Title" value={newProj.title} onChange={(e) => setNewProj({ ...newProj, title: e.target.value })} className="px-3.5 py-2.5 rounded-xl s2e-input text-sm" />
            <select value={newProj.category} onChange={(e) => setNewProj({ ...newProj, category: e.target.value })} className="px-3.5 py-2.5 rounded-xl s2e-input text-sm">
              {CATEGORIES.filter((c) => c !== 'all').map((c) => <option key={c}>{c}</option>)}
            </select>
            <input required placeholder="Required skills (comma separated)" value={newProj.required_skills} onChange={(e) => setNewProj({ ...newProj, required_skills: e.target.value })} className="px-3.5 py-2.5 rounded-xl s2e-input text-sm" />
            <input placeholder="Required Verified Badge (optional)" value={newProj.required_badge} onChange={(e) => setNewProj({ ...newProj, required_badge: e.target.value })} className="px-3.5 py-2.5 rounded-xl s2e-input text-sm" />
            <input required type="number" min="200" placeholder="Budget (₹)" value={newProj.budget} onChange={(e) => setNewProj({ ...newProj, budget: e.target.value })} className="px-3.5 py-2.5 rounded-xl s2e-input text-sm" />
            <input required type="date" value={newProj.deadline} onChange={(e) => setNewProj({ ...newProj, deadline: e.target.value })} className="px-3.5 py-2.5 rounded-xl s2e-input text-sm" />
          </div>
          <textarea required rows={3} placeholder="Describe requirements and deliverables..." value={newProj.description} onChange={(e) => setNewProj({ ...newProj, description: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl s2e-input text-sm" />
          <button type="submit" className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 text-white font-bold text-xs">Publish Project</button>
        </form>
      )}

      {!isBusiness && tab === 'mine' ? (
        <div className="grid md:grid-cols-2 gap-4">
          {!myProjects.length ? (
            <p className="text-sm text-slate-400">You haven’t applied to any projects yet.</p>
          ) : (
            myProjects.map((p) => (
              <div key={p.id} className="s2e-card s2e-3d rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-cyan-400">{p.business_name}</span>
                  <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-200 capitalize">
                    App: {p.application_status} • {p.status}
                  </span>
                </div>
                <h3 className="font-extrabold text-base text-white">{p.title}</h3>
                <p className="text-xs text-slate-300">Your 90% Share: <strong className="text-emerald-400">₹{p.student_share}</strong></p>
                {p.application_status === 'accepted' && (
                  <button onClick={() => openStudentWorkspace(p)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 text-white text-xs font-bold">
                    <MessageSquare className="w-3.5 h-3.5" /> Open Workspace & Submit Work
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      ) : (
        <>
          {!isBusiness && (
            <div className="s2e-card rounded-2xl p-4 grid sm:grid-cols-3 gap-3">
              <select value={filters.category} onChange={(e) => setFilters({ ...filters, category: e.target.value })} className="px-3 py-2 rounded-xl s2e-input text-sm">
                {CATEGORIES.map((c) => <option key={c} value={c}>{c === 'all' ? 'All Categories' : c}</option>)}
              </select>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input placeholder="Filter by skill (React, Python)" value={filters.skill} onChange={(e) => setFilters({ ...filters, skill: e.target.value })} className="w-full pl-9 pr-3 py-2 rounded-xl s2e-input text-sm" />
              </div>
              <input type="number" placeholder="Max budget (₹)" value={filters.maxBudget} onChange={(e) => setFilters({ ...filters, maxBudget: e.target.value })} className="px-3 py-2 rounded-xl s2e-input text-sm" />
            </div>
          )}

          <div className="grid md:grid-cols-2 gap-4">
            {projects.map((p) => {
              const hasBadge = !p.required_badge || user?.verifiedBadges?.includes(p.required_badge);
              return (
                <article key={p.id} className="s2e-card s2e-3d rounded-2xl p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-blue-500/20 text-blue-300">{p.category}</span>
                      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-300 capitalize">{p.status.replace('_', ' ')}</span>
                    </div>
                    <h3 className="font-extrabold text-base text-white">{p.title}</h3>
                    <p className="text-xs text-slate-300 leading-relaxed">{p.description}</p>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {p.required_skills?.map((s) => <span key={s} className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-300">{s}</span>)}
                      {p.required_badge && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-400/30">
                          <ShieldCheck className="w-3 h-3" /> {p.required_badge}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-800 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-extrabold text-base text-emerald-400">₹{Number(p.budget).toLocaleString()}</p>
                      <p className="text-[11px] text-slate-400">90% Student: ₹{Math.round(Number(p.budget) * 0.9).toLocaleString()}</p>
                    </div>
                    {isBusiness ? (
                      <button onClick={() => openManage(p)} className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold">
                        Manage ({p.applicant_count || 0})
                      </button>
                    ) : p.my_application_status ? (
                      <span className="text-xs font-bold px-3 py-1.5 rounded-xl bg-blue-500/20 text-blue-300 capitalize">Applied: {p.my_application_status}</span>
                    ) : (
                      <button
                        disabled={!verifiedStudent || !hasBadge}
                        onClick={() => setApplyModal(p)}
                        className="px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 disabled:from-slate-800 disabled:to-slate-800 disabled:text-slate-500 text-white text-xs font-bold"
                      >
                        {!verifiedStudent ? 'Verify Account' : !hasBadge ? 'Badge Required' : 'Apply Now'}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}

      {applyModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
          <form onSubmit={submitApply} className="s2e-card rounded-3xl max-w-lg w-full p-6 space-y-4">
            <h2 className="text-lg font-extrabold text-white">Apply: {applyModal.title}</h2>
            <div className="p-3 rounded-xl bg-cyan-500/15 border border-cyan-400/30 text-xs text-cyan-200">
              <strong>Revenue Share:</strong> Gross Budget ₹{applyModal.budget} → You receive <strong>90% (₹{applyModal.student_share})</strong>, LEARN TO EARN fee is 10% (₹{applyModal.platform_fee}).
            </div>
            <textarea required rows={4} placeholder="Write a short proposal..." value={proposal} onChange={(e) => setProposal(e.target.value)} className="w-full p-3 rounded-xl s2e-input text-sm" />
            <input required type="number" min="1" max="60" placeholder="Estimated days" value={days} onChange={(e) => setDays(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl s2e-input text-sm" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setApplyModal(null)} className="px-4 py-2 rounded-xl border border-slate-700 text-xs font-bold text-slate-300">Cancel</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 text-white text-xs font-bold">Submit Proposal</button>
            </div>
          </form>
        </div>
      )}

      {activeWork && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
          <div className="s2e-card rounded-3xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <h2 className="font-extrabold text-base text-white">{activeWork.title}</h2>
              <button onClick={() => setActiveWork(null)} className="text-xs font-bold text-slate-400">Close</button>
            </div>
            <div className="space-y-2">
              <h3 className="font-bold text-xs text-slate-300">Client Discussion</h3>
              <div className="max-h-36 overflow-y-auto bg-slate-900/70 p-3 rounded-xl border border-slate-800 space-y-1.5 text-xs">
                {!chatMsgs.length ? <p className="text-slate-400">No messages yet.</p> : chatMsgs.map((m) => (
                  <p key={m.id}><strong className="text-white">{m.sender_name}:</strong> <span className="text-slate-300">{m.message}</span></p>
                ))}
              </div>
              <form onSubmit={(e) => sendMsg(e, activeWork.id)} className="flex gap-2">
                <input value={chatText} onChange={(e) => setChatText(e.target.value)} placeholder="Write a message..." className="flex-1 px-3 py-2 rounded-xl s2e-input text-xs" />
                <button className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold">Send</button>
              </form>
            </div>
            {activeWork.status !== 'completed' && (
              <form onSubmit={submitStudentWork} className="space-y-3 border-t border-slate-800 pt-4">
                <h3 className="font-bold text-sm text-white flex items-center gap-1.5"><Upload className="w-4 h-4 text-cyan-400" /> Submit Completed Work</h3>
                <input placeholder="Deliverable link (GitHub / Drive / Live URL)" value={deliverableUrl} onChange={(e) => setDeliverableUrl(e.target.value)} className="w-full px-3.5 py-2 rounded-xl s2e-input text-xs" />
                <input type="file" onChange={(e) => setWorkFile(e.target.files?.[0] || null)} className="w-full text-xs text-slate-300" />
                <textarea required rows={3} placeholder="Describe what you built..." value={workNotes} onChange={(e) => setWorkNotes(e.target.value)} className="w-full p-3 rounded-xl s2e-input text-xs" />
                <button className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 text-white text-xs font-bold">Submit Deliverables</button>
              </form>
            )}
          </div>
        </div>
      )}

      {selectedProj && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
          <div className="s2e-card rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div><h2 className="text-lg font-extrabold text-white">{selectedProj.title}</h2><p className="text-xs text-slate-400 capitalize">Status: {selectedProj.status.replace('_', ' ')}</p></div>
              <button onClick={() => setSelectedProj(null)} className="text-xs font-bold text-slate-400">Close</button>
            </div>
            <section className="space-y-2">
              <h3 className="font-bold text-sm text-white">Student Applications</h3>
              {!applicants.length ? <p className="text-xs text-slate-400">No applications yet.</p> : applicants.map((a) => (
                <div key={a.id} className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div><p className="font-bold text-sm text-white">{a.student_name}</p><p className="text-xs text-slate-400">{a.college_name} • {a.completed_projects} completed projects</p></div>
                    <Link to={`/portfolio/${a.student_id}`} target="_blank" className="text-xs font-bold text-cyan-400 hover:underline">View Portfolio →</Link>
                  </div>
                  <p className="text-xs text-slate-300">{a.proposal}</p>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xs font-bold capitalize text-cyan-300">Status: {a.status}</span>
                    {a.status === 'pending' && (
                      <div className="flex gap-2">
                        <button onClick={() => decide(a.id, 'accepted')} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold">Accept</button>
                        <button onClick={() => decide(a.id, 'rejected')} className="px-3 py-1.5 rounded-lg bg-rose-600/30 text-rose-200 text-xs font-bold">Reject</button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </section>
            {selectedProj.assigned_student_id && (
              <>
                <section className="space-y-2 border-t border-slate-800 pt-4">
                  <h3 className="font-bold text-sm text-white flex items-center gap-1.5"><MessageSquare className="w-4 h-4 text-cyan-400" /> Project Messages</h3>
                  <div className="max-h-40 overflow-y-auto space-y-2 bg-slate-900/70 p-3 rounded-xl border border-slate-800">
                    {!chatMsgs.length ? <p className="text-xs text-slate-400">No messages yet.</p> : chatMsgs.map((m) => (
                      <div key={m.id} className="text-xs"><strong className="text-white">{m.sender_name}:</strong> <span className="text-slate-300">{m.message}</span></div>
                    ))}
                  </div>
                  <form onSubmit={(e) => sendMsg(e, selectedProj.id)} className="flex gap-2">
                    <input value={chatText} onChange={(e) => setChatText(e.target.value)} placeholder="Message assigned student..." className="flex-1 px-3 py-2 rounded-xl s2e-input text-xs" />
                    <button className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold">Send</button>
                  </form>
                </section>
                {selectedProj.status !== 'completed' && (
                  <form onSubmit={completeProject} className="space-y-3 border-t border-slate-800 pt-4">
                    <h3 className="font-bold text-sm text-white flex items-center gap-1.5"><Star className="w-4 h-4 text-amber-400" /> Approve Work & Release 90/10 Demo Payment</h3>
                    <select value={reviewForm.rating} onChange={(e) => setReviewForm({ ...reviewForm, rating: e.target.value })} className="px-3 py-2 rounded-xl s2e-input text-xs">
                      <option value="5">5 / 5 — Excellent</option><option value="4">4 / 5 — Very Good</option><option value="3">3 / 5 — Good</option>
                    </select>
                    <textarea required placeholder="Write a client review..." value={reviewForm.comment} onChange={(e) => setReviewForm({ ...reviewForm, comment: e.target.value })} className="w-full p-3 rounded-xl s2e-input text-xs" />
                    <button className="px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold">Mark Completed & Release Demo Payout</button>
                  </form>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
