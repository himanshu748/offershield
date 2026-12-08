# OfferShield Demo Video Script (target length: about 2 minutes 40 seconds)

## Preparation checklist

- Use the production build or a clean development server.
- Clear browser history within the app before recording.
- Use light theme first; show dark theme later.
- Prepare a simple screenshot of one fictional scam message for the OCR segment.
- Do not use real personal messages, phone numbers, identity documents, or company names.
- Keep browser zoom at a legible level.

## Script

### 0:00–0:12 — Hook

**On screen:** OfferShield home screen. Cursor moves across the privacy banner.

**Narration:**
“Students are receiving fake internship and job offers that ask for deposits, identity documents, OTPs, or payment through UPI and crypto. OfferShield checks these messages directly in the browser—without sending the message to a server or AI API.”

### 0:12–0:27 — Inputs and privacy

**On screen:** Show the textarea, file buttons, drag-drop area, and six fictional samples.

**Narration:**
“You can paste a message, drop a text or email file, or upload a screenshot for in-browser OCR. The samples are fictional and clearly labelled, so nobody needs to use real personal data for the demo.”

### 0:27–0:50 — Scam sample: immediate transparent analysis

**On screen:** Click “Internship with ‘refundable’ joining fee.” The verdict appears.

**Narration:**
“First, the deterministic rule engine runs immediately. Here the message is already rated ‘Likely scam’ because it asks for a refundable registration fee, pushes payment through UPI, uses a deadline, requests identity and bank details, moves the user to Telegram, and skips the interview process.”

### 0:50–1:12 — Highlighting and explanations

**On screen:** Scroll through the highlighted message. Expand two red flags.

**Narration:**
“Every signal is auditable. The exact matched phrases are highlighted in the original message, and each flag explains what it means and what the student should do next. This is not just a black-box warning.”

### 1:12–1:38 — On-device AI enhancement

**On screen:** Show the model-progress notice. Wait for “On-device AI analysis complete,” then open “Why this score?”

**Narration:**
“In parallel, OfferShield lazily loads open models in a Web Worker. A MobileBERT MNLI model performs zero-shot classification, while a MiniLM embedding model compares message chunks with generic scam-pattern descriptions. Their influence is capped, and embedding similarity is mainly corroborating evidence because AI confidence is not proof.”

### 1:38–1:55 — Legitimate-looking comparison

**On screen:** Click “Interview invitation with clear process” or “Written internship offer after interviews.”

**Narration:**
“A legitimate-looking message produces positive signals instead: a traceable application reference, interview rounds, a named contact, formal documentation, or explicit no-payment language. Positive evidence is capped because scammers can copy reassuring wording too.”

### 1:55–2:18 — Verify and safe reply

**On screen:** Scroll to “Verify before you reply,” then show and copy the safe-reply template.

**Narration:**
“OfferShield does not tell users to blindly trust or reject a message. It tells them what to verify: the domain, company registration, written offer, and interview trail—and it reminds users never to pay to get a job. The safe-reply template asks for verifiable details without sharing OTPs, bank details, or identity documents.”

### 2:18–2:34 — Accessibility, i18n, history

**On screen:** Toggle Hindi, toggle dark mode, show mobile-width view or responsive resizing, then scroll to history.

**Narration:**
“The whole analysis result can be switched to Hindi — verdict, red flags, the score breakdown and the safe reply — plus dark and light themes, keyboard-accessible controls, responsive design, and an ‘Explain like I’m new’ mode. The last ten checks stay only in this browser’s local storage and can be cleared.”

### 2:34–2:45 — Closing

**On screen:** Return to the verdict card and privacy banner.

**Narration:**
“OfferShield is not a guarantee—it is a privacy-first assistant that makes scam evidence visible, explains AI reasoning responsibly, and helps students pause before they pay or share sensitive information.”

## Suggested end card text

OfferShield — verify before you reply.

Live demo: https://offershield-woad.vercel.app
Source code (MIT): https://github.com/himanshu748/offershield
