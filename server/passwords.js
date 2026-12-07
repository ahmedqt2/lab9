export function passwordError(password) {
  if (typeof password !== 'string') {
    return 'Password must be a string';
  }

  if ([...password].length < 8) {
    return 'Password must contain at least 8 characters';
  }

  if (Buffer.byteLength(password, 'utf8') > 72) {
    return 'Password must contain at most 72 UTF-8 bytes';
  }

  return null;
}