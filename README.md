# Semestra

A comprehensive, scalable web-based academic material sharing platform for universities. Students can share lecture notes, question papers, slides, and other study materials within their university community with role-based access control.

## Features

### Core Functionality
- **Multi-University Support** — Complete data isolation per university with configurable view access (Public or University-Only)
- **Hierarchical Structure** — University → Major → Semester → Subject → Topic → Materials
- **Supabase Authentication** — Email/password signup with email verification + Google OAuth, auto-detects university from email domain
- **University Group Creation** — Users with a university email can create their university group if it doesn't exist yet
- **Material Management** — Upload with PDF preview, version control, soft-delete with restore
- **GitHub Push** — Push materials to a connected GitHub repository

### Role-Based Access Control
| Role | Capabilities |
|------|-------------|
| **Gmail User** | View-only access; can download from public university groups |
| **Verified Student** | Upload materials, create majors/semesters/subjects/topics within their university — no delete |
| **Class Representative** | Everything a student can do + delete any files and folders. University group deletion requires 5 verified student votes |
| **Admin** | Full control over their university |
| **Super Admin** | Full control across all universities |

### Contribution System
- **Weighted Scoring** — `(uploads × 10) + (upvotes × 2) + (downloads × 0.5) + (tag completeness bonus)`
- **Per-University Leaderboard** — Top contributors ranked by score with activity logs

### Material Features
- **Multiple Types** — Lecture Notes, Slides, Assignments, Lab Reports, Question Papers, Solutions, References, Syllabus, Other
- **Question Papers** — Last 5 years grouped by year with exam type (Quiz / Midterm / Final / Retake / Class Test)
- **Rich Metadata** — Chapters/tags, difficulty level (Easy/Medium/Hard), topic associations, exam relevance
- **Upvotes & Downloads** — Community engagement tracking with activity audit trail

### Search & Discovery
- **Full-Text Search** — Keyword search across titles, descriptions, chapters
- **Trending Universities** — Popular university groups surfaced on the search page
- **Multi-Criteria Filtering** — By material type, difficulty, exam type, topic
- **Flexible Sorting** — Most recent, most downloaded, most upvoted, exam relevance

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Backend** | Node.js + TypeScript, Express.js |
| **Database** | PostgreSQL (Supabase) + Prisma ORM v5 |
| **Auth** | Supabase Auth (email/password + Google OAuth + email verification) |
| **File Upload** | Multer (disk storage, 50 MB max) |
| **Security** | Helmet, express-rate-limit, CORS, Zod validation |
| **Frontend** | Next.js 14 (App Router) + TypeScript |
| **Styling** | Tailwind CSS |
| **Icons** | Lucide React |

## Project Structure

```
Semestra/
├── package.json              # Root — runs both servers with `concurrently`
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma     # Database schema (13 models, 6 enums)
│   │   └── seed.ts           # Demo data seeder
│   ├── scripts/
│   │   └── reset-users.ts    # User management script
│   ├── src/
│   │   ├── config/           # Environment, database, Supabase client
│   │   ├── controllers/      # Auth, university, structure, material controllers
│   │   ├── middleware/       # Auth, roles, university access, error handling, upload
│   │   ├── routes/           # API route definitions
│   │   ├── services/         # Scoring, activity logging
│   │   └── server.ts         # Express app entry point
│   └── uploads/              # Uploaded files storage
├── frontend/
│   ├── src/
│   │   ├── app/              # Next.js pages (App Router)
│   │   │   ├── auth/         # Login, register, verify, callback, create-group
│   │   │   ├── university/   # [slug] → [majorId] → [semesterId] → [subjectId] → material/[materialId]
│   │   │   ├── search/       # Search with trending universities
│   │   │   ├── profile/      # User profile
│   │   │   └── leaderboard/  # Per-university leaderboard
│   │   ├── components/       # Navbar, VerificationBanner, UI components
│   │   ├── lib/              # API client, auth context, permissions helpers, Supabase client
│   │   └── types/            # TypeScript interfaces
│   └── public/               # Static assets
└── README.md
```

