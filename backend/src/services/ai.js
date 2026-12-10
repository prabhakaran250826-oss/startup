import { env } from '../config/env.js';

/**
 * Generates AI course recommendations or falls back to a clearly labeled demo engine
 * when GEMINI_API_KEY is not configured.
 */
export async function recommendCoursesAi({ interests = [], skills = [], goal = '', courses = [] }) {
  if (env.geminiKey && !env.geminiKey.startsWith('replace_with')) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${env.aiModel}:generateContent?key=${env.geminiKey}`;
      const prompt = `You are the LEARN TO EARN AI Advisor. Given student interests: ${interests.join(', ')}, current skills: ${skills.join(', ')}, career goal: "${goal}", and available courses: ${JSON.stringify(courses.map((c) => ({ id: c.id, title: c.title, category: c.category, difficulty: c.difficulty })))}. Return JSON only: { "roadmap": ["step 1", "step 2", "step 3"], "recommendedIds": [id1, id2, id3], "reasoning": "short explanation" }.`;
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
      });
      if (resp.ok) {
        const data = await resp.json();
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
        const cleaned = text.replace(/```json|```/g, '').trim();
        const parsed = JSON.parse(cleaned);
        return { ...parsed, isDemoAi: false, provider: `Gemini (${env.aiModel})` };
      }
    } catch {
      // Fall through to demo recommender
    }
  }

  const terms = [...interests, ...skills, goal].join(' ').toLowerCase();
  const scored = courses.map((c) => {
    const hay = `${c.title} ${c.category} ${c.description}`.toLowerCase();
    let score = 0;
    for (const word of terms.split(/[\s,]+/).filter((w) => w.length > 2)) {
      if (hay.includes(word)) score += 2;
    }
    if (c.difficulty === 'beginner') score += 1;
    return { c, score };
  });
  scored.sort((a, b) => b.score - a.score);
  const picks = scored.slice(0, 3).map((x) => x.c);

  return {
    isDemoAi: true,
    provider: 'LEARN TO EARN Demo AI Recommender',
    recommendedIds: picks.map((p) => p.id),
    reasoning: `Based on your goal (${goal || 'building job-ready skills'}) and interests (${interests.join(', ') || 'tech & freelance projects'}), starting with ${picks[0]?.title || 'foundational courses'} will prepare you for verified skill badges and paid projects.`,
    roadmap: [
      `Step 1: Complete "${picks[0]?.title || 'your first course'}" and earn the completion record.`,
      `Step 2: Pass the matching Skill Verification Test to unlock paid marketplace projects.`,
      `Step 3: Deliver 1–2 real local business projects to build proof for paid internships.`,
    ],
  };
}

export async function careerAssistantReply({ message, studentContext }) {
  if (env.geminiKey && !env.geminiKey.startsWith('replace_with')) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${env.aiModel}:generateContent?key=${env.geminiKey}`;
      const prompt = `You are the LEARN TO EARN AI Career Assistant. Student profile: ${JSON.stringify(studentContext)}. Keep answers practical, encouraging, and concise (under 140 words). User question: ${message}`;
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
      });
      if (resp.ok) {
        const data = await resp.json();
        const reply = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (reply) return { reply, isDemoAi: false, provider: `Gemini (${env.aiModel})` };
      }
    } catch {
      // Fall through to demo assistant
    }
  }

  const q = message.toLowerCase();
  const badges = studentContext.badges?.length ? studentContext.badges.join(', ') : 'none yet';
  let reply = `Hi ${studentContext.name}! You currently have ${studentContext.completedProjects || 0} completed project(s) and verified badge(s): ${badges}. Focus on completing one free course, passing its skill test, and applying to a small-budget local business project first to build momentum.`;

  if (q.includes('portfolio')) {
    reply = `To strengthen your LEARN TO EARN portfolio: 1) Earn at least 2 verified skill badges in Skill Tests. 2) Complete a real paid project and request a client review. 3) Keep your bio focused on measurable outcomes (e.g., "Built mobile menu page in 4 days").`;
  } else if (q.includes('internship') || q.includes('interview')) {
    reply = `Employers on LEARN TO EARN shortlist candidates via Portfolio-Based or Skill-Challenge selection. Highlight your verified badges (${badges}) and walk interviewers through the problem, your solution, and client feedback from your completed projects.`;
  } else if (q.includes('project') || q.includes('earn')) {
    reply = `Paid projects require student verification and a matching verified skill badge. Remember the 90/10 model: you keep 90% of the budget while 10% supports the platform. Start with ₹1,000–₹2,500 tasks to build 5-star reviews quickly.`;
  } else if (q.includes('course') || q.includes('learn') || q.includes('roadmap')) {
    reply = `Recommended roadmap: Pick 1 core track (Web Development, Python, or Design) in Learn Skills → finish all lessons → pass the Verification Test → apply for matching local business tasks.`;
  }

  return { reply, isDemoAi: true, provider: 'LEARN TO EARN Demo AI Assistant' };
}
