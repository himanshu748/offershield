import { SAMPLE_MESSAGES } from './data/samples';
import type { Path } from './router';
import { ROUTES } from './router';

type Lang = 'en' | 'hi';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const copy = {
  en: {
    homeKicker: 'On-device • No account • No API key',
    homeTitle: 'Flag fake internship and job offers before you reply.',
    homeLede: 'OfferShield checks the message in your browser. Nothing is uploaded. Paste an email, drop a .eml file, or upload a screenshot and get a risk score, evidence, and a safer way to reply.',
    ctaAnalyze: 'Check an offer',
    ctaLibrary: 'Browse the scam library',
    ctaHow: 'See how it works',
    featuresTitle: 'Built for students who get too many “urgent” offers',
    features: [
      ['Stays on this device', 'Analysis runs locally. Messages never leave the browser, and there is no OfferShield server in the path.'],
      ['Clear verdicts', 'A 0–100 risk score, red and green flags, extracted entities, and a short checklist you can actually use.'],
      ['Paste, file, or photo', 'Drop a .txt or .eml, or run on-device OCR on a WhatsApp or email screenshot.'],
      ['English and Hindi', 'The interface follows your language, and sample scams are labelled as fictional.'],
    ],
    stepsTitle: 'Three steps, then a verdict',
    steps: [
      ['Paste the message', 'Or use a fictional sample if you just want to see the product.'],
      ['Rules run instantly', 'Payment demands, OTP requests, unofficial chat apps, and similar patterns are flagged first.'],
      ['On-device AI can refine it', 'If the model loads, it supports the rules — it never replaces your own verification.'],
    ],
    howTitle: 'How OfferShield reads a message',
    howLede: 'The analyzer is a local pipeline: deterministic rules first, then an optional on-device model to refine the score. You always see why a flag fired.',
    signalsTitle: 'Signals we look for',
    signals: [
      ['Payment and “fees”', 'Joining fees, refundable deposits, prepaid tasks, or crypto “unlock” payments.'],
      ['Identity and OTP pressure', 'Requests for Aadhaar, PAN, bank details, or the OTP from a text message.'],
      ['Unofficial channels', 'Free webmail HR desks, Telegram or WhatsApp-only hiring, and shortened links.'],
      ['False urgency', '“Limited slots”, 24-hour deadlines, and “no interview required” job offers.'],
      ['Healthier process cues', 'Named interviewers, official-looking domains, application IDs, and an explicit “no fee” process.'],
    ],
    examplesTitle: 'A library of fictional samples',
    examplesLede: 'Every company and message here is made up and labelled as a sample. Use them to see how OfferShield explains a likely scam versus a more careful, legitimate-looking process.',
    openInAnalyzer: 'Open in Analyzer',
    expected: 'Expected verdict',
    privacyTitle: 'About and privacy',
    privacyLede: 'OfferShield is a free, on-device demo: it flags internship and job-offer scams without creating an account or sending your message to a backend.',
    privacyPoints: [
      ['No server-side copy of your message', 'Paste, file drop, and OCR all stay in this browser tab. There is no OfferShield API that receives the text.'],
      ['No account and no API key', 'You do not sign in. Optional on-device models load in the browser; if they cannot, rules still run.'],
      ['What we store locally', 'Language, theme, and the last ten analyses can be saved in this browser’s localStorage. You can clear history any time. Nothing is sent to us.'],
      ['Not a guarantee', 'OfferShield is an assistant, not legal or law-enforcement advice. Always verify offers through official channels.'],
    ],
    notFoundTitle: 'That page is not here',
    notFoundLede: 'The link may be mistyped. Try the analyzer or go back home.',
    footerNote: 'On-device scam check for internship and job offers. Messages stay on this device.',
  },
  hi: {
    homeKicker: 'डिवाइस पर • बिना अकाउंट • बिना API कुंजी',
    homeTitle: 'जवाब देने से पहले नकली इंटर्नशिप और जॉब ऑफ़र पहचानें।',
    homeLede: 'OfferShield संदेश की जांच आपके ब्राउज़र में करता है। कुछ अपलोड नहीं होता। ईमेल पेस्ट करें, .eml फ़ाइल छोड़ें, या स्क्रीनशॉट अपलोड करें — जोखिम स्कोर, सबूत और सुरक्षित जवाब मिलता है।',
    ctaAnalyze: 'ऑफ़र जांचें',
    ctaLibrary: 'स्कैम लाइब्रेरी देखें',
    ctaHow: 'कैसे काम करता है',
    featuresTitle: 'उन विद्यार्थियों के लिए जिन्हें बहुत से “तुरंत” ऑफ़र मिलते हैं',
    features: [
      ['इसी डिवाइस पर रहता है', 'विश्लेषण स्थानीय रूप से चलता है। संदेश ब्राउज़र से बाहर नहीं जाते, और बीच में कोई OfferShield सर्वर नहीं है।'],
      ['साफ फ़ैसला', '0–100 जोखिम स्कोर, लाल और हरे संकेत, निकाली गई जानकारी, और एक छोटी जाँच-सूची।'],
      ['पेस्ट, फ़ाइल या फ़ोटो', '.txt या .eml छोड़ें, या व्हाट्सऐप/ईमेल स्क्रीनशॉट पर डिवाइस पर OCR चलाएँ।'],
      ['अंग्रेज़ी और हिंदी', 'इंटरफ़ेस आपकी भाषा में रहता है, और सभी नमूने काल्पनिक बताए जाते हैं।'],
    ],
    stepsTitle: 'तीन चरण, फिर फ़ैसला',
    steps: [
      ['संदेश पेस्ट करें', 'या उत्पाद देखने के लिए काल्पनिक नमूना चुनें।'],
      ['नियम तुरंत चलते हैं', 'भुगतान की मांग, OTP, अनौपचारिक ऐप और मिलते-जुलते पैटर्न पहले चिह्नित होते हैं।'],
      ['डिवाइस पर AI सुधार सकता है', 'यदि मॉडल लोड हो जाए तो वह नियमों का समर्थन करता है — आपकी जाँच की जगह नहीं लेता।'],
    ],
    howTitle: 'OfferShield संदेश कैसे पढ़ता है',
    howLede: 'विश्लेषक एक स्थानीय पाइपलाइन है: पहले निश्चित नियम, फिर स्कोर सुधारने के लिए वैकल्पिक ऑन-डिवाइस मॉडल। आपको हमेशा दिखता है कि संकेत क्यों उठा।',
    signalsTitle: 'हम किन संकेतों को देखते हैं',
    signals: [
      ['भुगतान और “शुल्क”', 'जॉइनिंग फीस, वापसीयोग्य जमा, प्रीपेड टास्क, या क्रिप्टो से “अनलॉक” भुगतान।'],
      ['पहचान और OTP दबाव', 'आधार, पैन, बैंक विवरण, या संदेश में आए OTP की मांग।'],
      ['अनौपचारिक चैनल', 'मुफ़्त वेबमेल से HR, केवल टेलीग्राम/व्हाट्सऐप भर्ती, और छोटे किए गए लिंक।'],
      ['झूठी जल्दबाज़ी', '“सीमित सीटें”, 24 घंटे की समय-सीमा, और “इंटरव्यू की ज़रूरत नहीं”。'],
      ['स्वस्थ प्रक्रिया के संकेत', 'नाम वाले साक्षात्कारकर्ता, आधिकारिक-से डोमेन, आवेदन आईडी, और स्पष्ट “कोई शुल्क नहीं”。'],
    ],
    examplesTitle: 'काल्पनिक नमूनों की लाइब्रेरी',
    examplesLede: 'यहाँ हर कंपनी और संदेश बनावटी है और नमूने के रूप में चिह्नित है। देखें कि OfferShield संभावित स्कैम और अधिक सावधानी भरी, वैध-सी प्रक्रिया को कैसे समझाता है।',
    openInAnalyzer: 'जांच में खोलें',
    expected: 'अपेक्षित फ़ैसला',
    privacyTitle: 'परिचय और गोपनीयता',
    privacyLede: 'OfferShield एक मुफ़्त, ऑन-डिवाइस डेमो है: बिना अकाउंट बनाए और बिना संदेश बैकएंड पर भेजे इंटर्नशिप व जॉब ऑफ़र स्कैम को चिह्नित करता है।',
    privacyPoints: [
      ['आपके संदेश की सर्वर पर प्रति नहीं', 'पेस्ट, फ़ाइल और OCR इसी ब्राउज़र टैब में रहते हैं। ऐसा कोई OfferShield API नहीं है जो पाठ प्राप्त करे।'],
      ['न अकाउंट, न API कुंजी', 'साइन इन नहीं करना है। वैकल्पिक मॉडल ब्राउज़र में लोड होते हैं; नहीं हों तो भी नियम चलते हैं।'],
      ['यहाँ स्थानीय रूप से क्या बचता है', 'भाषा, थीम, और पिछली दस जाँचें इस ब्राउज़र के localStorage में रह सकती हैं। इतिहास कभी भी साफ़ कर सकते हैं। हमें कुछ नहीं भेजा जाता।'],
      ['यह गारंटी नहीं है', 'OfferShield सहायक है, कानूनी सलाह नहीं। ऑफ़र हमेशा आधिकारिक चैनल से जाँचें।'],
    ],
    notFoundTitle: 'यह पेज यहाँ नहीं है',
    notFoundLede: 'लिंक गलत हो सकता है। जांच आज़माएँ या होम पर लौटें।',
    footerNote: 'इंटर्नशिप और जॉब ऑफ़र की ऑन-डिवाइस स्कैम जाँच। संदेश इसी डिवाइस पर रहते हैं।',
  },
} as const;

