function normalizeLineEndings(raw: string): string {
  return raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
}

function decodeQuotedPrintable(input: string): string {
  const withoutSoftBreaks = input.replace(/=\n/g, '');
  const bytes: number[] = [];
  for (let index = 0; index < withoutSoftBreaks.length; index += 1) {
    const char = withoutSoftBreaks[index];
    if (char === '=' && /^[0-9A-Fa-f]{2}$/.test(withoutSoftBreaks.slice(index + 1, index + 3))) {
      bytes.push(Number.parseInt(withoutSoftBreaks.slice(index + 1, index + 3), 16));
      index += 2;
    } else {
      const encoded = new TextEncoder().encode(char);
      bytes.push(...encoded);
    }
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(new Uint8Array(bytes));
}

function decodeBase64(input: string): string {
  try {
    const compact = input.replace(/\s+/g, '');
    const binary = atob(compact);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  } catch {
    return input;
  }
}

function stripHtml(html: string): string {
  return html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/giu, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/giu, ' ')
    .replace(/<br\s*\/?\s*>/giu, '\n')
    .replace(/<\/p\s*>/giu, '\n\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/giu, ' ')
    .replace(/&amp;/giu, '&')
    .replace(/&lt;/giu, '<')
    .replace(/&gt;/giu, '>')
    .replace(/&quot;/giu, '"')
    .replace(/&#39;|&apos;/giu, "'");
}

function splitHeaderBody(part: string): { headers: Map<string, string>; body: string } {
  const normalized = normalizeLineEndings(part);
  const separator = normalized.indexOf('\n\n');
  const rawHeaders = separator >= 0 ? normalized.slice(0, separator) : '';
  const body = separator >= 0 ? normalized.slice(separator + 2) : normalized;
  const headers = new Map<string, string>();
  let currentName = '';
  for (const line of rawHeaders.split('\n')) {
    if (/^[\t ]/.test(line) && currentName) {
      headers.set(currentName, `${headers.get(currentName) ?? ''} ${line.trim()}`);
      continue;
    }
    const colon = line.indexOf(':');
    if (colon <= 0) continue;
    currentName = line.slice(0, colon).trim().toLowerCase();
    headers.set(currentName, line.slice(colon + 1).trim());
  }
  return { headers, body };
}

function decodeBody(body: string, encoding: string): string {
  const normalizedEncoding = encoding.toLowerCase();
  if (normalizedEncoding.includes('quoted-printable')) return decodeQuotedPrintable(body);
  if (normalizedEncoding.includes('base64')) return decodeBase64(body);
  return body;
}

function boundaryFromContentType(contentType: string): string | null {
  const match = /boundary=(?:"([^"]+)"|([^;\s]+))/iu.exec(contentType);
  return match ? (match[1] ?? match[2]) : null;
}

function extractPart(part: string, depth: number): string {
  if (depth > 4) return '';
  const { headers, body } = splitHeaderBody(part);
  const contentType = headers.get('content-type') ?? 'text/plain';
  const encoding = headers.get('content-transfer-encoding') ?? '';

  if (/multipart\//iu.test(contentType)) {
    const boundary = boundaryFromContentType(contentType);
    if (!boundary) return '';
    const pieces = body.split(`--${boundary}`).slice(1, -1);
    let plain = '';
    let html = '';
    for (const piece of pieces) {
      const extracted = extractPart(piece.trim(), depth + 1);
      const pieceContentType = splitHeaderBody(piece.trim()).headers.get('content-type') ?? '';
      if (/text\/html/iu.test(pieceContentType)) html ||= extracted;
      else plain ||= extracted;
    }
    return plain || html;
  }

  const decoded = decodeBody(body, encoding);
  if (/text\/html/iu.test(contentType)) return stripHtml(decoded);
  if (/text\/plain/iu.test(contentType) || !/content-type/iu.test(contentType)) return decoded;
  return '';
}

function collapseWhitespace(text: string): string {
  return text
    .replace(/[\t ]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[\t ]{2,}/g, ' ')
    .trim();
}

export function extractTextFromEml(raw: string): string {
  const normalized = normalizeLineEndings(raw);
  const { headers, body } = splitHeaderBody(normalized);
  const contentType = headers.get('content-type') ?? 'text/plain';
  const subject = headers.get('subject');
  let extracted = extractPart(normalized, 0);

  if (!extracted.trim()) {
    extracted = /multipart\//iu.test(contentType) ? '' : decodeBody(body, headers.get('content-transfer-encoding') ?? '');
    if (/text\/html/iu.test(contentType)) extracted = stripHtml(extracted);
  }

  const prefix = subject && extracted.trim() ? `Subject: ${subject}\n\n` : '';
  return collapseWhitespace(prefix + extracted);
}
