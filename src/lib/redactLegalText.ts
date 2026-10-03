/**
 * Conservative masking for personal data that may appear in public legal text.
 * This is not a substitute for manual review or a full de-identification system.
 */
export function redactLegalText(value: string | null | undefined): string {
  if (!value) return "";

  return value
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[REDACTED EMAIL]")
    .replace(/(?:\+?63|0)\s?\d{2,3}[\s-]?\d{3,4}[\s-]?\d{3,4}/g, "[REDACTED PHONE]")
    .replace(
      /\b(?:passport|driver(?:'s|’s)? license|license|licence|TIN|SSS|UMID|PhilHealth|voter(?:'s|’s)? ID|PRC)\s*(?:no\.?|number|#)?\s*[:#-]?\s*(?=[A-Z0-9-]*\d)[A-Z0-9][A-Z0-9-]{3,}\b/gi,
      (match) => match.replace(/[:#-]?\s*[A-Z0-9][A-Z0-9-]{3,}\s*$/i, " [REDACTED IDENTIFIER]"),
    )
    .replace(
      /\b(?:date of birth|birth date|DOB)\s*[:#-]?\s*(?=[^,;\n]*\d)[^,;\n]+/gi,
      (match) => match.replace(/[:#-]?.*$/i, " [REDACTED DATE]"),
    )
    .replace(
      /\b(?:home address|residential address|present address|permanent address)\s*[:#-]?\s*(?=[^,;\n]*\d)[^,;\n]+/gi,
      (match) => match.replace(/[:#-]?.*$/i, " [REDACTED ADDRESS]"),
    );
}

