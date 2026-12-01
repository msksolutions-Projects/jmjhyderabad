/**
 * Starts the website on this computer (like `npm run dev`), connected to the LIVE backend on Render,
 * so the admin login works locally without running the backend here.
 *
 *   npm run dev:live
 *
 * Careful: the live backend uses the live database. Anything added, edited or deleted in the admin
 * from this computer changes the real website.
 *
 * A VITE_API_BASE_URL set in .env or in the terminal still takes priority.
 */
const LIVE_API = "https://jmj-backend-cms.onrender.com/api/v1";

if (!process.env.VITE_API_BASE_URL) process.env.VITE_API_BASE_URL = LIVE_API;
console.log(`\n  Using the live backend: ${process.env.VITE_API_BASE_URL}\n`);

await import("../node_modules/vite/bin/vite.js");
