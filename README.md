# ClinIQ v5.0 — Medical & Nursing Learning Platform

A static, local-first study website for GitHub Pages. No account, server, API key, or npm build is required. Made for nursing, medical and allied health personal study and self-assessment, not secure proctored exams. Review generated content against your course references; this is not clinical decision support.

## Publish on GitHub Pages

1. Extract `ClinIQ-GitHub.zip`. Create a repository named `quiznest` (existing repository) (public is simplest).
2. Upload the **contents** of the extracted project to the repository root, including `index.html`, `app.js`, `engine.js`, `style.css`, the manifest, icons and service worker. Keep the `test` directory and `.nojekyll` if possible. Do not upload just the ZIP.
3. Commit to `main`. In the repository, go to **Settings → Pages → Build and deployment**. Choose **Deploy from a branch**, select `main` and `/ (root)`, and save.
4. When GitHub Pages reports the deployment is complete, open `https://bossingjio2.github.io/quiznest/` (replace YOUR-USERNAME and the repository name if different).

All internal links and application assets use relative paths, so the app works under a repository subpath. No secret keys are needed. To use locally, run `python -m http.server 8000` from this directory and open `http://localhost:8000/`. Opening the HTML directly as a file may prevent JavaScript modules from loading.

## How to study

- Create a main folder, open it, and select **Subfolder** to create another level. There is no fixed nesting depth. Manage folders to rename, move or delete them. Folder practice includes its descendants.
- Use **Import material**, choose a text-based PDF or TXT/Markdown file, or paste notes. Choose the question mode and maximum number of questions. Preview and save.
- **Auto detect** imports numbered questions if detected, otherwise generates from source text. **Extract existing MCQs** preserves recognized options and answer keys. **Generate from source notes** builds definition matching and verbatim fill-in-the-blank questions using distractors drawn from the material. **Create empty question bank** lets you write your own questions.
- Open the material and edit questions to correct formatting, answers, and explanations. Unknown answers stay unkeyed and are excluded from scoring. The source text and page references remain available.
- Start a quiz. Practice mode reveals feedback immediately; exam mode permits changing answers and reveals feedback after finishing. You can set a timer or leave it unlimited, choose a question count, and shuffle both questions and options. Unanswered items count as wrong on submission.
- Bookmark questions, retry mistakes, view previous scores, search by title/folder/question, print reviewers, or duplicate materials. Export and import a JSON backup to move your study workspace to another browser/device. Import replaces the current workspace after confirmation.

### Example MCQ input

```text
1. What is the capital of the Philippines?
A. Cebu City
B. Manila
C. Davao City
D. Baguio City
Answer: B
Explanation: Manila is the capital city.

2. Which planet is known as the Red Planet?
A. Earth
B. Venus
C. Mars
D. Jupiter
Answer: C
```

A separate answer key also works, e.g. `Answer key` on its own line followed by `1. B` and `2. C`.

### Example notes input

```text
Photosynthesis: The process by which plants convert light energy into chemical energy.
Osmosis: The movement of water across a selectively permeable membrane.
Respiration: The process by which cells release energy from nutrients.
Diffusion: The movement of particles from higher to lower concentration.
```

## Data, offline and limitations

- PDF extraction uses PDF.js 4.10.38 loaded from jsDelivr at runtime. Internet access and an available CDN are needed for PDF import. PDF bytes are processed in the browser; the app does not upload document content to a server. The original PDF file is not retained; only extracted text, questions and metadata are saved.
- Image-only/scanned PDFs need OCR before import; paste the recognized text. Complex layouts, tables, inline options, and unusual numbering may require cleanup. Password-protected PDFs are not supported by the import UI.
- The generator is rule-based, not an AI language model; its wording and distractors can be simplistic or ambiguous. Review generated answers and source context. Existing questions with no answer key are not guessed. The generator may return fewer than the requested number of questions.
- Workspace data is saved in browser localStorage, which has browser-specific quota limits (often around 5 MB). There is no account or automatic cross-device sync. Export regular backups, particularly before clearing browser data. If storage fills up, export a backup and reduce the saved text/number of materials. Unfinished quiz sessions are not saved.
- The service worker caches the app shell after a successful HTTPS visit. Previously saved material and quizzes are usable offline; PDF engine files are not cached by this service worker. Browser support for installing the PWA varies.
- Removing a folder removes its descendant folders and materials. Historical scores are retained, but questions deleted from the bank can no longer be retried.

