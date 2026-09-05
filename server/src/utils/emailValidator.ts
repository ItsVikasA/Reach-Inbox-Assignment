const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export interface ParsedRecipients {
  total: number;
  valid: string[];
  invalid: string[];
  duplicatesRemoved: number;
}

/** Split on comma/semicolon/whitespace/newline, trim, lowercase, dedupe, validate. */
export function parseRecipientList(input: string[] | string): ParsedRecipients {
  const raw: string[] = Array.isArray(input)
    ? input.flatMap((s) => String(s).split(/[\s,;]+/))
    : String(input).split(/[\s,;]+/);

  const seen = new Set<string>();
  const valid: string[] = [];
  const invalid: string[] = [];
  let duplicatesRemoved = 0;
  let total = 0;

  for (const token of raw) {
    const t = token.trim().toLowerCase();
    if (!t) continue;
    total += 1;
    if (!EMAIL_RE.test(t) || t.length > 254) {
      invalid.push(t);
      continue;
    }
    if (seen.has(t)) {
      duplicatesRemoved += 1;
      continue;
    }
    seen.add(t);
    valid.push(t);
  }
  return { total, valid, invalid, duplicatesRemoved };
}

export function isValidEmail(email: string): boolean {
  return EMAIL_RE.test(email.trim().toLowerCase()) && email.length <= 254;
}
