const express = require('express');
const { pool } = require('../db');
const auth = require('../middleware/auth');

const router = express.Router();
router.use(auth); // all wellness routes require authentication

// ─── MOOD ──────────────────────────────────────────────────────────────────

// POST /api/wellness/mood
router.post('/mood', async (req, res) => {
  const { mood, score, note } = req.body;
  if (!mood || !score) return res.status(400).json({ error: 'mood and score required' });

  try {
    // Upsert: replace today's mood log if it exists
    const today = new Date().toISOString().split('T')[0];
    await pool.query(
      `DELETE FROM mood_logs WHERE user_id = $1 AND logged_at::date = $2`,
      [req.user.id, today]
    );
    const result = await pool.query(
      `INSERT INTO mood_logs (user_id, mood, score, note) VALUES ($1, $2, $3, $4) RETURNING *`,
      [req.user.id, mood, score, note || null]
    );
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/wellness/mood?days=7
router.get('/mood', async (req, res) => {
  const days = parseInt(req.query.days) || 7;
  try {
    const result = await pool.query(
      `SELECT mood, score, note, logged_at
       FROM mood_logs
       WHERE user_id = $1 AND logged_at >= NOW() - INTERVAL '${days} days'
       ORDER BY logged_at DESC`,
      [req.user.id]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// ─── HABITS ────────────────────────────────────────────────────────────────

// GET /api/wellness/habits — get today's habits with done status
router.get('/habits', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT h.id, h.name,
              COALESCE(hl.done, false) AS done
       FROM habits h
       LEFT JOIN habit_logs hl
         ON hl.habit_id = h.id AND hl.logged_date = CURRENT_DATE
       WHERE h.user_id = $1
       ORDER BY h.created_at`,
      [req.user.id]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/wellness/habits — add a new habit
router.post('/habits', async (req, res) => {
  const { name } = req.body;
  if (!name) return res.status(400).json({ error: 'name required' });
  try {
    const result = await pool.query(
      'INSERT INTO habits (user_id, name) VALUES ($1, $2) RETURNING *',
      [req.user.id, name.trim()]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// PATCH /api/wellness/habits/:id/toggle — toggle done for today
router.patch('/habits/:id/toggle', async (req, res) => {
  const habitId = parseInt(req.params.id);
  try {
    // Verify habit belongs to user
    const check = await pool.query(
      'SELECT id FROM habits WHERE id = $1 AND user_id = $2',
      [habitId, req.user.id]
    );
    if (check.rows.length === 0) return res.status(404).json({ error: 'Habit not found' });

    // Check if log exists today
    const existing = await pool.query(
      'SELECT id, done FROM habit_logs WHERE habit_id = $1 AND logged_date = CURRENT_DATE',
      [habitId]
    );

    let done;
    if (existing.rows.length > 0) {
      done = !existing.rows[0].done;
      await pool.query('UPDATE habit_logs SET done = $1 WHERE id = $2', [done, existing.rows[0].id]);
    } else {
      done = true;
      await pool.query(
        'INSERT INTO habit_logs (habit_id, user_id, done) VALUES ($1, $2, $3)',
        [habitId, req.user.id, true]
      );
    }
    res.json({ id: habitId, done });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// DELETE /api/wellness/habits/:id
router.delete('/habits/:id', async (req, res) => {
  try {
    await pool.query(
      'DELETE FROM habits WHERE id = $1 AND user_id = $2',
      [req.params.id, req.user.id]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// ─── JOURNAL ───────────────────────────────────────────────────────────────

// GET /api/wellness/journal
router.get('/journal', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, content, word_count, created_at
       FROM journal_entries
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 50`,
      [req.user.id]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/wellness/journal
router.post('/journal', async (req, res) => {
  const { content } = req.body;
  if (!content) return res.status(400).json({ error: 'content required' });
  const wordCount = content.trim().split(/\s+/).length;
  try {
    const result = await pool.query(
      'INSERT INTO journal_entries (user_id, content, word_count) VALUES ($1, $2, $3) RETURNING *',
      [req.user.id, content.trim(), wordCount]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// DELETE /api/wellness/journal/:id
router.delete('/journal/:id', async (req, res) => {
  try {
    await pool.query(
      'DELETE FROM journal_entries WHERE id = $1 AND user_id = $2',
      [req.params.id, req.user.id]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// ─── DASHBOARD SUMMARY ─────────────────────────────────────────────────────

// GET /api/wellness/summary — everything needed for the dashboard in one call
router.get('/summary', async (req, res) => {
  try {
    const [moodRes, habitsRes, journalRes, streakRes] = await Promise.all([
      pool.query(
        `SELECT mood, score, note, logged_at FROM mood_logs
         WHERE user_id = $1 AND logged_at >= NOW() - INTERVAL '7 days'
         ORDER BY logged_at DESC`,
        [req.user.id]
      ),
      pool.query(
        `SELECT h.id, h.name, COALESCE(hl.done, false) AS done
         FROM habits h
         LEFT JOIN habit_logs hl ON hl.habit_id = h.id AND hl.logged_date = CURRENT_DATE
         WHERE h.user_id = $1 ORDER BY h.created_at`,
        [req.user.id]
      ),
      pool.query(
        `SELECT id, content, word_count, created_at FROM journal_entries
         WHERE user_id = $1 ORDER BY created_at DESC LIMIT 10`,
        [req.user.id]
      ),
      pool.query(
        `SELECT COUNT(DISTINCT logged_at::date) as streak_days
         FROM mood_logs
         WHERE user_id = $1 AND logged_at >= NOW() - INTERVAL '30 days'`,
        [req.user.id]
      ),
    ]);

    res.json({
      moods: moodRes.rows,
      habits: habitsRes.rows,
      journal: journalRes.rows,
      streak: parseInt(streakRes.rows[0].streak_days) || 0,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
