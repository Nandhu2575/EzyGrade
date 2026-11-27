// Grades one answer sheet with the OpenAI API (vision model reading the page images).
import OpenAI from 'openai';
import aiPrompt from './prompt.js';
import { parseAIResponse, normalizeResult } from './results.js';

const MODEL = process.env.OPENAI_MODEL || 'gpt-4o-mini';

const pages = (label, images) => [
  { type: 'text', text: `${label} (${images.length} page${images.length === 1 ? '' : 's'}):` },
  ...images.map((url) => ({ type: 'image_url', image_url: { url, detail: 'high' } })),
];

export function createOpenAIGrader(apiKey) {
  const client = new OpenAI({ apiKey, timeout: 55000, maxRetries: 1 });

  return async function grade({ questionPaper, answerKey, answerSheet, extraRemarks = '' }) {
    let system = aiPrompt;
    if (extraRemarks) {
      system += `\n\nThe teacher asked for a re-evaluation with these instructions (follow them closely): ${extraRemarks}\n`
        + 'Start the remarks of every answer these instructions changed with "Re-evaluated:".';
    }
    const completion = await client.chat.completions.create({
      model: MODEL,
      response_format: { type: 'json_object' },
      max_tokens: 4000,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: pages('Question paper', questionPaper) },
        { role: 'user', content: pages('Answer key', answerKey) },
        { role: 'user', content: pages('Student answer sheet', answerSheet) },
      ],
    });
    return normalizeResult(parseAIResponse(completion.choices[0]?.message?.content));
  };
}
