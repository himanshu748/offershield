# SLAY HACKS 2026 Devpost Submission Draft

> Replace every item marked `TODO` before submitting. Do not submit the placeholder links as-is.

## Project name

OfferShield

## Elevator pitch / tagline (<200 characters)

Privacy-first on-device AI that highlights fake internship and job offers, explains every red flag, and helps students verify before they reply.

## Inspiration

Students searching for internships and first jobs often receive polished but fraudulent offer messages. These messages may demand registration or training fees, “refundable” deposits, identity documents, bank details, OTPs, or payment through UPI/crypto. Others push students into private messaging channels or promise unrealistic income for simple tasks.

A natural reaction is to paste the message into a cloud chatbot. That creates a second problem: personal information leaves the student's device. We wanted to build a practical safety tool that combines transparent rules with AI inference locally in the browser, explains its reasoning, and encourages verification instead of blind trust.

## What it does

OfferShield analyzes internship and job offer messages in the browser and produces:

- a 0–100 risk score;
- a verdict of **Likely safe**, **Be careful**, or **Likely scam**;
- colour-coded highlights over the exact suspicious or positive spans;
- plain-English explanations and “what to do” guidance for each flag;
- extracted emails, domains, phone numbers, URLs, money amounts, and deadlines;
- a point-by-point explanation of how the score was formed;
- a verification checklist that references official Indian reporting resources;
- a safe-reply template asking for verifiable details without sharing sensitive information; and
- browser-local history for the last 10 checks, with clear/delete controls.

Users can paste text, drop a `.txt`/`.eml` file, or upload a screenshot for in-browser OCR. Six fictional sample messages are included so judges can test the prototype immediately without using real personal data.

## How we built it

OfferShield is a static Vite + TypeScript application with no application backend.

The analysis pipeline has four layers:

1. **Transparent rules:** More than 25 hand-written red-flag rules detect payment demands, refundable deposits, UPI/QR payment instructions, crypto/task-scam patterns, OTP and identity-document requests, urgency, direct selection without interview, free-webmail recruiters, shortened links, and related signals. Several green-flag rules detect positive signs such as interview rounds, traceable application references, and explicit no-payment language. Regex coverage includes English and common romanized Hinglish phrasing.
2. **Entity extraction:** A deterministic extractor identifies emails, domains, phone numbers, URLs, monetary amounts in ₹/Rs/INR/$, and deadline-like dates or phrases.
3. **On-device AI:** A lazily loaded Web Worker uses transformers.js with `Xenova/mobilebert-uncased-mnli` for zero-shot classification and `Xenova/all-MiniLM-L6-v2` for sentence embeddings. Embeddings compare message chunks with a small built-in library of generic scam-pattern descriptions.
4. **Pure score fusion:** A deterministic fusion function combines baseline uncertainty, rule weights, capped positive evidence, capped zero-shot signals, and corroborated embedding evidence. It emits every score contribution for the “why this score” panel.

OCR uses tesseract.js lazily so the main application remains lightweight. History uses only browser `localStorage`. Development was assisted by an AI coding agent; the project design, rule decisions, testing, and final review remain the responsibility of the author.

## Challenges we ran into

- **Keeping AI honest:** Zero-shot labels can be confident in misleading ways, and sentence embeddings often treat negated phrases such as “no fee required” as similar to fee-demand descriptions. We capped AI influence and made embedding similarity primarily corroborating evidence instead of standalone proof.
- **Avoiding false positives:** Legitimate recruitment messages can contain words like “fee,” “interview,” “kindly,” or dates. We added negation handling, positive signals, conservative weights, and tests around those cases.
- **Explaining rather than hiding the score:** A single number is not enough. The fusion output returns contributions so users can inspect exactly which rules and AI signals affected the result.
- **Balancing privacy and model delivery:** Models need to be downloaded before they can run, but message text must not be uploaded. The design separates public model artifact downloads from local inference and clearly falls back to rules-only mode if loading fails.
- **OCR variability:** Screenshot quality affects extraction. OCR is lazy-loaded and the extracted text remains editable before analysis.

## Accomplishments we're proud of

