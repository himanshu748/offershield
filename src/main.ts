import './styles.css';
import { analyzeText, refineWithMl } from './analysis/analyze';
import type { AnalysisResult, EntityMatch, Flag, Verdict } from './analysis/types';
import { SAMPLE_MESSAGES } from './data/samples';
import { isMostlyDevanagari } from './analysis/multilingual';
import { confidenceExplanationHi, localizeContribution, localizeFlag, SAFE_REPLY_TEMPLATE_HI } from './i18n/hi';
import { checklistKeys, t, verdictKey, type Language, type MessageKey } from './i18n/strings';
import { extractTextFromEml } from './input/eml';
import { recognizeImageText } from './input/ocr';
import { analyzeWithOnDeviceML, type MLProgress } from './ml/workerClient';
import { clearHistory, loadHistory, removeHistoryItem, saveAnalysisToHistory, type StoredAnalysis } from './storage/history';
import { renderFooter, renderMarketingPage } from './pages';
import { NAV_ITEMS, ROUTES, isActivePath, normalizePath, titleFor, type Path } from './router';
import { buildHighlightSegments } from './ui/highlight';
import { SAFE_REPLY_TEMPLATE } from './ui/safeReply';

type Theme = 'light' | 'dark';
type AiStatus = 'idle' | 'pending' | 'ready' | 'unavailable' | 'skipped';

interface AppState {
  language: Language;
  theme: Theme;
  simple: boolean;
  input: string;
  analysis: AnalysisResult | null;
  aiStatus: AiStatus;
  inputMessage: string;
  fileMessage: string;
  copyMessage: string;
  history: StoredAnalysis[];
}

const LANGUAGE_KEY = 'offershield.language';
const THEME_KEY = 'offershield.theme';
const SIMPLE_KEY = 'offershield.simple';

const appElement = document.querySelector<HTMLDivElement>('#app');
if (!appElement) throw new Error('Missing #app root element');
const app = appElement;

function currentPath(): Path | null {
  return normalizePath(window.location.pathname);
}

function navigate(href: string, replace = false): void {
  const url = new URL(href, window.location.origin);
  if (url.origin !== window.location.origin) {
    window.location.assign(href);
    return;
  }
  const method = replace ? 'replaceState' : 'pushState';
  history[method]({}, '', `${url.pathname}${url.search}${url.hash}`);
  render();
}

function bindInternalLinks(root: ParentNode): void {
  root.querySelectorAll<HTMLAnchorElement>('a[data-link]').forEach((link) => {
    link.addEventListener('click', (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      event.preventDefault();
      navigate(link.getAttribute('href') || '/');
    });
  });
}

function brandMarkup(): string {
  return `<span class="brand-icon"><svg class="brand-mark" viewBox="0 0 48 48" aria-hidden="true"><path d="M24 4 40 10v11c0 10.5-6.5 18-16 23C14.5 39 8 31.5 8 21V10l16-6Z" fill="currentColor" opacity=".2"/><path d="M24 4 40 10v11c0 10.5-6.5 18-16 23C14.5 39 8 31.5 8 21V10l16-6Z" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="m17 23 5 5 10-11" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span>
        <div class="brand-copy"><strong>${escapeHtml(tr('appTitle'))}</strong><span>${escapeHtml(tr('tagline'))}</span></div>`;
}

function renderChrome(path: Path | null, menuOpen = false): string {
  const nav = NAV_ITEMS.map((item) => {
    const current = path !== null && isActivePath(path, item.path);
    const label = state.language === 'hi' ? item.labelHi : item.labelEn;
    return `<a data-link href="${item.path}" class="site-nav-link${current ? ' is-active' : ''}" ${current ? 'aria-current="page"' : ''}>${escapeHtml(label)}</a>`;
  }).join('');
  const skipHref = path === ROUTES.analyzer ? '#message-input' : '#main-content';
  return `
    <a class="skip-link" href="${skipHref}">${escapeHtml(tr('skipToInput'))}</a>
    <header class="site-header">
      <a class="brand" data-link href="${ROUTES.home}">${brandMarkup()}</a>
      <nav class="site-nav" aria-label="${state.language === 'hi' ? 'मुख्य नेविगेशन' : 'Primary'}">${nav}</nav>
      <div class="header-actions">
        <label class="language-select"><span>${escapeHtml(tr('language'))}</span>
          <select id="language-select" aria-label="${escapeHtml(tr('language'))}">
            <option value="en" ${state.language === 'en' ? 'selected' : ''}>English</option>
            <option value="hi" ${state.language === 'hi' ? 'selected' : ''}>हिन्दी</option>
          </select>
        </label>
        <button id="theme-toggle" class="button secondary small-button theme-toggle" type="button">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <g class="icon-sun"><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 2.8v2M12 19.2v2M4.5 4.5l1.4 1.4M18.1 18.1l1.4 1.4M2.8 12h2M19.2 12h2M4.5 19.5l1.4-1.4M18.1 5.9l1.4-1.4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></g>
            <g class="icon-moon"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></g>
          </svg>
          <span>${escapeHtml(state.theme === 'dark' ? tr('light') : tr('dark'))}</span>
        </button>
        <button id="nav-toggle" class="button secondary small-button nav-toggle" type="button" aria-expanded="${menuOpen ? 'true' : 'false'}" aria-controls="mobile-nav">
          ${escapeHtml(state.language === 'hi' ? 'मेनू' : 'Menu')}
        </button>
      </div>
      <nav id="mobile-nav" class="mobile-nav${menuOpen ? ' is-open' : ''}" aria-label="${state.language === 'hi' ? 'मोबाइल नेविगेशन' : 'Mobile'}">${nav}</nav>
    </header>`;
}

