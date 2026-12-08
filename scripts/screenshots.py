"""Regenerates the README/Devpost screenshots (1600x1000) from a local preview build.

Usage: npm run build && (npm run preview -- --port 4173 &) && python3 scripts/screenshots.py [ocr-image.png]
Needs: pip install playwright, and a Chrome/Chromium binary (CHROME env var, default /usr/bin/google-chrome).
Only fictional text is used. The OCR shot uploads an image of a fictional message you provide.
"""
import os, sys, json
from playwright.sync_api import sync_playwright

BASE = os.environ.get('BASE', 'http://localhost:4173')
OUT = os.path.join(os.path.dirname(__file__), '..', 'screenshots')
OCR_IMAGE = sys.argv[1] if len(sys.argv) > 1 else None
FIX = json.load(open(os.path.join(os.path.dirname(__file__), '..', 'tests', 'fixtures', 'eval', 'messages.json')))['messages']
HI_SCAM = next(m['text'] for m in FIX if m['id'] == 'hi-deva-scam-1')

def to_results(page):
    # Scroll so the results card (verdict) is at the top of the viewport, below the sticky header.
    page.evaluate("() => { const el = document.querySelector('#results-region'); window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - (document.querySelector('header').getBoundingClientRect().height + 14), behavior: 'instant' }) }")
    page.wait_for_timeout(700)

def wait_ai(page, timeout=90000):
    # Rules result is immediate; wait until the on-device AI notice settles (ready or unavailable or skipped).
    page.wait_for_function("() => { const n = document.querySelector('.notice'); return !!n && !/Loading/.test(n.textContent) }", timeout=timeout)

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), headless=True)
    page = browser.new_context(viewport={'width': 1600, 'height': 1000}).new_page()
    log = []
    page.on('pageerror', lambda e: log.append(str(e)))

    def open_analyzer(lang='en'):
        page.goto(BASE + '/analyzer', wait_until='networkidle')
        page.select_option('#language-select', lang)
        page.wait_for_timeout(700)

    # (a) scam verdict
    open_analyzer()
    page.click('[data-sample-id="scam-internship-fee"] >> nth=0')
    page.wait_for_selector('#results-title')
    wait_ai(page)
    to_results(page)
    page.screenshot(path=f'{OUT}/01-scam-verdict.png')

    # (b) "Why this score?" expanded
    page.locator('details.why-score summary').click()
    page.evaluate("() => { const el = document.querySelector('details.why-score'); window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - (document.querySelector('header').getBoundingClientRect().height + 14), behavior: 'instant' }) }")
    page.wait_for_timeout(700)
    page.screenshot(path=f'{OUT}/02-why-this-score.png')

    # (c) Hindi UI with a Hindi scam result
    open_analyzer('hi')
    page.fill('#message-input', HI_SCAM)
    page.click('#analyze-button')
    page.wait_for_selector('#results-title')
    wait_ai(page)
    page.locator('details.why-score summary').click()
    to_results(page)
    page.screenshot(path=f'{OUT}/03-hindi-scam-result.png')

    # (d) OCR result
    if OCR_IMAGE:
        open_analyzer()
        page.set_input_files('#image-file-input', OCR_IMAGE)
        page.wait_for_function("() => document.querySelector('#message-input').value.length > 20", timeout=180000)
        page.click('#analyze-button')
        wait_ai(page)
        to_results(page)
        page.screenshot(path=f'{OUT}/04-ocr-result.png')

    # (e) legit, likely safe
    open_analyzer()
    page.click('[data-sample-id="legit-interview-invite"] >> nth=0')
    page.wait_for_selector('#results-title')
    wait_ai(page)
    to_results(page)
    page.screenshot(path=f'{OUT}/05-legit-likely-safe.png')

    print('page errors:', log)
    browser.close()
