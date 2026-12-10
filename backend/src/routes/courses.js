import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../config/db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { HttpError, asyncHandler, asJson } from '../utils/httpError.js';
import { recommendCoursesAi } from '../services/ai.js';

const r = Router();

const VERIFIED_FALLBACK_PROVIDERS = [
  {
    id: 'ext-fcc-web',
    title: 'Responsive Web Design Certification',
    provider: 'freeCodeCamp',
    category: 'Web Development',
    difficulty: 'beginner',
    isFree: true,
    certificateAvailable: true,
    description: 'Learn HTML, CSS, Flexbox, and Grid by building responsive web projects.',
    url: 'https://www.freecodecamp.org/learn/2022/responsive-web-design/',
  },
  {
    id: 'ext-odin-fs',
    title: 'Foundations & Full Stack JavaScript',
    provider: 'The Odin Project',
    category: 'Web Development',
    difficulty: 'beginner',
    isFree: true,
    certificateAvailable: false,
    description: 'Open-source project-based curriculum for HTML, CSS, JavaScript, and Node.js.',
    url: 'https://www.theodinproject.com/paths/foundations',
  },
  {
    id: 'ext-cs50p',
    title: 'CS50P: Introduction to Programming with Python',
    provider: 'Harvard OpenCourseWare (CS50)',
    category: 'Python Programming',
    difficulty: 'beginner',
    isFree: true,
    certificateAvailable: false,
    description: 'Free Harvard lecture videos and problem sets covering Python fundamentals.',
    url: 'https://cs50.harvard.edu/python/',
  },
  {
    id: 'ext-ibm-ai',
    title: 'Artificial Intelligence Fundamentals',
    provider: 'IBM SkillsBuild',
    category: 'Artificial Intelligence',
    difficulty: 'beginner',
    isFree: true,
    certificateAvailable: true,
    description: 'Explore machine learning, NLP, and AI ethics with free digital credentials.',
    url: 'https://skillsbuild.org/students/course-catalog/artificial-intelligence',
  },
  {
    id: 'ext-cisco-ds',
    title: 'Introduction to Data Science',
    provider: 'Cisco Networking Academy',
    category: 'Data Science',
    difficulty: 'beginner',
    isFree: true,
    certificateAvailable: true,
    description: 'Learn data analytics foundations and real-world industry use cases.',
    url: 'https://www.netacad.com/courses/introduction-data-science',
  },
  {
    id: 'ext-khan-cs',
    title: 'Computer Programming & Algorithms',
    provider: 'Khan Academy',
    category: 'Web Development',
    difficulty: 'beginner',
    isFree: true,
    certificateAvailable: false,
    description: 'Interactive tutorials for JavaScript, HTML/CSS, and SQL.',
    url: 'https://www.khanacademy.org/computing/computer-programming',
  },
];

r.get('/discover', requireAuth, asyncHandler(async (req, res) => {
  const { q = '', category = 'all', level = 'all', provider = 'all', certificateOnly = 'false' } = req.query;
  const checkedAt = new Date().toISOString();
  let liveCourses = [];
  let liveStatus = 'fallback';
  let statusMessage = 'Live external API unavailable; showing verified official free provider links.';

  try {
    const resp = await fetch('https://learn.microsoft.com/api/catalog/?locale=en-us&type=learningPaths', {
      signal: AbortSignal.timeout(6000),
    });
    if (resp.ok) {
      const data = await resp.json();
      const paths = (data.learningPaths || []).slice(0, 80);
      liveCourses = paths.map((lp) => {
        const text = `${lp.title} ${lp.summary || ''}`.toLowerCase();
        const cat = text.includes('python')
          ? 'Python Programming'
          : text.includes('ai') || text.includes('copilot') || text.includes('machine learning')
          ? 'Artificial Intelligence'
          : text.includes('data')
          ? 'Data Science'
          : 'Web Development';
        return {
          id: `ms-${lp.uid}`,
          title: lp.title,
          provider: 'Microsoft Learn',
          category: cat,
          difficulty: (lp.levels?.[0] || 'beginner').toLowerCase(),
          isFree: true,
          certificateAvailable: false,
          description: lp.summary || 'Official Microsoft Learn free learning path.',
          url: lp.url,
          lastUpdated: lp.last_modified ? new Date(lp.last_modified).toISOString().slice(0, 10) : checkedAt.slice(0, 10),
        };
      });
      liveStatus = 'live';
      statusMessage = 'Connected live to Microsoft Learn Catalog API + verified open learning providers.';
    }
  } catch {
    // Fallback gracefully with explicit status
  }

  let combined = [
    ...liveCourses,
    ...VERIFIED_FALLBACK_PROVIDERS.map((p) => ({ ...p, lastUpdated: checkedAt.slice(0, 10) })),
  ];

  if (q.trim()) {
    const needle = q.trim().toLowerCase();
    combined = combined.filter(
      (c) =>
        c.title.toLowerCase().includes(needle) ||
        c.description.toLowerCase().includes(needle) ||
        c.provider.toLowerCase().includes(needle) ||
        c.category.toLowerCase().includes(needle)
    );
  }
  if (category !== 'all') {
    combined = combined.filter((c) => c.category.toLowerCase() === String(category).toLowerCase());
  }
  if (level !== 'all') {
    combined = combined.filter((c) => c.difficulty === String(level).toLowerCase());
  }
  if (provider !== 'all') {
    combined = combined.filter((c) => c.provider === provider);
  }
  if (certificateOnly === 'true') {
    combined = combined.filter((c) => c.certificateAvailable);
  }

  res.json({
    liveStatus,
    statusMessage,
    checkedAt,
    courses: combined.slice(0, 24),
  });
}));

