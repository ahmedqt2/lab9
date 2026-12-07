import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';

export function unauthorized(res) {
  return res
    .set('WWW-Authenticate', 'Bearer')
    .status(401)
    .json({ error: 'Authentication required' });
}

export async function requireAuth(req, res, next) {
  const match = /^Bearer\s+(\S+)$/i.exec(
    req.get('Authorization') || ''
  );

  if (!match) return unauthorized(res);

  let payload;

  try {
    payload = jwt.verify(match[1], process.env.JWT_SECRET, {
      algorithms: ['HS256']
    });
  } catch (error) {
    if (
      error instanceof jwt.JsonWebTokenError ||
      error instanceof jwt.TokenExpiredError ||
      error instanceof jwt.NotBeforeError
    ) {
      return unauthorized(res);
    }

    return next(error);
  }

  if (
    !payload ||
    typeof payload !== 'object' ||
    !mongoose.isObjectIdOrHexString(payload.sub) ||
    !['user', 'admin'].includes(payload.role) ||
    !Number.isFinite(payload.exp)
  ) {
    return unauthorized(res);
  }

  try {
    const user = await User.findById(payload.sub);

    if (!user) return unauthorized(res);

    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return unauthorized(res);

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        error: 'Administrator access required'
      });
    }

    return next();
  };
}