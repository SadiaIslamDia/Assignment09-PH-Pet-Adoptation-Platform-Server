const express = require('express');
const jwt = require('jsonwebtoken');
const { getFirebaseAuth } = require('../config/firebaseAdmin');
const verifyToken = require('../middleware/verifyToken');

const router = express.Router();

function getCookieOptions() {
  const isProd = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    path: '/',
  };
}

/**
 * POST /api/auth/jwt
 * Exchanges a verified Firebase ID token for an HTTPOnly JWT session cookie.
 */
router.post('/jwt', async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    const bearerToken = authHeader?.startsWith('Bearer ')
      ? authHeader.slice(7)
      : null;
    const idToken = req.body?.idToken || bearerToken;

    if (!idToken) {
      return res.status(400).json({ message: 'Firebase ID token is required' });
    }

    const firebaseAuth = getFirebaseAuth();
    const decodedFirebaseUser = await firebaseAuth.verifyIdToken(idToken);

    if (!decodedFirebaseUser?.email) {
      return res.status(400).json({ message: 'Firebase account must have an email' });
    }

    const payload = {
      email: decodedFirebaseUser.email.toLowerCase(),
      name: decodedFirebaseUser.name || '',
      picture: decodedFirebaseUser.picture || '',
    };

    const token = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '7d' });

    res
      .cookie('token', token, {
        ...getCookieOptions(),
        maxAge: 7 * 24 * 60 * 60 * 1000,
      })
      .json({ user: payload });
  } catch (error) {
    if (error.code?.startsWith('auth/')) {
      return res.status(401).json({ message: 'Invalid Firebase ID token' });
    }
    next(error);
  }
});

/**
 * POST /api/auth/logout
 * Clears the HTTPOnly JWT cookie.
 */
router.post('/logout', (req, res) => {
  res.clearCookie('token', getCookieOptions()).json({ message: 'Logged out' });
});

/**
 * GET /api/auth/me
 * Returns the authenticated user's profile from the JWT cookie.
 */
router.get('/me', verifyToken, (req, res) => {
  res.json({ user: req.user });
});

module.exports = router;