## Getting Started

### Prerequisites
- Node.js 18+
- npm
- A [Supabase](https://supabase.com) project (free tier works)

### 1. Install Dependencies

```bash
git clone https://github.com/fahim2443/Semestra.git
cd Semestra
npm install                    # Root (installs concurrently)
cd backend && npm install
cd ../frontend && npm install
```

### 2. Configure Environment

**Backend** — create `backend/.env`:
```env
DATABASE_URL="postgresql://postgres.[ref]:[password]@aws-0-[region].pooler.supabase.com:6543/postgres?sslmode=require&pgbouncer=true"
DIRECT_URL="postgresql://postgres.[ref]:[password]@aws-0-[region].pooler.supabase.com:5432/postgres?sslmode=require"

SUPABASE_URL="https://[ref].supabase.co"
SUPABASE_ANON_KEY="your-anon-key"
SUPABASE_SERVICE_ROLE_KEY="your-service-role-key"

PORT=4000
FRONTEND_URL=http://localhost:3000
UPLOAD_DIR=./uploads
MAX_FILE_SIZE=52428800
```

**Frontend** — create `frontend/.env.local`:
```env
NEXT_PUBLIC_SUPABASE_URL=https://[ref].supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

### 3. Set Up Database

```bash
cd backend
npx prisma db push        # Sync schema to Supabase
npx prisma db seed         # Seed demo data (universities, majors, semesters, subjects)
```

### 4. Configure Supabase Auth

In your Supabase Dashboard:
1. **Authentication → Providers** — Enable Email and Google OAuth
2. **Authentication → URL Configuration** — Add `http://localhost:3000/auth/callback` to Redirect URLs
3. **Authentication → URL Configuration** — Set Site URL to `http://localhost:3000`

### 5. Start Development

```bash
# From the root directory:
npm run dev
```

This runs both servers concurrently:
- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:4000/api

### Test Credentials

| Email | Password | Role |
|-------|----------|------|
| admin@du.ac.bd | password123 | Admin |
| classrep@du.ac.bd | password123 | Class Representative |
| student@du.ac.bd | password123 | Verified Student |
| *(your Gmail)* | *(Google OAuth)* | Gmail user (view-only) |

> These accounts are pre-created in Supabase Auth and linked to University of Dhaka.

## API Endpoints

### Auth
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/auth/check-domain?domain=` | — | Check if university exists for email domain |
| GET | `/api/auth/profile` | Required | Get current user profile |

### Universities
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/universities` | — | List all universities |
| GET | `/api/universities/:slug` | Optional | Get university details (respects view access) |
| POST | `/api/universities` | Super Admin | Create university |
| POST | `/api/universities/create-group` | Optional | Create university group from email domain |
| PUT | `/api/universities/:id` | Admin+ | Update university |
| POST | `/api/universities/:id/vote-delete` | Required | Vote to delete a university (5 votes needed) |
| GET | `/api/universities/:id/vote-delete` | Required | Get delete vote status |

### Structure
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/structure/majors/:universityId` | Optional | List majors |
| POST | `/api/structure/majors` | Verified + Member | Create major |
| DELETE | `/api/structure/majors/:majorId` | Verified (CLASS_REP+) | Delete major |
| GET | `/api/structure/semesters/:majorId` | — | List semesters |
| POST | `/api/structure/semesters` | Verified + Member | Create semester |
| DELETE | `/api/structure/semesters/:semesterId` | Verified (CLASS_REP+) | Delete semester |
| GET | `/api/structure/subjects/:semesterId` | — | List subjects |
| GET | `/api/structure/subject/:subjectId` | — | Get subject details |
| POST | `/api/structure/subjects` | Verified + Member | Create subject |
| DELETE | `/api/structure/subjects/:subjectId` | Verified (CLASS_REP+) | Delete subject |
| GET | `/api/structure/topics/:subjectId` | — | List topics |
| POST | `/api/structure/topics` | Verified + Member | Create topic |
| GET | `/api/structure/hierarchy/:universityId` | Optional | Full nested hierarchy |

### Materials
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/materials` | Verified | Upload material (multipart) |
| GET | `/api/materials/:id` | Optional | Get material details |
| PUT | `/api/materials/:id` | Verified | Update material |
| DELETE | `/api/materials/:id` | Required | Soft delete |
| POST | `/api/materials/:id/restore` | Required | Restore soft-deleted |
| DELETE | `/api/materials/:id/permanent` | CLASS_REP+ | Permanent delete |
| GET | `/api/materials/subject/:id` | Optional | List materials by subject |
| GET | `/api/materials/subject/:id/question-papers` | Optional | Last 5 years question papers |
| POST | `/api/materials/:id/upvote` | Verified | Toggle upvote |
| POST | `/api/materials/:id/download` | Optional | Download & track |
| GET | `/api/materials/:id/versions` | Optional | Version history |
| GET | `/api/materials/:id/logs` | Required | Activity logs |

### Search
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/search` | Optional | Full-text search with filters |

### Leaderboard
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/leaderboard/:universityId` | Optional | Top contributors |
| GET | `/api/leaderboard/:universityId/logs` | Required | University activity logs |
| GET | `/api/leaderboard/user/:userId/logs` | Required | User activity logs |
| GET | `/api/leaderboard/user/me/logs` | Required | Current user's activity logs |

### Bookmarks
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/bookmarks/collections` | Required | List my bookmark collections |
| POST | `/api/bookmarks/collections` | Required | Create a bookmark collection |
| PATCH | `/api/bookmarks/collections/:collectionId` | Required | Update collection name/description |
| DELETE | `/api/bookmarks/collections/:collectionId` | Required | Delete collection and its bookmarks |
| GET | `/api/bookmarks/collections/:collectionId/materials` | Required | Get materials in a collection |
| POST | `/api/bookmarks/toggle` | Required | Toggle material saved/unsaved in a collection |
| GET | `/api/bookmarks/material/:materialId/status` | Required | Get current user's bookmark status for material |

## Database Schema

### Enums
- **UserRole**: `STUDENT` · `CLASS_REP` · `MODERATOR` · `ADMIN`
- **ViewAccess**: `PUBLIC` · `UNIVERSITY_ONLY`
- **MaterialType**: `LECTURE_NOTE` · `SLIDE` · `ASSIGNMENT` · `LAB_REPORT` · `QUESTION_PAPER` · `SOLUTION` · `REFERENCE` · `SYLLABUS` · `OTHER`
- **ExamType**: `MIDTERM` · `FINAL` · `RETAKE` · `QUIZ` · `CLASS_TEST`
- **DifficultyLevel**: `EASY` · `MEDIUM` · `HARD`

### Models (13)
| Model | Description |
|-------|-------------|
| **University** | Multi-tenant with email domain, slug, view access, description |
| **Major** | Degree programs per university (unique code per uni) |
| **Semester** | Academic terms per major (unique number per major) |
| **Subject** | Courses per semester (unique code per semester) |
| **Topic** | Subtopics per subject |
| **User** | Accounts linked to Supabase Auth with role, university, verification, contribution score |
| **Material** | Uploaded content with full metadata, versioning, soft-delete |
| **MaterialVersion** | Version history with change notes per material |
| **MaterialTopic** | Many-to-many join between materials and topics |
| **Upvote** | User upvotes on materials (unique per user-material) |
| **Download** | Download tracking (supports anonymous) |
| **UniversityDeleteVote** | Vote-based university deletion (5 votes required, unique per user-university) |
| **ActivityLog** | Full audit trail with action types and metadata |

## License

MIT
