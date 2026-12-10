import bcrypt from 'bcryptjs';
import mysql from 'mysql2/promise';
import 'dotenv/config';

const dbName = process.env.DB_NAME || 'skill2earn';
const conn = await mysql.createConnection({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD || '',
  database: dbName,
});

const [[{ count: existingUsers }]] = await conn.query('SELECT COUNT(*) AS count FROM users');
if (existingUsers > 0) {
  console.log('Demo data already present. Skipping seed.');
  await conn.end();
  process.exit(0);
}

const hash = await bcrypt.hash('Demo@123', 10);

const insertUser = async (name, email, role) => {
  const [r] = await conn.execute(
    'INSERT INTO users (name, email, password_hash, role, is_demo) VALUES (?,?,?,?,TRUE)',
    [name, email, hash, role]
  );
  return r.insertId;
};

const studentId = await insertUser('Arjun Krishnan', 'arjun.student@college.edu', 'student');
const pendingStudentId = await insertUser('Priya Sharma', 'priya.pending@college.edu', 'student');
const businessId = await insertUser('GreenLeaf Cafe', 'cafe@localbusiness.in', 'business');
const studioBusinessId = await insertUser('FreshCart Mart', 'mart@localbusiness.in', 'business');
const companyId = await insertUser('TechSpark Solutions', 'talent@techspark.io', 'company');
await insertUser('Platform Admin', 'admin@skill2earn.io', 'admin');

await conn.execute(
  `INSERT INTO student_profiles (user_id,college_name,department,year_of_study,student_id_code,college_email,bio,skills_json,interests_json,career_goal,verification_status,verification_note)
   VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
  [
    studentId,
    'National Institute of Technology',
    'Computer Science & Engineering',
    '3rd Year',
    'NIT-CS-2024-084',
    'arjun.student@college.edu',
    'Full-stack learner passionate about building clean web apps and practical AI tools for local businesses.',
    JSON.stringify(['HTML/CSS', 'React', 'Python', 'Tailwind CSS']),
    JSON.stringify(['Web Development', 'Artificial Intelligence', 'UI/UX Design']),
    'Full-Stack & AI Product Engineer',
    'verified',
    'Verified via college email & ID',
  ]
);

await conn.execute(
  `INSERT INTO student_profiles (user_id,college_name,department,year_of_study,student_id_code,college_email,bio,skills_json,interests_json,career_goal,verification_status)
   VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
  [
    pendingStudentId,
    'City Arts & Science College',
    'Visual Communication',
    '2nd Year',
    'CASC-VC-2025-119',
    'priya.pending@gmail.com',
    'Aspiring graphic and UI designer.',
    JSON.stringify(['Canva', 'Graphic Design']),
    JSON.stringify(['Graphic Design', 'Digital Marketing']),
    'Brand & Product Designer',
    'pending',
  ]
);

await conn.execute(
  'INSERT INTO business_profiles (user_id,business_name,category,city,description,website) VALUES (?,?,?,?,?,?)',
  [businessId, 'GreenLeaf Cafe', 'Food & Beverage', 'Chennai', 'Neighborhood specialty coffee & bakery looking for student talent.', 'https://greenleafcafe.example']
);
await conn.execute(
  'INSERT INTO business_profiles (user_id,business_name,category,city,description,website) VALUES (?,?,?,?,?,?)',
  [studioBusinessId, 'FreshCart Mart', 'Local Retail', 'Coimbatore', 'Local grocery store digitizing inventory and promotions.', 'https://freshcart.example']
);
await conn.execute(
  'INSERT INTO company_profiles (user_id,company_name,industry,company_size,description,website) VALUES (?,?,?,?,?,?)',
  [companyId, 'TechSpark Solutions', 'Software & AI', '50-200', 'Product engineering studio hiring skilled college interns.', 'https://techspark.example']
);

