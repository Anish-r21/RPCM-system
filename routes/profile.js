const express = require('express');
const router = express.Router();
const { pool } = require('../config/db');
const { isAuthenticated } = require('../middleware/auth');

// GET / - Get current user profile
router.get('/', isAuthenticated, async (req, res) => {
  try {
    const userId = req.session.user.id;
    const role = req.session.user.role;

    let query = 'SELECT id, name, email, role FROM users WHERE id = ?';
    let [users] = await pool.query(query, [userId]);

    if (users.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    let profile = users[0];

    if (role === 'student') {
      const [studentData] = await pool.query(
        'SELECT department, year, skills, bio FROM student_profiles WHERE user_id = ?',
        [userId]
      );
      if (studentData.length > 0) {
        profile = { ...profile, ...studentData[0] };
      }
    }

    res.json({ success: true, profile });
  } catch (error) {
    console.error('Error fetching profile:', error);
    res.status(500).json({ success: false, message: 'Server error fetching profile' });
  }
});

// PUT / - Update current user profile
router.put('/', isAuthenticated, async (req, res) => {
  try {
    const userId = req.session.user.id;
    const role = req.session.user.role;
    const { name, department, year, skills, bio } = req.body;

    // Update users table (name only, email can't be changed here)
    if (name) {
      await pool.query('UPDATE users SET name = ? WHERE id = ?', [name, userId]);
      req.session.user.name = name; // Update session
    }

    if (role === 'student') {
      // Update student_profiles table
      await pool.query(
        `UPDATE student_profiles 
         SET department = COALESCE(?, department), 
             year = COALESCE(?, year), 
             skills = COALESCE(?, skills), 
             bio = COALESCE(?, bio)
         WHERE user_id = ?`,
        [department, year, skills, bio, userId]
      );
    }

    res.json({ success: true, message: 'Profile updated successfully' });
  } catch (error) {
    console.error('Error updating profile:', error);
    res.status(500).json({ success: false, message: 'Server error updating profile' });
  }
});

module.exports = router;
