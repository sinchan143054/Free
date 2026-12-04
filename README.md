# Freelancer — Full-Stack MERN Freelancing Marketplace

Freelancer is an end-to-end full-stack freelancing marketplace connecting **Clients** who need digital projects delivered with **Freelancers** who offer verified technical and design skills. Built with **React.js + Vite, Node.js, Express.js, MongoDB Atlas (Mongoose), JWT + bcryptjs, and optional Google OAuth**.

---

## Architecture Overview

```
mini-project/
├── backend/
│   ├── config/         # Environment loader & MongoDB Atlas connection + diagnostics
│   ├── models/         # Mongoose schemas (User, Project, Proposal, Portfolio, Review, Notification)
│   ├── controllers/    # REST route handlers & business logic
│   ├── routes/         # Express route modules (/api/auth, /projects, /proposals, /users, /portfolios, /reviews, /notifications, /assistant)
│   ├── middleware/     # JWT auth, RBAC authorize, centralized error handler
│   ├── services/       # Skill-overlap matching, notifications, template & rule-based FAQ assistant
│   ├── utils/          # AppError, asyncHandler, JWT helpers, seedData & seed script
│   ├── tests/          # Automated end-to-end API workflow tests (Node test runner + Supertest)
│   ├── app.js
│   └── server.js
├── frontend/
│   ├── src/
│   │   ├── components/ # Navbar, Footer, ProjectCard, FreelancerCard, ReviewModal, ChatbotWidget
│   │   ├── context/    # AuthContext & ToastContext
│   │   ├── layouts/    # MainLayout
│   │   ├── pages/      # Home, Login/Register, Dashboards, Explore Projects/Freelancers, Post/Edit Project, Details, Profile, Proposals, MyProjects, Settings
│   │   ├── services/   # Axios API client with JWT interceptor
│   │   ├── utils/      # Constants & formatters
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── vercel.json     # SPA rewrite rules for production hosting
│   └── vite.config.js
├── render.yaml         # Backend deployment blueprint
├── .gitignore
└── README.md
```

---

## Key Features

- **Role-Based Authentication & Security**:
  - Email + password registration/login with `bcryptjs` password hashing and JWT tokens.
  - Optional Google Sign-In (`@react-oauth/google` + `google-auth-library`).
  - Strict role-based authorization (`client` vs `freelancer`) and record ownership enforcement.
- **Client Workflows**:
  - Post, edit, cancel, and delete eligible projects with a **Template-Based Project Description Generator** (category templates using title, skills, budget, and duration).
  - View transparent **Skill-Overlap Freelancer Matching** scores (`75%` skill overlap, `15%` client rating, `10%` completed projects).
  - Review incoming proposals, inspect freelancer portfolios/reviews, and accept or reject proposals.
  - Atomic hiring lock ensures accepting one proposal assigns the project and prevents conflicting hires.
  - Mark completed projects and submit 1–5 star verified reviews (duplicate reviews prevented).
- **Freelancer Workflows**:
  - Build a complete profile with skills, experience, hourly rate, avatar photo, and portfolio projects.
  - Search & filter open projects by keyword, category, skills, budget range, and status with pagination.
  - Generate editable proposals using **Structured**, **Concise**, and **Technical Plan** templates.
  - Submit proposals (duplicate applications prevented), edit or withdraw pending proposals, and update project progress (`0–100%`, progress notes, `Submitted for Review`).
- **Rule-Based Help & FAQ Chatbot**:
  - Floating FAQ assistant accessible on all pages covering registration, login, client/freelancer accounts, posting projects, finding freelancers, proposals, hiring, progress updates, reviews, and profile settings—requiring **no external AI API keys**.

---

## Setup & Installation

### 1. Prerequisites
- Node.js `v18+` (tested on `v20.19.5`)
- MongoDB Atlas cluster (or local MongoDB)

### 2. Install Dependencies
```bash
npm run install:all
```

### 3. Configure Environment Variables
Create `backend/.env` from `backend/.env.example` and `frontend/.env` from `frontend/.env.example`:

In `backend/.env`:
```env
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173
MONGO_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/freelancer_marketplace?retryWrites=true&w=majority
JWT_SECRET=your_strong_random_64_char_secret_key
JWT_EXPIRES_IN=7d
GOOGLE_CLIENT_ID=your_google_oauth_client_id.apps.googleusercontent.com
```

In `frontend/.env`:
```env
VITE_API_URL=http://localhost:5000/api
VITE_GOOGLE_CLIENT_ID=your_google_oauth_client_id.apps.googleusercontent.com
```

### 4. Troubleshooting MongoDB Atlas (`ReplicaSetNoPrimary`)
If DNS SRV lookup and TCP port `27017` succeed but Mongoose reports `MongooseServerSelectionError: ReplicaSetNoPrimary`:
1. **Atlas Network Access**: Add your current public IP address in MongoDB Atlas **Security → Network Access** (avoid permanent `0.0.0.0/0` in production).
2. **Cluster Status**: Confirm your Atlas cluster is active and not paused.
3. **Database User & Password**: Verify the user exists under **Database Access** and URL-encode special characters (`@`, `:`, `#`, `/`) in the password.
4. **Driver Connection String**: Use the current `mongodb+srv://...` driver URI from Atlas Connect. The backend configures `family: 4` and `serverSelectionTimeoutMS: 10000` in `backend/config/db.js` and logs sanitized diagnostics without printing passwords.

### 5. Seed Sample Data (MongoDB Atlas)
```bash
npm --prefix backend run seed
```

### 6. Run the Application
```bash
# Terminal 1 — Backend API (http://localhost:5000)
npm run dev:backend

# Terminal 2 — React Frontend (http://localhost:5173)
npm run dev:frontend
```

---

## Running Tests & Production Build

```bash
# Backend automated workflow & security tests
npm --prefix backend test

# Frontend production bundle
npm --prefix frontend run build
```

---

## Deployment Checklist
- **Backend**: Deploy `backend/` (e.g., via `render.yaml`), setting `NODE_ENV=production`, `MONGO_URI`, `JWT_SECRET`, `CLIENT_URL` (your deployed frontend origin), and optional `GOOGLE_CLIENT_ID`.
- **Frontend**: Deploy `frontend/` (e.g., Vercel with `frontend/vercel.json` SPA rewrites), setting `VITE_API_URL` to your deployed backend `/api` URL.
