import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import { pathToFileURL } from 'node:url';
import { User, emailPattern } from './models/User.js';
import { passwordError } from './passwords.js';

export async function seedAdministrator(email, password) {
  if (
    typeof email !== 'string' ||
    !emailPattern.test(email.trim())
  ) {
    throw new Error('ADMIN_EMAIL must be a valid email');
  }

  const invalid = passwordError(password);

  if (invalid) {
    throw new Error('ADMIN_PASSWORD: ' + invalid);
  }

  const passwordHash = await bcrypt.hash(password, 12);

  return User.findOneAndUpdate(
    { email: email.trim().toLowerCase() },
    { $set: { passwordHash, role: 'admin' } },
    {
      upsert: true,
      returnDocument: 'after',
      runValidators: true
    }
  );
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    if (!process.env.ADMIN_PASSWORD) {
      throw new Error('ADMIN_PASSWORD is required in server/.env');
    }

    if (!process.env.ADMIN_EMAIL) {
      throw new Error('ADMIN_EMAIL is required in server/.env');
    }

    await mongoose.connect(
      process.env.MONGODB_URI ||
        'mongodb://127.0.0.1:27017/readinglist',
      { serverSelectionTimeoutMS: 5000 }
    );

    await User.init();

    await seedAdministrator(
      process.env.ADMIN_EMAIL,
      process.env.ADMIN_PASSWORD
    );

    console.log('Administrator created or updated');
  } catch (error) {
    console.error('Administrator seeding failed:', error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}