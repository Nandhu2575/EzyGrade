// Local development server: `npm run dev` (reads .env).
import { createProductionApp } from './production.js';

const port = Number(process.env.PORT) || 8080;
createProductionApp().listen(port, () => console.log(`EzyGrade API on http://localhost:${port}`));