function renderAnalyzerBody(): string {
  return `
    <main class="app-layout" id="main-content">
      ${renderInputSection()}
      <div id="results-region">
        ${renderResultsSection()}
      </div>
    </main>
    <div class="below-grid">
      <section class="card settings-card" aria-label="display settings">
        <label class="toggle-row">
          <input id="simple-toggle" type="checkbox" ${state.simple ? 'checked' : ''} />
          <span>${escapeHtml(tr('explainSimple'))}</span>
        </label>
      </section>
      ${renderHistory()}
    </div>`;
}

function consumeSampleQuery(): void {
  if (currentPath() !== ROUTES.analyzer) return;
  const id = new URLSearchParams(window.location.search).get('sample');
  if (!id) return;
  const sample = SAMPLE_MESSAGES.find((item) => item.id === id);
  history.replaceState({}, '', ROUTES.analyzer);
  if (!sample) return;
  state.input = sample.text;
  state.fileMessage = '';
  void performAnalysis();
}

function bindChrome(): void {
  bindInternalLinks(app);
  document.querySelector<HTMLSelectElement>('#language-select')?.addEventListener('change', (event) => {
    state.language = (event.target as HTMLSelectElement).value === 'hi' ? 'hi' : 'en';
    storageSet(LANGUAGE_KEY, state.language);
    render();
  });
  document.querySelector('#theme-toggle')?.addEventListener('click', () => {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    storageSet(THEME_KEY, state.theme);
    render();
  });
  const toggle = document.querySelector<HTMLButtonElement>('#nav-toggle');
  const menu = document.querySelector('#mobile-nav');
  toggle?.addEventListener('click', () => {
    const open = toggle.getAttribute('aria-expanded') !== 'true';
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    menu?.classList.toggle('is-open', open);
  });
}


function storageGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function storageSet(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Preferences are optional; private or hardened browsing modes may block storage.
  }
}

