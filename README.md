# PlateFix
Say or type what you just ate and get one cheap fix. For college students. Built with Claude for the Outskill AI Orchestrator hackathon.

- `index.html`: the app. Meals are saved only in the visitor's browser.
- `api/ask.js`: asks Gemini for the tip. Needs `GEMINI_API_KEY` in Vercel's environment variables.
- `api/feedback.js`: saves the feedback box to a private Vercel Blob store connected to the project.
- Checks: run `npm install`, then `npm test`, or serve this folder and open `check.html`.
