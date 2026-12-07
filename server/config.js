export function readConfig() {
  const secret = process.env.JWT_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error(
      'JWT_SECRET must contain at least 32 characters'
    );
  }

  return {
    secret,
    port: Number(process.env.PORT || 3000),
    expiresIn: process.env.JWT_EXPIRES_IN || '1h',
    clientOrigin:
      process.env.CLIENT_ORIGIN || 'http://localhost:5173',
    mongoUri:
      process.env.MONGODB_URI ||
      'mongodb://127.0.0.1:27017/readinglist'
  };
}