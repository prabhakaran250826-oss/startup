import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, Lock, Mail, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import BrandLogo from '../components/common/BrandLogo';

const DEMO_ACCOUNTS = [
  { label: 'Verified Student (Arjun)', email: 'arjun.student@college.edu', badge: 'Student', color: 'bg-blue-500/20 text-blue-300 border-blue-400/30' },
  { label: 'Unverified Student (Priya)', email: 'priya.pending@college.edu', badge: 'Pending', color: 'bg-amber-500/20 text-amber-300 border-amber-400/30' },
  { label: 'Local Business (GreenLeaf Cafe)', email: 'cafe@localbusiness.in', badge: 'Business', color: 'bg-cyan-500/20 text-cyan-300 border-cyan-400/30' },
  { label: 'Company Employer (TechSpark)', email: 'talent@techspark.io', badge: 'Company', color: 'bg-purple-500/20 text-purple-300 border-purple-400/30' },
  { label: 'Platform Admin', email: 'admin@LEARN TO EARN.io', badge: 'Admin', color: 'bg-slate-700 text-slate-200 border-slate-600' },
];

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { login, demoLogin } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDemo = async (demoEmail) => {
    setError('');
    setLoading(true);
    try {
      await demoLogin(demoEmail);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen s2e-mesh-bg s2e-grid-pattern flex items-center justify-center p-4">
      <div className="w-full max-w-4xl grid md:grid-cols-2 gap-6 items-stretch">
        <div className="s2e-card rounded-3xl p-7 sm:p-8 flex flex-col justify-between">
          <div>
            <Link to="/" className="inline-block mb-6">
              <BrandLogo light showTagline />
            </Link>
            <h1 className="text-2xl font-extrabold text-white">Sign in to LEARN TO EARN</h1>
            <p className="text-sm text-slate-400 mt-1">Access your student, business, company, or admin portal.</p>

            {error && (
              <div className="mt-4 p-3 rounded-xl bg-rose-500/15 border border-rose-400/30 text-rose-200 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Email Address</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@college.edu" className="w-full pl-10 pr-4 py-2.5 rounded-xl s2e-input text-sm" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" className="w-full pl-10 pr-4 py-2.5 rounded-xl s2e-input text-sm" />
                </div>
              </div>

              <button type="submit" disabled={loading} className="w-full py-3 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 text-white font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-60">
                <span>{loading ? 'Signing in...' : 'Sign In'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>

          <p className="text-xs text-slate-400 mt-6 text-center">
            New to LEARN TO EARN?{' '}
            <Link to="/register" className="font-bold text-cyan-400 hover:underline">
              Create an account
            </Link>
          </p>
        </div>

        <div className="s2e-card rounded-3xl p-7 sm:p-8 flex flex-col justify-between border-cyan-500/25">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-500/15 text-cyan-300 text-xs font-bold mb-4">
              <Sparkles className="w-3.5 h-3.5" /> Startup Demo Mode
            </div>
            <h2 className="text-xl font-extrabold text-white">One-Click Judge Demo Accounts</h2>
            <p className="text-xs text-slate-300 mt-1 leading-relaxed">
              Test every role immediately using seeded sample accounts (password: <code className="text-cyan-300">Demo@123</code>).
            </p>

            <div className="mt-5 space-y-2.5">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  disabled={loading}
                  onClick={() => handleDemo(acc.email)}
                  className="w-full p-3 rounded-2xl bg-slate-900/80 hover:bg-slate-800 border border-slate-700/80 flex items-center justify-between text-left transition"
                >
                  <div>
                    <p className="text-sm font-bold text-white">{acc.label}</p>
                    <p className="text-[11px] text-slate-400">{acc.email}</p>
                  </div>
                  <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${acc.color}`}>
                    {acc.badge}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <p className="text-[11px] text-slate-400 mt-6">
            Sample data is clearly labeled as demo data and separated from real user accounts.
          </p>
        </div>
      </div>
    </div>
  );
}
