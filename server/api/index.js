// Vercel serverless entry point: every request is rewritten here (see vercel.json).
import { createProductionApp } from '../production.js';

export default createProductionApp();