const coursesData = [
  {
    title: 'Modern Web Development with React & Tailwind',
    category: 'Web Development',
    description: 'Build responsive websites, landing pages, and interactive dashboards from scratch.',
    difficulty: 'beginner',
    duration_hours: 6.5,
    lessons: [
      ['Semantic HTML & Responsive Grid', 'Learn how modern layouts adapt across phones, tablets, and laptops using Flexbox and CSS Grid.', 25],
      ['Tailwind CSS Utility Design', 'Style clean startup interfaces rapidly with utility classes, spacing scales, and color systems.', 30],
      ['React Components & State', 'Create reusable UI components, manage user input, and fetch data from REST APIs.', 35],
    ],
  },
  {
    title: 'Python Programming for Problem Solving',
    category: 'Python Programming',
    description: 'Master Python fundamentals, automation scripts, and clean data structures.',
    difficulty: 'beginner',
    duration_hours: 5.0,
    lessons: [
      ['Variables, Loops & Functions', 'Write readable Python functions and control flow for everyday automation tasks.', 25],
      ['Lists, Dictionaries & File I/O', 'Process CSVs, JSON files, and structured business data using Python.', 30],
      ['APIs & Mini Automation', 'Connect Python scripts to web APIs and automate repetitive tasks.', 30],
    ],
  },
  {
    title: 'Applied Artificial Intelligence & Prompting',
    category: 'Artificial Intelligence',
    description: 'Design practical AI assistants, structured prompts, and smart workflows.',
    difficulty: 'intermediate',
    duration_hours: 4.5,
    lessons: [
      ['How LLMs Work', 'Understand tokens, context windows, and structured JSON outputs.', 20],
      ['Prompt Engineering for Products', 'Craft reliable system prompts for customer support and study tools.', 30],
      ['Building an AI Assistant', 'Integrate AI safely behind a backend API with rate limits and fallbacks.', 35],
    ],
  },
  {
    title: 'Data Science & Business Analytics Basics',
    category: 'Data Science',
    description: 'Clean datasets, spot trends, and present clear insights for local businesses.',
    difficulty: 'intermediate',
    duration_hours: 5.5,
    lessons: [
      ['Data Cleaning & Preparation', 'Handle missing values, duplicates, and formatting issues.', 25],
      ['Exploratory Analysis', 'Calculate key metrics, averages, and growth rates.', 30],
      ['Visual Storytelling', 'Turn raw numbers into clear charts and actionable recommendations.', 30],
    ],
  },
  {
    title: 'UI/UX Design for Startup Apps',
    category: 'UI/UX Design',
    description: 'Design intuitive user flows, wireframes, and high-converting interfaces.',
    difficulty: 'beginner',
    duration_hours: 4.0,
    lessons: [
      ['User Flows & Wireframing', 'Map out clear journeys before picking colors or fonts.', 25],
      ['Typography, Contrast & Hierarchy', 'Make interfaces effortless to scan and accessible to all users.', 25],
      ['Design Handoff', 'Prepare clean component specs for developers.', 20],
    ],
  },
  {
    title: 'Graphic Design: Posters, Logos & Brand Kits',
    category: 'Graphic Design',
    description: 'Create eye-catching posters, social banners, and brand identities for local shops.',
    difficulty: 'beginner',
    duration_hours: 3.5,
    lessons: [
      ['Color Psychology & Branding', 'Pick cohesive brand palettes that stand out.', 20],
      ['Poster & Banner Layouts', 'Balance headlines, imagery, and calls to action.', 25],
      ['Exporting Print & Web Assets', 'Deliver crisp PNG, SVG, and PDF files to clients.', 20],
    ],
  },
  {
    title: 'Digital Marketing & Social Growth',
    category: 'Digital Marketing',
    description: 'Run local social media campaigns, SEO basics, and content calendars.',
    difficulty: 'beginner',
    duration_hours: 4.0,
    lessons: [
      ['Audience & Content Strategy', 'Plan weekly posts tailored to local customers.', 25],
      ['Copywriting That Converts', 'Write clear hooks and offers for Instagram and LinkedIn.', 25],
      ['Measuring Campaign ROI', 'Track clicks, reach, and engagement effectively.', 20],
    ],
  },
  {
    title: 'Client Communication & Freelance Readiness',
    category: 'Communication Skills',
    description: 'Write winning proposals, scope deadlines, and present finished work professionally.',
    difficulty: 'beginner',
    duration_hours: 2.5,
    lessons: [
      ['Writing Clear Project Proposals', 'Show clients you understand their problem and timeline.', 20],
      ['Handling Revisions & Feedback', 'Communicate progress updates smoothly and professionally.', 20],
    ],
  },
];

