const jwt = require('jsonwebtoken');

// The demo account is shared by every visitor, so it can look but not change anything
const READ_METHODS = ['GET', 'HEAD'];

function verifyToken(req, res, next) {
  const authHeader = req.headers['authorization'];

  // Authorization header must be present and start with "Bearer "
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'No token provided' });
  }

  const token = authHeader.split(' ')[1];

  try {
    // jwt.verify is synchronous — returns the decoded payload or throws
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Attach the decoded payload to req.user so route handlers can read req.user.id, req.user.email
    req.user = decoded;
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token expired' });
    }
    return res.status(401).json({ error: 'Invalid token' });
  }

  // Every protected route goes through here, so this one check covers them all, including
  // password change and admin actions. Only POST /api/auth/demo signs tokens marked `demo`.
  if (req.user.demo && !READ_METHODS.includes(req.method)) {
    return res.status(403).json({ error: 'The demo is read-only, so nothing was changed' });
  }
  next();
}

module.exports = verifyToken;
