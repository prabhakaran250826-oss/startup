import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, CheckCircle2, Info, MapPin, Plus, Search, Trophy } from 'lucide-react';
import { competitionsApi } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function CompetitionsPage() {
  const { user } = useAuth();
  const isOrg = user?.role === 'company' || user?.role === 'business';
  const [competitions, setCompetitions] = useState([]);
  const [filters, setFilters] = useState({ q: '', category: 'all', tech: '', location: '' });
  const [applyTarget, setApplyTarget] = useState(null);
  const [subUrl, setSubUrl] = useState('');
  const [subNotes, setSubNotes] = useState('');
  const [notice, setNotice] = useState('');

  // Company / Business create state
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({
    title: '',
    description: '',
    skill_category: 'Web Development',
    technologies: 'React, Tailwind CSS',
    eligibility: 'Verified College Students',
    challenge_details: '',
    location: 'Remote',
    deadline: '',
  });
  const [manageComp, setManageComp] = useState(null);
  const [apps, setApps] = useState([]);

  const load = useCallback(async () => {
    const res = await competitionsApi.list(filters);
    setCompetitions(res.competitions || []);
  }, [filters]);

  useEffect(() => {
    load();
  }, [load]);

  const submitEntry = async (e) => {
    e.preventDefault();
    await competitionsApi.apply(applyTarget.id, { submission_url: subUrl, submission_notes: subNotes });
    setApplyTarget(null);
    setSubUrl('');
    setSubNotes('');
    setNotice('Competition entry submitted!');
    await load();
  };

  const createComp = async (e) => {
    e.preventDefault();
    await competitionsApi.create({
      ...form,
      technologies: form.technologies.split(',').map((s) => s.trim()).filter(Boolean),
    });
    setShowCreate(false);
    setNotice('Skill competition published!');
    await load();
  };

  const openManage = async (comp) => {
    setManageComp(comp);
    const res = await competitionsApi.applications(comp.id);
    setApps(res.applications || []);
  };

  const updateApp = async (appId, status) => {
    await competitionsApi.updateApplication(manageComp.id, appId, { status });
    await openManage(manageComp);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-white flex items-center gap-2">
            <Trophy className="w-6 h-6 text-amber-400" /> Apply for Competition
          </h1>
          <p className="text-sm text-slate-400">
            Search company skill competitions and selection challenges—separate from regular paid internships.
          </p>
        </div>
        {isOrg && (
          <button onClick={() => setShowCreate(!showCreate)} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 text-white text-xs font-bold self-start">
            <Plus className="w-4 h-4" /> Create Skill Competition
          </button>
        )}
      </div>

      <div className="p-3.5 rounded-2xl s2e-card border-amber-500/30 text-xs text-amber-200 flex items-center gap-2">
        <Info className="w-4 h-4 text-amber-400 flex-shrink-0" />
        <span>Participating in or winning a competition showcases your work to employers, but does not automatically guarantee an internship. Companies make final selection decisions.</span>
      </div>

      {notice && (
        <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> {notice}
        </div>
      )}

      {/* Dedicated Competition Search Box */}
      <div className="s2e-card rounded-2xl p-4 grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input placeholder="Competition or company name..." value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })} className="w-full pl-9 pr-3 py-2 rounded-xl s2e-input text-xs" />
        </div>
        <select value={filters.category} onChange={(e) => setFilters({ ...filters, category: e.target.value })} className="px-3 py-2 rounded-xl s2e-input text-xs">
          <option value="all">All Skill Categories</option>
          <option>Web Development</option>
          <option>Python Programming</option>
          <option>Artificial Intelligence</option>
          <option>UI/UX Design</option>
        </select>
        <input placeholder="Technology (React, Python...)" value={filters.tech} onChange={(e) => setFilters({ ...filters, tech: e.target.value })} className="px-3 py-2 rounded-xl s2e-input text-xs" />
        <input placeholder="Location (Remote, Chennai...)" value={filters.location} onChange={(e) => setFilters({ ...filters, location: e.target.value })} className="px-3 py-2 rounded-xl s2e-input text-xs" />
      </div>

      {isOrg && showCreate && (
        <form onSubmit={createComp} className="s2e-card rounded-3xl p-6 space-y-4">
          <h2 className="font-extrabold text-base text-white">Create Company Skill Competition</h2>
          <div className="grid sm:grid-cols-2 gap-3">
            <input required placeholder="Competition Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="px-3.5 py-2.5 rounded-xl s2e-input text-xs" />
            <input required placeholder="Skill Category" value={form.skill_category} onChange={(e) => setForm({ ...form, skill_category: e.target.value })} className="px-3.5 py-2.5 rounded-xl s2e-input text-xs" />
            <input required placeholder="Technologies (comma separated)" value={form.technologies} onChange={(e) => setForm({ ...form, technologies: e.target.value })} className="px-3.5 py-2.5 rounded-xl s2e-input text-xs" />
            <input required placeholder="Location" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="px-3.5 py-2.5 rounded-xl s2e-input text-xs" />
            <input required placeholder="Eligibility" value={form.eligibility} onChange={(e) => setForm({ ...form, eligibility: e.target.value })} className="px-3.5 py-2.5 rounded-xl s2e-input text-xs" />
            <input required type="date" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} className="px-3.5 py-2.5 rounded-xl s2e-input text-xs" />
          </div>
          <textarea required rows={2} placeholder="Competition description..." value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full p-3 rounded-xl s2e-input text-xs" />
          <textarea required rows={3} placeholder="Challenge details & submission requirements..." value={form.challenge_details} onChange={(e) => setForm({ ...form, challenge_details: e.target.value })} className="w-full p-3 rounded-xl s2e-input text-xs" />
          <button className="px-5 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold">Publish Competition</button>
        </form>
      )}

      {/* Competition Cards */}
      <div className="grid md:grid-cols-2 gap-4">
        {competitions.map((c) => (
          <article key={c.id} className="s2e-card s2e-3d rounded-2xl p-6 flex flex-col justify-between gap-4">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-purple-500/20 text-purple-300">{c.skill_category}</span>
                <span className="text-[11px] font-bold uppercase text-emerald-400">{c.status}</span>
              </div>
              <h3 className="font-extrabold text-base text-white">{c.title}</h3>
              <p className="text-xs font-semibold text-cyan-300">{c.company_name || 'Partner Organization'}</p>
              <p className="text-xs text-slate-300">{c.description}</p>
              <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 text-xs text-slate-300">
                <strong>Challenge:</strong> {c.challenge_details}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {c.technologies?.map((t) => (
                  <span key={t} className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-200">{t}</span>
                ))}
              </div>
              <div className="flex items-center gap-4 text-[11px] text-slate-400 pt-1">
                <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /> {c.location}</span>
                <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5" /> Deadline: {new Date(c.deadline).toLocaleDateString()}</span>
              </div>
            </div>

            {isOrg && c.company_id === user.id ? (
              <button onClick={() => openManage(c)} className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold">
                Review Submissions ({c.applicant_count || 0})
              </button>
            ) : !isOrg && c.my_application ? (
              <span className="text-xs font-bold px-3 py-2 rounded-xl bg-blue-600/20 border border-blue-500/30 text-blue-200 capitalize text-center">
                Status: {c.my_application.status}
              </span>
            ) : !isOrg ? (
              <button onClick={() => setApplyTarget(c)} className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 text-white text-xs font-bold">
                Apply & Submit Challenge
              </button>
            ) : null}
          </article>
        ))}
      </div>

      {applyTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
          <form onSubmit={submitEntry} className="s2e-card rounded-3xl max-w-lg w-full p-6 space-y-4">
            <h2 className="font-extrabold text-lg text-white">Enter: {applyTarget.title}</h2>
            <p className="text-xs text-slate-300">{applyTarget.challenge_details}</p>
            <input placeholder="GitHub Repo / Live Demo URL" value={subUrl} onChange={(e) => setSubUrl(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl s2e-input text-xs" />
            <textarea required rows={4} placeholder="Explain your competition solution..." value={subNotes} onChange={(e) => setSubNotes(e.target.value)} className="w-full p-3 rounded-xl s2e-input text-xs" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setApplyTarget(null)} className="px-4 py-2 rounded-xl border border-slate-700 text-xs font-bold text-slate-300">Cancel</button>
              <button className="px-5 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 text-white text-xs font-bold">Submit Entry</button>
            </div>
          </form>
        </div>
      )}

      {manageComp && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
          <div className="s2e-card rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <h2 className="font-extrabold text-base text-white">Submissions: {manageComp.title}</h2>
              <button onClick={() => setManageComp(null)} className="text-xs font-bold text-slate-400">Close</button>
            </div>
            {!apps.length ? <p className="text-xs text-slate-400">No submissions yet.</p> : apps.map((a) => (
              <div key={a.id} className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-2 text-xs">
                <div className="flex justify-between items-center">
                  <strong className="text-white text-sm">{a.student_name} ({a.college_name})</strong>
                  <Link to={`/portfolio/${a.student_id}`} target="_blank" className="text-cyan-400 font-bold hover:underline">Portfolio →</Link>
                </div>
                {a.submission_url && <a href={a.submission_url} target="_blank" rel="noreferrer" className="text-blue-400 underline block">{a.submission_url}</a>}
                <p className="text-slate-300">{a.submission_notes}</p>
                <div className="flex justify-between items-center pt-1">
                  <span className="capitalize font-bold text-cyan-300">Status: {a.status}</span>
                  <div className="flex gap-1.5">
                    {['shortlisted', 'interview', 'selected', 'not_selected'].map((st) => (
                      <button key={st} onClick={() => updateApp(a.id, st)} className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-bold capitalize">
                        {st.replace('_', ' ')}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
