import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, GraduationCap, Info, Plus } from 'lucide-react';
import { internshipsApi } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function InternshipsPage() {
  const { user } = useAuth();
  const isOrg = user?.role === 'company' || user?.role === 'business';
  const [internships, setInternships] = useState([]);
  const [applyTarget, setApplyTarget] = useState(null);
  const [coverNote, setCoverNote] = useState('');
  const [challengeSub, setChallengeSub] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({
    title: '', role_description: '', required_skills: 'React, Python', duration_months: '3',
    stipend_monthly: '12000', selection_method: 'portfolio', challenge_prompt: '', location: 'Remote / Hybrid',
  });
  const [selectedIntern, setSelectedIntern] = useState(null);
  const [applicants, setApplicants] = useState([]);

  const load = useCallback(async () => {
    const res = await internshipsApi.list();
    setInternships(res.internships || []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const submitApply = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await internshipsApi.apply(applyTarget.id, { cover_note: coverNote, challenge_submission: challengeSub || null });
      setApplyTarget(null);
      setCoverNote('');
      setChallengeSub('');
      setNotice('Internship application submitted!');
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const createInternship = async (e) => {
    e.preventDefault();
    await internshipsApi.create({
      ...form,
      required_skills: form.required_skills.split(',').map((s) => s.trim()).filter(Boolean),
      duration_months: Number(form.duration_months),
      stipend_monthly: Number(form.stipend_monthly),
    });
    setShowCreate(false);
    setNotice('Paid internship posted!');
    await load();
  };

  const openApplicants = async (intern) => {
    setSelectedIntern(intern);
    const res = await internshipsApi.applicants(intern.id);
    setApplicants(res.applicants || []);
  };

  const updateCandidate = async (appId, status) => {
    await internshipsApi.updateApplicant(selectedIntern.id, appId, { status });
    await openApplicants(selectedIntern);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-white">Paid Internships</h1>
          <p className="text-sm text-slate-400">Direct company internship opportunities. (Looking for company challenges? Visit Apply for Competition.)</p>
        </div>
        {isOrg && (
          <button onClick={() => setShowCreate(!showCreate)} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 text-white text-xs font-bold self-start">
            <Plus className="w-4 h-4" /> Post Paid Internship
          </button>
        )}
      </div>

      <div className="p-3.5 rounded-2xl s2e-card text-xs text-slate-300 flex items-center gap-2">
        <Info className="w-4 h-4 text-cyan-400 flex-shrink-0" />
        <span>Completing courses or badges strengthens your portfolio, but does not guarantee an internship. Employers make final hiring decisions.</span>
      </div>

      {notice && <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 text-xs font-semibold flex items-center gap-2"><CheckCircle2 className="w-4 h-4" />{notice}</div>}
      {error && <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-400/30 text-rose-200 text-xs">{error}</div>}

      {isOrg && showCreate && (
        <form onSubmit={createInternship} className="s2e-card rounded-3xl p-6 space-y-4">
          <h2 className="font-extrabold text-base text-white">Create Paid Internship</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <input required placeholder="Role Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="px-3.5 py-2.5 rounded-xl s2e-input text-sm" />
            <input required placeholder="Required skills (comma separated)" value={form.required_skills} onChange={(e) => setForm({ ...form, required_skills: e.target.value })} className="px-3.5 py-2.5 rounded-xl s2e-input text-sm" />
            <input required type="number" min="1" placeholder="Duration (months)" value={form.duration_months} onChange={(e) => setForm({ ...form, duration_months: e.target.value })} className="px-3.5 py-2.5 rounded-xl s2e-input text-sm" />
            <input required type="number" min="1000" placeholder="Monthly Stipend (₹)" value={form.stipend_monthly} onChange={(e) => setForm({ ...form, stipend_monthly: e.target.value })} className="px-3.5 py-2.5 rounded-xl s2e-input text-sm" />
            <select value={form.selection_method} onChange={(e) => setForm({ ...form, selection_method: e.target.value })} className="px-3.5 py-2.5 rounded-xl s2e-input text-sm">
              <option value="portfolio">Method 1: Portfolio-Based Selection</option>
              <option value="skill_challenge">Method 2: Skill-Challenge Selection</option>
            </select>
            <input placeholder="Location" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="px-3.5 py-2.5 rounded-xl s2e-input text-sm" />
          </div>
          {form.selection_method === 'skill_challenge' && (
            <textarea required placeholder="Skill Challenge Prompt..." value={form.challenge_prompt} onChange={(e) => setForm({ ...form, challenge_prompt: e.target.value })} className="w-full p-3 rounded-xl s2e-input text-sm" />
          )}
          <textarea required rows={3} placeholder="Role description..." value={form.role_description} onChange={(e) => setForm({ ...form, role_description: e.target.value })} className="w-full p-3 rounded-xl s2e-input text-sm" />
          <button className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 text-white text-xs font-bold">Publish Internship</button>
        </form>
      )}

      <div className="grid md:grid-cols-2 gap-4">
        {internships.map((i) => (
          <div key={i.id} className="s2e-card s2e-3d rounded-2xl p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-cyan-300 bg-cyan-500/15 px-2.5 py-0.5 rounded-full">
                  {i.selection_method === 'portfolio' ? 'Portfolio-Based' : 'Skill-Challenge'}
                </span>
                <span className="text-xs font-semibold text-slate-400">{i.duration_months} mo • {i.location}</span>
              </div>
              <h3 className="font-extrabold text-base text-white flex items-center gap-2">
                <GraduationCap className="w-4 h-4 text-blue-400" /> {i.title}
              </h3>
              <p className="text-xs font-semibold text-slate-300">{i.company_name} • {i.industry}</p>
              <p className="text-xs text-slate-300 leading-relaxed">{i.role_description}</p>
              <div className="flex flex-wrap gap-1.5">
                {i.required_skills?.map((s) => <span key={s} className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-300">{s}</span>)}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-800 flex items-center justify-between">
              <span className="font-extrabold text-sm text-emerald-400">₹{Number(i.stipend_monthly).toLocaleString()}/month</span>
              {isOrg && i.company_id === user.id ? (
                <button onClick={() => openApplicants(i)} className="px-4 py-2 rounded-xl bg-slate-800 text-white text-xs font-bold">
                  Review Candidates ({i.applicant_count || 0})
                </button>
              ) : !isOrg && i.my_application ? (
                <span className="text-xs font-bold px-3 py-1.5 rounded-xl bg-blue-500/20 text-blue-300 capitalize">Status: {i.my_application.status}</span>
              ) : !isOrg ? (
                <button onClick={() => setApplyTarget(i)} className="px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 text-white text-xs font-bold">
                  Apply for Internship
                </button>
              ) : null}
            </div>
          </div>
        ))}
      </div>

      {applyTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
          <form onSubmit={submitApply} className="s2e-card rounded-3xl max-w-lg w-full p-6 space-y-4">
            <h2 className="font-extrabold text-lg text-white">Apply: {applyTarget.title}</h2>
            <p className="text-xs text-slate-400">Your LEARN TO EARN verified portfolio is automatically attached.</p>
            <textarea required rows={3} placeholder="Why are you a great fit?" value={coverNote} onChange={(e) => setCoverNote(e.target.value)} className="w-full p-3 rounded-xl s2e-input text-sm" />
            {applyTarget.selection_method === 'skill_challenge' && (
              <div className="space-y-2">
                <p className="text-xs font-bold text-cyan-300">Skill Challenge: {applyTarget.challenge_prompt}</p>
                <textarea required rows={4} placeholder="Enter your challenge solution..." value={challengeSub} onChange={(e) => setChallengeSub(e.target.value)} className="w-full p-3 rounded-xl s2e-input text-sm" />
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setApplyTarget(null)} className="px-4 py-2 rounded-xl border border-slate-700 text-xs font-bold text-slate-300">Cancel</button>
              <button className="px-5 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 text-white text-xs font-bold">Submit Application</button>
            </div>
          </form>
        </div>
      )}

      {selectedIntern && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
          <div className="s2e-card rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <h2 className="font-extrabold text-base text-white">Candidates: {selectedIntern.title}</h2>
              <button onClick={() => setSelectedIntern(null)} className="text-xs font-bold text-slate-400">Close</button>
            </div>
            {!applicants.length ? <p className="text-xs text-slate-400">No candidates yet.</p> : applicants.map((a) => (
              <div key={a.id} className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-2">
                <div className="flex justify-between items-center">
                  <div><p className="font-bold text-sm text-white">{a.student_name}</p><p className="text-xs text-slate-400">{a.college_name} • {a.completed_projects} completed projects</p></div>
                  <Link to={`/portfolio/${a.student_id}`} target="_blank" className="text-xs font-bold text-cyan-400 hover:underline">View Portfolio →</Link>
                </div>
                <p className="text-xs text-slate-300">{a.cover_note}</p>
                {a.challenge_submission && <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200"><strong>Challenge:</strong> {a.challenge_submission}</div>}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-xs font-bold capitalize text-cyan-300">Status: {a.status}</span>
                  <div className="flex gap-1.5 flex-wrap">
                    {['shortlisted', 'interview', 'selected', 'rejected'].map((st) => (
                      <button key={st} onClick={() => updateCandidate(a.id, st)} className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-[11px] font-bold capitalize">{st}</button>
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
