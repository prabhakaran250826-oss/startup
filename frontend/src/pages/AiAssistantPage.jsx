import React, { useState } from 'react';
import { Send, Sparkles } from 'lucide-react';
import { aiApi } from '../api/client';

const QUICK_PROMPTS = [
  'Suggest a learning roadmap for Web Development',
  'How can I improve my LEARN TO EARN portfolio?',
  'Which paid projects should I apply for first?',
  'Help me prepare for a Frontend Internship interview',
];

export default function AiAssistantPage() {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: 'Welcome to your LEARN TO EARN AI Career Assistant! Ask me about free courses, skill gaps, paid project proposals, portfolio polish, or internship interviews.',
      provider: 'LEARN TO EARN Assistant',
    },
  ]);

  const send = async (text) => {
    const q = (text ?? input).trim();
    if (!q || loading) return;
    if (!text) setInput('');
    setMessages((prev) => [...prev, { role: 'user', text: q }]);
    setLoading(true);
    try {
      const res = await aiApi.chat(q);
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: res.reply, provider: res.isDemoAi ? `${res.provider} (Demo Mode)` : res.provider },
      ]);
    } catch (err) {
      setMessages((prev) => [...prev, { role: 'assistant', text: err.message }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-white flex items-center gap-2">
          <Sparkles className="w-6 h-6 text-cyan-400" /> AI Career Assistant
        </h1>
        <p className="text-sm text-slate-400">Personalized guidance for courses, practical tasks, portfolios, and interviews.</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {QUICK_PROMPTS.map((p) => (
          <button key={p} onClick={() => send(p)} className="px-3 py-1.5 rounded-xl s2e-card text-xs font-semibold text-cyan-300 hover:border-cyan-400/50">
            {p}
          </button>
        ))}
      </div>

      <div className="s2e-card rounded-3xl overflow-hidden flex flex-col h-[500px]">
        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {messages.map((m, idx) => (
            <div key={idx} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[80%] rounded-2xl px-4 py-3 text-xs leading-relaxed ${m.role === 'user' ? 'bg-gradient-to-r from-blue-600 to-cyan-500 text-white' : 'bg-slate-900/90 border border-slate-800 text-slate-200'}`}>
                {m.provider && <p className="text-[10px] font-bold text-cyan-400 mb-1">{m.provider}</p>}
                <p>{m.text}</p>
              </div>
            </div>
          ))}
          {loading && <p className="text-xs text-slate-400">Thinking...</p>}
        </div>

        <form onSubmit={(e) => { e.preventDefault(); send(); }} className="p-4 border-t border-slate-800 flex gap-2 bg-slate-950/60">
          <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask anything about your learning or career..." className="flex-1 px-4 py-2.5 rounded-xl s2e-input text-xs" />
          <button disabled={loading} className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 text-white text-xs font-bold flex items-center gap-1.5">
            <Send className="w-3.5 h-3.5" /> Send
          </button>
        </form>
      </div>
    </div>
  );
}
