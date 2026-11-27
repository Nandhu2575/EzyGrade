import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import { createMemoryStore } from '../store/memory.js';
import { parseAIResponse, normalizeResult, totals, confidenceLevel } from '../lib/results.js';

const IMG = 'data:image/png;base64,iVBORw0KGgo=';
const T1 = 'Bearer t1|teacher1@example.com|Teacher One';
const T2 = 'Bearer t2|teacher2@example.com|Teacher Two';
const fakeVerify = async (token) => {
  if (token === 'bad') throw new Error('invalid');
  const [uid, email, name] = token.split('|');
  return { uid, email, name };
};

let calls;
let failNext;
const fakeGrader = async (args) => {
  calls.push(args);
  if (failNext) {
    failNext = false;
    throw new Error('model error');
  }
  return normalizeResult({
    student_name: 'Anu', roll_no: '12', class: '10A',
    answers: [
      { question_no: '1', question: 'Define OOP', answer: 'Objects...', score: [4, 5], remarks: 'Good', confidence: 0.9 },
      { question_no: '2', question: 'What is JDBC?', answer: 'Not attempted', score: [0, 5], remarks: 'Not attempted', confidence: 1 },
    ],
  });
};

let app;
beforeEach(() => {
  calls = [];
  failNext = false;
  app = createApp({ store: createMemoryStore(), verifyToken: fakeVerify, grader: fakeGrader });
});

const newExam = (auth = T1, body = {}) =>
  request(app).post('/valuators').set('Authorization', auth).send({ title: 'Java Unit Test', questionPaper: [IMG], answerKey: [IMG], ...body });

describe('auth and ownership', () => {
  it('requires sign-in', async () => {
    expect((await request(app).get('/valuators')).status).toBe(401);
    expect((await request(app).get('/valuators').set('Authorization', 'Bearer bad')).status).toBe(401);
    expect((await request(app).get('/health')).status).toBe(200);
  });

  it("keeps each teacher's exams private", async () => {
    const exam = (await newExam()).body;
    expect((await request(app).get('/valuators').set('Authorization', T2)).body).toHaveLength(0);
    expect((await request(app).get(`/valuators/${exam.id}`).set('Authorization', T2)).status).toBe(404);
    expect((await request(app).post(`/valuators/${exam.id}/valuate`).set('Authorization', T2).send({ answerSheet: [IMG] })).status).toBe(404);
  });
});

describe('exams', () => {
  it('validates uploads', async () => {
    expect((await newExam(T1, { title: '' })).status).toBe(400);
    expect((await newExam(T1, { questionPaper: [] })).status).toBe(400);
    expect((await newExam(T1, { answerKey: ['javascript:alert(1)'] })).status).toBe(400);
    expect((await newExam(T1, { questionPaper: Array(9).fill(IMG) })).status).toBe(400);
  });

  it('lists exams without the page images, with a count of graded sheets', async () => {
    const exam = (await newExam()).body;
    await request(app).post(`/valuators/${exam.id}/valuate`).set('Authorization', T1).send({ answerSheet: [IMG, IMG] });
    const list = (await request(app).get('/valuators').set('Authorization', T1)).body;
    expect(list[0]).toMatchObject({ title: 'Java Unit Test', valuations: 1 });
    expect(list[0].questionPaper).toBeUndefined();
  });
});