const courseIds = [];
for (const c of coursesData) {
  const [res] = await conn.execute(
    'INSERT INTO courses (title, category, description, difficulty, duration_hours) VALUES (?,?,?,?,?)',
    [c.title, c.category, c.description, c.difficulty, c.duration_hours]
  );
  const cid = res.insertId;
  courseIds.push(cid);
  for (let i = 0; i < c.lessons.length; i++) {
    const [lt, lc, ld] = c.lessons[i];
    await conn.execute(
      'INSERT INTO lessons (course_id, title, content, duration_minutes, order_index) VALUES (?,?,?,?,?)',
      [cid, lt, lc, ld, i + 1]
    );
  }
}

// Enroll demo student in Web Development (completed) and Python (in progress)
const [webLessons] = await conn.execute('SELECT id FROM lessons WHERE course_id=?', [courseIds[0]]);
await conn.execute(
  'INSERT INTO enrollments (user_id, course_id, completed_lessons_json, progress_percent, status, certificate_code, completed_at) VALUES (?,?,?,?,?,?,NOW())',
  [studentId, courseIds[0], JSON.stringify(webLessons.map((l) => l.id)), 100, 'completed', 'S2E-CERT-WEB-1001']
);
const [pyLessons] = await conn.execute('SELECT id FROM lessons WHERE course_id=?', [courseIds[1]]);
await conn.execute(
  'INSERT INTO enrollments (user_id, course_id, completed_lessons_json, progress_percent, status) VALUES (?,?,?,?,?)',
  [studentId, courseIds[1], JSON.stringify([pyLessons[0].id]), 33, 'in_progress']
);

const assessmentsData = [
  {
    courseIdx: 0,
    title: 'Web Development Verification Test',
    skill_name: 'Web Development',
    category: 'Web Development',
    badge_name: 'Verified Web Developer',
    practical_prompt: 'Describe how you would structure a responsive 3-section landing page for a local cafe using Tailwind CSS.',
    questions: [
      { q: 'Which CSS layout system is best suited for two-dimensional rows and columns?', options: ['CSS Grid', 'Float', 'Inline-block', 'Position fixed'], answer: 0 },
      { q: 'In React, which hook is used to manage component state?', options: ['useEffect', 'useState', 'useRef', 'useMemo'], answer: 1 },
      { q: 'What does a 201 HTTP status code indicate?', options: ['Bad Request', 'Unauthorized', 'Created', 'Not Found'], answer: 2 },
      { q: 'Which HTML tag improves accessibility for main page navigation?', options: ['<div>', '<span>', '<nav>', '<b>'], answer: 2 },
    ],
  },
  {
    courseIdx: 1,
    title: 'Python Programming Verification Test',
    skill_name: 'Python Programming',
    category: 'Python Programming',
    badge_name: 'Verified Python Developer',
    practical_prompt: 'Write a short Python snippet or pseudocode to read a CSV of sales and compute the total revenue.',
    questions: [
      { q: 'Which Python data structure stores unique unordered items?', options: ['list', 'tuple', 'set', 'string'], answer: 2 },
      { q: 'What is the output of len({"a": 1, "b": 2})?', options: ['1', '2', '3', 'Error'], answer: 1 },
      { q: 'Which keyword defines a function in Python?', options: ['func', 'function', 'def', 'lambda'], answer: 2 },
      { q: 'Which module in Python is standard for parsing JSON?', options: ['csv', 'json', 'os', 'sys'], answer: 1 },
    ],
  },
  {
    courseIdx: 5,
    title: 'Graphic & Poster Design Verification Test',
    skill_name: 'Graphic Design',
    category: 'Graphic Design',
    badge_name: 'Verified Graphic Designer',
    practical_prompt: 'Outline the visual hierarchy and color palette for a weekend sale banner.',
    questions: [
      { q: 'Which file format supports lossless transparency for logos?', options: ['JPG', 'PNG', 'BMP', 'MP3'], answer: 1 },
      { q: 'What is the primary purpose of visual hierarchy in a poster?', options: ['Use more fonts', 'Guide the viewer eye to key info first', 'Fill every corner', 'Reduce contrast'], answer: 1 },
      { q: 'Which format scales infinitely without losing sharpness?', options: ['SVG', 'JPEG', 'GIF', 'WEBP'], answer: 0 },
      { q: 'Good text readability requires strong:', options: ['Color contrast', 'Drop shadows everywhere', 'Tiny font sizes', 'Neon backgrounds'], answer: 0 },
    ],
  },
  {
    courseIdx: 6,
    title: 'Digital Marketing Verification Test',
    skill_name: 'Digital Marketing',
    category: 'Digital Marketing',
    badge_name: 'Verified Digital Marketer',
    practical_prompt: 'Propose a 3-post weekly Instagram plan for a neighborhood bakery.',
    questions: [
      { q: 'What does CTR stand for in digital campaigns?', options: ['Cost To Run', 'Click-Through Rate', 'Content Traffic Ratio', 'Customer Trust Rating'], answer: 1 },
      { q: 'Which metric best measures how many unique people saw a post?', options: ['Reach', 'Bounce rate', 'Latency', 'CTR'], answer: 0 },
      { q: 'A strong Call-To-Action (CTA) should be:', options: ['Hidden at the bottom', 'Clear and action-oriented', 'Vague', 'Written in all caps only'], answer: 1 },
      { q: 'SEO primarily helps websites improve:', options: ['Organic search visibility', 'Server RAM', 'Printer speed', 'Database locks'], answer: 0 },
    ],
  },
];

