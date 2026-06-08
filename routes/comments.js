import express from 'express';
import { getDb } from '../database.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

// 1. GET ALL COMMENTS FOR A SPECIFIC POST
router.get('/posts/:postId/comments', async (req, res) => {
  const { postId } = req.params;

  try {
    const db = await getDb();

    // Verify post exists first
    const postExists = await db.get('SELECT id FROM posts WHERE id = ?', [postId]);
    if (!postExists) {
      return res.status(404).json({ error: 'Blog post not found.' });
    }

    const comments = await db.all(`
      SELECT comments.*, users.username as author_username 
      FROM comments 
      JOIN users ON comments.user_id = users.id
      WHERE comments.post_id = ?
      ORDER BY comments.created_at ASC
    `, [postId]);

    res.json({ comments });
  } catch (error) {
    console.error('Error fetching comments:', error);
    res.status(500).json({ error: 'Could not fetch comments for this post.' });
  }
});

// 2. ADD A COMMENT TO A POST (Auth Required)
router.post('/posts/:postId/comments', authenticateToken, async (req, res) => {
  const { postId } = req.params;
  const { content } = req.body;

  if (!content || content.trim().length === 0) {
    return res.status(400).json({ error: 'Comment content cannot be blank.' });
  }

  try {
    const db = await getDb();

    // Check if post exists
    const post = await db.get('SELECT id FROM posts WHERE id = ?', [postId]);
    if (!post) {
      return res.status(404).json({ error: 'Cannot add comment. The post no longer exists.' });
    }

    const result = await db.run(`
      INSERT INTO comments (post_id, user_id, content)
      VALUES (?, ?, ?)
    `, [postId, req.user.id, content.trim()]);

    const newComment = await db.get(`
      SELECT comments.*, users.username as author_username 
      FROM comments 
      JOIN users ON comments.user_id = users.id
      WHERE comments.id = ?
    `, [result.lastID]);

    res.status(201).json({
      message: 'Comment posted!',
      comment: newComment
    });
  } catch (error) {
    console.error('Error saving comment:', error);
    res.status(500).json({ error: 'Failed to submit comment. Please try again.' });
  }
});

// 3. DELETE A COMMENT (Auth Required - Owner of comment OR Owner of post can delete)
router.delete('/comments/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;

  try {
    const db = await getDb();

    // Get the comment and associated post author
    const comment = await db.get(`
      SELECT comments.user_id as commenter_id, posts.user_id as post_author_id
      FROM comments
      JOIN posts ON comments.post_id = posts.id
      WHERE comments.id = ?
    `, [id]);

    if (!comment) {
      return res.status(404).json({ error: 'Comment not found.' });
    }

    // Permission check: User must be either the comment author OR the blog post author
    const isCommentOwner = comment.commenter_id === req.user.id;
    const isPostOwner = comment.post_author_id === req.user.id;

    if (!isCommentOwner && !isPostOwner) {
      return res.status(403).json({ error: 'Permission denied. You can only delete your own comments, or comments on your own posts.' });
    }

    await db.run('DELETE FROM comments WHERE id = ?', [id]);

    res.json({ message: 'Comment has been successfully deleted.' });
  } catch (error) {
    console.error('Error deleting comment:', error);
    res.status(500).json({ error: 'Failed to delete the comment.' });
  }
});

export default router;
