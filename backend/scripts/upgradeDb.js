import fs from 'fs';
import path from 'path';
import mysql from 'mysql2/promise';
import 'dotenv/config';

const dbName = process.env.DB_NAME || 'skill2earn';
const conn = await mysql.createConnection({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD || '',
  database: dbName,
  multipleStatements: true,
});

await conn.query(fs.readFileSync(path.resolve('db/upgrade_v2.sql'), 'utf8'));

// Seed practical_modules if empty
const [[{ pmodCount }]] = await conn.query('SELECT COUNT(*) AS pmodCount FROM practical_modules');
if (pmodCount === 0) {
  const modules = [
    ['Web Development', 'beginner', 1, 'Module 1: HTML Fundamentals', 'Structure web pages cleanly with semantic HTML5 tags.', '<h1>Arjun Krishnan</h1>\n<p>Aspiring Full-Stack Developer</p>\n<a href="#projects">View Projects</a>', ['Create an index.html file with <header>, <main>, and <footer>', 'Add your name, bio, and profile image', 'Include 3 clickable navigation links'], 'Build a personal profile HTML page with headings, paragraphs, an image, and navigation links.'],
    ['Web Development', 'beginner', 2, 'Module 2: CSS Fundamentals', 'Style layouts, colors, cards, and responsive navigation bars.', '.card {\n  border-radius: 16px;\n  padding: 20px;\n  display: flex;\n  gap: 12px;\n}', ['Apply a gradient background and clean font', 'Style a responsive top navbar with Flexbox', 'Create 2 project cards with hover shadows'], 'Style your profile page into a responsive card layout with a mobile-friendly navigation bar.'],
    ['Web Development', 'intermediate', 3, 'Module 3: JavaScript Fundamentals', 'Add interactivity, DOM events, and form validation.', 'document.querySelector("form").addEventListener("submit", (e) => {\n  e.preventDefault();\n  alert("Submitted!");\n});', ['Add a dark/light or filter toggle button', 'Validate email and non-empty message in a contact form', 'Display a dynamic confirmation message'], 'Add interactive form validation and a dynamic skill filter to your web page.'],
    ['Web Development', 'advanced', 4, 'Module 4: Complete Website Project', 'Combine HTML, CSS, and JS into a multi-section portfolio.', '// Responsive multi-section portfolio ready for deployment', ['Assemble Header, Hero, Skills, Projects, and Contact sections', 'Test layout on mobile (375px) and desktop (1280px)', 'Publish to GitHub Pages or Vercel and submit'], 'Build and deploy a complete responsive multi-section website and submit your live URL or code.'],
    ['Python Programming', 'beginner', 1, 'Python Basics & CSV Automation', 'Write clean Python scripts to automate business data.', 'import csv\nwith open("sales.csv") as f:\n  total = sum(float(r["amount"]) for r in csv.DictReader(f))\nprint(total)', ['Read a sample CSV file using Python csv module', 'Calculate total and average revenue', 'Export a clean summary text report'], 'Write a Python script that reads a CSV of daily sales and outputs total revenue and top item.'],
    ['Artificial Intelligence', 'intermediate', 1, 'Prompt Engineering & JSON Workflows', 'Design structured prompts for real business assistants.', 'const prompt = "Return JSON with {summary, actionItems}";', ['Write a system prompt with clear constraints', 'Test edge cases with incomplete user input', 'Build a small prompt template for local shops'], 'Create a structured AI prompt template that turns messy customer inquiries into clean JSON tickets.'],
    ['Data Science', 'intermediate', 1, 'Exploratory Data Analysis Task', 'Clean data and extract actionable insights.', 'df.dropna().groupby("category")["sales"].sum()', ['Identify missing values in a dataset', 'Compute category-level totals and averages', 'Summarize 3 actionable findings'], 'Analyze a sample retail dataset and submit 3 data-backed recommendations for a local store.'],
    ['UI/UX Design', 'beginner', 1, 'Wireframing & User Flow Design', 'Design clear mobile-first screens before coding.', 'Home -> Browse Tasks -> Apply -> Submit Work', ['Sketch a 4-screen mobile user flow', 'Ensure high contrast and 44px touch targets', 'Share your Figma or image link'], 'Design a clean 4-screen wireframe for a local service booking app.'],
    ['Graphic Design', 'beginner', 1, 'Promotional Poster & Brand Kit', 'Create high-contrast posters for local businesses.', 'Headline + Offer + Visual + Clear CTA', ['Pick a 3-color brand palette', 'Create a weekend sale poster with clear hierarchy', 'Export as PNG/PDF'], 'Design a promotional weekend offer poster for a local cafe and submit your link or file.'],
    ['Digital Marketing', 'beginner', 1, 'Local Social Campaign Plan', 'Plan measurable social posts that drive local footfall.', 'Hook -> Value -> Offer -> Call to Action', ['Define target neighborhood audience', 'Write 3 Instagram post captions with CTAs', 'Pick 2 metrics to track weekly'], 'Create a 1-week social media content calendar for a neighborhood business.'],
    ['Data Entry', 'beginner', 1, 'Clean Spreadsheet & Validation', 'Organize business records with zero formatting errors.', '=SUMIFS(C2:C50, B2:B50, "Completed")', ['Standardize date and phone number formats', 'Remove duplicate rows', 'Add summary totals using formulas'], 'Clean a sample 20-row customer order sheet and submit the summary structure.'],
    ['Video Editing', 'beginner', 1, '30-Second Promo Reel Cut', 'Edit crisp short-form product reels with captions.', '0-3s Hook -> 3-20s Demo -> 20-30s CTA', ['Cut a 30s vertical reel', 'Add readable burned-in captions', 'Export 1080x1920 MP4'], 'Outline or submit a 30-second promotional video edit for a student product.'],
    ['Presentation Design', 'beginner', 1, 'Startup Pitch Deck Structure', 'Design clean 6-slide decks with visual hierarchy.', 'Problem -> Solution -> Market -> Product -> Revenue -> Ask', ['Limit each slide to 1 key message', 'Use consistent typography and charts', 'Submit slide deck link'], 'Create a 6-slide pitch deck for a campus or local business idea.'],
    ['Communication Skills', 'beginner', 1, 'Client Proposal & Status Update', 'Write persuasive proposals and clear client updates.', 'Hi [Client], I reviewed your requirements and can deliver...', ['Address the client goal in line 1', 'Break deliverables into clear milestones', 'Include timeline and review checkpoint'], 'Write a professional project proposal for a local business website task.'],
  ];
  for (const m of modules) {
    await conn.execute(
      `INSERT INTO practical_modules (category, level, module_order, title, short_explanation, code_example, steps_json, task_prompt)
       VALUES (?,?,?,?,?,?,?,?)`,
      [m[0], m[1], m[2], m[3], m[4], m[5], JSON.stringify(m[6]), m[7]]
    );
  }
}

