export const MIN_PASSWORD_LENGTH = 8;

export function isValidEmail(email) {
  const parts = email.split("@");
  if (parts.length !== 2) return false;
  if (parts[0] === "" || !parts[1].includes(".")) return false;
  if (email.includes(" ")) return false;
  return true;
}

export function isValidPhone(phone) {
  if (phone.length < 7) return false;
  for (const letter of phone) {
    if (!"0123456789+- ".includes(letter)) return false;
  }
  return true;
}


export function isValidIsbn(isbn) {
  const clean = isbn.replace(/-/g, "").replace(/ /g, "");
  return clean.length === 10 || clean.length === 13;
}