/**
 * RPCMS - Database Seed Script
 * 
 * Seeds the database with:
 * - 1 Admin user
 * - 2 Faculty users with profiles
 * - 3 Student users with profiles
 * - 8 Research projects (posted by faculty)
 * - NO default applications (students must apply themselves)
 * - NO default milestones
 */

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

const SALT_ROUNDS = 10;

async function seed() {
  let connection;

  try {
    connection = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'rpcms_db',
      port: parseInt(process.env.DB_PORT, 10) || 3306,
    });

    console.log('🔗 Connected to database');
    console.log('🌱 Seeding data...\n');

    // ── Clear existing data (in reverse FK order) ──
    await connection.query('SET FOREIGN_KEY_CHECKS = 0');
    await connection.query('TRUNCATE TABLE notifications');
    await connection.query('TRUNCATE TABLE progress_reports');
    await connection.query('TRUNCATE TABLE milestones');
    await connection.query('TRUNCATE TABLE applications');
    await connection.query('TRUNCATE TABLE projects');
    await connection.query('TRUNCATE TABLE student_profiles');
    await connection.query('TRUNCATE TABLE faculty_profiles');
    await connection.query('TRUNCATE TABLE users');
    await connection.query('SET FOREIGN_KEY_CHECKS = 1');
    console.log('🗑️  Cleared existing data');

    // ── Hash passwords ──
    const adminHash = await bcrypt.hash('admin123', SALT_ROUNDS);
    const facultyHash = await bcrypt.hash('faculty123', SALT_ROUNDS);
    const studentHash = await bcrypt.hash('student123', SALT_ROUNDS);
    console.log('🔐 Passwords hashed');

    // ══════════════════════════════════════════════════
    // 1. USERS
    // ══════════════════════════════════════════════════

    // Admin
    const [adminResult] = await connection.query(
      'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)',
      ['System Admin', 'admin@college.edu', adminHash, 'admin']
    );
    console.log('✅ Admin user created (admin@college.edu / admin123)');

    // Faculty 1
    const [faculty1Result] = await connection.query(
      'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)',
      ['Dr. Sharma', 'faculty1@college.edu', facultyHash, 'faculty']
    );
    await connection.query(
      'INSERT INTO faculty_profiles (user_id, department, designation, research_interests) VALUES (?, ?, ?, ?)',
      [faculty1Result.insertId, 'Computer Science', 'Professor', 'Artificial Intelligence, Machine Learning, Deep Learning']
    );

    // Faculty 2
    const [faculty2Result] = await connection.query(
      'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)',
      ['Dr. Patel', 'faculty2@college.edu', facultyHash, 'faculty']
    );
    await connection.query(
      'INSERT INTO faculty_profiles (user_id, department, designation, research_interests) VALUES (?, ?, ?, ?)',
      [faculty2Result.insertId, 'Electronics & Communication', 'Associate Professor', 'IoT, Embedded Systems, Signal Processing']
    );

    console.log('✅ Faculty users created (faculty1@college.edu, faculty2@college.edu / faculty123)');

    // Student 1
    const [student1Result] = await connection.query(
      'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)',
      ['Rahul Kumar', 'student1@college.edu', studentHash, 'student']
    );
    await connection.query(
      'INSERT INTO student_profiles (user_id, department, year, skills, bio) VALUES (?, ?, ?, ?, ?)',
      [student1Result.insertId, 'Computer Science', 3, 'Python, Machine Learning, Data Analysis, TensorFlow', 'Third year CS student interested in AI research']
    );

    // Student 2
    const [student2Result] = await connection.query(
      'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)',
      ['Priya Singh', 'student2@college.edu', studentHash, 'student']
    );
    await connection.query(
      'INSERT INTO student_profiles (user_id, department, year, skills, bio) VALUES (?, ?, ?, ?, ?)',
      [student2Result.insertId, 'Computer Science', 2, 'Java, Web Development, React, Node.js', 'Passionate about full-stack web development']
    );

    // Student 3
    const [student3Result] = await connection.query(
      'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)',
      ['Amit Verma', 'student3@college.edu', studentHash, 'student']
    );
    await connection.query(
      'INSERT INTO student_profiles (user_id, department, year, skills, bio) VALUES (?, ?, ?, ?, ?)',
      [student3Result.insertId, 'Electronics & Communication', 3, 'C++, IoT, Arduino, Raspberry Pi, MQTT', 'Interested in embedded systems and IoT applications']
    );

    console.log('✅ Student users created (student1-3@college.edu / student123)');

    // ══════════════════════════════════════════════════
    // 2. PROJECTS (8 projects, posted by faculty)
    // ══════════════════════════════════════════════════

    const faculty1Id = faculty1Result.insertId;
    const faculty2Id = faculty2Result.insertId;

    const projects = [
      // Faculty 1 (CS) - 5 projects
      {
        faculty_id: faculty1Id,
        title: 'AI-Based Plagiarism Detection System',
        description: 'Develop an intelligent plagiarism detection tool that uses NLP and deep learning to identify text similarity, paraphrasing, and code plagiarism across multiple programming languages. The system will compare submissions against a database of academic papers and online sources.',
        required_skills: 'Python, NLP, Machine Learning, Deep Learning',
        max_team_size: 3,
        application_deadline: '2026-08-15',
        status: 'open'
      },
      {
        faculty_id: faculty1Id,
        title: 'Sentiment Analysis of Social Media Data',
        description: 'Build a real-time sentiment analysis pipeline using transformer models (BERT, RoBERTa) to analyze public opinion on trending topics from Twitter and Reddit. Includes data collection, preprocessing, model training, and a visualization dashboard.',
        required_skills: 'Python, NLP, BERT, Data Visualization',
        max_team_size: 4,
        application_deadline: '2026-08-30',
        status: 'open'
      },
      {
        faculty_id: faculty1Id,
        title: 'Medical Image Classification using CNNs',
        description: 'Design and train convolutional neural networks for automated classification of X-ray and MRI images to detect pathological conditions. The project involves building a custom dataset pipeline, training multiple architectures (ResNet, EfficientNet), and deploying the model as a web service.',
        required_skills: 'Python, TensorFlow, Computer Vision, CNN',
        max_team_size: 3,
        application_deadline: '2026-07-30',
        status: 'open'
      },
      {
        faculty_id: faculty1Id,
        title: 'Blockchain-based Certificate Verification System',
        description: 'Create a decentralized application using Ethereum smart contracts for issuing, storing, and verifying academic certificates. The system prevents forgery and allows employers to instantly verify credentials without contacting the institution.',
        required_skills: 'Solidity, Ethereum, React, Node.js',
        max_team_size: 4,
        application_deadline: '2026-09-10',
        status: 'open'
      },
      {
        faculty_id: faculty1Id,
        title: 'Recommendation System for E-Learning Platform',
        description: 'Develop a collaborative and content-based filtering recommendation engine for an e-learning platform. The system will suggest courses, study materials, and peer study groups based on student learning patterns, skills, and preferences.',
        required_skills: 'Python, Machine Learning, Collaborative Filtering, Flask',
        max_team_size: 3,
        application_deadline: '2026-08-20',
        status: 'open'
      },
      // Faculty 2 (ECE) - 3 projects
      {
        faculty_id: faculty2Id,
        title: 'IoT-Based Smart Campus Monitoring',
        description: 'Design and implement a network of IoT sensors across the campus to monitor environmental conditions including temperature, humidity, air quality, and noise levels. Data is collected via MQTT, stored in a time-series database, and visualized on a real-time dashboard.',
        required_skills: 'IoT, Arduino, Raspberry Pi, MQTT, Python',
        max_team_size: 4,
        application_deadline: '2026-08-25',
        status: 'open'
      },
      {
        faculty_id: faculty2Id,
        title: 'Autonomous Line-Following Robot with Obstacle Avoidance',
        description: 'Build an autonomous robot capable of following a predefined path using IR sensors while dynamically avoiding obstacles using ultrasonic sensors. The project covers mechanical design, circuit implementation, PID control algorithms, and real-time sensor fusion.',
        required_skills: 'Embedded C, Arduino, Robotics, Control Systems',
        max_team_size: 3,
        application_deadline: '2026-07-25',
        status: 'open'
      },
      {
        faculty_id: faculty2Id,
        title: 'FPGA-Based Real-Time Signal Processing System',
        description: 'Implement real-time digital signal processing algorithms on an FPGA board for audio processing applications. Includes FIR/IIR filter design, FFT implementation, noise cancellation, and audio effect generation using VHDL/Verilog.',
        required_skills: 'VHDL, Verilog, FPGA, Signal Processing, MATLAB',
        max_team_size: 2,
        application_deadline: '2026-09-01',
        status: 'open'
      }
    ];

    for (const project of projects) {
      await connection.query(
        'INSERT INTO projects (faculty_id, title, description, required_skills, max_team_size, application_deadline, status) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [project.faculty_id, project.title, project.description, project.required_skills, project.max_team_size, project.application_deadline, project.status]
      );
    }

    console.log(`✅ ${projects.length} research projects created`);

    // ══════════════════════════════════════════════════
    // NO default applications — students apply themselves
    // NO default milestones — faculty creates them
    // ══════════════════════════════════════════════════

    console.log('ℹ️  No default applications or milestones (students apply via the app)');

    console.log('\n🎉 Seeding complete!\n');
    console.log('════════════════════════════════════════════');
    console.log('  Demo Accounts:');
    console.log('════════════════════════════════════════════');
    console.log('  Admin:   admin@college.edu    / admin123');
    console.log('  Faculty: faculty1@college.edu / faculty123');
    console.log('  Faculty: faculty2@college.edu / faculty123');
    console.log('  Student: student1@college.edu / student123');
    console.log('  Student: student2@college.edu / student123');
    console.log('  Student: student3@college.edu / student123');
    console.log('════════════════════════════════════════════\n');

  } catch (error) {
    console.error('❌ Seeding failed:', error.message);
    console.error(error);
    process.exit(1);
  } finally {
    if (connection) {
      await connection.end();
      console.log('🔒 Database connection closed');
    }
  }
}

seed();
