const jwt = require('jsonwebtoken');

/**
 * Verifies the HTTPOnly JWT cookie and attaches req.user ({ email, name, picture }).
 * Private routes always read the user's email from req.user, never from body/query.
 */
function verifyToken(req, res, next) {
  const token = req.cookies?.token;

  if (!token) {
    return res.status(401).json({ message: 'Unauthorized: no session token' });
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    return res.status(500).json({ message: 'Server configuration error' });
  }

  try {
    const decoded = jwt.verify(token, secret);
    if (!decoded?.email) {
      return res.status(401).json({ message: 'Unauthorized: invalid token payload' });
    }
    req.user = {
      email: decoded.email,
      name: decoded.name || '',
      picture: decoded.picture || '',
    };
    next();
  } catch (error) {
    return res.status(401).json({ message: 'Unauthorized: invalid or expired token' });
  }
}

module.exports = verifyToken;
