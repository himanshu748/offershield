import './styles.css';
import { analyzeText, refineWithMl } from './analysis/analyze';
import type { AnalysisResult, EntityMatch, Flag, Verdict } from './analysis/types';
import { SAMPLE_MESSAGES } from './data/samples';
import { checklistKeys, t, verdictKey, type Language, type MessageKey } from './i18n/strings';
import { extractTextFromEml } from './input/eml';
import { recognizeImageText } from './input/ocr';
import { analyzeWithOnDeviceML, type MLProgress } from './ml/workerClient';
import { clearHistory, loadHistory, removeHistoryItem, saveAnalysisToHistory, type StoredAnalysis } from './storage/history';
import { buildHighlightSegments } from './ui/highlight';
import { SAFE_REPLY_TEMPLATE } from './ui/safeReply';

type Theme = 'light' | 'dark';
type AiStatus = 'idle' | 'pending' | 'ready' | 'unavailable';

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

function modeLabel(): string {
  return state.aiStatus === 'ready' ? tr('aiEnhancedMode') : tr('rulesOnlyMode');
}

function renderGauge(score: number, verdict: Verdict): string {
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;
  return `
    <div class="gauge-wrap" role="img" aria-label="${escapeHtml(tr('riskScore'))}: ${score} out of 100">
      <svg class="gauge gauge-${verdict}" viewBox="0 0 140 140" aria-hidden="true">
        <circle class="gauge-track" cx="70" cy="70" r="${radius}"></circle>
        <circle class="gauge-value" cx="70" cy="70" r="${radius}" stroke-dasharray="${circumference.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}"></circle>
      </svg>
      <div class="gauge-number"><strong>${score}</strong><span>/100</span></div>
    </div>`;
}

function aiStatusHtml(): string {
  if (!state.analysis) return '';
  if (state.aiStatus === 'pending') {
    return `
      <div class="notice notice-info" role="status">
        <strong>${escapeHtml(tr('aiPending'))}</strong>
        <div class="progress-shell" role="progressbar" aria-label="${escapeHtml(tr('modelProgress'))}" aria-valuemin="0" aria-valuemax="100"><div class="progress-bar" data-ai-progress-bar></div></div>
        <span class="small" data-ai-progress>${escapeHtml(tr('modelProgress'))}: starting…</span>
      </div>`;
  }
  if (state.aiStatus === 'unavailable') {
    return `<div class="notice notice-warning" role="status">${escapeHtml(tr('aiUnavailable'))}</div>`;
  }
  if (state.aiStatus === 'ready') {
    return `<div class="notice notice-success" role="status">${escapeHtml(tr('aiReady'))}</div>`;
  }
  return '';
}

