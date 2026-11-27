// EzyGrade REST API (Express). Store, token verifier and grader are injected, so the
// API runs on MongoDB + OpenAI in production and on in-memory fakes in the tests.
import express from 'express';
import cors from 'cors';
import { totals } from './lib/results.js';

const MAX_PAGES = 8;
const MAX_PAGE_CHARS = 2_000_000; // about 1.5 MB per page image once base64-encoded

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

function pagesOf(value, label) {
  const list = Array.isArray(value) ? value : value ? [value] : [];
  if (!list.length) throw new HttpError(400, `Upload the ${label}.`);
  if (list.length > MAX_PAGES) throw new HttpError(400, `The ${label} can have at most ${MAX_PAGES} pages.`);
  for (const page of list) {
    const ok = typeof page === 'string'
      && (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(page) || /^https:\/\/\S+$/.test(page));
    if (!ok) throw new HttpError(400, `The ${label} must be JPG, PNG or PDF pages.`);
    if (page.length > MAX_PAGE_CHARS) throw new HttpError(413, `A page of the ${label} is too large.`);
  }
  return list;
}

export function createApp({ store, verifyToken, grader, ready = async () => {}, allowedOrigin = '' }) {
  const app = express();
  app.disable('x-powered-by');
  app.use(cors(allowedOrigin ? { origin: allowedOrigin.split(',').map((o) => o.trim()) } : undefined));
  app.use(express.json({ limit: '4mb' }));

  app.get('/', (req, res) => res.send('EzyGrade API'));
  app.get('/health', (req, res) => res.json({ ok: true }));

  // Everything below needs a signed-in teacher.
  app.use(wrap(async (req, res, next) => {
    const header = req.get('authorization') || '';
    if (!header.startsWith('Bearer ')) throw new HttpError(401, 'Please sign in first.');
    try {
      req.user = await verifyToken(header.slice(7));
    } catch {
      throw new HttpError(401, 'Your session has expired. Please sign in again.');
    }
    await ready();
    next();
  }));

  const ownValuator = async (req, id) => {
    const v = await store.getValuator(id);
    if (!v || v.ownerUid !== req.user.uid) throw new HttpError(404, 'Exam not found.');
    return v;
  };
  const ownValuation = async (req, id) => {
    const v = await store.getValuation(id);
    if (!v || v.ownerUid !== req.user.uid) throw new HttpError(404, 'Answer sheet not found.');
    return v;
  };
  const summary = (v) => ({ ...v, total: totals(v.data) });
  const runGrader = async (args) => {
    try {
      return await grader(args);
    } catch (err) {
      console.error('Grading failed:', err.message);
      throw new HttpError(502, 'The AI could not grade this sheet. Check the image is clear and try again.');
    }
  };

  // Exams ("valuators"): a question paper plus its answer key.
  app.get('/valuators', wrap(async (req, res) => {
    res.json(await store.listValuators(req.user.uid));
  }));

  app.post('/valuators', wrap(async (req, res) => {
    const title = String(req.body?.title || '').trim();
    if (title.length < 2 || title.length > 120) throw new HttpError(400, 'Give the exam a title (2-120 characters).');
    const valuator = await store.createValuator({
      ownerUid: req.user.uid,
      title,
      questionPaper: pagesOf(req.body?.questionPaper, 'question paper'),
      answerKey: pagesOf(req.body?.answerKey, 'answer key'),
    });
    res.status(201).json(valuator);
  }));

  app.get('/valuators/:id', wrap(async (req, res) => {
    res.json(await ownValuator(req, req.params.id));
  }));

  app.delete('/valuators/:id', wrap(async (req, res) => {
    await ownValuator(req, req.params.id);
    await store.deleteValuator(req.params.id);
    res.status(204).end();
  }));

  // Grade one student's answer sheet.
  app.post('/valuators/:id/valuate', wrap(async (req, res) => {
    const valuator = await ownValuator(req, req.params.id);
    const answerSheet = pagesOf(req.body?.answerSheet, 'answer sheet');
    const data = await runGrader({ questionPaper: valuator.questionPaper, answerKey: valuator.answerKey, answerSheet });
    const valuation = await store.createValuation({ valuatorId: valuator.id, ownerUid: req.user.uid, data, answerSheet });
    const { answerSheet: _omit, ...rest } = valuation;
    res.status(201).json(summary(rest));
  }));

  app.get('/valuators/:id/valuations', wrap(async (req, res) => {
    await ownValuator(req, req.params.id);
    res.json((await store.listValuations(req.params.id)).map(summary));
  }));

  // Marklist: one row per student, highest marks first.
  app.get('/valuators/:id/marksheet', wrap(async (req, res) => {
    const valuator = await ownValuator(req, req.params.id);
    const rows = (await store.listValuations(valuator.id)).map((v) => {
      const t = totals(v.data);
      return { id: v.id, name: v.data.student_name || 'Unnamed', rollNo: v.data.roll_no || '', className: v.data.class || '', marks: t.score, maxMarks: t.max };
    });
    rows.sort((a, b) => b.marks - a.marks);
    res.json({ title: valuator.title, rows });
  }));

  app.get('/valuations/:id', wrap(async (req, res) => {
    res.json(summary(await ownValuation(req, req.params.id)));
  }));

  // Teacher adjusts the marks of one answer.
  app.patch('/valuations/:id/answers/:index', wrap(async (req, res) => {
    const valuation = await ownValuation(req, req.params.id);
    const i = Number(req.params.index);
    const answer = valuation.data.answers?.[i];
    if (!Number.isInteger(i) || !answer) throw new HttpError(404, 'Question not found.');
    const score = Number(req.body?.score);
    if (!Number.isFinite(score) || score < 0 || score > answer.score[1])
      throw new HttpError(400, `Marks must be between 0 and ${answer.score[1]}.`);
    const data = structuredClone(valuation.data);
    data.answers[i] = { ...answer, score: [score, answer.score[1]], edited: true };
    const updated = await store.updateValuation(valuation.id, { data });
    const { answerSheet: _omit, ...rest } = updated;
    res.json(summary(rest));
  }));

  // Ask the AI to grade the sheet again, with the teacher's extra instructions.
  app.post('/valuations/:id/revaluate', wrap(async (req, res) => {
    const valuation = await ownValuation(req, req.params.id);
    const valuator = await ownValuator(req, valuation.valuatorId);
    const remarks = String(req.body?.remarks || '').trim().slice(0, 1000);
    const data = await runGrader({
      questionPaper: valuator.questionPaper,
      answerKey: valuator.answerKey,
      answerSheet: valuation.answerSheet,
      extraRemarks: remarks,
    });
    const updated = await store.updateValuation(valuation.id, { data });
    const { answerSheet: _omit, ...rest } = updated;
    res.json(summary(rest));
  }));

  app.delete('/valuations/:id', wrap(async (req, res) => {
    await ownValuation(req, req.params.id);
    await store.deleteValuation(req.params.id);
    res.status(204).end();
  }));

  app.use((req, res) => res.status(404).json({ error: 'Not found' }));

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    let status = err.status || 500;
    if (err.type === 'entity.too.large') status = 413;
    if (err.type === 'entity.parse.failed') status = 400;
    if (status >= 500 && status !== 502) console.error(err);
    const message = status === 413 && !err.message.includes('page')
      ? 'The upload is too large. Try fewer pages or smaller images.'
      : status >= 500 && status !== 502 ? 'Something went wrong on our side. Please try again.' : err.message;
    res.status(status).json({ error: message });
  });

  return app;
}
