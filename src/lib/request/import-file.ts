/** Turns an uploaded .txt, .md or .eml file into the client's message, ready to analyze. */

export const ACCEPTED_REQUEST_FILES = ".txt,.md,.markdown,.eml,text/plain,text/markdown,message/rfc822";
export const MAX_REQUEST_FILE_BYTES = 512 * 1024;

export type ImportResult = { ok: true; text: string } | { ok: false; error: string };

function decodeQuotedPrintable(input: string): string {
  const joined = input.replace(/=\r?\n/g, "");
  const bytes: number[] = [];
  for (let i = 0; i < joined.length; i++) {
    const ch = joined[i];
    if (ch === "=" && /^[0-9A-F]{2}$/i.test(joined.slice(i + 1, i + 3))) {
      bytes.push(parseInt(joined.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      bytes.push(...new TextEncoder().encode(ch));
    }
  }
  return new TextDecoder().decode(new Uint8Array(bytes));
}

function decodeBase64(input: string): string {
  try {
    const bin = atob(input.replace(/\s+/g, ""));
    return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
  } catch {
    return input;
  }
}

function parseHeaders(block: string): Record<string, string> {
  const headers: Record<string, string> = {};
  const unfolded = block.replace(/\r?\n[ \t]+/g, " ");
  for (const line of unfolded.split(/\r?\n/)) {
    const m = line.match(/^([\w-]+):\s*(.*)$/);
    if (m) headers[m[1].toLowerCase()] = m[2].trim();
  }
  return headers;
}

function splitHeadersBody(raw: string): { headers: Record<string, string>; body: string } {
  const m = raw.match(/\r?\n\r?\n/);
  if (!m || m.index === undefined) return { headers: {}, body: raw };
  return { headers: parseHeaders(raw.slice(0, m.index)), body: raw.slice(m.index + m[0].length) };
}

function decodeBody(body: string, encoding: string | undefined): string {
  const enc = (encoding ?? "").toLowerCase();
  if (enc === "quoted-printable") return decodeQuotedPrintable(body);
  if (enc === "base64") return decodeBase64(body);
  return body;
}

function htmlToText(html: string): string {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h\d)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"');
}

/** Finds the text/plain part (or the HTML part as text) of a MIME message body. */
function textFromPart(headers: Record<string, string>, body: string): string | null {
  const type = (headers["content-type"] ?? "text/plain").toLowerCase();
  const boundary = headers["content-type"]?.match(/boundary="?([^";]+)"?/i)?.[1];
  if (type.startsWith("multipart/") && boundary) {
    const parts = body.split(`--${boundary}`).slice(1).filter((p) => !p.startsWith("--"));
    let html: string | null = null;
    for (const part of parts) {
      const { headers: h, body: b } = splitHeadersBody(part.replace(/^\r?\n/, ""));
      const ct = (h["content-type"] ?? "text/plain").toLowerCase();
      if (/attachment/i.test(h["content-disposition"] ?? "")) continue;
      if (ct.startsWith("multipart/")) {
        const nested = textFromPart(h, b);
        if (nested) return nested;
      } else if (ct.startsWith("text/plain")) {
        return decodeBody(b, h["content-transfer-encoding"]);
      } else if (ct.startsWith("text/html") && html === null) {
        html = htmlToText(decodeBody(b, h["content-transfer-encoding"]));
      }
    }
    return html;
  }
  const decoded = decodeBody(body, headers["content-transfer-encoding"]);
  return type.startsWith("text/html") ? htmlToText(decoded) : decoded;
}

/** Drops quoted earlier messages ("> …" lines and everything after "On … wrote:"). */
export function stripQuotedReply(text: string): string {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const out: string[] = [];
  for (const line of lines) {
    if (/^On .{4,200} wrote:\s*$/.test(line.trim()) || /^-{2,}\s*Original Message\s*-{2,}$/i.test(line.trim())) break;
    if (/^\s*>/.test(line)) continue;
    out.push(line);
  }
  return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

export function parseEmail(raw: string): string {
  const { headers, body } = splitHeadersBody(raw);
  const text = stripQuotedReply(textFromPart(headers, body) ?? body);
  const subject = headers.subject;
  return subject ? `Subject: ${subject}\n\n${text}` : text;
}

export function extractRequestText(fileName: string, content: string): ImportResult {
  const name = fileName.toLowerCase();
  if (/\.(pdf|docx?|pages|rtf)$/.test(name)) {
    return { ok: false, error: "That file type can't be read here yet. Copy the text out of it and paste it in." };
  }
  const isEmail = name.endsWith(".eml") || /^(received|from|subject|mime-version|return-path|delivered-to):/im.test(content.slice(0, 400));
  const text = (isEmail ? parseEmail(content) : content.replace(/\r\n/g, "\n")).trim();
  if (!text) return { ok: false, error: "The file is empty." };
  return { ok: true, text };
}
