const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function parseEmailsFromText(text: string): { valid: string[]; invalid: string[]; total: number; duplicatesRemoved: number } {
  const tokens = text.split(/[\s,;]+/);
  const seen = new Set<string>();
  const valid: string[] = [];
  const invalid: string[] = [];
  let duplicatesRemoved = 0;
  let total = 0;
  for (const t of tokens) {
    const v = t.trim().toLowerCase();
    if (!v) continue;
    total += 1;
    if (!EMAIL_RE.test(v) || v.length > 254) {
      invalid.push(v);
      continue;
    }
    if (seen.has(v)) {
      duplicatesRemoved += 1;
      continue;
    }
    seen.add(v);
    valid.push(v);
  }
  return { valid, invalid, total, duplicatesRemoved };
}

export function debounce<T extends (...args: any[]) => void>(fn: T, ms: number) {
  let h: any;
  return (...args: Parameters<T>) => {
    clearTimeout(h);
    h = setTimeout(() => fn(...args), ms);
  };
}
