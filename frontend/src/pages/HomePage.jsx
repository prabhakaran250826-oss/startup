import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  Briefcase,
  Building2,
  CheckCircle2,
  ChevronDown,
  GraduationCap,
  Layers,
  Mail,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
  Wallet,
} from 'lucide-react';
import BrandLogo from '../components/common/BrandLogo';

const JOURNEY = [
  ['1', 'Register', 'Verify college ID'],
  ['2', 'Learn', 'Practical tasks'],
  ['3', 'Test Skills', 'Real project tests'],
  ['4', 'Projects', 'Solve client tasks'],
  ['5', 'Earn', '90% payout to you'],
  ['6', 'Portfolio', 'Verified proof'],
  ['7', 'Opportunities', 'Internships & contests'],
];

const FAQS = [
  {
    q: 'How do practical skill tests work?',
    a: 'Instead of simple multiple-choice quizzes, LEARN TO EARN evaluates real projects you build—such as a responsive portfolio website or Python CSV tool. Submit your GitHub repo, live URL, or ZIP file for verification.',
  },
  {
    q: 'How does the 90% / 10% payment model work?',
    a: 'When a local business accepts your proposal on a ₹2,000 task, 90% (₹1,800) goes to you and 10% (₹200) is the proposed platform service fee. Demo mode clearly labels simulated transactions.',
  },
  {
    q: 'What is the difference between Paid Internships and Apply for Competition?',
    a: 'Paid Internships are direct company roles where you apply with your portfolio. Apply for Competition lets you discover and enter company skill challenges. Neither guarantees an internship—employers make the final selection.',
  },
];

