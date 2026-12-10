import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Award, CheckCircle2, Code2, Copy, ExternalLink, GraduationCap, ShieldCheck, Star } from 'lucide-react';
import { portfolioApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import BrandLogo from '../components/common/BrandLogo';

export default function PortfolioPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const targetId = id || user?.id;
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!targetId) return;
    portfolioApi
      .get(targetId)
      .then((res) => setData(res.portfolio))
      .catch((e) => setError(e.message));
  }, [targetId]);

  const shareUrl = `${window.location.origin}/portfolio/${targetId}`;
  const copyLink = () => {
    navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (error) return <div className="p-8 text-center text-rose-400 font-semibold">{error}</div>;
  if (!data) return <div className="p-8 text-center text-slate-400">Loading verified portfolio...</div>;

  const { student, verifiedBadges, certificates, assessments, practicalSubmissions = [], completedProjects } = data;

  return (
    <div className="min-h-screen s2e-mesh-bg s2e-grid-pattern text-slate-100">
      {!user && (
        <header className="bg-[#070B19]/90 border-b border-slate-800 px-6 h-16 flex items-center justify-between">
          <Link to="/"><BrandLogo light /></Link>
          <Link to="/register" className="px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 text-white text-xs font-bold">Join LEARN TO EARN</Link>
        </header>
      )}

      <div className="max-w-5xl mx-auto p-4 sm:p-8 space-y-6">
        <div className="s2e-card rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-white">{student.name}</h1>
              {student.verification_status === 'verified' && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-xs font-bold">
                  <ShieldCheck className="w-3.5 h-3.5" /> Verified Student
                </span>
              )}
            </div>
            <p className="text-sm font-semibold text-cyan-400 flex items-center gap-1.5">
              <GraduationCap className="w-4 h-4" />
              {student.college_name} • {student.department} ({student.year_of_study})
            </p>
            {student.bio && <p className="text-sm text-slate-300 max-w-2xl">{student.bio}</p>}
          </div>

          <button onClick={copyLink} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 text-white text-xs font-bold self-start">
            <Copy className="w-4 h-4" />
            {copied ? 'Link Copied!' : 'Share Portfolio Link'}
          </button>
        </div>

        <section className="s2e-card rounded-2xl p-6">
          <h2 className="font-extrabold text-base text-white mb-3 flex items-center gap-2">
            <Award className="w-5 h-5 text-cyan-400" /> Verified Skill Badges (Assessment-Backed)
          </h2>
          {!verifiedBadges.length ? (
            <p className="text-sm text-slate-400">No verified badges yet. Badges appear only after passing official practical assessments.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {verifiedBadges.map((b) => (
                <span key={b} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-500/15 text-cyan-300 border border-cyan-400/30 text-xs font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5" /> {b}
                </span>
              ))}
            </div>
          )}
        </section>

        <section className="s2e-card rounded-2xl p-6 space-y-4">
          <h2 className="font-extrabold text-base text-white">Completed Paid Projects & Client Reviews</h2>
          {!completedProjects.length ? (
            <p className="text-sm text-slate-400">No completed projects yet.</p>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {completedProjects.map((proj) => (
                <article key={proj.id} className="rounded-2xl border border-slate-800 p-4 bg-slate-900/70 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-bold text-sm text-white">{proj.title}</h3>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-blue-500/20 text-blue-300">{proj.category}</span>
                  </div>
                  <p className="text-xs text-slate-400">Client: <strong className="text-slate-200">{proj.business_name}</strong></p>
                  {proj.submission_notes && <p className="text-xs text-slate-300">{proj.submission_notes}</p>}
                  {proj.deliverable_url && (
                    <a href={proj.deliverable_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-bold text-cyan-400 hover:underline">
                      View Deliverable <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  {proj.client_review && (
                    <div className="pt-2 border-t border-slate-800 text-xs text-slate-300">
                      <span className="inline-flex items-center gap-1 font-bold text-amber-400">
                        <Star className="w-3.5 h-3.5 fill-amber-400" /> {proj.rating}/5
                      </span>{' '}
                      — “{proj.client_review}”
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>

        <div className="grid md:grid-cols-3 gap-6">
          <section className="s2e-card rounded-2xl p-6 space-y-3">
            <h2 className="font-extrabold text-sm text-white">Course Certificates</h2>
            {!certificates.length ? <p className="text-xs text-slate-400">No completed courses yet.</p> : certificates.map((c) => (
              <div key={c.id} className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 text-xs">
                <p className="font-bold text-white">{c.title}</p>
                <p className="text-cyan-400">{c.certificate_code}</p>
              </div>
            ))}
          </section>

          <section className="s2e-card rounded-2xl p-6 space-y-3">
            <h2 className="font-extrabold text-sm text-white">Practical Assignments</h2>
            {!practicalSubmissions.length ? <p className="text-xs text-slate-400">No practical tasks submitted yet.</p> : practicalSubmissions.map((ps) => (
              <div key={ps.id} className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 text-xs">
                <p className="font-bold text-white flex items-center gap-1.5"><Code2 className="w-3.5 h-3.5 text-purple-400" /> {ps.title}</p>
                <p className="text-slate-400">{ps.category} • {ps.level}</p>
              </div>
            ))}
          </section>

          <section className="s2e-card rounded-2xl p-6 space-y-3">
            <h2 className="font-extrabold text-sm text-white">Assessment Scores</h2>
            {!assessments.length ? <p className="text-xs text-slate-400">No passed assessments yet.</p> : assessments.map((a) => (
              <div key={a.id} className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 flex justify-between items-center text-xs">
                <div><p className="font-bold text-white">{a.title}</p><p className="text-slate-400">{a.skill_name}</p></div>
                <span className="font-extrabold text-emerald-400">{a.score}%</span>
              </div>
            ))}
          </section>
        </div>
      </div>
    </div>
  );
}
