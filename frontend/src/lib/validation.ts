export const UNI_EMAIL_DOMAIN = "@student.com"; // students; University staff/admin use @staff.com
export const STAFF_EMAIL_DOMAIN = "@staff.com";

export function isAluEmail(email: string): boolean {
  return email.trim().toLowerCase().endsWith(UNI_EMAIL_DOMAIN);
}

export function isStaffEmail(email: string): boolean {
  return email.trim().toLowerCase().endsWith(STAFF_EMAIL_DOMAIN);
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export interface PasswordCheck {
  valid: boolean;
  reasons: string[];
}

export function checkPasswordPolicy(password: string): PasswordCheck {
  const reasons: string[] = [];
  if (password.length < 8) reasons.push("at least 8 characters");
  if (!/[A-Z]/.test(password)) reasons.push("one uppercase letter");
  if (!/[0-9]/.test(password)) reasons.push("one number");
  return { valid: reasons.length === 0, reasons };
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}
