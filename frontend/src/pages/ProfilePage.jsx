import React, { useState } from 'react';
import { CheckCircle2, ShieldCheck } from 'lucide-react';
import { authApi } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function ProfilePage() {
  const { user, refreshUser, logout } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [bio, setBio] = useState(user?.profile?.bio || user?.profile?.description || '');
  const [goal, setGoal] = useState(user?.profile?.career_goal || '');
  const [skills, setSkills] = useState((user?.profile?.skills || []).join(', '));
  const [saved, setSaved] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    await authApi.updateProfile({
      name,
      ...(user.role === 'student'
        ? { bio, career_goal: goal, skills: skills.split(',').map((s) => s.trim()).filter(Boolean) }
        : { description: bio }),
    });
    await refreshUser();
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-white">Profile & Account Settings</h1>
        <p className="text-sm text-slate-400">Update your profile details and manage account preferences.</p>
      </div>

      {saved && (
        <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> Profile saved!
        </div>
      )}

      <form onSubmit={save} className="s2e-card rounded-3xl p-6 space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">Full Name</label>
          <input value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl s2e-input text-sm" />
        </div>

        {user?.role === 'student' && (
          <>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Career Goal</label>
              <input value={goal} onChange={(e) => setGoal(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl s2e-input text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Skills (comma separated)</label>
              <input value={skills} onChange={(e) => setSkills(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl s2e-input text-sm" />
            </div>
          </>
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">Bio / Description</label>
          <textarea rows={4} value={bio} onChange={(e) => setBio(e.target.value)} className="w-full p-3 rounded-xl s2e-input text-sm" />
        </div>

        <button className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 text-white text-xs font-bold">
          Save Changes
        </button>
      </form>

      <div className="s2e-card rounded-3xl p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div>
            <p className="text-sm font-bold text-white">{user?.email}</p>
            <p className="text-xs text-slate-400 capitalize">Role: <span className="text-cyan-400 font-semibold">{user?.role}</span></p>
          </div>
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-bold">
            <ShieldCheck className="w-3.5 h-3.5" /> Active
          </span>
        </div>
        <p className="text-xs text-slate-300">
          AI Provider: Demo AI Assistant & Recommender active (configure <code className="bg-slate-800 px-1.5 py-0.5 rounded text-cyan-300">GEMINI_API_KEY</code> in <code className="bg-slate-800 px-1.5 py-0.5 rounded">backend/.env</code> for live Gemini).
        </p>
        <button onClick={logout} className="px-4 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/30 text-rose-200 text-xs font-bold">
          Sign Out
        </button>
      </div>
    </div>
  );
}
