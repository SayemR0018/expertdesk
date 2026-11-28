const RULES: { label: string; pattern: RegExp }[] = [
  {
    label: "form",
    pattern: /\b(?:CMS|SSA|USCIS|ETA)-\d{2,5}\b|\bI-\d{2,4}\b/gi,
  },
  {
    label: "statute",
    pattern: /\b\d+\s*U\.S\.C\.(?:\s*§\s*\d+)?|\b\d+\s*C\.F\.R\.(?:\s*§\s*\d+)?/gi,
  },
  {
    label: "code",
    pattern: /\b(?:CPT|HCPCS|ICD-10|ICD-9|NDC)\s*[:#-]?\s*[A-Z]{0,4}\d[\dA-Z.]{1,10}\b/gi,
  },
];

export type CitationHit = { token: string; message: string };

export function scanCitations(draft: string, source: string): CitationHit[] {
  const sourceFold = source.toLowerCase();
  const seen = new Set<string>();
  const hits: CitationHit[] = [];

  for (const rule of RULES) {
    for (const match of draft.matchAll(rule.pattern)) {
      const token = match[0].replace(/\s+/g, " ").trim();
      const key = token.toLowerCase();
      if (seen.has(key) || sourceFold.includes(key)) continue;
      seen.add(key);
      hits.push({
        token,
        message: `"${token}" is not in the source packet. Remove it, or verify it against the original document before anything is sent.`,
      });
    }
  }

  return hits;
}
