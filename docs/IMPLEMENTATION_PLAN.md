# Platform Implementation Plan

## Repository inspection

The repository is an existing React 19/Vite frontend and Express/MySQL backend. It has JWT sign-in, student/admin roles, subjects, PDF/DOCX/PPTX/TXT extraction, question generation, a question bank, timed personal practice exams, autosaved text answers, diagram drawing, dashboard analytics, and the tables for AI usage, evaluations, results, and answer sheet submissions. The schema and route ownership checks are scoped to a user's own records.

Teacher roles, approval-based classrooms, assigned learning sessions, personal AI learning, formal exams, resource links, focus sessions, and role-based results have been added. The formal workflow has schedules, question-bank import, student attempts, AI suggestions, explicit teacher review, diagram answers, multiple-select and fill-in-the-blank questions, and separate official results. Handwritten practice sheets support PDF/JPG/PNG transcription, manual mapping and practice grading. Classroom file uploads, browser print-to-PDF reports, saved student learning preferences, browser speech input/playback, animated storyboards, and three adjustable learning simulations are implemented. Migration 011 adds searchable admin user management and active account suspension enforced on every authenticated API request. Native or streaming voice conversation, subject-specific generated animation media beyond the storyboard viewer, server-generated PDF files, and deployment hardening remain.

## Preservation and current change

- Keep the existing user IDs, subjects, uploaded document keys/chunks, questions/rubrics, exams, answers, diagrams, evaluations, and results.
- Use Anthropic's Claude Messages API for generation, grading, and multimodal image inputs, with the existing quota, usage logging, and JSON parsing behavior.
- Reuse `ai_usage` for per-user daily quota accounting and token counts.
- Reuse `evaluations` and `exam_results` only for the existing personal practice exams. Practice results are marked `official: false` in the API and UI.
- No SQL migration is required for Claude practice grading or handwritten practice upload; the existing answer sheet tables are reused.
- SQL migrations 001–011 add teacher/admin profiles, classrooms/memberships, assigned and personal learning records, formal examinations, resources, focus records, assigned AI lesson activity, private formal exam diagram storage, classroom learning materials, expanded formal question types, and account suspension without rewriting existing practice exam tables.
- Do not turn practice exams into formal exams. Formal exams require their own tables, teacher ownership, classroom authorization and review lifecycle.

## Delivery phases

1. **Foundation** — existing authentication; migration 001 and controlled admin/teacher provisioning.
2. **Classrooms** — migration 001 provides groups, join-code requests, approval, membership access checks, and role-specific views.
3. **Learning** — migrations 002, 006, and 008 provide assigned sessions/progress, private PDF/DOCX/PPTX/TXT/JPG/PNG classroom materials, extracted notes, member-only downloads, and bounded image context for AI lessons. Personal AI lessons and follow-ups stay independent of classrooms. Migration 010 saves each student language, difficulty, teaching method, duration, and goal defaults.
4. **Formal examinations** — migration 003 provides teacher-owned definitions, questions, schedules, attempts, AI suggestions and an explicit teacher review before final results. Teachers can copy their question-bank items into an exam; the exam keeps its own answer and rubric snapshot. Migration 007 adds authenticated diagram answer images and editable shapes, shared with Claude as visual context and always flagged for teacher review. Migration 009 adds multiple-select and fill-in-the-blank formal question formats. Preserve `exams` as personal practice history.
5. **Try Exam** — retain the independent personal exam flow and its separate attempt/result records; add configurable subjects, topics, difficulty, and question formats.
6. **Resource library** — migration 004 stores admin-managed resource metadata and external URLs; students can bookmark links.
7. **Focus mode** — migration 005 stores voluntary and teacher-scheduled web timers and attendance; device-level blocking is outside browser capability.
8. **Results and reports** — role-aware results route keeps formal, Try Exam, handwritten practice and learning records separate; CSV exports and role-specific browser print-to-PDF reports are available.
9. **Hardening and deployment** — add migrations, API/security/accessibility coverage, responsive review, backup and deployment instructions.

## Data migration notes for future phases

Migration 001 extends the `users.role` enum to `teacher` and creates profile tables. A one-time bootstrap key creates the first admin; public registration remains student-only. Classroom, formal exam, learning and resource tables use foreign keys to existing `users.id`; accounts are not duplicated. Existing practice marks stay in `exam_results` and are never copied into formal results.

## Claude setup

Set `ANTHROPIC_API_KEY` and optionally `CLAUDE_MODEL` in the backend environment. The key remains server-side. Claude generation and practice feedback are logged against the user and purpose in `ai_usage`; daily limits remain configurable. Grading output is bounded by question marks, evidence quotations are checked against the student's text, and low-confidence or unverifiable feedback is flagged for review. Diagram-only evidence cannot be quoted from text, so it remains a manual-review case.