const assessmentIds = [];
for (const a of assessmentsData) {
  const [res] = await conn.execute(
    `INSERT INTO skill_assessments (course_id,title,skill_name,category,difficulty,pass_score,duration_minutes,questions_json,practical_prompt,badge_name)
     VALUES (?,?,?,?,?,?,?,?,?,?)`,
    [courseIds[a.courseIdx], a.title, a.skill_name, a.category, 'beginner', 70, 15, JSON.stringify(a.questions), a.practical_prompt, a.badge_name]
  );
  assessmentIds.push(res.insertId);
}

// Demo student passed Web Development assessment
await conn.execute(
  `INSERT INTO assessment_results (user_id,assessment_id,score,correct_count,total_questions,passed,answers_json,practical_submission,badge_name)
   VALUES (?,?,?,?,?,?,?,?,?)`,
  [studentId, assessmentIds[0], 100, 4, 4, true, JSON.stringify([0, 1, 2, 2]), 'Hero section + menu grid + footer using Tailwind flex/grid.', 'Verified Web Developer']
);

// Projects: 1 completed project + 3 open projects
const [completedProj] = await conn.execute(
  `INSERT INTO projects (business_id,title,description,category,required_skills_json,required_badge,budget,deadline,status,assigned_student_id,is_demo)
   VALUES (?,?,?,?,?,?,?,DATE_ADD(CURDATE(), INTERVAL 14 DAY),'completed',?,TRUE)`,
  [
    businessId,
    'Responsive Cafe Menu & Order Inquiry Page',
    'Build a fast, mobile-friendly menu showcase page with daily specials and WhatsApp order inquiry button.',
    'Website Development',
    JSON.stringify(['HTML/CSS', 'React', 'Tailwind CSS']),
    'Verified Web Developer',
    2000.00,
    studentId,
  ]
);

await conn.execute(
  'INSERT INTO project_applications (project_id,student_id,proposal,estimated_days,status) VALUES (?,?,?,?,?)',
  [completedProj.insertId, studentId, 'I can deliver a clean responsive menu page in 4 days using React and Tailwind.', 4, 'accepted']
);
await conn.execute(
  'INSERT INTO project_submissions (project_id,student_id,deliverable_url,notes) VALUES (?,?,?,?)',
  [completedProj.insertId, studentId, 'https://greenleaf-menu-demo.example', 'Completed responsive menu page with mobile sticky CTA.']
);
await conn.execute(
  'INSERT INTO reviews (project_id,reviewer_id,student_id,rating,comment) VALUES (?,?,?,?,?)',
  [completedProj.insertId, businessId, studentId, 5, 'Arjun delivered ahead of schedule and our customers love the mobile menu!']
);
await conn.execute(
  `INSERT INTO payments (project_id,student_id,business_id,gross_amount,student_amount,platform_fee,status,is_demo,reference_code,paid_at)
   VALUES (?,?,?,?,?,?,?,?,?,NOW())`,
  [completedProj.insertId, studentId, businessId, 2000.00, 1800.00, 200.00, 'completed', true, 'DEMO-PAY-2026-001']
);

