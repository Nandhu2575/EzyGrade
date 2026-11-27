// Turning the model's reply into a clean, consistent result object.

const num = (v, fallback = 0) => {
  const n = typeof v === 'number' ? v : parseFloat(v);
  return Number.isFinite(n) ? n : fallback;
};

// Accepts a raw JSON string, a JSON string inside ```json fences, or an object.
export function parseAIResponse(raw) {
  if (raw && typeof raw === 'object') return raw;
  const text = String(raw || '').trim();
  try {
    return JSON.parse(text);
  } catch {
    const fenced = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
    if (fenced) return JSON.parse(fenced[1]);
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    if (start !== -1 && end > start) return JSON.parse(text.slice(start, end + 1));
    throw new Error('Could not read the AI response as JSON');
  }
}

export function normalizeResult(data) {
  const answers = Array.isArray(data?.answers) ? data.answers : Array.isArray(data) ? data : [];
  if (!answers.length) throw new Error('The AI response had no graded answers');
  return {
    student_name: String(data?.student_name || '').trim(),
    class: String(data?.class || '').trim(),
    roll_no: String(data?.roll_no ?? '').trim(),
    answers: answers.map((a, i) => {
      const max = Math.max(0, num(Array.isArray(a?.score) ? a.score[1] : a?.max_score));
      const got = Math.min(Math.max(0, num(Array.isArray(a?.score) ? a.score[0] : a?.score)), max || Infinity);
      return {
        question_no: String(a?.question_no ?? i + 1),
        question: String(a?.question || ''),
        answer: typeof a?.answer === 'string' ? a.answer : JSON.stringify(a?.answer ?? ''),
        score: [got, max],
        remarks: String(a?.remarks || ''),
        confidence: Math.min(1, Math.max(0, num(a?.confidence, 0.5))),
        edited: false,
      };
    }),
  };
}

export function totals(data) {
  let score = 0;
  let max = 0;
  for (const a of data?.answers || []) {
    score += num(a.score?.[0]);
    max += num(a.score?.[1]);
  }
  return { score: Math.round(score * 100) / 100, max: Math.round(max * 100) / 100 };
}

// Confidence bands used by the review screen.
export function confidenceLevel(c) {
  if (c >= 0.8) return 'high';
  if (c >= 0.5) return 'medium';
  return 'low';
}
