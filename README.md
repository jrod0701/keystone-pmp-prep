# Keystone — PMP exam prep

A fast, offline-friendly study site for the **2026 PMP exam**: practice sets with instant feedback, a timed mock exam that rotates its questions, study guides for all 26 outline tasks, a formulas page, and one-tap "Ask Claude" prompts for deeper help.

No build step, no dependencies, no accounts. Progress is saved only in the browser (`localStorage`).

## Run it

Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8000   # then visit http://localhost:8000
```

## Publish with GitHub Pages

1. Push this folder to a GitHub repository.
2. In the repo: **Settings → Pages → Build and deployment → Deploy from a branch**.
3. Choose branch `main`, folder `/ (root)`, and save. The site appears at `https://<user>.github.io/<repo>/` after a minute or so.

## What's inside

| Path | Purpose |
| --- | --- |
| `index.html`, `css/style.css`, `js/app.js` | The app |
| `js/data/q-*.js` | Question bank, one file per domain |
| `js/data/guides.js` | Study guides, formulas, glossary |
| `scripts/validate.mjs` | Checks the question bank structure |

### Features

- **Practice sets (3)** and domain drills, with a rationale for every answer. Questions and options reshuffle every time.
- **Timed exam** (30, 60 or 90 questions at the real exam's pace of about 80 seconds each). Draws favor unseen and previously missed questions, so draws rarely repeat. Two 10-minute breaks, flagging, an overview grid and auto-submit when time expires.
- **Results** with an overall score, a breakdown by domain and by approach (predictive, agile, hybrid), full review, and "Retry missed".
- **Study guides** for the 8 People, 10 Process and 8 Business Environment tasks.
- **Ask Claude**: each question has a button that copies, or opens in Claude, a prompt containing the question, your answer, the key and the explanation. The site has no server, so it cannot chat on its own and holds no API keys.
- Keyboard shortcuts: `1–4` or `A–D` to select, `Enter` to check or advance, `←` to go back, `F` to flag in the exam.

## Adding or editing questions

Each question is an object in `js/data/q-people.js`, `q-process.js` or `q-business.js`:

```js
{"id":"P41","d":"people","t":"Lead the project team","ap":"agile",
 "q":"Scenario text…",
 "o":["Option","Option","Option","Option"],
 "a":[2],                       // index(es) of correct option(s); two or more makes it multiple-response
 "x":"Why the answer is right and the others are not."}
```

`d` is `people`, `process` or `business`. `ap` is `predictive`, `agile` or `hybrid`. Then run:

```bash
node scripts/validate.mjs
```

Practice sets are dealt automatically from the bank, so new questions are included without other changes.

## Honest limitations

- **These are not real exam questions.** PMI keeps its items confidential. These are original questions written to match the 2026 outline (People 33%, Process 41%, Business Environment 26%) and the style of the exam.
- **Some answers are debatable.** "Best answer" items depend on PMI's mindset. Have a knowledgeable reviewer check the key, or use "Ask Claude" to challenge any answer you doubt.
- **Distractors are easier than the real exam's.** Expect the real exam to feel harder.
- **Limited formats.** Single-choice and multiple-response only. The real exam also has matching, drag-and-drop, hotspot and graphic-based items.
- **Small bank.** Repeat takers will see repeated items. Add questions to extend it.
- **Scores do not predict a result.** PMI does not publish a passing score.

Always confirm exam details, eligibility and fees on [pmi.org](https://www.pmi.org/certifications/project-management-pmp/new-exam).

## Disclaimer

Independent study tool. Not affiliated with, endorsed by, or sponsored by the Project Management Institute. PMP and PMBOK are registered marks of PMI.
