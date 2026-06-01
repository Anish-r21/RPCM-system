const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');
const { isAuthenticated } = require('../middleware/auth');
const { sanitizeString, isValidEmail, isValidPassword } = require('../utils/validation');

// POST /register
router.post('/register', async (req, res) => {
  try {
    let {
      name, email, password, role,
      department, designation, research_interests,
      year, skills, bio
    } = req.body;

    // Sanitize inputs
    name = sanitizeString(name, 100);
    email = sanitizeString(email, 254);
    password = password ? String(password) : null;
    role = sanitizeString(role, 20);
    department = sanitizeString(department, 100);
    designation = sanitizeString(designation, 100);
    research_interests = sanitizeString(research_interests, 1000);
    year = sanitizeString(year, 10);
    skills = sanitizeString(skills, 500);
    bio = sanitizeString(bio, 1000);

    // Validate required fields
    if (!name || !email || !password || !role) {
      return res.status(400).json({ success: false, message: 'Name, email, password, and role are required' });
    }

    // Email format and length
    if (!isValidEmail(email)) {
      return res.status(400).json({ success: false, message: 'Invalid email format' });
    }

    // Password policy
    if (!isValidPassword(password)) {
      return res.status(400).json({ success: false, message: 'Password must be at least 8 characters and include letters and numbers' });
    }

    // Don't allow registering as admin
    if (role === 'admin') {
      return res.status(403).json({ success: false, message: 'Cannot register as admin' });
    }

    // Check valid role
    if (!['faculty', 'student'].includes(role)) {
      return res.status(400).json({ success: false, message: 'Role must be faculty or student' });
    }

    // Check if email already exists (normalize email for comparison)
    const [existing] = await pool.query('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length > 0) {
      return res.status(409).json({ success: false, message: 'Email already registered' });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Insert user
    const [result] = await pool.query(
      'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)',
      [name, email, hashedPassword, role]
    );

    const userId = result.insertId;

    // Insert profile based on role
    if (role === 'faculty') {
      await pool.query(
        'INSERT INTO faculty_profiles (user_id, department, designation, research_interests) VALUES (?, ?, ?, ?)',
        [userId, department || null, designation || null, research_interests || null]
      );
    } else if (role === 'student') {
      await pool.query(
        'INSERT INTO student_profiles (user_id, department, year, skills, bio) VALUES (?, ?, ?, ?, ?)',
        [userId, department || null, year || null, skills || null, bio || null]
      );
    }

    res.status(201).json({
      success: true,
      message: 'Registration successful',
      user: { id: userId, name, email, role }
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ success: false, message: 'Server error during registration' });
  }
});

// POST /login
router.post('/login', async (req, res) => {
  try {
    let { email, password } = req.body;
    email = email && String(email).trim().toLowerCase();
    password = password && String(password);

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required' });
    }

    // Find user by normalized email
    const [users] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
    if (users.length === 0) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    const user = users[0];

    // Check if user is active
    if (!user.is_active) {
      return res.status(403).json({ success: false, message: 'Account is deactivated. Contact admin.' });
    }

    // Compare password
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    // Set session
    req.session.user = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role
    };

    res.json({
      success: true,
      message: 'Login successful',
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ success: false, message: 'Server error during login' });
  }
});

// POST /logout
router.post('/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      console.error('Logout error:', err);
      return res.status(500).json({ success: false, message: 'Error logging out' });
    }
    res.json({ success: true, message: 'Logged out successfully' });
  });
});

// GET /me
router.get('/me', (req, res) => {
  if (req.session && req.session.user) {
    return res.json({ success: true, user: req.session.user });
  }
  res.status(401).json({ success: false, message: 'Not authenticated' });
});

// POST /reset-password (simplified - no email verification)
router.post('/reset-password', async (req, res) => {
  try {
    const { email, newPassword } = req.body;

    if (!email || !newPassword) {
      return res.status(400).json({ success: false, message: 'Email and new password are required' });
    }

    // Find user
    const [users] = await pool.query('SELECT id FROM users WHERE email = ?', [email]);
    if (users.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Hash new password and update
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await pool.query('UPDATE users SET password = ? WHERE email = ?', [hashedPassword, email]);

    res.json({ success: true, message: 'Password reset successful' });
  } catch (error) {
    console.error('Password reset error:', error);
    res.status(500).json({ success: false, message: 'Server error during password reset' });
  }
});

module.exports = router;
