import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, Building2, GraduationCap, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import BrandLogo from '../components/common/BrandLogo';

export default function RegisterPage() {
  const [role, setRole] = useState('student');
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    college_name: '',
    department: '',
    year_of_study: '2nd Year',
    student_id_code: '',
    college_email: '',
    skillsText: '',
    interestsText: '',
    business_name: '',
    category: 'Local Retail',
    city: '',
    company_name: '',
    industry: 'Software & Tech',
    company_size: '10-50',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { register } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const payload = {
        name: form.name,
        email: form.email,
        password: form.password,
        role,
        ...(role === 'student'
          ? {
              college_name: form.college_name,
              department: form.department,
              year_of_study: form.year_of_study,
              student_id_code: form.student_id_code,
              college_email: form.college_email || form.email,
              skills: form.skillsText.split(',').map((s) => s.trim()).filter(Boolean),
              interests: form.interestsText.split(',').map((s) => s.trim()).filter(Boolean),
            }
          : role === 'business'
          ? { business_name: form.business_name || form.name, category: form.category, city: form.city }
          : { company_name: form.company_name || form.name, industry: form.industry, company_size: form.company_size }),
      };
      await register(payload);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen s2e-mesh-bg s2e-grid-pattern flex items-center justify-center p-4 py-10">
      <div className="w-full max-w-2xl s2e-card rounded-3xl p-6 sm:p-8">
        <div className="flex items-center justify-between mb-6">
          <Link to="/"><BrandLogo light /></Link>
          <Link to="/login" className="text-xs font-bold text-cyan-400 hover:underline">
            Already have an account? Sign In
          </Link>
        </div>

        <h1 className="text-2xl font-extrabold text-white">Create your LEARN TO EARN account</h1>
        <p className="text-xs text-slate-400 mt-1">Choose your account type to get started.</p>

        <div className="grid grid-cols-3 gap-3 mt-5">
          {[
            ['student', 'Student', GraduationCap],
            ['business', 'Local Business', Building2],
            ['company', 'Company / Employer', Users],
          ].map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => setRole(key)}
              className={`p-3 rounded-2xl border text-left transition flex flex-col gap-1.5 ${
                role === key
                  ? 'border-cyan-400 bg-blue-600/25 text-white'
                  : 'border-slate-700 bg-slate-900/60 hover:bg-slate-800 text-slate-300'
              }`}
            >
              <Icon className="w-5 h-5 text-cyan-400" />
              <span className="text-xs font-bold">{label}</span>
            </button>
          ))}
        </div>

        {error && (
          <div className="mt-4 p-3 rounded-xl bg-rose-500/15 border border-rose-400/30 text-rose-200 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Full Name</label>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Your full name" className="w-full px-3.5 py-2.5 rounded-xl s2e-input text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Email Address</label>
              <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="name@college.edu" className="w-full px-3.5 py-2.5 rounded-xl s2e-input text-sm" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Password (min 6 characters)</label>
            <input required minLength={6} type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="••••••••" className="w-full px-3.5 py-2.5 rounded-xl s2e-input text-sm" />
          </div>

          {role === 'student' && (
            <div className="space-y-4 pt-2 border-t border-slate-800">
              <p className="text-xs font-bold text-cyan-400">College Verification Details (.edu / .ac.in emails verify automatically)</p>
              <div className="grid sm:grid-cols-2 gap-4">
                <input required placeholder="College Name" value={form.college_name} onChange={(e) => setForm({ ...form, college_name: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl s2e-input text-sm" />
                <input required placeholder="Department (e.g. CSE)" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl s2e-input text-sm" />
                <select value={form.year_of_study} onChange={(e) => setForm({ ...form, year_of_study: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl s2e-input text-sm">
                  <option>1st Year</option><option>2nd Year</option><option>3rd Year</option><option>4th Year</option>
                </select>
                <input required placeholder="Student ID / Roll No" value={form.student_id_code} onChange={(e) => setForm({ ...form, student_id_code: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl s2e-input text-sm" />
                <input placeholder="College Email (for verification)" value={form.college_email} onChange={(e) => setForm({ ...form, college_email: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl s2e-input text-sm" />
                <input placeholder="Skills (comma separated)" value={form.skillsText} onChange={(e) => setForm({ ...form, skillsText: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl s2e-input text-sm" />
              </div>
              <input placeholder="Interests (e.g. Web Development, Python, UI/UX)" value={form.interestsText} onChange={(e) => setForm({ ...form, interestsText: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl s2e-input text-sm" />
            </div>
          )}

          {role === 'business' && (
            <div className="grid sm:grid-cols-3 gap-4 pt-2 border-t border-slate-800">
              <input required placeholder="Business Name" value={form.business_name} onChange={(e) => setForm({ ...form, business_name: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl s2e-input text-sm" />
              <input required placeholder="Category (e.g. Cafe, Retail)" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl s2e-input text-sm" />
              <input required placeholder="City" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl s2e-input text-sm" />
            </div>
          )}

          {role === 'company' && (
            <div className="grid sm:grid-cols-3 gap-4 pt-2 border-t border-slate-800">
              <input required placeholder="Company Name" value={form.company_name} onChange={(e) => setForm({ ...form, company_name: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl s2e-input text-sm" />
              <input required placeholder="Industry" value={form.industry} onChange={(e) => setForm({ ...form, industry: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl s2e-input text-sm" />
              <input placeholder="Size (e.g. 50-200)" value={form.company_size} onChange={(e) => setForm({ ...form, company_size: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl s2e-input text-sm" />
            </div>
          )}

          <button type="submit" disabled={loading} className="w-full py-3 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 text-white font-bold text-sm flex items-center justify-center gap-2">
            <span>{loading ? 'Creating account...' : 'Create Account'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
