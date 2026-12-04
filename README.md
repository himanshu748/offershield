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
- English and common romanized Hinglish matching for payment and pressure phrases.
- Entity extraction for emails, domains, phone numbers, URLs, money amounts, dates, and deadlines.
- On-device zero-shot classification and sentence-embedding similarity in a Web Worker.
- Graceful rules-only fallback when the models cannot load.
- 0–100 risk score, verdict, confidence explanation, and point-by-point “why this score” breakdown.
- Colour-coded highlighting of the original message.
- Plain-language explanations and an “Explain like I’m new” mode.
- “Verify before you reply” checklist with Indian escalation resources.
- One-click safe-reply template that asks for verifiable details.
- English and Hindi UI strings for the verdict and checklist, with broader bilingual UI coverage.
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
- Zero-shot contributions are weighted and capped.
- Embedding similarity is treated as corroborating evidence because sentence embeddings can confuse negated or merely related wording. It contributes few or no points unless supported by red-flag rules.
- If the models cannot be loaded or executed, the interface clearly says that the result is rules-only.

The first AI/OCR use may download model or OCR artifacts from public package/model CDNs. Those downloads contain model code/data, not the user's message. Inference and OCR run in the browser; the message text is not sent to an application server or AI API.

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
```

The test suite covers rule matching, negation handling, entity extraction, score fusion, ML vector utilities, fictional sample verdicts, i18n completeness, `.eml` extraction, highlighting, and local history behaviour.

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
- Rules are strongest for English and common romanized Hinglish phrasing; they are not comprehensive.
- Scammers can copy positive-sounding language such as “no fee required.” Positive evidence is capped for this reason.
- Zero-shot model outputs can be noisy. AI contributions are weighted, capped, and combined with transparent rules rather than treated as absolute classifications.
- Sentence embeddings can confuse negation and related topics, so embedding similarity is primarily corroborating evidence.
- OCR quality depends on screenshot resolution, cropping, contrast, and language.
- The sample messages are fictional fixtures, not a measure of real-world accuracy.

## Project structure

```text
src/
  analysis/       rules, entities, fusion, scam-pattern library, types
  data/           fictional sample messages
  i18n/           English and Hindi strings
  input/          EML extraction and lazy OCR
  ml/             ML worker, worker client, vector/chunk utilities
  storage/        localStorage history
  ui/             highlighting and safe-reply template
  main.ts         application UI and interaction orchestration
  styles.css      hand-written responsive styling
tests/            vitest unit tests
```

## License

MIT License. See [LICENSE](LICENSE).
