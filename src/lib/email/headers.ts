/** Removes CR/LF and other control characters so a value can't add or split mail headers. */
export function stripHeaderBreaks(value: string): string {
  return value.replace(/[\r\n\u0000-\u001f\u007f]+/g, " ").replace(/\s{2,}/g, " ").trim();
}

/**
 * Encodes a header value per RFC 2047 when it isn't plain ASCII, so "Café — brief" survives
 * every mail client. Splits into encoded words of at most 75 characters.
 */
export function encodeHeaderValue(value: string): string {
  const clean = stripHeaderBreaks(value);
  if (/^[\x20-\x7e]*$/.test(clean)) return clean;
  const words: string[] = [];
  let chunk = "";
  for (const ch of clean) {
    const next = chunk + ch;
    // "=?UTF-8?B?" + base64 + "?=" must stay within 75 chars: 45 bytes -> 60 base64 chars.
    if (Buffer.byteLength(next, "utf8") > 45) {
      words.push(chunk);
      chunk = ch;
    } else {
      chunk = next;
    }
  }
  if (chunk) words.push(chunk);
  return words.map((w) => `=?UTF-8?B?${Buffer.from(w, "utf8").toString("base64")}?=`).join("\r\n ");
}

export interface MimeParams {
  to: string;
  cc?: string;
  bcc?: string;
  subject: string;
  body: string;
  from?: string;
}

/** A plain-text MIME message, base64url-encoded for the Gmail API. */
export function buildMimeMessage(params: MimeParams): string {
  const lines = [
    ...(params.from ? [`From: ${stripHeaderBreaks(params.from)}`] : []),
    `To: ${stripHeaderBreaks(params.to)}`,
    ...(params.cc ? [`Cc: ${stripHeaderBreaks(params.cc)}`] : []),
    ...(params.bcc ? [`Bcc: ${stripHeaderBreaks(params.bcc)}`] : []),
    `Subject: ${encodeHeaderValue(params.subject)}`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=utf-8",
    "Content-Transfer-Encoding: base64",
    "",
    Buffer.from(params.body.replace(/\r?\n/g, "\r\n"), "utf8").toString("base64").replace(/.{76}/g, "$&\r\n"),
  ];
  return Buffer.from(lines.join("\r\n"), "utf8").toString("base64url");
}
