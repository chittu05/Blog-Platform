import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'dev-session-key-2026-secure';

export function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  // The token is usually sent as 'Bearer <token>'
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Authentication required. Please log in.' });
  }

  jwt.verify(token, JWT_SECRET, (err, decodedUser) => {
    if (err) {
      return res.status(403).json({ error: 'Session expired or invalid. Please log in again.' });
    }
    
    // Attach user information to request
    req.user = decodedUser;
    next();
  });
}