// Seed competitions if empty
const [[{ compCount }]] = await conn.query('SELECT COUNT(*) AS compCount FROM competitions');
if (compCount === 0) {
  const [[company]] = await conn.query("SELECT id FROM users WHERE role='company' LIMIT 1");
  if (company) {
    await conn.execute(
      `INSERT INTO competitions (company_id,title,description,skill_category,technologies_json,eligibility,challenge_details,location,deadline,status,is_demo)
       VALUES (?,?,?,?,?,?,?,?,DATE_ADD(CURDATE(), INTERVAL 21 DAY),'open',TRUE)`,
      [
        company.id,
        'TechSpark Frontend UI Challenge 2026',
        'Build a fast, accessible SaaS pricing & dashboard widget in React + Tailwind.',
        'Web Development',
        JSON.stringify(['React', 'Tailwind CSS', 'Responsive UI']),
        'Verified College Students (Any Year)',
        'Submit a GitHub repo and live URL of a responsive 3-tier pricing switcher with annual/monthly toggle.',
        'Remote',
      ]
    );
    await conn.execute(
      `INSERT INTO competitions (company_id,title,description,skill_category,technologies_json,eligibility,challenge_details,location,deadline,status,is_demo)
       VALUES (?,?,?,?,?,?,?,?,DATE_ADD(CURDATE(), INTERVAL 30 DAY),'open',TRUE)`,
      [
        company.id,
        'Python Data & AI Automation Sprint',
        'Create an automated customer feedback classifier using Python.',
        'Python Programming',
        JSON.stringify(['Python', 'JSON', 'AI Prompting']),
        'Verified Students with Python or Web skills',
        'Build a CLI or script that categorizes 20 sample reviews into Positive, Feature Request, or Bug.',
        'Chennai / Hybrid',
      ]
    );
  }
}

// Ensure skill_assessments have realistic project-based prompts
await conn.execute(
  `UPDATE skill_assessments
   SET title='Responsive Portfolio Website Project Test',
       practical_prompt='Create a responsive student portfolio website with a navigation bar, profile section, skills section, project section, and contact form. Submit your GitHub repo URL, live URL, or ZIP file.',
       badge_name='HTML & CSS Verified'
   WHERE category='Web Development' AND title LIKE 'Web Development%'`
);

console.log('SKILL2EARN v2 upgrade applied cleanly without losing existing data.');
await conn.end();
