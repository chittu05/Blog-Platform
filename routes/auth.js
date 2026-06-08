import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { getDb } from '../database.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'dev-session-key-2026-secure';

// Helper to generate standard JWT
function generateToken(user) {
  return jwt.sign(
    { id: user.id, username: user.username, email: user.email },
    JWT_SECRET,
    { expiresIn: '7d' } // Session valid for 7 days
  );
}

// REGISTER endpoint
router.post('/register', async (req, res) => {
  const { username, email, password } = req.body;

  // Simple validation
  if (!username || !email || !password) {
    return res.status(400).json({ error: 'Please provide all required fields (username, email, and password).' });
  }

  if (username.length < 3) {
    return res.status(400).json({ error: 'Username must be at least 3 characters long.' });
  }

  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
  }

  try {
    const db = await getDb();

    // Check if username or email is already taken
    const existingUser = await db.get(
      'SELECT id FROM users WHERE username = ? OR email = ?',
      [username.toLowerCase().trim(), email.toLowerCase().trim()]
    );

    if (existingUser) {
      return res.status(409).json({ error: 'Username or email already exists. Please pick another or log in.' });
    }

    // Hash the password securely
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    // Save user
    const result = await db.run(
      'INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)',
      [username.trim(), email.toLowerCase().trim(), passwordHash]
    );

    const newUser = {
      id: result.lastID,
      username: username.trim(),
      email: email.toLowerCase().trim()
    };

    // Generate session token
    const token = generateToken(newUser);

    res.status(201).json({
      message: 'Account created successfully!',
      token,
      user: newUser
    });
  } catch (error) {
    console.error('Error during registration:', error);
    res.status(500).json({ error: 'Something went wrong on our end. Please try again later.' });
  }
});

// LOGIN endpoint
router.post('/login', async (req, res) => {
  const { identifier, password } = req.body; // Can be email or username

  if (!identifier || !password) {
    return res.status(400).json({ error: 'Please enter both your credentials and password.' });
  }

  try {
    const db = await getDb();

    // Find user by username or email (case-insensitive check)
    const user = await db.get(
      'SELECT * FROM users WHERE LOWER(username) = ? OR LOWER(email) = ?',
      [identifier.toLowerCase().trim(), identifier.toLowerCase().trim()]
    );

    if (!user) {
      return res.status(401).json({ error: 'Invalid login credentials. Double-check your spelling and try again.' });
    }

    // Verify hashed password
    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid login credentials. Double-check your spelling and try again.' });
    }

    const userData = {
      id: user.id,
      username: user.username,
      email: user.email
    };

    const token = generateToken(userData);

    res.json({
      message: 'Logged in successfully!',
      token,
      user: userData
    });
  } catch (error) {
    console.error('Error during login:', error);
    res.status(500).json({ error: 'Something went wrong on our end. Please try again later.' });
  }
});

// GET CURRENT USER session check
router.get('/me', authenticateToken, async (req, res) => {
  try {
    const db = await getDb();
    const user = await db.get(
      'SELECT id, username, email, created_at FROM users WHERE id = ?',
      [req.user.id]
    );

    if (!user) {
      return res.status(404).json({ error: 'User session not found.' });
    }

    res.json({ user });
  } catch (error) {
    console.error('Error fetching profile:', error);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

export default router;
