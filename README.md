# StudyMate AI

A student-focused workspace for learning from your own PDFs, generating revision resources, practising NEB-style questions, and building consistent study sessions.

## What students can do

- Upload a PDF and ask questions grounded in its extracted text.
- Generate summaries, structured notes, and active-recall flashcards.
- Generate quizzes and review explanations after submitting answers.
- Use NEB Learning Studio for Grade 11/12 topic explanations, revision sheets, MCQs, and short-answer practice.
- Save generated study resources in one library.
- Track uploads, tutor questions, practice activity, and Pomodoro focus time.
- Use the adjustable Pomodoro timer.
- Send product feedback and delete the current browser workspace.

NEB-generated questions and explanations are practice support, not official NEB past papers. Official syllabus and sample-paper links are provided in the app.

## Run locally

See [DEPLOYMENT.md](DEPLOYMENT.md) for the full environment and Supabase setup. In short:

```bash
python -m venv .venv
pip install -r requirements.txt
# Copy .env.example to .env and configure the required values.
flask --app Studymate run --debug
```

## Cloud setup

Run `supabase/product_ready_setup.sql` in the SQL Editor of the dedicated StudyMate Supabase project. Set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` on the server only. Never expose the service-role key to browser JavaScript.

## Privacy and current account model

The current workspace is anonymous and browser-session based. It does not yet provide email/password sign-in or cross-device account access. Students can delete data associated with their current browser session in the Privacy & Data section. Clearing browser cookies creates a new workspace.

Cloud storage is required for durable PDFs, saved resources, and cross-instance history. When cloud storage is unavailable, the app uses a temporary local fallback and labels it accordingly.

## Quality checks

```bash
python -m unittest discover -s tests -v
```

The unit tests cover application routes, PDF validation, AI workflow handling, NEB generation validation, resource APIs, Pomodoro history, and local data deletion. Live Gemini and Supabase integration still require end-to-end testing in a protected deployment with the project's real environment variables.