import React, { useCallback, useEffect, useState } from 'react';
import { Award, BookOpen, CheckCircle2, Code2, ExternalLink, Globe, Search, Send, Sparkles, Upload } from 'lucide-react';
import { coursesApi, practicalApi } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function LearnSkillsPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState('discover');
  const [courses, setCourses] = useState([]);
  const [selected, setSelected] = useState(null);
  const [aiForm, setAiForm] = useState({ interests: '', skills: '', goal: '' });
  const [aiRec, setAiRec] = useState(null);

  // Live Discovery
  const [discQuery, setDiscQuery] = useState('');
  const [discFilters, setDiscFilters] = useState({ category: 'all', level: 'all', certificateOnly: false });
  const [discovery, setDiscovery] = useState({ liveStatus: 'loading', statusMessage: '', checkedAt: '', courses: [] });

  // Practical Tasks
  const [modules, setModules] = useState([]);
  const [taskCategory, setTaskCategory] = useState('Web Development');
  const [selectedMod, setSelectedMod] = useState(null);
  const [subUrl, setSubUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [file, setFile] = useState(null);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const loadCourses = useCallback(async () => {
    const res = await coursesApi.list();
    setCourses(res.courses || []);
    setSelected((prev) => (prev ? res.courses.find((c) => c.id === prev.id) || res.courses[0] : res.courses[0] || null));
  }, []);

  const loadPractical = useCallback(async () => {
    const res = await practicalApi.list();
    setModules(res.modules || []);
    setSelectedMod((prev) => prev || res.modules?.[0] || null);
  }, []);

  const loadDiscovery = useCallback(async () => {
    const res = await coursesApi.discover({
      q: discQuery,
      category: discFilters.category,
      level: discFilters.level,
      certificateOnly: discFilters.certificateOnly ? 'true' : 'false',
    });
    setDiscovery(res);
  }, [discQuery, discFilters]);

  useEffect(() => {
    loadCourses();
    loadPractical();
    loadDiscovery();
  }, [loadCourses, loadPractical, loadDiscovery]);

  const enroll = async (courseId) => {
    setBusy(true);
    await coursesApi.enroll(courseId);
    await loadCourses();
    setBusy(false);
  };

  const completeLesson = async (courseId, lessonId) => {
    setBusy(true);
    await coursesApi.completeLesson(courseId, lessonId);
    await loadCourses();
    setBusy(false);
  };

  const getRecommendation = async (e) => {
    e.preventDefault();
    setBusy(true);
    const res = await coursesApi.recommend({
      interests: aiForm.interests.split(',').map((s) => s.trim()).filter(Boolean),
      skills: aiForm.skills.split(',').map((s) => s.trim()).filter(Boolean),
      goal: aiForm.goal,
    });
    setAiRec(res);
    setBusy(false);
  };

  const submitTask = async (e) => {
    e.preventDefault();
    const fd = new FormData();
    fd.append('submission_url', subUrl);
    fd.append('code_or_notes', notes);
    if (file) fd.append('file', file);
    const res = await practicalApi.submit(selectedMod.id, fd);
    setNotice(res.feedback);
    setSubUrl('');
    setNotes('');
    setFile(null);
    await loadPractical();
  };

  const taskCategories = [...new Set(modules.map((m) => m.category))];
  const filteredModules = modules.filter((m) => m.category === taskCategory);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-white">Learn & Practice Free Skills</h1>
          <p className="text-sm text-slate-400">Discover live free courses, build hands-on practical tasks, and track guided certificates.</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {[
            ['discover', 'Live Free Courses'],
            ['practical', 'Practical Tasks'],
            ['guided', 'Guided & My Learning'],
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
      </div>

      {notice && (
        <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> {notice}
        </div>
      )}

      {tab === 'discover' && (
        <div className="space-y-5">
          <div className={`p-3.5 rounded-2xl border text-xs flex flex-wrap items-center justify-between gap-2 ${
            discovery.liveStatus === 'live'
              ? 'bg-emerald-500/10 border-emerald-400/30 text-emerald-200'
              : 'bg-amber-500/10 border-amber-400/30 text-amber-200'
          }`}>
            <span className="flex items-center gap-2 font-semibold">
              <Globe className="w-4 h-4" />
              {discovery.liveStatus === 'live' ? 'LIVE API CONNECTED:' : 'FALLBACK VERIFIED LINKS:'} {discovery.statusMessage}
            </span>
            {discovery.checkedAt && <span className="text-[11px] opacity-80">Checked: {new Date(discovery.checkedAt).toLocaleTimeString()}</span>}
          </div>

          <div className="s2e-card rounded-2xl p-4 grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="relative lg:col-span-2">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input value={discQuery} onChange={(e) => setDiscQuery(e.target.value)} placeholder="Search free courses (Python, React, AI...)" className="w-full pl-9 pr-3 py-2 rounded-xl s2e-input text-xs" />
            </div>
            <select value={discFilters.category} onChange={(e) => setDiscFilters({ ...discFilters, category: e.target.value })} className="px-3 py-2 rounded-xl s2e-input text-xs">
              <option value="all">All Categories</option>
              <option>Web Development</option><option>Python Programming</option><option>Artificial Intelligence</option><option>Data Science</option>
            </select>
            <select value={discFilters.level} onChange={(e) => setDiscFilters({ ...discFilters, level: e.target.value })} className="px-3 py-2 rounded-xl s2e-input text-xs">
              <option value="all">All Levels</option><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option>
            </select>
            <label className="flex items-center gap-2 text-xs text-slate-200 px-2">
              <input type="checkbox" checked={discFilters.certificateOnly} onChange={(e) => setDiscFilters({ ...discFilters, certificateOnly: e.target.checked })} />
              Certificate Verified Only
            </label>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {discovery.courses.map((c) => (
              <article key={c.id} className="s2e-card s2e-3d rounded-2xl p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-blue-500/20 text-blue-300">{c.provider}</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 uppercase">Free</span>
                  </div>
                  <h3 className="font-extrabold text-sm text-white">{c.title}</h3>
                  <p className="text-xs text-slate-300 line-clamp-3">{c.description}</p>
                </div>
                <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-[11px]">
                  <span className="text-slate-400 capitalize">{c.difficulty} • {c.certificateAvailable ? 'Certificate Available' : 'No Verified Cert'}</span>
                  <a href={c.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-bold text-cyan-400 hover:underline">
                    Open <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {tab === 'practical' && (
        <div className="space-y-5">
          <div className="flex gap-2 flex-wrap">
            {taskCategories.map((cat) => (
              <button
                key={cat}
                onClick={() => {
                  setTaskCategory(cat);
                  const first = modules.find((m) => m.category === cat);
                  if (first) setSelectedMod(first);
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold ${
                  taskCategory === cat ? 'bg-blue-600 text-white' : 's2e-card text-slate-300'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="grid lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-4 space-y-3">
              {filteredModules.map((m) => (
                <button key={m.id} onClick={() => setSelectedMod(m)} className={`w-full text-left p-4 rounded-2xl border ${selectedMod?.id === m.id ? 's2e-card border-cyan-400' : 's2e-card hover:border-slate-600'}`}>
                  <div className="flex justify-between text-[10px] font-bold uppercase">
                    <span className="text-cyan-400">{m.level}</span>
                    {m.submission && <span className="text-emerald-400">✓ Done</span>}
                  </div>
                  <p className="font-bold text-sm text-white mt-1">{m.title}</p>
                </button>
              ))}
            </div>

            {selectedMod && (
              <div className="lg:col-span-8 s2e-card rounded-3xl p-6 space-y-5">
                <div>
                  <span className="text-xs font-bold text-cyan-400 uppercase">{selectedMod.category} • {selectedMod.level}</span>
                  <h2 className="text-xl font-extrabold text-white mt-1">{selectedMod.title}</h2>
                  <p className="text-sm text-slate-300 mt-1">{selectedMod.short_explanation}</p>
                </div>

                {selectedMod.code_example && (
                  <pre className="p-4 rounded-2xl bg-[#050814] border border-slate-800 text-xs text-cyan-300 overflow-x-auto">
                    {selectedMod.code_example}
                  </pre>
                )}

                <ul className="space-y-1.5 text-xs text-slate-300">
                  {selectedMod.steps?.map((st, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="w-5 h-5 rounded-full bg-blue-600/30 text-cyan-300 font-bold flex items-center justify-center flex-shrink-0 text-[10px]">{idx + 1}</span>
                      <span>{st}</span>
                    </li>
                  ))}
                </ul>

                <div className="p-4 rounded-2xl bg-blue-600/15 border border-blue-500/30 text-xs text-blue-100">
                  <strong>Your Task:</strong> {selectedMod.task_prompt}
                </div>

                <form onSubmit={submitTask} className="space-y-3 pt-2 border-t border-slate-800">
                  <h3 className="font-bold text-sm text-white flex items-center gap-2"><Code2 className="w-4 h-4 text-cyan-400" /> Submit Practical Task</h3>
                  <input placeholder="Live URL or GitHub link (optional)" value={subUrl} onChange={(e) => setSubUrl(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl s2e-input text-xs" />
                  <textarea required rows={3} placeholder="Paste your code or describe your completed work..." value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full p-3 rounded-xl s2e-input text-xs" />
                  <div className="flex items-center justify-between flex-wrap gap-3">
                    <label className="text-xs text-slate-300 flex items-center gap-2">
                      <Upload className="w-3.5 h-3.5" />
                      <input type="file" onChange={(e) => setFile(e.target.files?.[0] || null)} />
                    </label>
                    <button className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 text-white text-xs font-bold">
                      <Send className="w-3.5 h-3.5" /> Submit Task
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'guided' && (
        <div className="space-y-6">
          <section className="s2e-card rounded-3xl p-6 bg-gradient-to-r from-purple-600/15 to-blue-600/15 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h2 className="font-extrabold text-base text-white flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-cyan-400" /> AI Course & Learning Path Advisor
              </h2>
              {aiRec && (
                <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-slate-900 border border-cyan-500/30 text-cyan-300">
                  AI-Generated • {aiRec.provider} {aiRec.isDemoAi ? '(Demo)' : ''}
                </span>
              )}
            </div>
            <form onSubmit={getRecommendation} className="grid sm:grid-cols-4 gap-3">
              <input placeholder="Interests (Web, AI)" value={aiForm.interests} onChange={(e) => setAiForm({ ...aiForm, interests: e.target.value })} className="px-3.5 py-2.5 rounded-xl s2e-input text-xs" />
              <input placeholder="Current skills (HTML)" value={aiForm.skills} onChange={(e) => setAiForm({ ...aiForm, skills: e.target.value })} className="px-3.5 py-2.5 rounded-xl s2e-input text-xs" />
              <input placeholder="Career goal" value={aiForm.goal} onChange={(e) => setAiForm({ ...aiForm, goal: e.target.value })} className="px-3.5 py-2.5 rounded-xl s2e-input text-xs" />
              <button disabled={busy} className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 text-white font-bold text-xs">Get AI Roadmap</button>
            </form>
            {aiRec && (
              <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-2 text-xs">
                <p className="text-slate-200">{aiRec.reasoning}</p>
                <ul className="space-y-1 font-semibold text-cyan-300">{aiRec.roadmap?.map((step, i) => <li key={i}>• {step}</li>)}</ul>
              </div>
            )}
          </section>

          <div className="grid lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 space-y-3">
              {courses.map((course) => (
                <button key={course.id} onClick={() => setSelected(course)} className={`w-full text-left p-4 rounded-2xl border transition ${selected?.id === course.id ? 's2e-card border-cyan-400' : 's2e-card hover:border-slate-600'}`}>
                  <span className="text-[11px] font-bold text-cyan-400">{course.category}</span>
                  <h3 className="font-bold text-sm text-white mt-1">{course.title}</h3>
                  {course.enrollment && <p className="text-[11px] text-emerald-400 mt-1 font-bold">Progress: {course.enrollment.progress_percent}%</p>}
                </button>
              ))}
            </div>
            {selected && (
              <div className="lg:col-span-7 s2e-card rounded-3xl p-6 space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div><h2 className="text-xl font-extrabold text-white">{selected.title}</h2><p className="text-sm text-slate-300 mt-1">{selected.description}</p></div>
                  {user?.role === 'student' && !selected.enrollment && (
                    <button disabled={busy} onClick={() => enroll(selected.id)} className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold">Enroll Free</button>
                  )}
                </div>
                {selected.enrollment?.status === 'completed' && (
                  <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 text-xs font-bold flex items-center gap-2">
                    <Award className="w-4 h-4" /> Completed! Certificate: {selected.enrollment.certificate_code}
                  </div>
                )}
                <div className="space-y-3">
                  {selected.lessons?.map((lesson, idx) => {
                    const done = selected.enrollment?.completed_lessons?.includes(lesson.id);
                    return (
                      <div key={lesson.id} className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-2">
                        <p className="font-bold text-sm text-white flex items-center gap-2"><BookOpen className="w-4 h-4 text-cyan-400" /> {idx + 1}. {lesson.title}</p>
                        <p className="text-xs text-slate-300">{lesson.content}</p>
                        {user?.role === 'student' && (
                          done ? <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-400"><CheckCircle2 className="w-4 h-4" /> Completed</span>
                            : <button disabled={busy} onClick={() => completeLesson(selected.id, lesson.id)} className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-bold">Mark Complete</button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
