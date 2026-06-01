const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const crypto = require('crypto');
const fs = require('fs');
const { sanitizeString, toInteger } = require('../utils/validation');
const { pool } = require('../config/db');
const { isAuthenticated, authorize } = require('../middleware/auth');

// Ensure uploads directory exists
const uploadsDir = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

// Multer configuration for resume uploads with safe filenames
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadsDir);
  },
  filename: function (req, file, cb) {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeName = `${Date.now()}-${crypto.randomUUID()}${ext}`;
    cb(null, safeName);
  }
});

const upload = multer({
  storage,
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

// POST / - Student only. Apply to a project.
router.post('/', isAuthenticated, authorize('student'), upload.single('resume'), async (req, res) => {
  try {
    let { project_id, sop } = req.body;
    const studentId = req.session.user.id;

    project_id = toInteger(project_id);
    sop = sanitizeString(sop, 2000);

    if (!project_id || !sop) {
      return res.status(400).json({ success: false, message: 'Project ID and SOP are required' });
    }

    // Check project is open
    const [projects] = await pool.query(
      'SELECT * FROM projects WHERE id = ? AND status = ?',
      [project_id, 'open']
    );

    if (projects.length === 0) {
      return res.status(400).json({ success: false, message: 'Project not found or not open for applications' });
    }

    const project = projects[0];

    // Check deadline hasn't passed
    if (project.application_deadline && new Date(project.application_deadline) < new Date()) {
      return res.status(400).json({ success: false, message: 'Application deadline has passed' });
    }

    // Check if student already applied
    const [existingApp] = await pool.query(
      'SELECT id FROM applications WHERE project_id = ? AND student_id = ?',
      [project_id, studentId]
    );

    if (existingApp.length > 0) {
      return res.status(409).json({ success: false, message: 'You have already applied to this project' });
    }

    // Check max 5 applications total
    const [appCount] = await pool.query(
      'SELECT COUNT(*) AS count FROM applications WHERE student_id = ?',
      [studentId]
    );

    if (appCount[0].count >= 5) {
      return res.status(400).json({ success: false, message: 'You have reached the maximum of 5 applications' });
    }

    // Get resume path if uploaded
    const resumePath = req.file ? path.relative(process.cwd(), req.file.path) : null;

    // Insert application
    const [result] = await pool.query(
      'INSERT INTO applications (project_id, student_id, sop, resume_path) VALUES (?, ?, ?, ?)',
      [project_id, studentId, sop, resumePath]
    );

    res.status(201).json({
      success: true,
      message: 'Application submitted successfully',
      applicationId: result.insertId
    });
  } catch (error) {
    console.error('Error submitting application:', error);
    res.status(500).json({ success: false, message: 'Server error submitting application' });
  }
});

// GET /my - Student only. Get all applications by this student.
router.get('/my', isAuthenticated, authorize('student'), async (req, res) => {
  try {
    const [applications] = await pool.query(
      `SELECT a.*, p.title AS project_title, p.description AS project_description,
              p.status AS project_status, u.name AS faculty_name
       FROM applications a
       JOIN projects p ON a.project_id = p.id
       JOIN users u ON p.faculty_id = u.id
       WHERE a.student_id = ?
       ORDER BY a.applied_at DESC`,
      [req.session.user.id]
    );

    res.json({ success: true, applications });
  } catch (error) {
    console.error('Error fetching applications:', error);
    res.status(500).json({ success: false, message: 'Server error fetching your applications' });
  }
});

// GET /project/:projectId - Faculty only. Must own the project.
router.get('/project/:projectId', isAuthenticated, authorize('faculty'), async (req, res) => {
  try {
    // Verify ownership
    const [projects] = await pool.query(
      'SELECT id FROM projects WHERE id = ? AND faculty_id = ?',
      [req.params.projectId, req.session.user.id]
    );

    if (projects.length === 0) {
      return res.status(403).json({ success: false, message: 'Project not found or you are not the owner' });
    }

    const [applications] = await pool.query(
      `SELECT a.*, u.name AS student_name, u.email AS student_email,
              sp.department, sp.year, sp.skills AS student_skills, sp.bio AS student_bio
       FROM applications a
       JOIN users u ON a.student_id = u.id
       LEFT JOIN student_profiles sp ON u.id = sp.user_id
       WHERE a.project_id = ?
       ORDER BY a.applied_at DESC`,
      [req.params.projectId]
    );

    res.json({ success: true, applications });
  } catch (error) {
    console.error('Error fetching project applications:', error);
    res.status(500).json({ success: false, message: 'Server error fetching applications' });
  }
});

// PATCH /:id/status - Faculty only. Update application status.
router.patch('/:id/status', isAuthenticated, authorize('faculty'), async (req, res) => {
  try {
    const { status } = req.body;

    if (!['shortlisted', 'accepted', 'rejected'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Status must be shortlisted, accepted, or rejected' });
    }

    // Get application and verify faculty owns the project
    const [applications] = await pool.query(
      `SELECT a.*, p.faculty_id, p.max_team_size
       FROM applications a
       JOIN projects p ON a.project_id = p.id
       WHERE a.id = ?`,
      [req.params.id]
    );

    if (applications.length === 0) {
      return res.status(404).json({ success: false, message: 'Application not found' });
    }

    const application = applications[0];

    if (application.faculty_id !== req.session.user.id) {
      return res.status(403).json({ success: false, message: 'You are not the owner of this project' });
    }

    // If accepting, check max_team_size
    if (status === 'accepted') {
      const [acceptedCount] = await pool.query(
        "SELECT COUNT(*) AS count FROM applications WHERE project_id = ? AND status = 'accepted'",
        [application.project_id]
      );

      if (acceptedCount[0].count >= application.max_team_size) {
        return res.status(400).json({ success: false, message: 'Maximum team size reached' });
      }
    }

    await pool.query('UPDATE applications SET status = ? WHERE id = ?', [status, req.params.id]);

    res.json({ success: true, message: `Application ${status} successfully` });
  } catch (error) {
    console.error('Error updating application status:', error);
    res.status(500).json({ success: false, message: 'Server error updating application status' });
  }
});

// GET /:id - Authenticated. Get single application.
router.get('/:id', isAuthenticated, async (req, res) => {
  try {
    const [applications] = await pool.query(
      `SELECT a.*, p.title AS project_title, p.faculty_id,
              u.name AS student_name
       FROM applications a
       JOIN projects p ON a.project_id = p.id
       JOIN users u ON a.student_id = u.id
       WHERE a.id = ?`,
      [req.params.id]
    );

    if (applications.length === 0) {
      return res.status(404).json({ success: false, message: 'Application not found' });
    }

    const application = applications[0];
    const userId = req.session.user.id;
    const userRole = req.session.user.role;

    // Students can only see their own applications
    if (userRole === 'student' && application.student_id !== userId) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    // Faculty can see applications for their projects
    if (userRole === 'faculty' && application.faculty_id !== userId) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    res.json({ success: true, application });
  } catch (error) {
    console.error('Error fetching application:', error);
    res.status(500).json({ success: false, message: 'Server error fetching application' });
  }
});

module.exports = router;