const verdictLabel = {
  en: { 'likely-scam': 'Likely scam', 'be-careful': 'Be careful', 'likely-safe': 'Likely safe' },
  hi: { 'likely-scam': 'संभावित स्कैम', 'be-careful': 'सावधानी बरतें', 'likely-safe': 'संभावित सुरक्षित' },
} as const;

export function renderHomePage(lang: Lang): string {
  const t = copy[lang];
  const features = t.features
    .map(([title, body], index) => `
      <article class="marketing-card">
        <span class="step-index">${String(index + 1).padStart(2, '0')}</span>
        <h3>${escapeHtml(title)}</h3>
        <p>${escapeHtml(body)}</p>
      </article>`)
    .join('');
  const steps = t.steps
    .map(([title, body], index) => `
      <li class="step-row">
        <span class="step-index">${String(index + 1).padStart(2, '0')}</span>
        <div><h3>${escapeHtml(title)}</h3><p>${escapeHtml(body)}</p></div>
      </li>`)
    .join('');
  return `
    <section class="hero marketing-hero" aria-labelledby="hero-title">
      <div class="hero-copy">
        <div class="hero-kicker"><span>${escapeHtml(t.homeKicker)}</span></div>
        <h1 id="hero-title">${escapeHtml(t.homeTitle)}</h1>
        <p class="hero-lede">${escapeHtml(t.homeLede)}</p>
        <div class="hero-actions">
          <a class="button primary" data-link href="${ROUTES.analyzer}">${escapeHtml(t.ctaAnalyze)}</a>
          <a class="button secondary" data-link href="${ROUTES.examples}">${escapeHtml(t.ctaLibrary)}</a>
        </div>
      </div>
      <div class="scan-preview" aria-hidden="true">
        <div class="preview-window">
          <div class="preview-toolbar"><span></span><span></span><span></span></div>
          <div class="preview-body">
            <div class="preview-lines">
              <span class="preview-line wide"></span>
              <span class="preview-line medium danger-line"></span>
              <span class="preview-line wide"></span>
              <span class="preview-line short success-line"></span>
              <span class="preview-line medium"></span>
            </div>
            <div class="preview-gauge">
              <svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="31"></circle><circle class="preview-gauge-value" cx="40" cy="40" r="31"></circle></svg>
              <svg class="preview-shield" viewBox="0 0 48 48"><path d="M24 5 39 11v10c0 10-6 17-15 21C15 38 9 31 9 21V11l15-6Z" fill="none" stroke="currentColor" stroke-width="3"/><path d="m18 24 4 4 8-9" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>
            </div>
          </div>
          <div class="preview-footer"><span></span><span></span><span></span></div>
        </div>
      </div>
    </section>
    <section class="marketing-section" aria-labelledby="features-title">
      <h2 id="features-title">${escapeHtml(t.featuresTitle)}</h2>
      <div class="marketing-grid">${features}</div>
    </section>
    <section class="marketing-section" aria-labelledby="steps-title">
      <h2 id="steps-title">${escapeHtml(t.stepsTitle)}</h2>
      <ol class="step-list">${steps}</ol>
      <p class="hero-actions"><a class="button ghost" data-link href="${ROUTES.how}">${escapeHtml(t.ctaHow)}</a></p>
    </section>`;
}

