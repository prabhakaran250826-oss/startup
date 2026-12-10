import React, { useCallback, useEffect, useState } from 'react';
import { Award, CheckCircle2, Clock, ExternalLink, FileArchive, GitBranch, Upload } from 'lucide-react';
import { assessmentsApi } from '../api/client';

export default function SkillTestsPage() {
  const [assessments, setAssessments] = useState([]);
  const [active, setActive] = useState(null);
  const [githubUrl, setGithubUrl] = useState('');
  const [liveUrl, setLiveUrl] = useState('');
  const [explanation, setExplanation] = useState('');
  const [file, setFile] = useState(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const res = await assessmentsApi.list();
    setAssessments(res.assessments || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const submitProject = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      const fd = new FormData();
      fd.append('github_url', githubUrl);
      fd.append('live_url', liveUrl);
      fd.append('explanation', explanation);
      if (file) fd.append('file', file);
      const res = await assessmentsApi.submitProject(active.id, fd);
      setNotice(`${res.message} (Automated pre-check score: ${res.auto_score}%)`);
      setActive(null);
      setGithubUrl('');
      setLiveUrl('');
      setExplanation('');
      setFile(null);
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) return <div className="p-8 text-sm text-slate-400">Loading practical skill assessments...</div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-white">Practical Skill Assessments</h1>
        <p className="text-sm text-slate-400">
          Prove what you can actually build. Submit a real project (GitHub, Live URL, or ZIP) to earn verified skill badges.
        </p>
      </div>

      {notice && (
        <div className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0" /> {notice}
        </div>
      )}
      {error && (
        <div className="p-4 rounded-2xl bg-rose-500/15 border border-rose-400/30 text-rose-200 text-xs font-semibold">
          {error}
        </div>
      )}

      {active ? (
        <form onSubmit={submitProject} className="s2e-card rounded-3xl p-6 space-y-5">
          <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
            <div>
              <span className="text-xs font-bold text-cyan-400">{active.category} • Target Badge: {active.badge_name}</span>
              <h2 className="text-xl font-extrabold text-white mt-1">{active.title}</h2>
            </div>
            <button type="button" onClick={() => setActive(null)} className="text-xs font-bold text-slate-400 hover:text-white">
              Cancel
            </button>
          </div>

          <div className="p-4 rounded-2xl bg-blue-600/15 border border-blue-500/30 text-xs text-blue-100 space-y-2">
            <p className="font-bold text-white">Project Requirement:</p>
            <p>{active.practical_prompt}</p>
          </div>

          <div className="space-y-1.5">
            <p className="text-xs font-bold text-white">Evaluation Criteria:</p>
            <div className="grid sm:grid-cols-2 gap-2">
              {active.criteria?.map((c) => (
                <div key={c} className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-800 text-xs text-slate-300">
                  ✓ {c}
                </div>
              ))}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1 flex items-center gap-1.5">
                <GitBranch className="w-3.5 h-3.5" /> GitHub Repository URL
              </label>
              <input value={githubUrl} onChange={(e) => setGithubUrl(e.target.value)} placeholder="https://github.com/username/project" className="w-full px-3.5 py-2.5 rounded-xl s2e-input text-xs" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1 flex items-center gap-1.5">
                <ExternalLink className="w-3.5 h-3.5" /> Live Deployment URL
              </label>
              <input value={liveUrl} onChange={(e) => setLiveUrl(e.target.value)} placeholder="https://my-project.vercel.app" className="w-full px-3.5 py-2.5 rounded-xl s2e-input text-xs" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1 flex items-center gap-1.5">
              <FileArchive className="w-3.5 h-3.5" /> Upload Project ZIP / File (optional)
            </label>
            <input type="file" onChange={(e) => setFile(e.target.files?.[0] || null)} className="text-xs text-slate-300" />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Project Explanation & Architecture Notes</label>
            <textarea required rows={4} value={explanation} onChange={(e) => setExplanation(e.target.value)} placeholder="Explain what you built, technologies used, and how you tested responsiveness..." className="w-full p-3 rounded-xl s2e-input text-xs" />
          </div>

          <button type="submit" className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 text-white text-xs font-bold">
            <Upload className="w-4 h-4" /> Submit Project for Verification
          </button>
        </form>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {assessments.map((test) => {
            const sub = test.latest_project_submission;
            return (
              <div key={test.id} className="s2e-card s2e-3d rounded-2xl p-6 flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-blue-500/20 text-blue-300">{test.category}</span>
                    {test.passed ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-300 bg-emerald-500/20 px-2.5 py-0.5 rounded-full border border-emerald-400/30">
                        <Award className="w-3.5 h-3.5" /> {test.badge_name}
                      </span>
                    ) : sub?.evaluation_status === 'pending_review' ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-300 bg-amber-500/20 px-2.5 py-0.5 rounded-full">
                        <Clock className="w-3.5 h-3.5" /> Pending Review ({sub.auto_score}% pre-check)
                      </span>
                    ) : (
                      <span className="text-xs text-slate-400">Not Verified Yet</span>
                    )}
                  </div>

                  <h3 className="font-extrabold text-base text-white">{test.title}</h3>
                  <p className="text-xs text-slate-300 leading-relaxed">{test.practical_prompt}</p>

                  {sub?.reviewer_feedback && (
                    <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 text-xs text-slate-300">
                      <strong>Reviewer Feedback:</strong> {sub.reviewer_feedback} {sub.final_score != null ? `(${sub.final_score}%)` : ''}
                    </div>
                  )}
                </div>

                <button
                  onClick={() => setActive(test)}
                  className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 text-white text-xs font-bold"
                >
                  {test.passed ? 'Submit Updated Project' : sub?.evaluation_status === 'needs_revision' ? 'Resubmit Project' : 'Start Project Assessment'}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
