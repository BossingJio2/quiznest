# ClinIQ v5 — enabling the optional cloud and AI services

ClinIQ remains a static GitHub Pages application. OCR and the visual PDF reader are browser-side features; FSRS uses a pinned external library. Cloud sync and the AI tutor need a separately provisioned Supabase project. Do not commit passwords, OpenAI keys or Supabase service-role keys.

## 1. Enable cloud workspace

1. Create a project at https://supabase.com/dashboard.
2. In its SQL Editor run the entire migration in `supabase/migrations/001_cliniq.sql`. It enables row-level security and revision-checked writes for each account.
3. Enable email/password authentication. Keep email confirmation enabled. Use a strong password. Configure the Auth Site URL and allowed redirects to your GitHub Pages site.
4. Open ClinIQ → Cloud workspace → Configure Supabase. Enter the project URL and publishable key (legacy anon key also accepted). Do not enter a service-role or secret key.
5. Create an account and confirm the email, then sign in. On your first device choose Upload local workspace. On a second device enter the same project details, sign in to the same account, and choose Download cloud workspace before editing.
6. Upload again after local edits and download on other devices. This is explicit snapshot sync, not realtime collaboration. Revision conflicts block uploads until you download the latest cloud version. Export a local backup before replacing local data. Original PDFs stay in local IndexedDB and must be reattached on other devices (matching SHA-256 fingerprint). The JSON snapshot contains extracted text, annotations, flashcard images and review data; the limit is 8 MB.

## 2. Enable the optional AI tutor

1. Set up OpenAI API billing and an API key in your own account. API requests may incur charges; a ChatGPT subscription does not include API credits.
2. Install and authenticate the Supabase CLI, then link the project from the repository root:
   `supabase link --project-ref YOUR_PROJECT_REF`
3. Set server-side secrets using the Supabase dashboard Edge Function secrets settings (recommended) or the CLI:
   - OPENAI_API_KEY: your API key.
   - TUTOR_ALLOWED_EMAILS: comma-separated verified email addresses permitted to use the tutor.
   - OPENAI_MODEL: optional model, default gpt-4.1-mini.
4. Deploy the function:
   `supabase functions deploy cliniq-tutor --no-verify-jwt`
   The handler verifies each bearer token itself with Supabase Auth, requires a confirmed allowlisted email and reserves one of 20 daily requests in the database. Do not remove those checks. Supabase provides the project URL, anon key and service-role key to the function as environment variables.
5. In ClinIQ sign in with an allowlisted account, open AI tutor, optionally select a source, enter a question and consent to sending the question/source/recent chat to the configured AI service. Chats are kept in memory for the current session, not in cloud backups. Use de-identified educational material only. This is not a clinical decision-support tool.

## 3. Browser-only features

- Import PDF: select automatic OCR for text-poor pages, force OCR for every page, or disable OCR. English, Filipino and combined recognition are offered. PDF.js renders scanned pages and Tesseract.js recognizes text in your browser. Network access is required to load libraries/language models initially; OCR may be slow and inaccurate on complex scans or handwriting. Review extracted text and generated answers.
- Visual PDF: open a PDF material → Visual PDF & highlights. Drag a rectangle over an area, enter an annotation, then save a highlight or a linked note. The source PDF is retained locally for newly saved imports. Older imports must be reattached. The PDF itself is not modified; rectangle highlights are stored in the app, not exported as native PDF comments.
- FSRS: the app loads ts-fsrs 5.4.1 (FSRS-6) with default weights and adjustable desired retention (70–97%). Existing cards keep due dates until reviewed; the first FSRS review starts a fresh FSRS state. Offline fallback remains available when the module is unavailable, and a fallback review resets FSRS state; reconnect before scheduled reviews if preserving FSRS state is important. Service worker attempts to cache the module. This is not a personalized FSRS parameter optimizer.

## Verification

Run `npm test` for local regression tests (no network required for these tests). Real OCR, actual FSRS library loading, browser rendering, deployed Supabase auth/database/function and paid AI API require end-to-end verification in a live environment. No external service was provisioned or paid API request made during the source update.
