# DSC 10 practice pilot

Run `npm ci`, `npm run build`, `node --test review-plan.test.js` and `python smoke-practice.py` here. The last check requires Playwright for Python with Chromium. Set CHROMIUM_PATH to use a local browser executable. The smoke test intercepts requests and serves the built files without a live server.

## Source and updates

bank.json is a curated snapshot of 61 items from [DSC 10 Practice](https://practice.dsc10.com/) across 26 topics. Each row keeps the published lecture URL and original assessment link. The dashboard reads the snapshot locally, including images in public/practice. No learner requests are sent to the course site unless the learner follows a link.

22 items were matched to the existing tutor’s lecture_problems.json or exam_problems.json by text. cacheId identifies the matching record. Cached problem numbers and source labels can be stale, so use the actual wording and the original assessment link to confirm identity. The other 39 are from the public lecture pages. The chat retriever remains independent.

For an update, check the parent stem, data description, question part, answer choices and the matching solution together. Only use trusted, reviewed course markup. The snapshot contains a restricted set of structural tags, local images and pre-rendered MathML. Exclude scripts, event handlers, external embeds and styles. Keep the original option order. Check the zero-based answer indices against the published solution. Numeric responses accept fractions. Written answers are self-review only. Register new explanations by exact item ID in PracticeVisuals.jsx and verify constants against the original question. Rebuild and test before publishing.

## Review schedule

Today uses the most overdue review first, then related topics and new material. Only recorded attempts affect the schedule. The initial HW2 4.3 link indicates exposure only. No score prediction, AI-use inference, raw answers or new server logging. The demo stores the latest review state and up to 20 outcome codes per topic locally. Authenticated JupyterLab and imported profiles use session memory only.

The retry intervals (immediate after a miss, one day after a hint-assisted success, then 2, 4 or 7 days after unassisted successes) are pilot choices. Personalized review has been studied in [language learning](https://pubmed.ncbi.nlm.nih.gov/24444515/) and adaptive sequencing in [Python education](https://arxiv.org/abs/2608.16907). Evaluate this specific schedule on fresh, delayed questions before relying on it for DSC 10.
