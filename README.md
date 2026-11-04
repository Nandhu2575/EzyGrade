# EzyGrade

**An AI-powered evaluation engine that grades handwritten student scripts against rubrics by semantic meaning, not rigid keyword matching.**

Manual valuation of answer scripts is slow, and re-evaluation often produces wide mark swings. EzyGrade automates the first pass so teachers can grade faster and more consistently, while staying in control of every mark.

## How it works

1. **Set up an evaluation:** a teacher registers and creates a valuation form for an exam, uploading the question paper and the answer scheme (the grading criteria).
2. **Upload answer sheets:** upload batches of student answer sheets as PDFs or images.
3. **AI grading:** handwritten answers are extracted with OCR and compared against the answer scheme by meaning, using the OpenAI API. Each answer gets a mark and a remark explaining it.
4. **Review:** a red / yellow / green confidence indicator shows how sure the AI is. Teachers can adjust marks manually, or ask the AI to re-evaluate a question with extra context.
5. **Export:** download the final marklist as PDF or CSV.

## Features

- Semantic grading against custom rubrics, not keyword matching
- OCR for handwritten answers from PDFs and images
- Per-answer remarks and confidence scoring
- Human-in-the-loop review: manual adjustment and AI re-evaluation
- Marklist export to PDF and CSV
- Error handling for irregular handwriting, low-quality uploads, and API timeouts

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend (`client/`) | Next.js, TypeScript |
| Backend (`server/`) | Node.js, Express.js (REST APIs) |
| Database | MongoDB |
| AI | OpenAI API, OCR |

## Getting started

```bash
git clone https://github.com/Nandhu2575/EzyGrade.git
cd EzyGrade

# backend
cd server
npm install        # or yarn
npm run dev

# frontend (in a second terminal)
cd client
npm install        # or yarn
npm run dev
```

The server needs an OpenAI API key and a MongoDB connection string in a `.env` file. <!-- TODO: list the exact variable names your code reads, and fix the commands above if your scripts differ -->

## Screenshots

<!-- TODO: add screenshots: uploading the answer scheme, grading in progress, marks with confidence colours, re-evaluation, PDF export -->

## Author

**Nandhagopu A** · [LinkedIn](https://www.linkedin.com/in/nandhagopu/) · [GitHub](https://github.com/Nandhu2575)
