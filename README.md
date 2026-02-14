# Semestra

A comprehensive, scalable web-based academic material sharing platform for universities.

## Features

### Core Functionality
- **Multi-University Support** - Complete data isolation per university with configurable view access (public/registered/university-only)
- **Hierarchical Structure** - University → Major → Semester → Subject → Materials
- **OTP-Based Authentication** - Email verification with university domain auto-detection
- **Material Management** - Upload, version control, soft-delete with restore capability

### Contribution System
- **Weighted Scoring Algorithm** - Score = (uploads × 10) + (upvotes × 2) + (downloads × 0.5) + (tag completeness bonus)
- **Verified Uploader Badge** - Awarded at contribution score ≥ 50
- **Per-University Leaderboard** - Top contributors ranked by score

### Material Features
- **Multiple Types** - Notes, Slides, Assignments, Question Papers, Lab Manuals, Syllabus, Books, Other
- **Question Papers Section** - Last 5 years grouped by year with exam type (Quiz/Midterm/Final)
- **Rich Metadata** - Chapters/tags, difficulty level, topic associations, exam relevance marking
- **Upvotes & Downloads** - Community engagement tracking

### Search & Discovery
- **Full-Text Search** - Keyword search across titles, descriptions, chapters
- **Multi-Criteria Filtering** - By material type, difficulty, exam type, topic
- **Flexible Sorting** - Most recent, most downloaded, most upvoted, exam relevance

## Tech Stack

### Backend
- **Runtime**: Node.js + TypeScript
- **Framework**: Express.js
- **Database**: PostgreSQL + Prisma ORM
- **Auth**: JWT + bcryptjs + nodemailer (OTP)
- **File Upload**: Multer (disk storage, 50MB max)
- **Security**: Helmet, express-rate-limit, CORS

### Frontend
- **Framework**: Next.js 14 (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **Icons**: Lucide React

## Project Structure

```
Semestra/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma    # Database schema (13 models)
│   │   └── seed.ts          # Demo data seeder
│   ├── src/
│   │   ├── config/          # Environment & database config
│   │   ├── controllers/     # Request handlers
│   │   ├── middleware/      # Auth, error handling, upload
│   │   ├── routes/          # API route definitions
│   │   ├── services/        # Business logic (email, scoring, activity)
│   │   └── server.ts        # Express app entry point
│   └── uploads/             # Uploaded files storage
├── frontend/
│   ├── src/
│   │   ├── app/             # Next.js pages (App Router)
│   │   ├── components/      # Reusable UI components
│   │   ├── lib/             # API client, auth context, utilities
│   │   └── types/           # TypeScript interfaces
│   └── public/              # Static assets
└── README.md
```

## Getting Started

### Prerequisites
- Node.js 18+
- PostgreSQL 14+
- npm or yarn

### Environment Setup

1. **Clone and install dependencies**
   ```bash
   cd Semestra
   cd backend && npm install
   cd ../frontend && npm install
   ```

2. **Configure environment variables**
   ```bash
   cd backend
   cp .env.example .env
   # Edit .env with your database and SMTP credentials
   ```

3. **Set up database**
   ```bash
   cd backend
   npx prisma migrate dev --name init
   npx prisma db seed
   ```

4. **Start development servers**

   Terminal 1 (Backend):
   ```bash
   cd backend
   npm run dev
   ```

   Terminal 2 (Frontend):
   ```bash
   cd frontend
   npm run dev
   ```

5. **Access the application**
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:4000/api

### Demo Credentials
After running the seed, you can log in with:
| Email | Password | Role |
|-------|----------|------|
| admin@du.ac.bd | password123 | Admin |
| student@du.ac.bd | password123 | Student (Verified Uploader) |
| karim@du.ac.bd | password123 | Student |
| fatima@du.ac.bd | password123 | Student (Verified Uploader) |

## API Endpoints

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/auth/register | Register new user |
| POST | /api/auth/login | Login |
| POST | /api/auth/verify-email | Verify OTP |
| POST | /api/auth/resend-otp | Resend verification code |
| GET | /api/auth/profile | Get current user profile |

### Universities
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/universities | List all universities |
| GET | /api/universities/:slug | Get university by slug |
| POST | /api/universities | Create university (Admin) |
| PUT | /api/universities/:id | Update university (Admin) |

### Structure (Majors, Semesters, Subjects, Topics)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/structure/universities/:id/majors | List majors |
| GET | /api/structure/majors/:id/semesters | List semesters |
| GET | /api/structure/semesters/:id/subjects | List subjects |
| GET | /api/structure/subjects/:id/topics | List topics |
| GET | /api/structure/universities/:id/hierarchy | Full nested hierarchy |

### Materials
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/materials/upload | Upload material |
| GET | /api/materials/:id | Get material details |
| PUT | /api/materials/:id | Update material |
| DELETE | /api/materials/:id | Soft delete |
| POST | /api/materials/:id/restore | Restore deleted |
| GET | /api/materials/subject/:id | List by subject |
| GET | /api/materials/subject/:id/question-papers | Last 5 years QPs |
| POST | /api/materials/:id/upvote | Toggle upvote |
| GET | /api/materials/:id/download | Download file |
| GET | /api/materials/:id/versions | Version history |
| GET | /api/materials/:id/logs | Activity logs |

### Search
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/search | Search materials with filters |

### Leaderboard
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/leaderboard/:universityId | Get top contributors |

## Database Schema

### Core Models
- **University** - Multi-tenant with email domain and view access
- **Major** - Degree programs per university
- **Semester** - Academic terms per major
- **Subject** - Courses per semester
- **Topic** - Subtopics per subject

### User & Auth
- **User** - Accounts with roles, verification status, contribution score
- **OtpCode** - Email verification codes with expiry

### Materials & Engagement
- **Material** - Uploaded content with metadata
- **MaterialVersion** - Version history with change notes
- **MaterialTopic** - Many-to-many topic associations
- **Upvote** - User upvotes on materials
- **Download** - Download tracking

### Audit
- **ActivityLog** - Full audit trail of all actions

## Contribution Scoring Formula

```
score = (uploadCount × 10) 
      + (totalUpvotes × 2) 
      + (totalDownloads × 0.5) 
      + (avgTagCompleteness × 5 × uploadCount)
```

Tag completeness is calculated from: chapters, topics, difficulty level, and exam relevance (for question papers).

**Verified Uploader badge** is awarded when score reaches 50+.

## License

MIT

## Support

For issues or feature requests, please open a GitHub issue.
