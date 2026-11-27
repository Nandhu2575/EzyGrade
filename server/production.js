// Builds the API with MongoDB, OpenAI and Firebase token checks, from environment variables.
import { createApp } from './app.js';
import { createMongoStore, connectMongo } from './store/mongo.js';
import { createFirebaseVerifier } from './lib/auth.js';
import { createOpenAIGrader } from './lib/grader.js';

export function createProductionApp(env = process.env) {
  const missing = ['DB_URL', 'OPENAI_API_KEY', 'FIREBASE_PROJECT_ID'].filter((k) => !env[k]);
  if (missing.length) console.error(`Missing environment variables: ${missing.join(', ')}`);

  return createApp({
    store: createMongoStore(),
    verifyToken: (token) => createFirebaseVerifier(env.FIREBASE_PROJECT_ID)(token),
    grader: (args) => createOpenAIGrader(env.OPENAI_API_KEY)(args),
    allowedOrigin: env.ALLOWED_ORIGIN || '',
    ready: async () => {
      if (missing.length) {
        const err = new Error(`Server is not configured: set ${missing.join(', ')}`);
        err.status = 503;
        throw err;
      }
      await connectMongo(env.DB_URL);
    },
  });
}