r.get('/', requireAuth, asyncHandler(async (req, res) => {
  const [courses] = await pool.execute('SELECT * FROM courses ORDER BY id ASC');
  const [lessons] = await pool.execute('SELECT * FROM lessons ORDER BY course_id, order_index');
  const [enrollments] = await pool.execute('SELECT * FROM enrollments WHERE user_id=?', [req.user.id]);

  const enrollMap = new Map(enrollments.map((e) => [e.course_id, e]));
  const result = courses.map((c) => {
    const cLessons = lessons.filter((l) => l.course_id === c.id);
    const enr = enrollMap.get(c.id);
    return {
      ...c,
      lessons: cLessons,
      enrollment: enr ? { ...enr, completed_lessons: asJson(enr.completed_lessons_json, []) } : null,
    };
  });
  res.json({ courses: result });
}));

r.post('/:id/enroll', requireAuth, requireRole('student'), asyncHandler(async (req, res) => {
  const courseId = Number(req.params.id);
  const [[course]] = await pool.execute('SELECT id FROM courses WHERE id=?', [courseId]);
  if (!course) throw new HttpError(404, 'Course not found.');
  await pool.execute(
    `INSERT IGNORE INTO enrollments (user_id, course_id, completed_lessons_json, progress_percent, status)
     VALUES (?, ?, '[]', 0, 'in_progress')`,
    [req.user.id, courseId]
  );
  res.status(201).json({ enrolled: true });
}));

r.post('/:id/lessons/:lessonId/complete', requireAuth, requireRole('student'), asyncHandler(async (req, res) => {
  const courseId = Number(req.params.id);
  const lessonId = Number(req.params.lessonId);
  const [lessons] = await pool.execute('SELECT id FROM lessons WHERE course_id=?', [courseId]);
  if (!lessons.some((l) => l.id === lessonId)) throw new HttpError(404, 'Lesson not found.');

  await pool.execute(
    `INSERT IGNORE INTO enrollments (user_id, course_id, completed_lessons_json, progress_percent, status)
     VALUES (?, ?, '[]', 0, 'in_progress')`,
    [req.user.id, courseId]
  );
  const [[enr]] = await pool.execute('SELECT * FROM enrollments WHERE user_id=? AND course_id=?', [req.user.id, courseId]);
  const completed = new Set(asJson(enr.completed_lessons_json, []));
  completed.add(lessonId);

  const list = [...completed];
  const progress = Math.min(100, Math.round((list.length / lessons.length) * 100));
  const isDone = progress === 100;
  const certCode = enr.certificate_code || (isDone ? `S2E-CERT-${courseId}-${req.user.id}` : null);

  await pool.execute(
    `UPDATE enrollments SET completed_lessons_json=?, progress_percent=?, status=?, certificate_code=?, completed_at=IF(?, COALESCE(completed_at, NOW()), NULL)
     WHERE id=?`,
    [JSON.stringify(list), progress, isDone ? 'completed' : 'in_progress', certCode, isDone, enr.id]
  );

  res.json({ progress_percent: progress, status: isDone ? 'completed' : 'in_progress', certificate_code: certCode, completed_lessons: list });
}));

r.post('/recommend', requireAuth, asyncHandler(async (req, res) => {
  const body = z.object({
    interests: z.array(z.string()).default([]),
    skills: z.array(z.string()).default([]),
    goal: z.string().max(300).default(''),
  }).parse(req.body);

  const [courses] = await pool.execute('SELECT id, title, category, description, difficulty FROM courses');
  const rec = await recommendCoursesAi({ ...body, courses });
  res.json(rec);
}));

export default r;
