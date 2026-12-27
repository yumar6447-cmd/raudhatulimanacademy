import crypto from "node:crypto";

const UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const LOWER = "abcdefghjkmnpqrstuvwxyz";
const DIGITS = "23456789";
const SYMBOLS = "@#$%&*!";
const ALL = UPPER + LOWER + DIGITS + SYMBOLS;

/**
 * Generates a strong password containing uppercase, lowercase, digits, and symbols.
 */
export function generateStrongPassword(length = 14): string {
  const chars: string[] = [
    UPPER[crypto.randomInt(UPPER.length)],
    LOWER[crypto.randomInt(LOWER.length)],
    DIGITS[crypto.randomInt(DIGITS.length)],
    SYMBOLS[crypto.randomInt(SYMBOLS.length)],
  ];
  for (let i = chars.length; i < length; i++) {
    chars.push(ALL[crypto.randomInt(ALL.length)]);
  }
  // Fisher-Yates shuffle
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

/**
 * Generates a unique school login email from full name and role.
 */
export function generateSchoolEmail(fullName: string, role: string): string {
  const slug = fullName
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .join(".") || "user";
  const suffix = crypto.randomInt(1000, 9999);
  return `${slug}.${role}.${suffix}@raudhatulimanacademy.edu.ng`;
}
