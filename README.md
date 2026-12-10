# LEARN TO EARN

**Tagline:** *Learn Skills. Build Proof. Earn Opportunities.*

A full-stack EdTech, Freelancing, and Paid Internship platform connecting college students, local small businesses, and employers.

## Tech Stack
- **Frontend:** React 19, Vite, Tailwind CSS, Lucide Icons
- **Backend:** Node.js, Express.js, JWT Auth, Zod Validation, Multer Uploads
- **Database:** MySQL (`mysql2`)
- **AI Integration:** Google Gemini API (`GEMINI_API_KEY`) with clearly labeled Demo AI fallback when no key is configured

## Local Setup (Windows / VS Code)

1. **Configure Backend Environment**
   - Copy `backend/.env.example` to `backend/.env` and set your MySQL credentials (`DB_USER`, `DB_PASSWORD`, `DB_NAME=LEARN TO EARN`) and `JWT_SECRET`.
   - Optional: Add `GEMINI_API_KEY` for live Gemini AI recommendations and career chat.

2. **Install Dependencies & Initialize Database**
   ```powershell
   cd backend
   npm install
   npm run setup
   cd ..\frontend
   npm install
   ```

3. **Run Locally**
   - Terminal 1 (Backend on port 5000):
     ```powershell
     cd backend
     npm run dev
     ```
   - Terminal 2 (Frontend on port 5173):
     ```powershell
     cd frontend
     npm run dev
     ```
   - Open `http://localhost:5173`

## Demo Accounts (Startup Presentation Mode)
Password for all demo accounts: `Demo@123` (or use the **One-Click Judge Demo** buttons on `/login`):
- **Verified Student:** `arjun.student@college.edu`
- **Unverified Student:** `priya.pending@college.edu`
- **Local Business:** `cafe@localbusiness.in`
- **Company / Employer:** `talent@techspark.io`
- **Admin:** `admin@LEARN TO EARN.io`

## Production Deployment Notes
1. Build the frontend (`cd frontend && npm run build`) and serve `frontend/dist` via Nginx, Vercel, or Netlify.
2. Deploy `backend/` on Node.js (Render, Railway, or VPS) with managed MySQL and environment variables from `backend/.env.example`.
3. Set `CLIENT_URL` in `backend/.env` to your production frontend origin.
