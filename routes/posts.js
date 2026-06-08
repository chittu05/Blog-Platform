import express from 'express';
import { getDb } from '../database.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

// 1. GET ALL POSTS (with optional search query)
router.get('/', async (req, res) => {
  const searchQuery = req.query.q;

  try {
    const db = await getDb();
    let query = `
      SELECT posts.*, users.username as author_username 
      FROM posts 
      JOIN users ON posts.user_id = users.id
    `;
    let params = [];

    if (searchQuery) {
      query += ` WHERE posts.title LIKE ? OR posts.content LIKE ? OR posts.excerpt LIKE ?`;
      const searchParam = `%${searchQuery}%`;
      params = [searchParam, searchParam, searchParam];
    }

    query += ` ORDER BY posts.created_at DESC`;

    const posts = await db.all(query, params);
    res.json({ posts });
  } catch (error) {
    console.error('Error fetching posts:', error);
    res.status(500).json({ error: 'Failed to retrieve blog posts.' });
  }
});

// 2. GET SINGLE POST BY ID
router.get('/:id', async (req, res) => {
  const { id } = req.params;

  try {
    const db = await getDb();
    const post = await db.get(`
      SELECT posts.*, users.username as author_username, users.email as author_email
      FROM posts 
      JOIN users ON posts.user_id = users.id
      WHERE posts.id = ?
    `, [id]);

    if (!post) {
      return res.status(404).json({ error: 'Blog post not found. It might have been deleted.' });
    }

    res.json({ post });
  } catch (error) {
    console.error('Error fetching post detail:', error);
    res.status(500).json({ error: 'Failed to retrieve the blog post.' });
  }
});

// 3. CREATE NEW POST (Auth Required)
router.post('/', authenticateToken, async (req, res) => {
  const { title, content } = req.body;

  if (!title || !content) {
    return res.status(400).json({ error: 'A post requires both a title and some content.' });
  }

  if (title.trim().length < 5) {
    return res.status(400).json({ error: 'The title should be at least 5 characters long.' });
  }

  try {
    const db = await getDb();

    // Dynamically generate a clean excerpt if none exists
    const cleanContent = content.replace(/[#*`_\-]/g, ''); // strip basic markdown
    let excerpt = cleanContent.trim().substring(0, 160);
    if (cleanContent.length > 160) {
      excerpt += '...';
    }

    const result = await db.run(`
      INSERT INTO posts (user_id, title, content, excerpt)
      VALUES (?, ?, ?, ?)
    `, [req.user.id, title.trim(), content.trim(), excerpt]);

    const createdPost = await db.get(`
      SELECT posts.*, users.username as author_username 
      FROM posts 
      JOIN users ON posts.user_id = users.id
      WHERE posts.id = ?
    `, [result.lastID]);

    res.status(201).json({
      message: 'Post published successfully!',
      post: createdPost
    });
  } catch (error) {
    console.error('Error creating post:', error);
    res.status(500).json({ error: 'Could not publish your post. Please try again.' });
  }
});

// 4. UPDATE POST (Auth Required, Owner Only)
router.put('/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;
  const { title, content } = req.body;

  if (!title || !content) {
    return res.status(400).json({ error: 'Please fill in both the title and content.' });
  }

  try {
    const db = await getDb();

    // Check post existence and ownership
    const post = await db.get('SELECT user_id FROM posts WHERE id = ?', [id]);
    if (!post) {
      return res.status(404).json({ error: 'Blog post not found.' });
    }

    if (post.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Permission denied. You can only edit your own posts.' });
    }

    // Regenerate excerpt
    const cleanContent = content.replace(/[#*`_\-]/g, '');
    let excerpt = cleanContent.trim().substring(0, 160);
    if (cleanContent.length > 160) {
      excerpt += '...';
    }

    await db.run(`
      UPDATE posts 
      SET title = ?, content = ?, excerpt = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `, [title.trim(), content.trim(), excerpt, id]);

    const updatedPost = await db.get(`
      SELECT posts.*, users.username as author_username 
      FROM posts 
      JOIN users ON posts.user_id = users.id
      WHERE posts.id = ?
    `, [id]);

    res.json({
      message: 'Post updated successfully!',
      post: updatedPost
    });
  } catch (error) {
    console.error('Error updating post:', error);
    res.status(500).json({ error: 'Failed to save changes to the post.' });
  }
});

// 5. DELETE POST (Auth Required, Owner Only)
router.delete('/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;

  try {
    const db = await getDb();

    // Check post existence and ownership
    const post = await db.get('SELECT user_id FROM posts WHERE id = ?', [id]);
    if (!post) {
      return res.status(404).json({ error: 'Blog post not found.' });
    }

    if (post.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Permission denied. You can only delete your own posts.' });
    }

    // Cascade delete on sqlite handles comment deletion automatically
    await db.run('DELETE FROM posts WHERE id = ?', [id]);

    res.json({ message: 'Post and its associated comments have been deleted.' });
  } catch (error) {
    console.error('Error deleting post:', error);
    res.status(500).json({ error: 'Failed to delete the post.' });
  }
});

export default router;