export default function HomePage() {
  const [openFaq, setOpenFaq] = useState(0);
  const [contact, setContact] = useState({ name: '', email: '', message: '' });
  const [sent, setSent] = useState(false);

  const handleContact = (e) => {
    e.preventDefault();
    setSent(true);
    setContact({ name: '', email: '', message: '' });
  };

  return (
    <div className="min-h-screen s2e-mesh-bg s2e-grid-pattern text-slate-100">
      {/* Navbar */}
      <header className="sticky top-0 z-40 bg-[#070B19]/85 backdrop-blur-xl border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/"><BrandLogo light /></Link>
          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-slate-300">
            <a href="#how-it-works" className="hover:text-cyan-400">How It Works</a>
            <a href="#features" className="hover:text-cyan-400">Features</a>
            <a href="#benefits" className="hover:text-cyan-400">Who It’s For</a>
            <a href="#faq" className="hover:text-cyan-400">FAQ</a>
            <a href="#contact" className="hover:text-cyan-400">Contact</a>
          </nav>
          <div className="flex items-center gap-2.5">
            <Link to="/login" className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-200 hover:bg-slate-800 transition">
              Sign In
            </Link>
            <Link to="/register" className="px-4 py-2 rounded-xl text-sm font-bold bg-gradient-to-r from-blue-600 to-cyan-500 hover:opacity-95 text-white shadow-lg shadow-blue-600/25 transition">
              Get Started
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="pt-16 pb-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-cyan-500/10 border border-cyan-400/30 text-cyan-300 text-xs font-bold">
              <Sparkles className="w-3.5 h-3.5" />
              Practical Skills • Real Project Proof • Paid Opportunities
            </div>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-tight">
              Learn Skills.{' '}
              <span className="bg-gradient-to-r from-blue-400 via-cyan-300 to-purple-400 bg-clip-text text-transparent">
                Build Proof.
              </span>{' '}
              Earn Opportunities.
            </h1>
            <p className="text-base sm:text-lg text-slate-300 max-w-2xl leading-relaxed">
              LEARN TO EARN helps college students learn through hands-on tasks, prove skills with real project assessments,
              earn 90% payouts on local business projects, and unlock paid internships & company competitions.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link to="/register" className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 text-white font-bold text-sm shadow-xl shadow-blue-600/25 hover:scale-[1.02] transition">
                Get Started Free <ArrowRight className="w-4 h-4" />
              </Link>
              <a href="#how-it-works" className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl s2e-card text-slate-100 font-bold text-sm hover:border-cyan-400/50 transition">
                Explore How It Works
              </a>
              <Link to="/login" className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-purple-600/25 border border-purple-400/40 text-purple-200 hover:bg-purple-600/35 font-bold text-sm transition">
                Try Judge Demo Login
              </Link>
            </div>
          </div>

          {/* 3D Layered SaaS Preview Card */}
          <div className="lg:col-span-5">
            <div className="s2e-card s2e-3d rounded-3xl p-6 space-y-4 border-cyan-500/25">
              <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-cyan-400">LEARN TO EARN SaaS Engine</p>
                  <h2 className="font-extrabold text-lg text-white">Verified Talent Pipeline</h2>
                </div>
                <span className="px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-xs font-bold">
                  90% Student Share
                </span>
              </div>
              <div className="space-y-3 text-sm">
                <div className="p-4 rounded-2xl bg-blue-600/15 border border-blue-500/25 flex items-center gap-3">
                  <BookOpen className="w-5 h-5 text-blue-400 flex-shrink-0" />
                  <div>
                    <p className="font-bold text-white">1. Practical Learning + Live Discovery</p>
                    <p className="text-xs text-slate-300">Build real modules & search Microsoft Learn / freeCodeCamp / CS50</p>
                  </div>
                </div>
                <div className="p-4 rounded-2xl bg-purple-600/15 border border-purple-500/25 flex items-center gap-3">
                  <ShieldCheck className="w-5 h-5 text-purple-400 flex-shrink-0" />
                  <div>
                    <p className="font-bold text-white">2. Project-Based Skill Verification</p>
                    <p className="text-xs text-slate-300">Submit GitHub repos & live URLs to earn verified badges</p>
                  </div>
                </div>
                <div className="p-4 rounded-2xl bg-cyan-500/15 border border-cyan-400/25 flex items-center gap-3">
                  <Wallet className="w-5 h-5 text-cyan-300 flex-shrink-0" />
                  <div>
                    <p className="font-bold text-white">3. Paid Tasks, Internships & Competitions</p>
                    <p className="text-xs text-slate-300">Deliver real work, grow your portfolio, get shortlisted</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7-Step Journey */}
      <section id="how-it-works" className="py-16 border-y border-slate-800/80 bg-[#0B1120]/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <p className="text-xs font-bold uppercase tracking-widest text-cyan-400">Your Journey</p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">How LEARN TO EARN Works</h2>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
            {JOURNEY.map(([num, title, sub]) => (
              <div key={num} className="s2e-card s2e-3d rounded-2xl p-4 text-center">
                <div className="w-8 h-8 mx-auto rounded-full bg-gradient-to-br from-blue-500 via-purple-500 to-cyan-400 flex items-center justify-center font-extrabold text-xs text-white mb-2">
                  {num}
                </div>
                <p className="font-bold text-sm text-white">{title}</p>
                <p className="text-[11px] text-slate-400 mt-1">{sub}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-3xl font-extrabold text-white">Built Like a Modern Startup Platform</h2>
            <p className="text-sm text-slate-400 mt-2">Every module is interactive, role-protected, and backed by MySQL.</p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              [BookOpen, 'Practical Learning Paths', 'HTML, CSS, JS, Python, AI, UI/UX & more—learn by building tasks and submitting real work.'],
              [Award, 'Real Project Skill Tests', 'Submit GitHub repos, live URLs, or ZIP files for automated & reviewer verification.'],
              [Briefcase, 'Paid Projects (90/10 Split)', 'Local businesses post real tasks. Verified students earn 90% of the project budget.'],
              [Layers, 'Verified Student Portfolio', 'Auto-updated shareable portfolio with badges, certificates, projects, and client reviews.'],
              [Trophy, 'Apply for Competition', 'Dedicated company skill competition search & challenge submission portal.'],
              [Sparkles, 'AI Career Assistant', 'Personalized roadmaps, portfolio reviews, and interview prep powered by AI.'],
            ].map(([Icon, title, desc]) => (
              <div key={title} className="s2e-card s2e-3d rounded-2xl p-6">
                <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-600/30 to-cyan-500/20 border border-cyan-400/30 text-cyan-300 flex items-center justify-center mb-4">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-base text-white">{title}</h3>
                <p className="text-sm text-slate-300 mt-1.5 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Benefits */}
      <section id="benefits" className="py-16 border-t border-slate-800/80 bg-[#0B1120]/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-3xl font-extrabold text-center text-white mb-10">Benefits for Everyone</h2>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              [GraduationCap, 'For Students', ['Practical project-based learning', 'Verified skill badges employers trust', '90% payout on local tasks', 'Direct internships & competitions']],
              [Building2, 'For Local Businesses', ['Affordable, fast task delivery', 'Verified college talent only', 'Portfolio preview before hiring', 'Ratings & clear milestones']],
              [Users, 'For Employers & Companies', ['Pre-verified practical skills', 'Portfolio-based hiring', 'Custom skill competitions', 'Shortlist & interview tracking']],
            ].map(([Icon, title, items]) => (
              <div key={title} className="s2e-card rounded-3xl p-7">
                <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-600 to-purple-600 text-white flex items-center justify-center mb-4">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-extrabold text-white mb-3">{title}</h3>
                <ul className="space-y-2 text-sm text-slate-300">
                  {items.map((item) => (
                    <li key={item} className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-cyan-400 flex-shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="py-16 border-t border-slate-800/80">
        <div className="max-w-3xl mx-auto px-4 sm:px-6">
          <h2 className="text-3xl font-extrabold text-center text-white mb-8">Frequently Asked Questions</h2>
          <div className="space-y-3">
            {FAQS.map((item, i) => (
              <div key={item.q} className="s2e-card rounded-2xl overflow-hidden">
                <button onClick={() => setOpenFaq(openFaq === i ? -1 : i)} className="w-full px-5 py-4 text-left flex items-center justify-between font-bold text-sm text-white">
                  <span>{item.q}</span>
                  <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${openFaq === i ? 'rotate-180' : ''}`} />
                </button>
                {openFaq === i && <p className="px-5 pb-4 text-sm text-slate-300 leading-relaxed">{item.a}</p>}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Contact */}
      <section id="contact" className="py-16 border-t border-slate-800/80">
        <div className="max-w-2xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-8">
            <h2 className="text-3xl font-extrabold text-white">Contact LEARN TO EARN</h2>
            <p className="text-sm text-slate-400 mt-1">Partner colleges, local businesses, and hiring teams — reach out anytime.</p>
          </div>
          {sent ? (
            <div className="p-6 rounded-2xl s2e-card border-cyan-500/40 text-center text-sm font-semibold text-cyan-300">
              Thanks for reaching out! Our team has received your message.
            </div>
          ) : (
            <form onSubmit={handleContact} className="space-y-4 s2e-card p-6 rounded-3xl">
              <div className="grid sm:grid-cols-2 gap-4">
                <input required placeholder="Your Name" value={contact.name} onChange={(e) => setContact({ ...contact, name: e.target.value })} className="w-full px-4 py-2.5 rounded-xl s2e-input text-sm" />
                <input required type="email" placeholder="Email Address" value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} className="w-full px-4 py-2.5 rounded-xl s2e-input text-sm" />
              </div>
              <textarea required rows={3} placeholder="How can we help?" value={contact.message} onChange={(e) => setContact({ ...contact, message: e.target.value })} className="w-full px-4 py-2.5 rounded-xl s2e-input text-sm" />
              <button type="submit" className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 text-white font-bold text-sm">
                <Mail className="w-4 h-4" /> Send Message
              </button>
            </form>
          )}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-800/80 bg-[#050814] py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <BrandLogo light showTagline />
          <p className="text-xs text-slate-400">© {new Date().getFullYear()} LEARN TO EARN. Learn Skills. Build Proof. Earn Opportunities.</p>
        </div>
      </footer>
    </div>
  );
}
