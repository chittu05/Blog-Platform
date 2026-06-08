import express from 'express';
import cors from 'cors';
import path from 'path';
import { getDb } from './database.js';
import authRoutes from './routes/auth.js';
import postRoutes from './routes/posts.js';
import commentRoutes from './routes/comments.js';

const app = express();
const PORT = process.env.PORT || 3000;

// Standard Middlewares
app.use(cors());
app.use(express.json());

// Serve static frontend files from 'public' directory
app.use(express.static(path.resolve('public')));

// Register RESTful API Router Mounts
app.use('/api/auth', authRoutes);
app.use('/api/posts', postRoutes);
app.use('/api', commentRoutes); // Handles /api/posts/:id/comments and /api/comments/:id

// Catch-all route to serve the SPA frontend for non-API requests
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api')) {
    return next(); // Pass through to standard API error handling
  }
  res.sendFile(path.resolve('public', 'index.html'));
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('Unhandled Server Error:', err);
  res.status(500).json({ error: 'An unexpected error occurred on the server.' });
});

// Initialize Database connection and boot the Express app
async function startServer() {
  try {
    console.log('Initializing database schema...');
    await getDb(); // Triggers connection, schema sync, and seeding
    
    app.listen(PORT, () => {
      console.log(`==================================================`);
      console.log(`  Blog Platform server successfully started!`);
      console.log(`  Access the UI at: http://localhost:${PORT}`);
      console.log(`  Database path:    ${path.resolve('blog.db')}`);
      console.log(`==================================================`);
    });
  } catch (error) {
    console.error('Fatal: Failed to start the server due to database error:', error);
    process.exit(1);
  }
}

startServer();
