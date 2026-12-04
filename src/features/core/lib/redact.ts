/**
 * Sensitive-input detection and PII redaction for CORE assistant prompts/logs.
 * Keeps valid Indian currency amounts, GST rates, years, and form codes intact.
 */
const SECRET_PATTERN = /\b(otp|one[- ]?time[- ]?password|password|passcode|mpin|atm[- ]?pin|cvv|cvc|card number|bank password|secret key|api key)\b/i;
const TOKEN_PATTERN = /(sk-ant-[A-Za-z0-9_-]{8,}|sk-proj-[A-Za-z0-9_-]{12,}|gh[pous]_[A-Za-z0-9_]{12,}|github_pat_[A-Za-z0-9_]{12,}|AKIA[0-9A-Z]{16}|Bearer\s+[A-Za-z0-9._-]{16,})/gi;

export function containsSensitiveSecret(text: string): boolean {
  return SECRET_PATTERN.test(text) || /(sk-ant-|sk-proj-|gh[pous]_|github_pat_|AKIA[0-9A-Z]{16}|Bearer\s+[A-Za-z0-9._-]{16,})/i.test(text);
}

export function redactSensitiveInput(text: string): { sanitized: string; redacted: boolean } {
  let out = text;
  // Tokens / credentials
  out = out.replace(TOKEN_PATTERN, "[REDACTED_TOKEN]");
  // PAN: 5 letters, 4 digits, 1 letter
  out = out.replace(/\b[A-Z]{5}\d{4}[A-Z]\b/g, "[REDACTED_PAN]");
  // IFSC: 4 letters + 0 + 6 alphanumeric
  out = out.replace(/\b[A-Z]{4}0[A-Z0-9]{6}\b/g, "[REDACTED_IFSC]");
  // Aadhaar / Card-length numeric strings (12-19 digits, optionally space/hyphen grouped)
  out = out.replace(/\b(?:\d[ -]?){12,19}\b/g, "[REDACTED_NUMBER]");
  // Email addresses
  out = out.replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, "[REDACTED_EMAIL]");
  return { sanitized: out, redacted: out !== text };
}
