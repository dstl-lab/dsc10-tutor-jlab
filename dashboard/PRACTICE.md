# DSC 10 practice pilot

Run `npm ci`, `npm run build`, `node --test review-plan.test.js` and `python smoke-practice.py` here. The last check requires Playwright for Python with Chromium. Set CHROMIUM_PATH to use a local browser executable. The smoke test intercepts requests and serves the built files without a live server.

## Source and updates

bank.json is a curated snapshot of 61 items from [DSC 10 Practice](https://practice.dsc10.com/) across 26 topics. Each row keeps the published lecture URL and original assessment link. The dashboard reads the snapshot locally, including images in public/practice. No learner requests are sent to the course site unless the learner follows a link.

22 items were matched to the existing tutor’s lecture_problems.json or exam_problems.json by text. cacheId identifies the matching record. Cached problem numbers and source labels can be stale, so use the actual wording and the original assessment link to confirm identity. The other 39 are from the public lecture pages. The chat retriever remains independent.

For an update, check the parent stem, data description, question part, answer choices and the matching solution together. Only use trusted, reviewed course markup. The snapshot contains a restricted set of structural tags, local images and pre-rendered MathML. Exclude scripts, event handlers, external embeds and styles. Keep the original option order. Check the zero-based answer indices against the published solution. Numeric responses accept fractions. Written answers are self-review only. Register new explanations by exact item ID in PracticeVisuals.jsx and verify constants against the original question. Rebuild and test before publishing.

## Review schedule

Today offers due practice first, then an unpracticed HW2 topic, then related or new material. Only graded practice attempts affect scores, streaks, badges and the review schedule. No score prediction, AI-use inference, raw answers or new server logging. The demo stores the latest review state and up to 20 outcome codes per topic locally. Imported profiles stay in memory.

## JupyterLab practice history

For a single-user server with a private persistent Jupyter data directory, the authenticated practice endpoint reads one DSC 10 Fall 2026 snapshot on load. Each graded reveal replaces that file atomically. Per topic it keeps 20 outcome codes and retry tokens plus the latest question ID, streak, last attempt time and review date. No answer text, grades or tutor messages. The browser uses this for Progress and Today. Data settings can clear the file.

The file is limited to 32 KiB. Allow space for a temporary second copy during writes. Each server process allows 30 updates per minute. Storage failures switch practice to session only. DSC10_CHATSIGHT_DISABLE_SUMMARIES=1 also disables practice reads and writes, leaving deletion available. DSC10_CHATSIGHT_HISTORY_DIR overrides the data directory for isolated tests. Never point users at a shared directory. Use only one server process per private home. Verify persistent home storage and Hub owner identity before rollout. This is student-controlled practice history and is unsuitable for grading.

The retry intervals (immediate after a miss, one day after a hint-assisted success, then 2, 4 or 7 days after unassisted successes) are pilot choices. Personalized review has been studied in [language learning](https://pubmed.ncbi.nlm.nih.gov/24444515/) and adaptive sequencing in [Python education](https://arxiv.org/abs/2608.16907). Evaluate this specific schedule on fresh, delayed questions before relying on it for DSC 10.

## HW2 and tutor activity

On load, the dashboard joins saved Jupyter counters and practice by topic in memory. Reopen to refresh. Progress shows homework question numbers and confirmed tutor query counts alongside practice. “My attempts” excludes homework-only rows. Clearing practice leaves HW2 counters intact.

The pilot maps 11 documented questions from links.ts to one primary topic each in homework.js. Unknown and unmapped tasks stay in the activity breakdown. Today prioritizes a failed check with no recorded pass, then confirmed tutor questions, then other activity. The counters cannot establish which check came last, whether the tutor answered, or whether a student needs help.

No additional persistence or polling is required. Unchanged batch retries skip the file rewrite. The existing summary file is limited to 5 MiB, 20,000 rows and 640 new rows per UTC day per private home. The separate practice snapshot has its own cap. The summary store assumes a single course offering per directory. Separate it by term before reusing the same home for another offering.

## Growing tutor pilot

Open the JupyterLab profile button → Customize your tutor. Each of five sliders runs from 0 to 4 with 2 as the neutral value. The sample is illustrative and runs entirely in the browser. Save sends one settings object to the authenticated preferences endpoint. Reset followed by Save removes the file. Old standard and guided settings load as balanced and ask first.

Length, teaching, examples, visuals and tone provide soft instructions in Tutor mode. Visuals request Markdown tables or labeled text diagrams in chat. The preview includes an interactive density demonstration. The course prompt remains unchanged and explicit requests take priority. Ask first can defer longer explanations and examples. The controls never change grading or unlock answers.

Practice history is off by default. On balanced teaching, the opening reply can use a guiding question after two consecutive misses on a matching topic with a confirmed HW2 tag. Only the latest outcome has a timestamp and it must be within seven days. The one-day cooldown per topic resets on server restart. Later turns use explicit style preferences only. Exam and alternate modes bypass both. No extra model calls or shared database writes.

Run tests/test_tutor_preferences.py in the backend test suite. It covers all 3,125 combinations for the text controls, plus legacy settings, history limits, ignored requests and both endpoints with mocked inference. These tests verify instructions, not generated output. Before deployment, compare blinded replies from the intended model on fresh questions for correctness, repetition, usefulness, style adherence and unwanted references.
