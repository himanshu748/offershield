# OfferShield

OfferShield is a privacy-first browser application that helps students assess internship and job offer messages for common scam signals. It is aimed at messages received through email, WhatsApp, Telegram, LinkedIn, SMS, and campus-placement channels.

The application is intentionally transparent: every red flag is shown, the exact matched text is highlighted, the scoring contribution is explained, and the result is framed as decision support rather than a guarantee.

## Live demo

- **Live app:** <https://offershield-woad.vercel.app> (no sign-in, no API key)
- **Pages:** Home `/`, Analyzer `/analyzer`, How it works `/how-it-works`, Scam library `/examples`, About and privacy `/privacy`
- **Try it in 30 seconds:** open `/analyzer`, click a fictional sample such as "Internship with “refundable” joining fee", and read the highlighted evidence and the "Why this score?" breakdown.
- Built for [SLAY HACKS 2026](https://slayy-hacks.devpost.com/).

## Why this exists

Students looking for internships and first jobs are frequent targets of fake-offer scams. Common patterns include registration or training fees, “refundable” deposits, pressure to move to Telegram or WhatsApp, unrealistic pay for little work, requests for Aadhaar/PAN/bank details, OTP theft, task scams, and shortened links.

Many students paste suspicious messages into cloud chatbots to ask whether they are safe. That can expose phone numbers, email addresses, names, identity documents, and other personal information. OfferShield performs the analysis on the device instead.

## Features

- Paste an offer message directly.
- Drag and drop a `.txt` or `.eml` file.
- Upload a screenshot and extract text in the browser using OCR.
- Six clearly labelled fictional examples: three scam-like and three legitimate-looking.
- Transparent rule engine with more than 25 red-flag rules and several positive-signal rules.
- English, common romanized Hinglish and Devanagari Hindi matching for payment, identity, OTP and pressure phrases, with Hindi/Hinglish negation handling (for example “कोई शुल्क नहीं”, “koi fee nahi lagti”).
- Entity extraction for emails, domains, phone numbers, URLs, money amounts, dates, and deadlines.
- On-device zero-shot classification and sentence-embedding similarity in a Web Worker.
- Graceful rules-only fallback when the models cannot load.
- 0–100 risk score, verdict, confidence explanation, and point-by-point “why this score” breakdown.
- Colour-coded highlighting of the original message.
- Plain-language explanations and an “Explain like I’m new” mode.
- “Verify before you reply” checklist with Indian escalation resources.
- One-click safe-reply template that asks for verifiable details.
- Full English and Hindi interface: verdict, red-flag cards, “Why this score?” rows, confidence text, checklist and the safe-reply template are all shown in Devanagari in Hindi mode. (The marketing pages — Home, How it works, Scam library, Privacy — and the sample-message labels are still English only.)
- Last 10 analyses in browser-local `localStorage`, with individual-delete and clear-all controls.
- Responsive layout, keyboard-accessible controls, visible focus states, reduced-motion support, and dark/light themes.

## How AI is used

OfferShield uses two open models through [`@xenova/transformers`](https://www.npmjs.com/package/@xenova/transformers) inside a lazily created Web Worker:

1. **`Xenova/mobilebert-uncased-mnli`** for zero-shot classification with labels such as:
   - asks the candidate to pay money
   - requests personal identity documents
   - pressures the recipient with urgency
   - moves the conversation to a messaging app
   - is a genuine job offer with a clear interview process
2. **`Xenova/all-MiniLM-L6-v2`** for sentence embeddings. Message chunks are compared with a built-in library of generic scam-pattern descriptions covering payment demands, OTP theft, task scams, channel switching, unrealistic compensation, identity harvesting, and related patterns.

The AI is deliberately not the sole decision maker:

- Transparent rules provide the primary evidence.
- Zero-shot contributions are weighted and capped, and they are **corroborate-only**: a zero-shot label adds risk points only when a transparent rule in a matching category has already fired, so the model cannot invent a risk on its own. Labels it likes without rule support are listed in “Why this score?” with 0 points. The “genuine offer” label earns a small bounded credit only when positive rules exist and no critical red flag fired.
- Labels are scored independently (`multi_label`), not with a softmax that always sums to 1. (With the old single-label setup a neutral message still pushed probability mass onto some label and received risk points.)
- The AI is ignored for very short messages (fewer than 8 words) because there is too little evidence.
- The two models are English-only. For messages written mostly in Devanagari the app skips them and says so; those results come from the transparent rules alone.
- Embedding similarity is treated as corroborating evidence because sentence embeddings can confuse negated or merely related wording. It contributes few or no points unless supported by red-flag rules.
- If the models cannot be loaded or executed, the interface clearly says that the result is rules-only.

The first AI/OCR use may download model or OCR artifacts from public package/model CDNs. Those downloads contain model code/data, not the user's message. Inference and OCR run in the browser; the message text is not sent to an application server or AI API.

## Evaluation

`npm run eval` runs a small set of **fictional** messages through the analyzer and prints verdict tables per language, rules-only versus rules+AI. The messages are in [`tests/fixtures/eval/messages.json`](tests/fixtures/eval/messages.json): 54 messages (24 scam-like, 24 legitimate-looking, 6 neutral) across English (20), Hinglish (17) and Devanagari Hindi (17).

**This is a regression and sanity set, not a measure of real-world accuracy.** The messages are fictional, were written by the same author as the rules, and several rule patterns were widened after looking at failures on these very messages, so the numbers below are optimistic by construction. There is no held-out or real-world test set, and no claim is made about how OfferShield performs on real scam messages.

Measured on the `main` branch (before) and on this branch (after), both with `npm run eval -- --runs 10`, where each cell is the number of messages out of the group size:

| Mode | Metric | Before | After |
|---|---|---|---|
| rules-only | scam messages not rated “Likely safe” | 5/24 | 23/24 |
| rules-only | scam rated “Likely scam” | 0/24 | 3/24 |
| rules-only | legit rated “Likely safe” | 24/24 | 24/24 |
| rules-only | Hindi (Devanagari) scams not rated “Likely safe” | 0/8 | 8/8 |
| rules+AI (mean of 10 passes) | scam not rated “Likely safe” | 9.6/24 (range 8–11) | 24/24 |
| rules+AI (mean of 10 passes) | scam rated “Likely scam” | 1.0/24 (range 0–2) | 10.5/24 (range 10–11) |
| rules+AI (mean of 10 passes) | legit rated “Likely safe” | 23.9/24 (range 23–24) | 24/24 |
| rules+AI (mean of 10 passes) | neutral rated “Likely safe” | 6/6 | 6/6 |

Known misses, left as they are: one English scam (`en-scam-8`: Telegram link plus urgency, no payment request) scores 24 rules-only and is rated “Likely safe” by the rules alone. Most scam fixtures land in “Be careful” rather than “Likely scam”; the verdict thresholds (30 and 65) were not tuned.

**Why 10 passes:** with the quantized weights the app ships, `onnxruntime-node` returned different zero-shot scores for identical input between calls (observed while building this evaluation; the full-precision weights were repeatable). So a single rules+AI run is not reproducible and the table reports the mean and range. Rules-only results are deterministic. Whether the browser (WebAssembly) build shows the same variation has not been measured. The full per-message table is printed by the script.

## Architecture

```mermaid
flowchart TD
    A[Paste text] --> D[Message input]
    B[.txt / .eml file] --> E[Client-side file reader and EML text extraction] --> D
    C[Screenshot] --> F[Lazy tesseract.js OCR in browser] --> D

    D --> G[Rule engine]
    D --> H[Entity extractor]
    D --> I[Lazy ML Web Worker]

    G --> J[Pure score fusion]
    H --> K[Entities panel]
    I --> L[Zero-shot labels<br/>Xenova/mobilebert-uncased-mnli]
    I --> M[Sentence embeddings<br/>Xenova/all-MiniLM-L6-v2]
    L --> J
    M --> N[Scam-pattern similarity<br/>with rule corroboration]
    N --> J

    J --> O[Verdict, score, confidence,<br/>and point-by-point explanation]
    G --> P[Highlighted red/green spans]
    O --> Q[Results UI]
    P --> Q
    K --> Q
    Q --> R[localStorage history<br/>last 10 only]

    S[(Public model/package CDN)] -. model files only, no message text .-> I
    T[(Public OCR artifact CDN)] -. OCR files only, no image text .-> F
```

## Run locally

Prerequisites: Node.js and npm. The project has no server-side component and requires no API key.

```bash
npm ci
npm run dev
```

Vite prints the local URL, usually `http://localhost:5173/`.

## Build

```bash
npm run build
```

The static site is emitted to `dist/`.

Preview the production build locally:

```bash
npm run preview
```

## Test and lint

```bash
npm test
npm run lint
npm run eval   # fictional-message evaluation, see "Evaluation"
```

The test suite covers rule matching, Hindi/Hinglish rules and negation, AI gating in score fusion, Hindi localisation completeness, the evaluation fixtures, negation handling, entity extraction, score fusion, ML vector utilities, fictional sample verdicts, i18n completeness, `.eml` extraction, highlighting, and local history behaviour.

## Privacy design

- No backend application server.
- No account.
- No API key.
- No analytics are included by this project.
- Message analysis is performed in the browser.
- History is stored only in the browser's `localStorage` and is limited to the latest 10 analyses.
- Clearing history removes the stored entries from that browser storage.
- Model and OCR artifacts may be downloaded on first use, but message contents are not uploaded for analysis.

Privacy still depends on the user's browser, device, extensions, and operating system. Users should avoid pasting highly sensitive information into any tool unless they are comfortable keeping it on that device.

## Verification guidance included in the app

The checklist tells users to verify the sender domain, search company details through official public sources such as the MCA company-search service, never pay to get a job, ask for written offers on letterhead, and report cyber fraud through the National Cyber Crime portal (`cybercrime.gov.in`) or helpline `1930` when money or data is at risk.

## Limitations

- OfferShield is an assistant, not a guarantee. A low score does not prove an offer is genuine.
- It cannot independently verify whether a company, domain, email address, or document is authentic because analysis is intentionally local.
- Rules are strongest for English and common romanized Hinglish phrasing; Devanagari Hindi rules cover the main fee, OTP, identity and pressure patterns but are not comprehensive, and Hindi results use rules only (the AI models are English-only).
- Scammers can copy positive-sounding language such as “no fee required.” Positive evidence is capped for this reason.
- Zero-shot model outputs can be noisy (and, with the quantized weights in Node, not repeatable between calls). AI contributions are therefore corroborate-only: gated by a matching rule, capped, ignored for very short messages, and never treated as an absolute classification.
- Sentence embeddings can confuse negation and related topics, so embedding similarity is primarily corroborating evidence.
- OCR quality depends on screenshot resolution, cropping, contrast, and language.
- The sample messages and the evaluation set are fictional fixtures, not a measure of real-world accuracy (see [Evaluation](#evaluation)).
- The marketing pages and sample-message labels are not translated to Hindi.

## Project structure

```text
src/
  analysis/       rules, entities, fusion, scam-pattern library, types
  data/           fictional sample messages
  i18n/           English and Hindi strings, plus Hindi text for rules and score rows
  ml/signals.ts   zero-shot labels/options shared by the worker and the eval script
  input/          EML extraction and lazy OCR
  ml/             ML worker, worker client, vector/chunk utilities
  storage/        localStorage history
  ui/             highlighting and safe-reply template
  main.ts         application UI and interaction orchestration
  styles.css      hand-written responsive styling
tests/            vitest unit tests; tests/fixtures/eval holds the fictional evaluation set
scripts/eval.ts   evaluation harness (`npm run eval`)
scripts/screenshots.py  regenerates screenshots/ (Playwright, optional)
screenshots/      1600x1000 screenshots of fictional examples
```

## License

MIT License. See [LICENSE](LICENSE).