function renderInputSection(): string {
  const samples = SAMPLE_MESSAGES.map((sample) => `
    <button class="sample-chip" type="button" data-sample-id="${escapeHtml(sample.id)}" title="${escapeHtml(sample.expectationNote)}">
      <span>${escapeHtml(sample.label)}</span>
      <small>${escapeHtml(sample.channel)}</small>
    </button>`).join('');

  return `
    <section class="card input-card" aria-labelledby="input-title">
      <div class="section-heading">
        <div>
          <p class="eyebrow">OfferShield</p>
          <h2 id="input-title">${escapeHtml(tr('inputTitle'))}</h2>
        </div>
        <span class="privacy-chip">${escapeHtml(tr('localOnlyBadge'))}</span>
      </div>
      <p class="muted">${escapeHtml(tr('inputHelp'))}</p>

      <label class="field-label" for="message-input">${escapeHtml(tr('pasteLabel'))}</label>
      <textarea id="message-input" rows="13" spellcheck="true" placeholder="${escapeHtml(tr('pastePlaceholder'))}">${escapeHtml(state.input)}</textarea>
      <div class="input-meta">
        <span id="character-count">${state.input.length} ${escapeHtml(tr('characters'))}</span>
        <span class="error-text" role="alert">${escapeHtml(state.inputMessage)}</span>
      </div>

      <div class="button-row">
        <button id="analyze-button" class="button primary" type="button">${escapeHtml(tr('analyze'))}</button>
        <button id="clear-button" class="button ghost" type="button">${escapeHtml(tr('clear'))}</button>
      </div>

      <div id="drop-zone" class="drop-zone" tabindex="0" role="button" aria-label="${escapeHtml(tr('dropHere'))}">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m0-12 4 4m-4-4-4 4M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
        <strong>${escapeHtml(tr('dropHere'))}</strong>
        <span>.txt, .eml, PNG, JPG</span>
      </div>

      <div class="file-actions">
        <label class="button secondary file-button">
          ${escapeHtml(tr('chooseFile'))}
          <input id="text-file-input" type="file" accept=".txt,.eml,text/plain,message/rfc822" />
        </label>
        <label class="button secondary file-button">
          ${escapeHtml(tr('uploadScreenshot'))}
          <input id="image-file-input" type="file" accept="image/png,image/jpeg,image/webp,image/bmp" />
        </label>
      </div>
      <p class="small muted" id="file-status" aria-live="polite">${escapeHtml(state.fileMessage)}</p>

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
    return `<span class="hl hl-${flag.kind} hl-${flag.severity}" title="${escapeHtml(flag.title)}">${escaped}</span>`;
  }).join('');
}

function flagCard(flag: Flag): string {
  const explanation = state.simple ? flag.simpleExplanation : flag.explanation;
  const matches = flag.matches.slice(0, 4).map((match) => `<code>${escapeHtml(match.text)}</code>`).join(' ');
  const more = flag.matches.length > 4 ? `<span class="small muted">+${flag.matches.length - 4} more</span>` : '';
  return `
    <details class="flag-card ${flag.kind} severity-${flag.severity}">
      <summary>
        <span class="flag-title">${escapeHtml(flag.title)}</span>
        <span class="flag-badges">
          <span class="badge">${escapeHtml(flag.category)}</span>
          <span class="badge">${escapeHtml(flag.severity)}</span>
        </span>
      </summary>
      <div class="flag-body">
        <p>${escapeHtml(explanation)}</p>
        <div class="matched-text"><strong>${escapeHtml(tr('matchedText'))}:</strong> ${matches}${more}</div>
        <p><strong>${escapeHtml(tr('whatToDo'))}:</strong> ${escapeHtml(flag.advice)}</p>
      </div>
    </details>`;
}

function renderFlags(flags: Flag[]): string {
  const red = flags.filter((flag) => flag.kind === 'red');
  const green = flags.filter((flag) => flag.kind === 'green');
  return `
    <div class="flags-grid">
      <section aria-labelledby="red-flags-title">
        <h3 id="red-flags-title">${escapeHtml(tr('redFlags'))} <span class="count-pill">${red.length}</span></h3>
        ${red.length ? red.map(flagCard).join('') : `<p class="muted">${escapeHtml(tr('noRedFlags'))}</p>`}
      </section>
      <section aria-labelledby="green-flags-title">
        <h3 id="green-flags-title">${escapeHtml(tr('greenFlags'))} <span class="count-pill">${green.length}</span></h3>
        ${green.length ? green.map(flagCard).join('') : `<p class="muted">${escapeHtml(tr('noneFound'))}</p>`}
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
  const rows = result.assessment.contributions.map((item) => {
    const pointClass = item.points > 0 ? 'points-positive' : item.points < 0 ? 'points-negative' : 'points-neutral';
    const points = item.points > 0 ? `+${item.points}` : `${item.points}`;
    return `
      <li class="contribution-row">
        <div>
          <strong>${escapeHtml(item.label)}</strong>
          <span class="small muted">${escapeHtml(contributionSourceLabel(item.source))}</span>
          <p>${escapeHtml(item.details)}</p>
        </div>
        <span class="points ${pointClass}">${points}</span>
      </li>`;
  }).join('');
  return `
    <details class="subcard why-score">
      <summary>${escapeHtml(tr('whyScore'))}</summary>
      <ol class="contribution-list">${rows}</ol>
    </details>`;
}