## Project structure

```text
cliniq/
  index.html             Application shell
  style.css              Responsive styling and dark mode
  app.js                 UI, PDF loading, data management and quiz workflow
  engine.js              MCQ extraction and generation
  manifest.webmanifest   PWA settings
  sw.js                  Offline app-shell caching
  icon.svg               Vector icon
  icon-192.png           PWA icon
  icon-512.png           PWA icon
  package.json           Test command
  test/engine.test.js    Engine tests
  .nojekyll              GitHub Pages static hosting marker
  README.md              This guide
```

## Verification

Run `npm test` with Node 18+ (no dependency install necessary). The four engine tests cover numbered MCQ extraction, separate answer keys, inline keys and explanations, unknown answers, and definition question generation. An isolated Chromium UI test with simulated localStorage covered nested folder creation, text import, practice scoring and retrying mistakes. Actual HTTP navigation and external CDN access were blocked in the authoring environment, so live PDF extraction, real browser storage persistence, PWA installation and the deployed GitHub Pages site have not been verified here.

## Linked learning workspace (v3)

- **Linked notes:** create subject-specific outlines, indent with two spaces, connect notes with `[[Note title]]` and inspect backlinks. Note titles must be unique.
- **Flashcards:** use `Question >> Answer` for basic cards, `Term <<>> Definition` for forward/reverse cards, and `{{hidden text}}` for cloze cards. Saving a note can add new cards; existing cards are retained and can be edited separately.
- **PDF study:** open a material and choose **Read & annotate** to view extracted pages and save source-linked notes. **Create flashcards** converts keyed MCQs and recognized definition lines to cards, retaining page numbers when available.
- **Spaced repetition:** Again (10 minutes), Hard, Good and Easy use a lightweight interval/ease scheduler. Due reviews save new review dates. Practice all does not alter schedules.
- **Exam planner:** set a date and subject to estimate a first-pass daily flashcard target. This is not an FSRS or adaptive exam scheduling implementation.
- **Backups:** the existing JSON export includes notes, cards, schedules and exam plans; older exports still import. Deleting folders relocates new study items to the root to avoid loss, while the original folder deletion behavior for MCQ materials is unchanged.

The site is a local-first GitHub Pages project. It does not implement cloud sync, AI chat, generative AI tutoring, visual PDF markup, or image occlusion. Rule-based content must be reviewed before use in medical studies.


## Advanced study workspace (v4)

- **Image occlusion:** upload a JPG, PNG or WebP anatomy diagram, drag rectangles over labels, enter their answers, and save one card per rectangle. Images are resized and compressed locally, stored once per diagram, and included in JSON backups. Browser storage limits apply. Do not import patient-identifying information.
- **Adaptive review:** due queues prioritize earlier due cards, ignore suspended cards, and respect the configured session limit. Review ratings update ease, lapses, and intervals using elapsed time. This is a custom heuristic, not FSRS. Weak-card and image practice do not change schedules.
- **Analytics:** 14-day scheduled review activity, daily review goals, self-rated recall, streaks, focus time and subject breakdowns. Historical review events before v4 are not reconstructed.
- **Focus timer:** start a 1–180 minute session, continue navigating the app, and record completed sessions. The tab must remain open; refreshing loses an active timer.
- **MCQ tools:** flag questions and record Low, Medium or High confidence. Results include confidence breakdowns and high-confidence errors.
- **Keyboard shortcuts:** in flashcard review, Space reveals the answer; 1–4 select Again, Hard, Good or Easy.
- **Backup compatibility:** advanced settings, logs and diagrams are part of the existing JSON backup. Older backups load with default settings. Data remains local to the browser.

The app does not provide AI-generated clinical advice, an AI tutor, OCR for scanned PDFs, cloud sync or a full rich-text PDF editor. Verify medical learning content against authoritative course materials.

## Version 5 — OCR, visual PDF highlights, FSRS and online services

The latest release adds browser OCR, visual region annotations, original PDF storage, FSRS-6 scheduling, optional authenticated cloud snapshot sync and an optional AI tutor. See [SETUP-V5.md](SETUP-V5.md) for detailed activation instructions, privacy and limits. Earlier version notes above are historical and do not describe the latest feature inventory.
