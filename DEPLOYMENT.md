# StudyMate AI

StudyMate is a student workspace for PDF-grounded tutoring, generated study resources, NEB-aligned practice, quizzes, and focus sessions.

## Local development

1. Use Python 3.11.
2. Create a virtual environment and install dependencies:

   ```bash
   python -m venv .venv
   # Windows: .venv\\Scripts\\activate
   # macOS/Linux: source .venv/bin/activate
   pip install -r requirements.txt
   ```

3. Copy `.env.example` to `.env` and configure the required values.
4. Run the Flask app:

   ```bash
   flask --app Studymate run --debug
   ```

## Required server environment variables

- `FLASK_SECRET_KEY`: stable, random secret used to sign browser sessions. Keep it identical across instances and deployments.
- `GEMINI_API_KEY`: server-side Gemini API key.
- `SUPABASE_URL`: URL of the dedicated StudyMate Supabase project.
- `SUPABASE_SERVICE_ROLE_KEY`: server-only Supabase service-role/secret key. Never place it in browser code or a public repository.
- `STUDYMATE_ADMIN_TOKEN`: optional long random token protecting the aggregate admin analytics page at `/admin`. Keep it secret; the token is entered into the page only for the current visit.

Optional:
- `STUDYMATE_ADMIN_TOKEN`: long random secret for the private admin analytics page.
- `GEMINI_MODEL`: model ID available to the Gemini project.
- `GEMINI_FALLBACK_MODEL`: second model ID available to the Gemini project.
- `FLASK_DEBUG`: keep false in production.

Never paste secrets into chat, GitHub issues, screenshots, or source files.

## Supabase setup

Run `supabase/product_ready_setup.sql` once in the SQL Editor of the **StudyMate Supabase project**. It creates private tables for PDF sessions, feedback, activity events, focus sessions, and saved resources, plus the private PDF storage bucket.

Confirm the project URL before running SQL. Do not run this script in another project (for example, Nirauloom).

The Flask backend accesses private data using the service-role key. The key must remain server-side. Student browser code does not receive direct table access.

## Deployment

The Vercel project is `studymate`. Configure all required server environment variables in Vercel. `FLASK_SECRET_KEY` must be stable across Production, Preview, and Development. Preview deployments also need the Gemini and Supabase variables to exercise real AI and persistence workflows; only provide those secrets to protected previews of reviewed code.

The Vercel entrypoint is `api/index.py`; routing is configured in `vercel.json`.

## Student workspace and privacy

- The current product uses a private anonymous browser workspace. It does not yet provide email/password sign-in or cross-device account access.
- The browser's signed session cookie identifies the workspace. Keep `FLASK_SECRET_KEY` stable or students may lose access to their previous anonymous workspace.
- Students can delete the current browser workspace from the Privacy and your data section.
- Clearing browser cookies or using another browser creates a different workspace.
- Uploaded PDFs are private. Do not make the storage bucket public.
- NEB material is AI-generated practice support, not an official NEB question bank or past paper. Students should verify syllabus-specific details against their current textbook and teacher's guidance.

## Fair-use limits

Current limits are per signed browser session, not account-wide:
- 20 AI tutor questions
- 5 quiz generations
- 5 NEB AI generations

These limits help control API usage during the student preview. They are not a substitute for authenticated, server-side account quotas.

## Tests

Run:

```bash
python -m unittest discover -s tests -v
```

The GitHub Actions workflow runs this test suite on feature-branch pushes. A successful unit test run does not replace real end-to-end checks of Gemini, Supabase storage, and the deployed browser experience.
