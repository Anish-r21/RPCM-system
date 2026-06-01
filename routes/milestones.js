const express = require('express');
const router = express.Router();
const multer = require('multer');
const { pool } = require('../config/db');
const { isAuthenticated, authorize } = require('../middleware/auth');

// Multer configuration for report attachments
const upload = multer({
  dest: 'uploads/',
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF, DOC, and DOCX files are allowed'), false);
    }
  }
});

// POST / - Faculty only. Create a milestone.
router.post('/', isAuthenticated, authorize('faculty'), async (req, res) => {
  try {
    const { project_id, title, description, due_date } = req.body;

    if (!project_id || !title) {
      return res.status(400).json({ success: false, message: 'Project ID and title are required' });
    }

    // Check ownership
    const [projects] = await pool.query(
      'SELECT id FROM projects WHERE id = ? AND faculty_id = ?',
      [project_id, req.session.user.id]
    );

    if (projects.length === 0) {
      return res.status(403).json({ success: false, message: 'Project not found or you are not the owner' });
    }

    const [result] = await pool.query(
      'INSERT INTO milestones (project_id, title, description, due_date) VALUES (?, ?, ?, ?)',
      [project_id, title, description || null, due_date || null]
    );

    res.status(201).json({
      success: true,
      message: 'Milestone created successfully',
      milestoneId: result.insertId
    });
  } catch (error) {
    console.error('Error creating milestone:', error);
    res.status(500).json({ success: false, message: 'Server error creating milestone' });
  }
});

// GET /project/:projectId - Authenticated. Get all milestones for a project with report counts.
router.get('/project/:projectId', isAuthenticated, async (req, res) => {
  try {
    const [milestones] = await pool.query(
      `SELECT m.*,
              (SELECT COUNT(*) FROM progress_reports pr WHERE pr.milestone_id = m.id) AS reports_count
       FROM milestones m
       WHERE m.project_id = ?
       ORDER BY m.due_date ASC`,
      [req.params.projectId]
    );

    res.json({ success: true, milestones });
  } catch (error) {
    console.error('Error fetching milestones:', error);
    res.status(500).json({ success: false, message: 'Server error fetching milestones' });
  }
});

// PUT /:id - Faculty only. Must own the project. Update milestone.
router.put('/:id', isAuthenticated, authorize('faculty'), async (req, res) => {
  try {
    // Get milestone and check project ownership
    const [milestones] = await pool.query(
      `SELECT m.*, p.faculty_id
       FROM milestones m
       JOIN projects p ON m.project_id = p.id
       WHERE m.id = ?`,
      [req.params.id]
    );

    if (milestones.length === 0) {
      return res.status(404).json({ success: false, message: 'Milestone not found' });
    }

    if (milestones[0].faculty_id !== req.session.user.id) {
      return res.status(403).json({ success: false, message: 'You are not the owner of this project' });
    }

    const { title, description, due_date } = req.body;

    await pool.query(
      `UPDATE milestones SET title = COALESCE(?, title), description = COALESCE(?, description),
       due_date = COALESCE(?, due_date) WHERE id = ?`,
      [title, description, due_date, req.params.id]
    );

    res.json({ success: true, message: 'Milestone updated successfully' });
  } catch (error) {
    console.error('Error updating milestone:', error);
    res.status(500).json({ success: false, message: 'Server error updating milestone' });
  }
});

// PATCH /:id/status - Faculty only. Update milestone status.
router.patch('/:id/status', isAuthenticated, authorize('faculty'), async (req, res) => {
  try {
    const { status } = req.body;

    if (!status) {
      return res.status(400).json({ success: false, message: 'Status is required' });
    }

    // Get milestone and check project ownership
    const [milestones] = await pool.query(
      `SELECT m.*, p.faculty_id
       FROM milestones m
       JOIN projects p ON m.project_id = p.id
       WHERE m.id = ?`,
      [req.params.id]
    );

    if (milestones.length === 0) {
      return res.status(404).json({ success: false, message: 'Milestone not found' });
    }

    if (milestones[0].faculty_id !== req.session.user.id) {
      return res.status(403).json({ success: false, message: 'You are not the owner of this project' });
    }

    await pool.query('UPDATE milestones SET status = ? WHERE id = ?', [status, req.params.id]);

    res.json({ success: true, message: 'Milestone status updated successfully' });
  } catch (error) {
    console.error('Error updating milestone status:', error);
    res.status(500).json({ success: false, message: 'Server error updating milestone status' });
  }
});