export function renderHowPage(lang: Lang): string {
  const t = copy[lang];
  const signals = t.signals
    .map(([title, body]) => `<article class="marketing-card"><h3>${escapeHtml(title)}</h3><p>${escapeHtml(body)}</p></article>`)
    .join('');
  return `
    <header class="page-hero">
      <p class="hero-kicker"><span>OfferShield</span></p>
      <h1 id="page-title">${escapeHtml(t.howTitle)}</h1>
      <p class="hero-lede">${escapeHtml(t.howLede)}</p>
    </header>
    <section class="marketing-section" aria-labelledby="signals-title">
      <h2 id="signals-title">${escapeHtml(t.signalsTitle)}</h2>
      <div class="marketing-grid">${signals}</div>
    </section>
    <p class="hero-actions"><a class="button primary" data-link href="${ROUTES.analyzer}">${escapeHtml(t.ctaAnalyze)}</a></p>`;
}

export function renderExamplesPage(lang: Lang): string {
  const t = copy[lang];
  const cards = SAMPLE_MESSAGES.map((sample) => {
    const verdict = verdictLabel[lang][sample.expectedVerdict];
    const excerpt = sample.text.replace(/\s+/g, ' ').slice(0, 220);
    return `
      <article class="example-card">
        <div class="example-card-top">
          <h2>${escapeHtml(sample.label)}</h2>
          <span class="verdict-pill verdict-${sample.expectedVerdict}">${escapeHtml(verdict)}</span>
        </div>
        <p class="muted">${escapeHtml(sample.channel)}</p>
        <p class="small">${escapeHtml(t.expected)}: ${escapeHtml(sample.expectationNote)}</p>
        <blockquote class="example-excerpt">${escapeHtml(excerpt)}…</blockquote>
        <a class="button secondary" data-link href="${ROUTES.analyzer}?sample=${encodeURIComponent(sample.id)}">${escapeHtml(t.openInAnalyzer)}</a>
      </article>`;
  }).join('');
  return `
    <header class="page-hero">
      <p class="hero-kicker"><span>OfferShield</span></p>
      <h1 id="page-title">${escapeHtml(t.examplesTitle)}</h1>
      <p class="hero-lede">${escapeHtml(t.examplesLede)}</p>
    </header>
    <div class="examples-grid">${cards}</div>`;
}

