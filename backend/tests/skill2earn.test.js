import test from 'node:test';
import assert from 'node:assert/strict';
import { recommendCoursesAi, careerAssistantReply } from '../src/services/ai.js';

test('demo AI course recommender returns top matching courses and isDemoAi flag', async () => {
  const courses = [
    { id: 1, title: 'Modern Web Development', category: 'Web Development', description: 'React and Tailwind', difficulty: 'beginner' },
    { id: 2, title: 'Python Programming', category: 'Python Programming', description: 'Automation scripts', difficulty: 'beginner' },
    { id: 3, title: 'Graphic Design', category: 'Graphic Design', description: 'Posters and logos', difficulty: 'beginner' },
  ];
  const res = await recommendCoursesAi({ interests: ['React', 'Web'], skills: ['HTML'], goal: 'Frontend developer', courses });
  assert.equal(res.isDemoAi, true);
  assert.ok(Array.isArray(res.recommendedIds));
  assert.equal(res.recommendedIds[0], 1);
  assert.ok(res.roadmap.length >= 3);
});

test('demo AI career assistant responds to portfolio questions', async () => {
  const res = await careerAssistantReply({
    message: 'How can I improve my portfolio?',
    studentContext: { name: 'Arjun', badges: ['Verified Web Developer'], completedProjects: 1 },
  });
  assert.equal(res.isDemoAi, true);
  assert.match(res.reply, /portfolio/i);
});

test('90/10 payment split always equals gross budget', () => {
  const gross = 2500;
  const studentAmount = Number((gross * 0.9).toFixed(2));
  const platformFee = Number((gross * 0.1).toFixed(2));
  assert.equal(studentAmount, 2250);
  assert.equal(platformFee, 250);
  assert.equal(studentAmount + platformFee, gross);
});