function renderResultsSection(): string {
  if (!state.analysis) {
    return `
      <section class="card results-card empty" aria-labelledby="results-title">
        <h2 id="results-title">${escapeHtml(tr('resultsTitle'))}</h2>
        <div class="empty-state">
          <svg viewBox="0 0 80 80" aria-hidden="true"><path d="M40 8 68 18v18c0 17-11 29-28 36C23 65 12 53 12 36V18l28-10Z" fill="none" stroke="currentColor" stroke-width="4"/><path d="m29 39 8 8 15-17" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>
          <p>${escapeHtml(tr('emptyResults'))}</p>
        </div>
      </section>`;
  }

  const result = state.analysis;
  const assessment = result.assessment;
  const confidenceKey: MessageKey = assessment.confidence === 'high' ? 'confidenceHigh' : assessment.confidence === 'medium' ? 'confidenceMedium' : 'confidenceLow';

  return `
    <section class="results-stack" aria-labelledby="results-title">
      <div class="verdict-card verdict-${assessment.verdict}" aria-live="polite">
        <div class="verdict-copy">
          <p class="eyebrow">${escapeHtml(tr('resultsTitle'))}</p>
          <h2 id="results-title">${escapeHtml(verdictLabel(assessment.verdict))}</h2>
          <div class="verdict-meta">
            <span class="mode-pill">${escapeHtml(modeLabel())}</span>
            <span>${escapeHtml(tr('confidence'))}: <strong>${escapeHtml(tr(confidenceKey))}</strong></span>
          </div>
          <p class="muted">${escapeHtml(assessment.confidenceExplanation)}</p>
          <p class="small warning-text">${escapeHtml(tr('assistantWarning'))}</p>
        </div>
        <div class="gauge-column">
          ${renderGauge(assessment.score, assessment.verdict)}
          <span>${escapeHtml(tr('riskScore'))}</span>
        </div>
      </div>

      ${aiStatusHtml()}

      <section class="subcard" aria-labelledby="highlighted-title">
        <h3 id="highlighted-title">${escapeHtml(tr('highlightedMessage'))}</h3>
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
          <button id="copy-reply-button" class="button secondary" type="button">${escapeHtml(state.copyMessage || tr('copyReply'))}</button>
        </div>
        <pre>${escapeHtml(SAFE_REPLY_TEMPLATE)}</pre>
      </section>

      ${renderWhyScore(result)}
    </section>`;
}

function renderHistory(): string {
  const items = state.history.map((item) => `
    <li class="history-item">
      <button class="history-main" type="button" data-history-load="${escapeHtml(item.id)}">
        <span class="history-excerpt">${escapeHtml(item.excerpt || item.text.slice(0, 120))}</span>
        <span class="small muted">${escapeHtml(formatDate(item.createdAt))} • ${item.score}/100 • ${escapeHtml(verdictLabel(item.verdict))}</span>
      </button>
      <button class="icon-button" type="button" data-history-delete="${escapeHtml(item.id)}" aria-label="${escapeHtml(tr('delete'))}">×</button>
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
      ${state.history.length ? `<ul class="history-list">${items}</ul>` : `<p class="muted">${escapeHtml(tr('emptyHistory'))}</p>`}
    </section>`;
}

function render(): void {
  document.documentElement.lang = state.language;
  document.body.dataset.theme = state.theme;

  app.innerHTML = `
    <a class="skip-link" href="#message-input">${escapeHtml(tr('skipToInput'))}</a>
    <header class="site-header">
      <div class="brand">
        <svg class="brand-mark" viewBox="0 0 48 48" aria-hidden="true"><path d="M24 4 40 10v11c0 10.5-6.5 18-16 23C14.5 39 8 31.5 8 21V10l16-6Z" fill="currentColor" opacity=".16"/><path d="M24 4 40 10v11c0 10.5-6.5 18-16 23C14.5 39 8 31.5 8 21V10l16-6Z" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="m17 23 5 5 10-11" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
        <div><strong>${escapeHtml(tr('appTitle'))}</strong><span>${escapeHtml(tr('tagline'))}</span></div>
      </div>
      <div class="header-actions">
        <label class="language-select"><span>${escapeHtml(tr('language'))}</span>
          <select id="language-select">
            <option value="en" ${state.language === 'en' ? 'selected' : ''}>English</option>
            <option value="hi" ${state.language === 'hi' ? 'selected' : ''}>हिन्दी</option>
          </select>
        </label>
        <button id="theme-toggle" class="button secondary small-button" type="button">${escapeHtml(state.theme === 'dark' ? tr('light') : tr('dark'))}</button>
      </div>
    </header>

    <section class="hero">
      <div class="privacy-banner">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 19 6v5c0 5-3 8.5-7 10-4-1.5-7-5-7-10V6l7-3Z" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="m9 12 2 2 4-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
        <span>${escapeHtml(tr('privacyBanner'))}</span>
      </div>
    </section>

    <main class="app-layout">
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

  bindEvents();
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
  const percentText = progress.percent === null ? '' : ` ${progress.percent}%`;
  if (text) text.textContent = `${progress.message}${percentText}`;
  if (bar && progress.percent !== null) bar.style.width = `${progress.percent}%`;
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
    await navigator.clipboard.writeText(SAFE_REPLY_TEMPLATE);
    copied = true;
  } catch {
    const textarea = document.createElement('textarea');
    textarea.value = SAFE_REPLY_TEMPLATE;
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
    });
  });
}

render();