// POST /:id/report - Student only. Submit a progress report.
router.post('/:id/report', isAuthenticated, authorize('student'), upload.single('attachment'), async (req, res) => {
  try {
    const milestoneId = req.params.id;
    const studentId = req.session.user.id;
    const { report_text } = req.body;

    if (!report_text) {
      return res.status(400).json({ success: false, message: 'Report text is required' });
    }

    // Get milestone and project info
    const [milestones] = await pool.query(
      `SELECT m.*, p.id AS project_id
       FROM milestones m
       JOIN projects p ON m.project_id = p.id
       WHERE m.id = ?`,
      [milestoneId]
    );

    if (milestones.length === 0) {
      return res.status(404).json({ success: false, message: 'Milestone not found' });
    }

    const projectId = milestones[0].project_id;

    // Check student is an accepted team member
    const [membership] = await pool.query(
      "SELECT id FROM applications WHERE project_id = ? AND student_id = ? AND status = 'accepted'",
      [projectId, studentId]
    );

    if (membership.length === 0) {
      return res.status(403).json({ success: false, message: 'You are not an accepted team member of this project' });
    }

    const attachmentPath = req.file ? req.file.path : null;

    const [result] = await pool.query(
      'INSERT INTO progress_reports (milestone_id, student_id, report_text, attachment_path) VALUES (?, ?, ?, ?)',
      [milestoneId, studentId, report_text, attachmentPath]
    );

    res.status(201).json({
      success: true,
      message: 'Progress report submitted successfully',
      reportId: result.insertId
    });
  } catch (error) {
    console.error('Error submitting progress report:', error);
    res.status(500).json({ success: false, message: 'Server error submitting progress report' });
  }
});

// GET /:id/reports - Faculty only. Get all reports for a milestone.
router.get('/:id/reports', isAuthenticated, authorize('faculty'), async (req, res) => {
  try {
    // Get milestone and check ownership
    const [milestones] = await pool.query(
      `SELECT m.*, p.faculty_id
       FROM milestones m
       JOIN projects p ON m.project_id = p.id
       WHERE m.id = ?`,
      [req.params.id]
    );

    if (milestones.length === 0) {
      return res.status(404).json({ success: false, message: 'Milestone not found' });
    }

    if (milestones[0].faculty_id !== req.session.user.id) {
      return res.status(403).json({ success: false, message: 'You are not the owner of this project' });
    }

    const [reports] = await pool.query(
      `SELECT pr.*, u.name AS student_name, u.email AS student_email
       FROM progress_reports pr
       JOIN users u ON pr.student_id = u.id
       WHERE pr.milestone_id = ?
       ORDER BY pr.submitted_at DESC`,
      [req.params.id]
    );

    res.json({ success: true, reports });
  } catch (error) {
    console.error('Error fetching reports:', error);
    res.status(500).json({ success: false, message: 'Server error fetching reports' });
  }
});

// PATCH /report/:reportId/feedback - Faculty only. Add feedback to a report.
router.patch('/report/:reportId/feedback', isAuthenticated, authorize('faculty'), async (req, res) => {
  try {
    const { faculty_feedback } = req.body;

    if (!faculty_feedback) {
      return res.status(400).json({ success: false, message: 'Feedback text is required' });
    }

    // Get report and verify faculty owns the project
    const [reports] = await pool.query(
      `SELECT pr.*, m.project_id, p.faculty_id
       FROM progress_reports pr
       JOIN milestones m ON pr.milestone_id = m.id
       JOIN projects p ON m.project_id = p.id
       WHERE pr.id = ?`,
      [req.params.reportId]
    );

    if (reports.length === 0) {
      return res.status(404).json({ success: false, message: 'Report not found' });
    }

    if (reports[0].faculty_id !== req.session.user.id) {
      return res.status(403).json({ success: false, message: 'You are not the owner of this project' });
    }

    await pool.query(
      'UPDATE progress_reports SET faculty_feedback = ?, feedback_at = NOW() WHERE id = ?',
      [faculty_feedback, req.params.reportId]
    );

    res.json({ success: true, message: 'Feedback submitted successfully' });
  } catch (error) {
    console.error('Error submitting feedback:', error);
    res.status(500).json({ success: false, message: 'Server error submitting feedback' });
  }
});

module.exports = router;