export function renderPrivacyPage(lang: Lang): string {
  const t = copy[lang];
  const points = t.privacyPoints
    .map(([title, body]) => `<article class="marketing-card"><h3>${escapeHtml(title)}</h3><p>${escapeHtml(body)}</p></article>`)
    .join('');
  return `
    <header class="page-hero">
      <p class="hero-kicker"><span>OfferShield</span></p>
      <h1 id="page-title">${escapeHtml(t.privacyTitle)}</h1>
      <p class="hero-lede">${escapeHtml(t.privacyLede)}</p>
    </header>
    <div class="marketing-grid">${points}</div>`;
}

export function renderNotFoundPage(lang: Lang): string {
  const t = copy[lang];
  return `
    <header class="page-hero">
      <h1 id="page-title">${escapeHtml(t.notFoundTitle)}</h1>
      <p class="hero-lede">${escapeHtml(t.notFoundLede)}</p>
      <div class="hero-actions">
        <a class="button primary" data-link href="${ROUTES.analyzer}">${escapeHtml(t.ctaAnalyze)}</a>
        <a class="button secondary" data-link href="${ROUTES.home}">${lang === 'hi' ? 'होम' : 'Home'}</a>
      </div>
    </header>`;
}

export function renderFooter(lang: Lang): string {
  const t = copy[lang];
  return `
    <footer class="site-footer">
      <div class="footer-inner">
        <p><strong>OfferShield</strong> — ${escapeHtml(t.footerNote)}</p>
        <nav aria-label="${lang === 'hi' ? 'फुटर' : 'Footer'}">
          <a data-link href="${ROUTES.analyzer}">${escapeHtml(t.ctaAnalyze)}</a>
          <a data-link href="${ROUTES.examples}">${lang === 'hi' ? 'लाइब्रेरी' : 'Library'}</a>
          <a data-link href="${ROUTES.privacy}">${lang === 'hi' ? 'गोपनीयता' : 'Privacy'}</a>
        </nav>
      </div>
    </footer>`;
}

export function renderMarketingPage(path: Path | null, lang: Lang): string {
  if (path === ROUTES.home) return renderHomePage(lang);
  if (path === ROUTES.how) return renderHowPage(lang);
  if (path === ROUTES.examples) return renderExamplesPage(lang);
  if (path === ROUTES.privacy) return renderPrivacyPage(lang);
  return renderNotFoundPage(lang);
}
