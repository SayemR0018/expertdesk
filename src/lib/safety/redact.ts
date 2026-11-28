const EMAIL = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE = /(?:\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]\d{3}[-.\s]\d{4}\b/g;
const SSN_DASHED = /\b\d{3}-\d{2}-\d{4}\b/g;
const SSN_PLAIN = /\b\d{9}\b/g;
const LONG_DIGITS = /\b\d{8,}\b/g;
const DOB_LABEL = /date of birth|birth date|\bdob\b|\bborn\b/i;
const DATE =
  /\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\s+\d{1,2},?\s+\d{4}\b/gi;

export function redact(text: string): string {
  const lines = text.split("\n");
  return lines
    .map((line) => {
      let next = line.replace(EMAIL, "[EMAIL]");
      next = next.replace(PHONE, "[PHONE]");
      next = next.replace(SSN_DASHED, "[SSN]");
      if (DOB_LABEL.test(line)) {
        next = next.replace(DATE, "[DOB]");
      }
      next = next.replace(SSN_PLAIN, "[SSN]");
      next = next.replace(LONG_DIGITS, "[ID]");
      return next;
    })
    .join("\n");
}

export function redactField(label: string, value: string): string {
  const masked = redact(`${label}\n${value}`);
  const newline = masked.indexOf("\n");
  return newline === -1 ? masked : masked.slice(newline + 1);
}