await conn.execute(
  `INSERT INTO projects (business_id,title,description,category,required_skills_json,required_badge,budget,deadline,status,is_demo)
   VALUES (?,?,?,?,?,?,?,DATE_ADD(CURDATE(), INTERVAL 10 DAY),'open',TRUE)`,
  [
    studioBusinessId,
    'Neighborhood Grocery Store Landing Website',
    'Create a 1-page website showcasing weekly deals, store hours, and delivery areas.',
    'Website Development',
    JSON.stringify(['HTML/CSS', 'Tailwind CSS']),
    'Verified Web Developer',
    3500.00,
  ]
);

await conn.execute(
  `INSERT INTO projects (business_id,title,description,category,required_skills_json,required_badge,budget,deadline,status,is_demo)
   VALUES (?,?,?,?,?,?,?,DATE_ADD(CURDATE(), INTERVAL 7 DAY),'open',TRUE)`,
  [
    businessId,
    'Weekend Brunch Promo Poster & Social Banner',
    'Design 2 high-resolution promotional posters and Instagram story banners for our weekend brunch launch.',
    'Poster and Banner Design',
    JSON.stringify(['Graphic Design', 'Canva']),
    'Verified Graphic Designer',
    1200.00,
  ]
);

await conn.execute(
  `INSERT INTO projects (business_id,title,description,category,required_skills_json,required_badge,budget,deadline,status,is_demo)
   VALUES (?,?,?,?,?,?,?,DATE_ADD(CURDATE(), INTERVAL 12 DAY),'open',TRUE)`,
  [
    studioBusinessId,
    'Python Daily Sales CSV Summary Script',
    'Write a clean Python script that reads daily POS CSV exports and outputs a weekly summary report.',
    'Python Programming',
    JSON.stringify(['Python']),
    'Verified Python Developer',
    2500.00,
  ]
);

// Internships
await conn.execute(
  `INSERT INTO internships (company_id,title,role_description,required_skills_json,duration_months,stipend_monthly,selection_method,location,status,is_demo)
   VALUES (?,?,?,?,?,?,?,'Remote / Hybrid','open',TRUE)`,
  [
    companyId,
    'Frontend Engineering Intern (Paid)',
    'Work with our product team to build React dashboards and customer-facing interfaces. Selection via verified SKILL2EARN portfolio.',
    JSON.stringify(['React', 'Tailwind CSS', 'Web Development']),
    3,
    12000.00,
    'portfolio',
  ]
);

await conn.execute(
  `INSERT INTO internships (company_id,title,role_description,required_skills_json,duration_months,stipend_monthly,selection_method,challenge_prompt,location,status,is_demo)
   VALUES (?,?,?,?,?,?,?,?,'Chennai / Hybrid','open',TRUE)`,
  [
    companyId,
    'Python & AI Automation Intern (Paid)',
    'Automate internal workflows and assist in building Gemini/LLM-powered tools.',
    JSON.stringify(['Python', 'Artificial Intelligence']),
    6,
    15000.00,
    'skill_challenge',
    'Design a short workflow showing how you would summarize 50 customer feedback rows using Python and an AI API.',
  ]
);

await conn.execute(
  'INSERT INTO notifications (user_id,type,title,message,link) VALUES (?,?,?,?,?)',
  [studentId, 'payment', 'Demo Payment Received (₹1,800)', 'You earned ₹1,800 (90% share) for Responsive Cafe Menu & Order Inquiry Page.', '/earnings']
);
await conn.execute(
  'INSERT INTO notifications (user_id,type,title,message,link) VALUES (?,?,?,?,?)',
  [studentId, 'project', 'New Paid Project Available', 'FreshCart Mart posted "Neighborhood Grocery Store Landing Website" (₹3,500).', '/projects']
);

console.log('SKILL2EARN demo seed data inserted successfully.');
await conn.end();
