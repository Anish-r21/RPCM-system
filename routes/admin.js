const express = require('express');
const router = express.Router();
const { pool } = require('../config/db');
const { isAuthenticated, authorize } = require('../middleware/auth');

// All admin routes require authentication and admin role
router.use(isAuthenticated, authorize('admin'));

// GET /stats - Dashboard statistics
router.get('/stats', async (req, res) => {
  try {
    // Total users by role
    const [usersByRole] = await pool.query(
      `SELECT role, COUNT(*) AS count FROM users GROUP BY role`
    );

    // Total projects by status
    const [projectsByStatus] = await pool.query(
      `SELECT status, COUNT(*) AS count FROM projects GROUP BY status`
    );

    // Total applications by status
    const [applicationsByStatus] = await pool.query(
      `SELECT status, COUNT(*) AS count FROM applications GROUP BY status`
    );

    // Recent 5 projects
    const [recentProjects] = await pool.query(
      `SELECT p.*, u.name AS faculty_name
       FROM projects p
       JOIN users u ON p.faculty_id = u.id
       ORDER BY p.created_at DESC
       LIMIT 5`
    );

    // Department stats (projects per department)
    const [departmentStats] = await pool.query(
      `SELECT fp.department, COUNT(p.id) AS project_count
       FROM faculty_profiles fp
       LEFT JOIN projects p ON fp.user_id = p.faculty_id
       WHERE fp.department IS NOT NULL
       GROUP BY fp.department
       ORDER BY project_count DESC`
    );

    res.json({
      success: true,
      stats: {
        totalUsers: usersByRole,
        totalProjects: projectsByStatus,
        totalApplications: applicationsByStatus,
        recentProjects,
        departmentStats
      }
    });
  } catch (error) {
    console.error('Error fetching admin stats:', error);
    res.status(500).json({ success: false, message: 'Server error fetching statistics' });
  }
});

// GET /users - Get all users with profile info. Supports ?role= and ?search= filters.
router.get('/users', async (req, res) => {
  try {
    const { role, search } = req.query;

    let query = `
      SELECT u.id, u.name, u.email, u.role, u.is_active, u.created_at,
             fp.department AS faculty_department, fp.designation, fp.research_interests,
             sp.department AS student_department, sp.year, sp.skills
      FROM users u
      LEFT JOIN faculty_profiles fp ON u.id = fp.user_id
      LEFT JOIN student_profiles sp ON u.id = sp.user_id
      WHERE 1 = 1
    `;
    const params = [];

    if (role) {
      query += ' AND u.role = ?';
      params.push(role);
    }

    if (search) {
      query += ' AND (u.name LIKE ? OR u.email LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }

    query += ' ORDER BY u.created_at DESC';

    const [users] = await pool.query(query, params);

    res.json({ success: true, users });
  } catch (error) {
    console.error('Error fetching users:', error);
    res.status(500).json({ success: false, message: 'Server error fetching users' });
  }
});

// PATCH /users/:id - Update user's is_active status.
router.patch('/users/:id', async (req, res) => {
  try {
    const { is_active } = req.body;

    if (is_active === undefined || is_active === null) {
      return res.status(400).json({ success: false, message: 'is_active field is required' });
    }

    const [result] = await pool.query(
      'UPDATE users SET is_active = ? WHERE id = ?',
      [is_active, req.params.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    res.json({
      success: true,
      message: `User ${is_active ? 'activated' : 'deactivated'} successfully`
    });
  } catch (error) {
    console.error('Error updating user status:', error);
    res.status(500).json({ success: false, message: 'Server error updating user status' });
  }
});

// DELETE /users/:id - Delete user. Cannot delete self.
router.delete('/users/:id', async (req, res) => {
  try {
    const targetId = parseInt(req.params.id);

    // Cannot delete self
    if (targetId === req.session.user.id) {
      return res.status(400).json({ success: false, message: 'Cannot delete your own account' });
    }

    // Check user exists
    const [users] = await pool.query('SELECT id, role FROM users WHERE id = ?', [targetId]);
    if (users.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Delete user (cascading deletes should handle related records if set up in DB)
    await pool.query('DELETE FROM users WHERE id = ?', [targetId]);

    res.json({ success: true, message: 'User deleted successfully' });
  } catch (error) {
    console.error('Error deleting user:', error);
    res.status(500).json({ success: false, message: 'Server error deleting user' });
  }
});

// GET /projects - Get all projects regardless of status, with faculty info.
router.get('/projects', async (req, res) => {
  try {
    const [projects] = await pool.query(
      `SELECT p.*, u.name AS faculty_name, u.email AS faculty_email,
              fp.department
       FROM projects p
       JOIN users u ON p.faculty_id = u.id
       LEFT JOIN faculty_profiles fp ON u.id = fp.user_id
       ORDER BY p.created_at DESC`
    );

    res.json({ success: true, projects });
  } catch (error) {
    console.error('Error fetching all projects:', error);
    res.status(500).json({ success: false, message: 'Server error fetching projects' });
  }
});

module.exports = router;