describe('grading', () => {
  it('sends all pages to the grader and stores the result with totals', async () => {
    const exam = (await newExam(T1, { questionPaper: [IMG, IMG] })).body;
    const res = await request(app).post(`/valuators/${exam.id}/valuate`).set('Authorization', T1).send({ answerSheet: [IMG, IMG, IMG] });
    expect(res.status).toBe(201);
    expect(calls[0].questionPaper).toHaveLength(2);
    expect(calls[0].answerSheet).toHaveLength(3);
    expect(res.body.total).toEqual({ score: 4, max: 10 });
    expect(res.body.answerSheet).toBeUndefined();

    const full = await request(app).get(`/valuations/${res.body.id}`).set('Authorization', T1);
    expect(full.body.answerSheet).toHaveLength(3);
  });

  it('reports a clear error when the AI fails, and saves nothing', async () => {
    const exam = (await newExam()).body;
    failNext = true;
    const res = await request(app).post(`/valuators/${exam.id}/valuate`).set('Authorization', T1).send({ answerSheet: [IMG] });
    expect(res.status).toBe(502);
    expect((await request(app).get(`/valuators/${exam.id}/valuations`).set('Authorization', T1)).body).toHaveLength(0);
  });

  it('lets the teacher change marks within the maximum', async () => {
    const exam = (await newExam()).body;
    const v = (await request(app).post(`/valuators/${exam.id}/valuate`).set('Authorization', T1).send({ answerSheet: [IMG] })).body;
    expect((await request(app).patch(`/valuations/${v.id}/answers/1`).set('Authorization', T1).send({ score: 6 })).status).toBe(400);
    const ok = await request(app).patch(`/valuations/${v.id}/answers/1`).set('Authorization', T1).send({ score: 2.5 });
    expect(ok.body.data.answers[1]).toMatchObject({ score: [2.5, 5], edited: true });
    expect(ok.body.total).toEqual({ score: 6.5, max: 10 });
    expect((await request(app).patch(`/valuations/${v.id}/answers/1`).set('Authorization', T2).send({ score: 1 })).status).toBe(404);
  });

  it('re-evaluates with the teacher remarks', async () => {
    const exam = (await newExam()).body;
    const v = (await request(app).post(`/valuators/${exam.id}/valuate`).set('Authorization', T1).send({ answerSheet: [IMG] })).body;
    const res = await request(app).post(`/valuations/${v.id}/revaluate`).set('Authorization', T1).send({ remarks: 'Accept answers that mention classes' });
    expect(res.status).toBe(200);
    expect(calls.at(-1).extraRemarks).toBe('Accept answers that mention classes');
    expect(calls.at(-1).answerSheet).toEqual([IMG]);
  });

  it('builds a marklist sorted by marks', async () => {
    const exam = (await newExam()).body;
    const a = (await request(app).post(`/valuators/${exam.id}/valuate`).set('Authorization', T1).send({ answerSheet: [IMG] })).body;
    await request(app).post(`/valuators/${exam.id}/valuate`).set('Authorization', T1).send({ answerSheet: [IMG] });
    await request(app).patch(`/valuations/${a.id}/answers/1`).set('Authorization', T1).send({ score: 5 });
    const sheet = (await request(app).get(`/valuators/${exam.id}/marksheet`).set('Authorization', T1)).body;
    expect(sheet.title).toBe('Java Unit Test');
    expect(sheet.rows.map((r) => r.marks)).toEqual([9, 4]);
    expect(sheet.rows[0]).toMatchObject({ name: 'Anu', rollNo: '12', maxMarks: 10 });
  });

  it('deletes an exam with its graded sheets', async () => {
    const exam = (await newExam()).body;
    const v = (await request(app).post(`/valuators/${exam.id}/valuate`).set('Authorization', T1).send({ answerSheet: [IMG] })).body;
    expect((await request(app).delete(`/valuators/${exam.id}`).set('Authorization', T1)).status).toBe(204);
    expect((await request(app).get(`/valuations/${v.id}`).set('Authorization', T1)).status).toBe(404);
  });
});

describe('reading the AI response', () => {
  it('parses plain JSON, fenced JSON and JSON with extra text', () => {
    expect(parseAIResponse('{"a":1}')).toEqual({ a: 1 });
    expect(parseAIResponse('```json\n{"a":2}\n```')).toEqual({ a: 2 });
    expect(parseAIResponse('Here you go: {"a":3} thanks')).toEqual({ a: 3 });
    expect(() => parseAIResponse('no json')).toThrow();
  });

  it('cleans up scores and confidence', () => {
    const r = normalizeResult({ answers: [{ score: ['7', '5'], confidence: 3 }, { score: [-1, 4] }] });
    expect(r.answers[0].score).toEqual([5, 5]);
    expect(r.answers[0].confidence).toBe(1);
    expect(r.answers[1].score).toEqual([0, 4]);
    expect(r.answers[1].confidence).toBe(0.5);
    expect(totals(r)).toEqual({ score: 5, max: 9 });
    expect(() => normalizeResult({ answers: [] })).toThrow();
  });

  it('maps confidence to high, medium and low', () => {
    expect([0.95, 0.6, 0.2].map(confidenceLevel)).toEqual(['high', 'medium', 'low']);
  });
});
