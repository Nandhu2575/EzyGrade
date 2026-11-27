# EzyGrade

**An AI-powered evaluation engine that grades handwritten student scripts against an answer key by meaning, not rigid keyword matching.**

Manual valuation of answer scripts is slow, and re-evaluation often produces wide mark swings. EzyGrade automates the first pass so teachers can grade faster and more consistently, while staying in control of every mark.

## How it works

1. **Create an exam:** a teacher signs in, names the exam and uploads the question paper and the answer key (grading criteria) as a PDF or photos.
2. **Upload answer sheets:** one file per student (a PDF or a photo); many at once.
3. **AI grading:** each sheet's pages, with the question paper and answer key, go to an OpenAI vision model, which reads the handwriting and grades every answer against the key by meaning. Each answer gets marks, a remark and a confidence score.
4. **Review:** a green / orange / red confidence indicator shows how sure the AI is. Teachers can change any mark, or ask the AI to re-evaluate a sheet with their own instructions.
5. **Marklist:** a ranked marklist with the class average, highest and lowest marks, downloadable as PDF or CSV.

## Features

- Semantic grading of handwritten answers against custom answer keys
- PDF and image uploads: PDFs are turned into page images in the browser and compressed before upload
- Per-answer marks, remarks and confidence scoring
- Human-in-the-loop review: manual mark changes and AI re-evaluation with teacher instructions
- Marklist with class statistics, exported to PDF and CSV
- Firebase sign-in (Google or email and password); every teacher's exams are private
- Clear errors for unreadable uploads, oversized files and AI failures; one failed sheet does not stop the batch

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend (`client/`) | Next.js 14, TypeScript, Tailwind CSS, daisyUI |
| Backend (`server/`) | Node.js, Express.js (REST API) |
| Database | MongoDB (Mongoose) |
| AI | OpenAI API (vision model, JSON output) |
| Auth | Firebase Authentication; the API verifies Firebase ID tokens |
| Testing | Vitest, Supertest |

## REST API (`server/`)

| Method | Path | Purpose |
| --- | --- | --- |
| GET / POST | `/valuators` | List or create exams |
| GET / DELETE | `/valuators/:id` | One exam (with page images), or delete it |
| POST | `/valuators/:id/valuate` | Grade one answer sheet |
| GET | `/valuators/:id/valuations` | Graded sheets for an exam |
| GET | `/valuators/:id/marksheet` | Ranked marklist |
| GET / DELETE | `/valuations/:id` | One graded sheet, or delete it |
| PATCH | `/valuations/:id/answers/:index` | Change the marks of one answer |
| POST | `/valuations/:id/revaluate` | Re-grade with teacher instructions |

Every route needs a Firebase ID token (`Authorization: Bearer <token>`).

## Getting started

```bash
git clone https://github.com/Nandhu2575/EzyGrade.git
cd EzyGrade

# backend
cd server
npm install
cp .env.example .env      # fill in DB_URL, OPENAI_API_KEY, FIREBASE_PROJECT_ID
npm run dev               # http://localhost:8080
npm test                  # API tests

# frontend (in a second terminal)
cd client
npm install
cp .env.example .env.local  # fill in NEXT_PUBLIC_API_URL and the Firebase web config
npm run dev               # http://localhost:3000
```

### Environment variables

| Project | Name | Value |
| --- | --- | --- |
| server | `DB_URL` | MongoDB connection string, e.g. from MongoDB Atlas |
| server | `OPENAI_API_KEY` | OpenAI API key |
| server | `FIREBASE_PROJECT_ID` | Firebase project ID |
| server | `ALLOWED_ORIGIN` | Optional: the web app's URL, to restrict CORS |
| client | `NEXT_PUBLIC_API_URL` | URL of the server |
| client | `NEXT_PUBLIC_FIREBASE_API_KEY`, `..._AUTH_DOMAIN`, `..._PROJECT_ID`, `..._APP_ID` | Firebase web app config |

In Firebase, enable the **Google** and **Email/Password** sign-in providers and add the deployed domain under Authentication > Settings > Authorized domains.

### Deploying to Vercel

The repository deploys as two Vercel projects:

1. **API:** import the repo, set **Root Directory** to `server`, framework **Other**, add the server variables. `server/vercel.json` routes every request to the Express app.
2. **Web app:** import the repo again, set **Root Directory** to `client` (framework Next.js), and add the client variables with `NEXT_PUBLIC_API_URL` set to the API project's URL.

## Author

**Nandhagopu A** · [LinkedIn](https://www.linkedin.com/in/nandhagopu/) · [GitHub](https://github.com/Nandhu2575)
