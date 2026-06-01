const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_MIN = 8;

function sanitizeString(value, maxLen = 500) {
  if (value === undefined || value === null) return null;
  const s = String(value).trim();
  if (s.length === 0) return null;
  return s.length > maxLen ? s.slice(0, maxLen) : s;
}

function isValidEmail(email) {
  if (!email) return false;
  if (String(email).length > 254) return false;
  return EMAIL_REGEX.test(String(email));
}

function isValidPassword(pw) {
  if (!pw) return false;
  if (String(pw).length < PASSWORD_MIN) return false;
  // Require at least letters and numbers
  return /[A-Za-z]/.test(pw) && /[0-9]/.test(pw);
}

function toInteger(value) {
  if (value === undefined || value === null) return null;
  const n = parseInt(value, 10);
  return Number.isFinite(n) ? n : null;
}

module.exports = {
  sanitizeString,
  isValidEmail,
  isValidPassword,
  toInteger
};
