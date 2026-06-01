const express = require('express');
const router = express.Router();
const { pool } = require('../config/db');
const { isAuthenticated, authorize } = require('../middleware/auth');

// GET /faculty/my - Faculty only. Get all projects by this faculty.
// NOTE: This must be defined BEFORE /:id to prevent 'my' being treated as an id param
router.get('/faculty/my', isAuthenticated, authorize('faculty'), async (req, res) => {
  try {
    const [projects] = await pool.query(
      'SELECT * FROM projects WHERE faculty_id = ? ORDER BY created_at DESC',
      [req.session.user.id]
    );

    res.json({ success: true, projects });
  } catch (error) {
    console.error('Error fetching faculty projects:', error);
    res.status(500).json({ success: false, message: 'Server error fetching your projects' });
  }
});

// GET / - Authenticated. Get all open projects with faculty name.
// Supports ?search=keyword and ?skills=skill1,skill2
router.get('/', isAuthenticated, async (req, res) => {
  try {
    const { search, skills } = req.query;

    let query = `
      SELECT p.*, u.name AS faculty_name, fp.department AS faculty_department
      FROM projects p
      JOIN users u ON p.faculty_id = u.id
      LEFT JOIN faculty_profiles fp ON u.id = fp.user_id
      WHERE p.status = 'open'
    `;
    const params = [];

    if (search) {
      query += ' AND (p.title LIKE ? OR p.description LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }

    if (skills) {
      const skillList = skills.split(',').map(s => s.trim());
      const skillConditions = skillList.map(() => 'p.required_skills LIKE ?');
      query += ` AND (${skillConditions.join(' OR ')})`;
      skillList.forEach(skill => params.push(`%${skill}%`));
    }

    query += ' ORDER BY p.created_at DESC';

    const [projects] = await pool.query(query, params);

    res.json({ success: true, projects });
  } catch (error) {
    console.error('Error fetching projects:', error);
    res.status(500).json({ success: false, message: 'Server error fetching projects' });
  }
});

// GET /:id - Authenticated. Get single project with faculty details.
router.get('/:id', isAuthenticated, async (req, res) => {
  try {
    const [projects] = await pool.query(
      `SELECT p.*, u.name AS faculty_name, u.email AS faculty_email,
              fp.department, fp.designation, fp.research_interests
       FROM projects p
       JOIN users u ON p.faculty_id = u.id
       LEFT JOIN faculty_profiles fp ON u.id = fp.user_id
       WHERE p.id = ?`,
      [req.params.id]
    );

    if (projects.length === 0) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    res.json({ success: true, project: projects[0] });
  } catch (error) {
    console.error('Error fetching project:', error);
    res.status(500).json({ success: false, message: 'Server error fetching project' });
  }
});

// POST / - Faculty only. Create a new project.
router.post('/', isAuthenticated, authorize('faculty'), async (req, res) => {
  try {
    let { title, description, required_skills, max_team_size, application_deadline } = req.body;

    if (!title || !description) {
      return res.status(400).json({ success: false, message: 'Title and description are required' });
    }

    if (Array.isArray(required_skills)) {
      required_skills = required_skills.join(', ');
    }

    if (!application_deadline) {
      const defaultDate = new Date();
      defaultDate.setDate(defaultDate.getDate() + 30);
      application_deadline = defaultDate.toISOString().split('T')[0];
    }

    const [result] = await pool.query(
      `INSERT INTO projects (faculty_id, title, description, required_skills, max_team_size, application_deadline)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [req.session.user.id, title, description, required_skills || null, max_team_size || 5, application_deadline]
    );

    res.status(201).json({
      success: true,
      message: 'Project created successfully',
      projectId: result.insertId
    });
  } catch (error) {
    console.error('Error creating project:', error);
    res.status(500).json({ success: false, message: 'Server error creating project' });
  }
});

// PUT /:id - Faculty only. Must be the owner. Update project fields.
router.put('/:id', isAuthenticated, authorize('faculty'), async (req, res) => {
  try {
    // Check ownership
    const [projects] = await pool.query(
      'SELECT id FROM projects WHERE id = ? AND faculty_id = ?',
      [req.params.id, req.session.user.id]
    );

    if (projects.length === 0) {
      return res.status(403).json({ success: false, message: 'Project not found or you are not the owner' });
    }

    let { title, description, required_skills, max_team_size, application_deadline } = req.body;

    if (Array.isArray(required_skills)) {
      required_skills = required_skills.join(', ');
    }

    await pool.query(
      `UPDATE projects SET title = COALESCE(?, title), description = COALESCE(?, description),
       required_skills = COALESCE(?, required_skills), max_team_size = COALESCE(?, max_team_size),
       application_deadline = COALESCE(?, application_deadline)
       WHERE id = ?`,
      [title, description, required_skills, max_team_size, application_deadline, req.params.id]
    );

    res.json({ success: true, message: 'Project updated successfully' });
  } catch (error) {
    console.error('Error updating project:', error);
    res.status(500).json({ success: false, message: 'Server error updating project' });
  }
});

// PATCH /:id/close - Faculty only. Must be owner. Close the project.
router.patch('/:id/close', isAuthenticated, authorize('faculty'), async (req, res) => {
  try {
    const [result] = await pool.query(
      "UPDATE projects SET status = 'closed' WHERE id = ? AND faculty_id = ?",
      [req.params.id, req.session.user.id]
    );

    if (result.affectedRows === 0) {
      return res.status(403).json({ success: false, message: 'Project not found or you are not the owner' });
    }

    res.json({ success: true, message: 'Project closed successfully' });
  } catch (error) {
    console.error('Error closing project:', error);
    res.status(500).json({ success: false, message: 'Server error closing project' });
  }
});

// GET /:id/team - Faculty only. Get accepted students for a project.
router.get('/:id/team', isAuthenticated, authorize('faculty'), async (req, res) => {
  try {
    // Check ownership
    const [projects] = await pool.query(
      'SELECT id FROM projects WHERE id = ? AND faculty_id = ?',
      [req.params.id, req.session.user.id]
    );

    if (projects.length === 0) {
      return res.status(403).json({ success: false, message: 'Project not found or you are not the owner' });
    }

    const [team] = await pool.query(
      `SELECT u.id, u.name, u.email, sp.department, sp.year, sp.skills, a.applied_at
       FROM applications a
       JOIN users u ON a.student_id = u.id
       LEFT JOIN student_profiles sp ON u.id = sp.user_id
       WHERE a.project_id = ? AND a.status = 'accepted'`,
      [req.params.id]
    );

    res.json({ success: true, team });
  } catch (error) {
    console.error('Error fetching team:', error);
    res.status(500).json({ success: false, message: 'Server error fetching team' });
  }
});

module.exports = router;