function initialTheme(): Theme {
  const stored = storageGet(THEME_KEY);
  if (stored === 'light' || stored === 'dark') return stored;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

const state: AppState = {
  language: storageGet(LANGUAGE_KEY) === 'hi' ? 'hi' : 'en',
  theme: initialTheme(),
  simple: storageGet(SIMPLE_KEY) === 'true',
  input: '',
  analysis: null,
  aiStatus: 'idle',
  inputMessage: '',
  fileMessage: '',
  copyMessage: '',
  history: loadHistory(),
};

let analysisRun = 0;

function tr(key: MessageKey): string {
  return t(state.language, key);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function verdictLabel(verdict: Verdict): string {
  return tr(verdictKey(verdict));
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(state.language === 'hi' ? 'hi-IN' : 'en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function safeReplyTemplate(): string {
  return state.language === 'hi' ? SAFE_REPLY_TEMPLATE_HI : SAFE_REPLY_TEMPLATE;
}

function modeLabel(): string {
  return state.aiStatus === 'ready' ? tr('aiEnhancedMode') : tr('rulesOnlyMode');
}

function renderGauge(score: number, verdict: Verdict): string {
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;
  const valueText = `${tr('riskScore')}: ${score} ${tr('scoreOutOf')} — ${verdictLabel(verdict)}`;
  return `
    <div class="gauge-wrap" role="meter" aria-label="${escapeHtml(tr('riskScore'))}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${score}" aria-valuetext="${escapeHtml(valueText)}">
      <svg class="gauge gauge-${verdict}" viewBox="0 0 140 140" aria-hidden="true">
        <circle class="gauge-track" cx="70" cy="70" r="${radius}"></circle>
        <circle class="gauge-value" cx="70" cy="70" r="${radius}" stroke-dasharray="${circumference.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}" style="--gauge-circumference: ${circumference.toFixed(2)}; --gauge-offset: ${offset.toFixed(2)}"></circle>
      </svg>
      <div class="gauge-number"><strong>${score}</strong><span>/100</span></div>
    </div>`;
}

function verdictIcon(verdict: Verdict): string {
  const inner = verdict === 'likely-safe'
    ? '<path d="m17 23 5 5 10-11" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>'
    : verdict === 'be-careful'
      ? '<path d="M24 15v11" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M24 32h.01" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>'
      : '<path d="m18 18 12 12m0-12-12 12" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>';
  return `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 4 40 10v11c0 10.5-6.5 18-16 23C14.5 39 8 31.5 8 21V10l16-6Z" fill="none" stroke="currentColor" stroke-width="2.7" stroke-linejoin="round"/>${inner}</svg>`;
}

function aiStatusHtml(): string {
  if (!state.analysis) return '';
  if (state.aiStatus === 'pending') {
    return `
      <div class="notice notice-info" role="status">
        <div class="notice-heading"><span class="status-spinner" aria-hidden="true"></span><strong>${escapeHtml(tr('analyzing'))}</strong></div>
        <p>${escapeHtml(tr('aiPending'))}</p>
        <div class="progress-shell" role="progressbar" aria-label="${escapeHtml(tr('modelProgress'))}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><div class="progress-bar" data-ai-progress-bar></div></div>
        <span class="small" data-ai-progress>${escapeHtml(tr('modelProgress'))}: starting…</span>
      </div>`;
  }
  if (state.aiStatus === 'unavailable') {
    return `<div class="notice notice-warning" role="status"><span class="notice-icon" aria-hidden="true">!</span><p>${escapeHtml(tr('aiUnavailable'))}</p></div>`;
  }
  if (state.aiStatus === 'skipped') {
    return `<div class="notice notice-info" role="status"><span class="notice-icon" aria-hidden="true">i</span><p>${escapeHtml(tr('aiSkippedLanguage'))}</p></div>`;
  }
  if (state.aiStatus === 'ready') {
    return `<div class="notice notice-success" role="status"><span class="notice-icon" aria-hidden="true">✓</span><p>${escapeHtml(tr('aiReady'))}</p></div>`;
  }
  return '';
}

function renderInputSection(): string {
  const samples = SAMPLE_MESSAGES.map((sample) => `
    <button class="sample-chip sample-${sample.expectedVerdict}" type="button" data-sample-id="${escapeHtml(sample.id)}" title="${escapeHtml(sample.expectationNote)}">
      <span class="sample-copy">
        <span class="sample-label">${escapeHtml(sample.label)}</span>
        <small>${escapeHtml(sample.channel)}</small>
      </span>
      <span class="sample-signal" aria-hidden="true"></span>
    </button>`).join('');

  return `
    <section class="card input-card" aria-labelledby="input-title">
      <div class="section-heading">
        <div>
          <h2 id="input-title">${escapeHtml(tr('inputTitle'))}</h2>
        </div>
      </div>
      <p class="muted input-help" id="input-help">${escapeHtml(tr('inputHelp'))}</p>

      <label class="field-label" for="message-input">${escapeHtml(tr('pasteLabel'))}</label>
      <textarea id="message-input" rows="13" spellcheck="true" aria-describedby="input-help input-meta" aria-invalid="${state.inputMessage ? 'true' : 'false'}" placeholder="${escapeHtml(tr('pastePlaceholder'))}">${escapeHtml(state.input)}</textarea>
      <div class="input-meta" id="input-meta">
        <span id="character-count">${state.input.length} ${escapeHtml(tr('characters'))}</span>
        <span class="error-text" role="alert">${escapeHtml(state.inputMessage)}</span>
      </div>

      <div class="button-row">
        <button id="analyze-button" class="button primary" type="button">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="m15.5 15.5 4.5 4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
          <span>${escapeHtml(tr('analyze'))}</span>
        </button>
        <button id="clear-button" class="button ghost" type="button">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
          <span>${escapeHtml(tr('clear'))}</span>
        </button>
      </div>

      <div id="drop-zone" class="drop-zone" tabindex="0" role="button" aria-label="${escapeHtml(tr('dropHere'))}" aria-describedby="drop-zone-formats">
        <span class="drop-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3v12m0-12 4 4m-4-4-4 4M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span>
        <strong>${escapeHtml(tr('dropHere'))}</strong>
        <span id="drop-zone-formats">.txt, .eml, PNG, JPG</span>
      </div>

      <div class="file-actions">
        <label class="button secondary file-button">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5h11l3 3v11H5V5Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M15 5v4h4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>
          <span>${escapeHtml(tr('chooseFile'))}</span>
          <input id="text-file-input" type="file" accept=".txt,.eml,text/plain,message/rfc822" />
        </label>
        <label class="button secondary file-button">
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="9" cy="10" r="1.5" fill="currentColor"/><path d="m5 17 4-4 3 3 3-3 4 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>
          <span>${escapeHtml(tr('uploadScreenshot'))}</span>
          <input id="image-file-input" type="file" accept="image/png,image/jpeg,image/webp,image/bmp" />
        </label>
      </div>
      <p class="small muted file-status" id="file-status" aria-live="polite">${escapeHtml(state.fileMessage)}</p>

      <div class="samples-block">
        <h3>${escapeHtml(tr('samplesTitle'))}</h3>
        <p class="small muted">${escapeHtml(tr('samplesDisclaimer'))}</p>
        <div class="samples-grid">${samples}</div>
      </div>
    </section>`;
}

function highlightHtml(result: AnalysisResult): string {
  return buildHighlightSegments(result.text, result.flags).map((segment) => {
    const escaped = escapeHtml(segment.text);
    if (!segment.flag) return escaped;
    const flag = segment.flag;
    return `<span class="hl hl-${flag.kind} hl-${flag.severity}" title="${escapeHtml(localizeFlag(flag, state.language).title)}">${escaped}</span>`;
  }).join('');
}

function flagCard(flag: Flag): string {
  const text = localizeFlag(flag, state.language);
  const explanation = state.simple ? text.simple : text.explanation;
  const matches = flag.matches.slice(0, 4).map((match) => `<code>${escapeHtml(match.text)}</code>`).join(' ');
  const more = flag.matches.length > 4 ? `<span class="small muted">+${flag.matches.length - 4} ${escapeHtml(tr('moreMatches'))}</span>` : '';
  return `
    <details class="flag-card ${flag.kind} severity-${flag.severity}">
      <summary>
        <span class="flag-title"><span class="flag-dot" aria-hidden="true"></span><span>${escapeHtml(text.title)}</span></span>
        <span class="flag-badges">
          <span class="badge badge-category">${escapeHtml(text.category)}</span>
          <span class="badge badge-severity badge-${flag.severity}">${escapeHtml(text.severity)}</span>
        </span>
      </summary>
      <div class="flag-body">
        <p>${escapeHtml(explanation)}</p>
        <div class="matched-text"><strong>${escapeHtml(tr('matchedText'))}:</strong> ${matches}${more}</div>
        <p><strong>${escapeHtml(tr('whatToDo'))}:</strong> ${escapeHtml(text.advice)}</p>
      </div>
    </details>`;
}

function renderFlags(flags: Flag[]): string {
  const red = flags.filter((flag) => flag.kind === 'red');
  const green = flags.filter((flag) => flag.kind === 'green');
  return `
    <div class="flags-grid">
      <section class="flag-column flag-column-red" aria-labelledby="red-flags-title">
        <h3 id="red-flags-title"><span class="flag-heading-icon" aria-hidden="true"></span>${escapeHtml(tr('redFlags'))} <span class="count-pill">${red.length}</span></h3>
        ${red.length ? red.map(flagCard).join('') : `<p class="muted empty-note">${escapeHtml(tr('noRedFlags'))}</p>`}
      </section>
      <section class="flag-column flag-column-green" aria-labelledby="green-flags-title">
        <h3 id="green-flags-title"><span class="flag-heading-icon" aria-hidden="true"></span>${escapeHtml(tr('greenFlags'))} <span class="count-pill">${green.length}</span></h3>
        ${green.length ? green.map(flagCard).join('') : `<p class="muted empty-note">${escapeHtml(tr('noneFound'))}</p>`}
      </section>
    </div>`;
}

function entityItems(items: EntityMatch[]): string {
  if (!items.length) return `<li class="muted">${escapeHtml(tr('noneFound'))}</li>`;
  return items.slice(0, 10).map((item) => `<li><code>${escapeHtml(item.value)}</code></li>`).join('') +
    (items.length > 10 ? `<li class="muted">+${items.length - 10} more</li>` : '');
}

function renderEntities(result: AnalysisResult): string {
  const groups: Array<[MessageKey, EntityMatch[]]> = [
    ['emails', result.entities.emails],
    ['domains', result.entities.domains],
    ['phones', result.entities.phones],
    ['urls', result.entities.urls],
    ['money', result.entities.money],
    ['deadlines', result.entities.deadlines],
  ];
  return `
    <section class="subcard" aria-labelledby="entities-title">
      <h3 id="entities-title">${escapeHtml(tr('entitiesTitle'))}</h3>
      <div class="entities-grid">
        ${groups.map(([key, items]) => `
          <div class="entity-group">
            <h4>${escapeHtml(tr(key))} <span class="count-pill">${items.length}</span></h4>
            <ul>${entityItems(items)}</ul>
          </div>`).join('')}
      </div>
    </section>`;
}

function renderChecklist(): string {
  return `
    <section class="subcard checklist-card" aria-labelledby="checklist-title">
      <h3 id="checklist-title">${escapeHtml(tr('checklistTitle'))}</h3>
      <ol class="checklist">
        ${checklistKeys().map((key) => `<li>${escapeHtml(tr(key))}</li>`).join('')}
      </ol>
    </section>`;
}

function contributionSourceLabel(source: string): string {
  if (source === 'ml-zero-shot' || source === 'ml-pattern') return tr('contributionAi');
  if (source === 'green') return tr('contributionPositive');
  return tr('contributionRule');
}

function renderWhyScore(result: AnalysisResult): string {
  const maxPoints = Math.max(...result.assessment.contributions.map((item) => Math.abs(item.points)), 1);
  const rows = result.assessment.contributions.map((item) => {
    const pointClass = item.points > 0 ? 'points-positive' : item.points < 0 ? 'points-negative' : 'points-neutral';
    const points = item.points > 0 ? `+${item.points}` : `${item.points}`;
    const meterWidth = Math.round((Math.abs(item.points) / maxPoints) * 100);
    const meterClass = item.points > 0 ? 'meter-positive' : item.points < 0 ? 'meter-negative' : 'meter-neutral';
    const text = localizeContribution(item, state.language);
    return `
      <li class="contribution-row">
        <div class="contribution-content">
          <strong>${escapeHtml(text.label)}</strong>
          <span class="small muted">${escapeHtml(contributionSourceLabel(item.source))}</span>
          <p>${escapeHtml(text.details)}</p>
          <span class="contribution-meter" aria-hidden="true"><span class="meter-fill ${meterClass}" style="width: ${meterWidth}%"></span></span>
        </div>
        <span class="points ${pointClass}">${points}</span>
      </li>`;
  }).join('');
  return `
    <details class="subcard why-score">
      <summary><span>${escapeHtml(tr('whyScore'))}</span></summary>
      <ol class="contribution-list">${rows}</ol>
    </details>`;
}

function renderResultsSection(): string {
  if (!state.analysis) {
    return `
      <section class="card results-card empty" aria-labelledby="results-title">
        <div class="section-heading compact empty-heading">
          <div>
            <p class="eyebrow">${escapeHtml(tr('appTitle'))}</p>
            <h2 id="results-title">${escapeHtml(tr('resultsTitle'))}</h2>
          </div>
          <span class="empty-score" aria-hidden="true">—</span>
        </div>
        <div class="empty-state">
          <div class="empty-visual" aria-hidden="true">
            <svg viewBox="0 0 80 80"><path d="M40 8 68 18v18c0 17-11 29-28 36C23 65 12 53 12 36V18l28-10Z" fill="none" stroke="currentColor" stroke-width="4" stroke-linejoin="round"/><path d="m29 39 8 8 15-17" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>
            <span class="empty-scan-line"></span>
          </div>
          <p class="empty-lede">${escapeHtml(tr('emptyResults'))}</p>
          <button class="button secondary empty-sample-button" type="button" data-sample-id="${escapeHtml(SAMPLE_MESSAGES[0].id)}">${escapeHtml(tr('samplesTitle'))}</button>
        </div>
      </section>`;
  }

  const result = state.analysis;
  const assessment = result.assessment;
  const confidenceKey: MessageKey = assessment.confidence === 'high' ? 'confidenceHigh' : assessment.confidence === 'medium' ? 'confidenceMedium' : 'confidenceLow';

  return `
    <section class="results-stack" aria-labelledby="results-title">
      <div class="verdict-card verdict-${assessment.verdict}" aria-live="polite" aria-atomic="true">
        <div class="verdict-copy">
          <div class="verdict-heading">
            <span class="verdict-icon" aria-hidden="true">${verdictIcon(assessment.verdict)}</span>
            <div>
              <p class="eyebrow">${escapeHtml(tr('resultsTitle'))}</p>
              <h2 id="results-title">${escapeHtml(verdictLabel(assessment.verdict))}</h2>
            </div>
          </div>
          <div class="verdict-meta">
            <span class="mode-pill">${escapeHtml(modeLabel())}</span>
            <span class="confidence-pill">${escapeHtml(tr('confidence'))}: <strong>${escapeHtml(tr(confidenceKey))}</strong></span>
          </div>
          <p class="muted confidence-copy">${escapeHtml(state.language === 'hi' ? confidenceExplanationHi(assessment.confidenceReason, verdictLabel(assessment.verdict)) : assessment.confidenceExplanation)}</p>
          <p class="small warning-text">${escapeHtml(tr('assistantWarning'))}</p>
        </div>
        <div class="gauge-column">
          ${renderGauge(assessment.score, assessment.verdict)}
          <span>${escapeHtml(tr('riskScore'))}</span>
        </div>
      </div>

      ${aiStatusHtml()}

      <section class="subcard" aria-labelledby="highlighted-title">
        <div class="section-heading compact evidence-heading">
          <h3 id="highlighted-title">${escapeHtml(tr('highlightedMessage'))}</h3>
          <div class="highlight-legend">
            <span><i class="legend-swatch legend-red" aria-hidden="true"></i>${escapeHtml(tr('redFlags'))}</span>
            <span><i class="legend-swatch legend-green" aria-hidden="true"></i>${escapeHtml(tr('greenFlags'))}</span>
          </div>
        </div>
        <div class="highlighted-text">${highlightHtml(result)}</div>
      </section>

      ${renderFlags(result.flags)}
      ${renderEntities(result)}
      ${renderChecklist()}

      <section class="subcard safe-reply" aria-labelledby="safe-reply-title">
        <div class="section-heading compact">
          <div>
            <h3 id="safe-reply-title">${escapeHtml(tr('safeReplyTitle'))}</h3>
            <p class="small muted">${escapeHtml(tr('safeReplyHelp'))}</p>
          </div>
          <button id="copy-reply-button" class="button secondary" type="button">
            <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="11" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M5 15V5a1 1 0 0 1 1-1h10" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
            <span>${escapeHtml(state.copyMessage || tr('copyReply'))}</span>
          </button>
        </div>
        <pre>${escapeHtml(safeReplyTemplate())}</pre>
      </section>

      ${renderWhyScore(result)}
    </section>`;
}

function renderHistory(): string {
  const items = state.history.map((item) => `
    <li class="history-item">
      <button class="history-main" type="button" data-history-load="${escapeHtml(item.id)}">
        <span class="history-topline">
          <span class="history-score history-${item.verdict}">${item.score}</span>
          <span class="history-verdict">${escapeHtml(verdictLabel(item.verdict))}</span>
        </span>
        <span class="history-excerpt">${escapeHtml(item.excerpt || item.text.slice(0, 120))}</span>
        <span class="small muted history-date">${escapeHtml(formatDate(item.createdAt))}</span>
      </button>
      <button class="icon-button" type="button" data-history-delete="${escapeHtml(item.id)}" aria-label="${escapeHtml(tr('delete'))}"><span aria-hidden="true">×</span></button>
    </li>`).join('');

  return `
    <section class="card history-card" aria-labelledby="history-title">
      <div class="section-heading compact">
        <div>
          <h2 id="history-title">${escapeHtml(tr('historyTitle'))}</h2>
          <p class="small muted">${escapeHtml(tr('historyHelp'))}</p>
        </div>
        <button id="clear-history-button" class="button ghost" type="button" ${state.history.length ? '' : 'disabled'}>${escapeHtml(tr('clearHistory'))}</button>
      </div>
      ${state.history.length ? `<ul class="history-list">${items}</ul>` : `<p class="muted empty-note">${escapeHtml(tr('emptyHistory'))}</p>`}
    </section>`;
}

function render(): void {
  document.documentElement.lang = state.language;
  document.body.dataset.theme = state.theme;
  const path = currentPath();
  document.title = titleFor(window.location.pathname, state.language);

  const pageBody = path === ROUTES.analyzer
    ? renderAnalyzerBody()
    : `<main id="main-content" class="marketing-main">${renderMarketingPage(path, state.language)}</main>`;

  app.innerHTML = `
    <div class="site-frame">
      ${renderChrome(path)}
      <div class="page-stage" data-page="${path ?? 'not-found'}">${pageBody}</div>
      ${renderFooter(state.language)}
    </div>`;

  bindChrome();
  if (path === ROUTES.analyzer) bindEvents();
  consumeSampleQuery();
}

function updateCharacterCount(): void {
  const count = document.querySelector('#character-count');
  if (count) count.textContent = `${state.input.length} ${tr('characters')}`;
}

function setFileMessage(message: string): void {
  state.fileMessage = message;
  const element = document.querySelector('#file-status');
  if (element) element.textContent = message;
}

function updateAiProgress(progress: MLProgress): void {
  const text = document.querySelector('[data-ai-progress]');
  const bar = document.querySelector<HTMLDivElement>('[data-ai-progress-bar]');
  const shell = bar?.closest('.progress-shell');
  const percentText = progress.percent === null ? '' : ` ${progress.percent}%`;
  if (text) text.textContent = `${progress.message}${percentText}`;
  if (bar && progress.percent !== null) bar.style.width = `${progress.percent}%`;
  if (shell) {
    if (progress.percent === null) shell.removeAttribute('aria-valuenow');
    else shell.setAttribute('aria-valuenow', String(progress.percent));
  }
}

function scrollResultsIntoView(): void {
  if (!window.matchMedia('(max-width: 1020px)').matches) return;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelector('#results-region')?.scrollIntoView({
    behavior: reducedMotion ? 'auto' : 'smooth',
    block: 'start',
  });
}

function persistHistory(items: StoredAnalysis[]): void {
  state.history = items;
}

function saveCurrentAnalysis(result: AnalysisResult): void {
  try {
    persistHistory(saveAnalysisToHistory(result));
  } catch {
    // localStorage can be unavailable in hardened/private browsing modes; analysis should still work.
  }
}

async function performAnalysis(): Promise<void> {
  const text = state.input.trim();
  if (text.length < 20) {
    state.inputMessage = tr('inputTooShort');
    render();
    return;
  }

  const run = ++analysisRun;
  const localResult = analyzeText(text);
  state.inputMessage = '';
  state.copyMessage = '';
  state.analysis = localResult;
  if (isMostlyDevanagari(text)) {
    // The bundled zero-shot and sentence-embedding models are English-only; running them on
    // Devanagari text only adds noise, so Hindi-script messages use the transparent rules alone.
    state.aiStatus = 'skipped';
    saveCurrentAnalysis(localResult);
    render();
    return;
  }
  state.aiStatus = 'pending';
  render();

  const finishRulesOnly = () => {
    if (run !== analysisRun) return;
    state.analysis = localResult;
    state.aiStatus = 'unavailable';
    saveCurrentAnalysis(localResult);
    render();
  };

  if (navigator.onLine === false) {
    finishRulesOnly();
    return;
  }

  try {
    const signals = await analyzeWithOnDeviceML(text, updateAiProgress);
    if (run !== analysisRun) return;
    const enhanced = refineWithMl(localResult, signals);
    state.analysis = enhanced;
    state.aiStatus = 'ready';
    saveCurrentAnalysis(enhanced);
    render();
  } catch {
    finishRulesOnly();
  }
}

async function handleTextFile(file: File): Promise<void> {
  try {
    const raw = await file.text();
    const text = file.name.toLowerCase().endsWith('.eml') ? extractTextFromEml(raw) : raw.trim();
    if (!text) {
      setFileMessage(tr('fileReadError'));
      return;
    }
    state.input = text;
    setFileMessage(file.name);
    render();
  } catch {
    setFileMessage(tr('fileReadError'));
  }
}

async function handleImageFile(file: File): Promise<void> {
  try {
    setFileMessage(tr('ocrProgress'));
    const text = await recognizeImageText(file, (progress) => {
      const percent = Math.round(progress.progress * 100);
      setFileMessage(`${tr('ocrProgress')} ${progress.status} ${percent}%`);
    });
    if (!text) {
      setFileMessage(tr('fileReadError'));
      return;
    }
    state.input = text;
    setFileMessage(file.name);
    render();
  } catch {
    setFileMessage(tr('fileReadError'));
  }
}

function handleFile(file: File | undefined): void {
  if (!file) return;
  const lower = file.name.toLowerCase();
  if (file.type.startsWith('image/') || /\.(png|jpe?g|webp|bmp)$/i.test(lower)) {
    void handleImageFile(file);
  } else if (lower.endsWith('.txt') || lower.endsWith('.eml') || file.type === 'text/plain' || file.type === 'message/rfc822') {
    void handleTextFile(file);
  } else {
    setFileMessage(tr('unsupportedFile'));
  }
}

async function copySafeReply(): Promise<void> {
  let copied = false;
  try {
    await navigator.clipboard.writeText(safeReplyTemplate());
    copied = true;
  } catch {
    const textarea = document.createElement('textarea');
    textarea.value = safeReplyTemplate();
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.append(textarea);
    textarea.select();
    try {
      copied = document.execCommand('copy');
    } catch {
      copied = false;
    }
    textarea.remove();
  }
  state.copyMessage = copied ? tr('copied') : tr('copyFailed');
  render();
  window.setTimeout(() => {
    state.copyMessage = '';
    const button = document.querySelector('#copy-reply-button');
    if (button) button.textContent = tr('copyReply');
  }, 1800);
}

function bindEvents(): void {
  document.querySelector<HTMLTextAreaElement>('#message-input')?.addEventListener('input', (event) => {
    state.input = (event.target as HTMLTextAreaElement).value;
    state.inputMessage = '';
    updateCharacterCount();
  });

  document.querySelector('#analyze-button')?.addEventListener('click', () => {
    void performAnalysis();
  });

  document.querySelector('#clear-button')?.addEventListener('click', () => {
    state.input = '';
    state.analysis = null;
    state.aiStatus = 'idle';
    state.inputMessage = '';
    state.fileMessage = '';
    analysisRun += 1;
    render();
  });

  document.querySelectorAll<HTMLButtonElement>('[data-sample-id]').forEach((button) => {
    button.addEventListener('click', () => {
      const sample = SAMPLE_MESSAGES.find((item) => item.id === button.dataset.sampleId);
      if (!sample) return;
      state.input = sample.text;
      state.fileMessage = '';
      render();
      void performAnalysis();
      window.setTimeout(scrollResultsIntoView, 60);
    });
  });

  document.querySelector<HTMLInputElement>('#text-file-input')?.addEventListener('change', (event) => {
    handleFile((event.target as HTMLInputElement).files?.[0]);
  });
  document.querySelector<HTMLInputElement>('#image-file-input')?.addEventListener('change', (event) => {
    handleFile((event.target as HTMLInputElement).files?.[0]);
  });

  const dropZone = document.querySelector<HTMLDivElement>('#drop-zone');
  dropZone?.addEventListener('dragover', (event) => {
    event.preventDefault();
    dropZone.classList.add('dragging');
  });
  dropZone?.addEventListener('dragleave', () => dropZone.classList.remove('dragging'));
  dropZone?.addEventListener('click', () => {
    document.querySelector<HTMLInputElement>('#text-file-input')?.click();
  });
  dropZone?.addEventListener('drop', (event) => {
    event.preventDefault();
    dropZone.classList.remove('dragging');
    handleFile(event.dataTransfer?.files?.[0]);
  });
  dropZone?.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      document.querySelector<HTMLInputElement>('#text-file-input')?.click();
    }
  });

  document.querySelector<HTMLInputElement>('#simple-toggle')?.addEventListener('change', (event) => {
    state.simple = (event.target as HTMLInputElement).checked;
    storageSet(SIMPLE_KEY, String(state.simple));
    render();
  });

  document.querySelector('#copy-reply-button')?.addEventListener('click', () => {
    void copySafeReply();
  });

  document.querySelector('#clear-history-button')?.addEventListener('click', () => {
    try {
      clearHistory();
    } catch {
      // Ignore storage failures; the visible history is cleared below.
    }
    state.history = [];
    render();
  });

  document.querySelectorAll<HTMLButtonElement>('[data-history-delete]').forEach((button) => {
    button.addEventListener('click', () => {
      const id = button.dataset.historyDelete;
      if (!id) return;
      try {
        state.history = removeHistoryItem(id);
      } catch {
        state.history = state.history.filter((item) => item.id !== id);
      }
      render();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-history-load]').forEach((button) => {
    button.addEventListener('click', () => {
      const item = state.history.find((entry) => entry.id === button.dataset.historyLoad);
      if (!item) return;
      state.input = item.text;
      render();
      void performAnalysis();
      window.setTimeout(scrollResultsIntoView, 60);
    });
  });
}

render();

window.addEventListener('popstate', () => {
  render();
});

render();
consumeSampleQuery();