- The complete analysis runs in a static browser application with no backend and no API key.
- The result is explainable: users can see matched spans, individual rules, extracted entities, score contributions, confidence, and safety guidance.
- AI is integrated meaningfully but conservatively rather than being presented as infallible.
- The application includes unit tests for the deterministic pipeline, fusion behaviour, i18n completeness, input parsing, highlight generation, vector utilities, and sample verdicts.
- The prototype includes accessibility-oriented details such as keyboard-accessible controls, visible focus states, responsive layout, reduced-motion support, colour-independent text labels, and dark/light themes.

## What we learned

- Local inference can make AI utilities meaningfully more privacy-preserving, but it requires careful fallback design because model downloads and browser capabilities vary.
- Transparent heuristics and machine-learning signals complement each other: rules are auditable, while models can catch paraphrases and semantic patterns.
- AI confidence is not the same as correctness. Safety-critical user interfaces need caps, corroboration, uncertainty language, and human verification guidance.
- Small details—such as showing exact matched spans and providing a safe reply—make the difference between a warning label and a useful tool.

## What's next

- Expand multilingual and Hinglish coverage, including more Devanagari phrasing.
- Build a larger, carefully labelled evaluation set with consent-based real examples.
- Calibrate scoring against that evaluation set and publish precision/recall-oriented evaluation notes.
- Add user-controlled rule sensitivity and a detailed technical inspection view.
- Explore fully bundled or installable offline model artifacts for low-connectivity environments.
- Add safer link inspection that expands or analyzes URLs locally without visiting them.
- Improve OCR post-processing for WhatsApp/Telegram screenshot layouts.

## Built with

TypeScript, Vite, transformers.js, Xenova/mobilebert-uncased-mnli, Xenova/all-MiniLM-L6-v2, tesseract.js, Web Workers, WebAssembly, Vitest, HTML, CSS, localStorage

## Try it out links

- Live demo: TODO: add deployed static-site URL
- Demo video: TODO: add video URL
- Source code: https://github.com/himanshu748/offershield (currently PRIVATE — make public before submitting)

## Problem and Solution

### Problem

Students evaluating internship and job offers must make quick decisions about messages that may be fraudulent. Scam messages often imitate real recruiters and pressure students into paying money or sharing sensitive identity/financial information. Existing cloud AI tools require users to paste potentially personal messages into a remote service.

### Solution

OfferShield brings the analysis to the user's device. It combines transparent scam-pattern rules, entity extraction, zero-shot classification, and sentence-embedding similarity. Instead of returning a black-box answer, it highlights exact evidence, explains every score contribution, provides a verification checklist, and helps the student draft a cautious reply. If AI models cannot load, transparent rules still work and the interface says so.

## AI Implementation

The AI runtime is client-side through transformers.js in a Web Worker:

- `Xenova/mobilebert-uncased-mnli` performs zero-shot classification against risk/process labels.
- `Xenova/all-MiniLM-L6-v2` creates embeddings for semantic chunks of the message.
- The message embeddings are compared with concise built-in descriptions of generic scam patterns.
- A deterministic fusion layer caps and combines the AI outputs with transparent rule evidence.

The worker is lazy-loaded, displays progress, and fails gracefully. Message text is not sent to an AI API. Model artifacts may be downloaded before inference, but inference itself happens on the device.

## Working Demo

TODO: Add deployed demo link.

Local demo instructions:

```bash
npm ci
npm run dev
```

Then open the Vite URL and use the one-click fictional samples. Recommended demo path:

1. Open the application.
2. Click **Internship with “refundable” joining fee**.
3. Show the immediate rules-only verdict and highlighted evidence.
4. Wait for the on-device AI enhancement to finish.
5. Open **Why this score?** and show rule/AI contributions.
6. Click a legitimate-looking sample and compare the result.
7. Show the checklist, safe-reply copy button, Hindi toggle, dark theme, and history.

## Screenshots

Capture these before submission:

1. TODO: Home/input screen in light theme.
2. TODO: Scam sample verdict with gauge, highlighted text, and red flags.
3. TODO: Expanded “Why this score?” panel with rule and AI contributions.
4. TODO: Legitimate-looking sample result showing positive signals.
5. TODO: Verification checklist and safe-reply template.
6. TODO: Hindi UI or dark theme view.
7. TODO: Mobile responsive view.

## Source Code

https://github.com/himanshu748/offershield (currently PRIVATE — make public before submitting)

The repository should include this `SUBMISSION.md`, `README.md`, `VIDEO_SCRIPT.md`, license, tests, and CI workflow.
