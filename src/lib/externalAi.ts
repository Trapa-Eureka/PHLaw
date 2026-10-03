import { redactLegalText } from "@/lib/redactLegalText";

/**
 * Prepare user-provided text before it is sent to an external AI provider.
 * This is conservative masking, not a guarantee of anonymisation.
 */
export function prepareExternalAiText(
  value: string | null | undefined,
  maxChars: number,
): string {
  return redactLegalText(value)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxChars);
}

export function prepareExternalAiLabel(
  value: string | null | undefined,
  maxChars: number,
): string {
  return prepareExternalAiText(value, maxChars).replace(/[\r\n]+/g, " ");
}
