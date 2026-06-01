-- ============================================================
-- RPCMS (Research Project Collaboration & Management System)
-- Database Schema
-- ============================================================

CREATE DATABASE IF NOT EXISTS rpcms_db;
USE rpcms_db;

-- ============================================================
-- 1. users
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    name        VARCHAR(100)  NOT NULL,
    email       VARCHAR(100)  NOT NULL UNIQUE,
    password    VARCHAR(255)  NOT NULL,                          -- bcrypt hash
    role        ENUM('admin','faculty','student') NOT NULL,
    is_active   BOOLEAN       DEFAULT TRUE,
    created_at  TIMESTAMP     DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP     DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    INDEX idx_users_role     (role),
    INDEX idx_users_email    (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 2. faculty_profiles
-- ============================================================
CREATE TABLE IF NOT EXISTS faculty_profiles (
    id                  INT AUTO_INCREMENT PRIMARY KEY,
    user_id             INT          UNIQUE,
    department          VARCHAR(100),
    designation         VARCHAR(100),
    research_interests  TEXT,
    created_at          TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_faculty_user
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 3. student_profiles
-- ============================================================
CREATE TABLE IF NOT EXISTS student_profiles (
    id           INT AUTO_INCREMENT PRIMARY KEY,
    user_id      INT          UNIQUE,
    department   VARCHAR(100),
    year         INT          CHECK (year BETWEEN 1 AND 4),
    skills       TEXT,                                            -- comma-separated
    bio          TEXT,
    resume_path  VARCHAR(255),
    created_at   TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_student_user
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 4. projects
-- ============================================================
CREATE TABLE IF NOT EXISTS projects (
    id                    INT AUTO_INCREMENT PRIMARY KEY,
    faculty_id            INT,
    title                 VARCHAR(200)  NOT NULL,
    description           TEXT          NOT NULL,
    required_skills       TEXT,                                   -- comma-separated
    max_team_size         INT           DEFAULT 5,
    application_deadline  DATE          NOT NULL,
    status                ENUM('open','closed','in_progress','completed') DEFAULT 'open',
    created_at            TIMESTAMP     DEFAULT CURRENT_TIMESTAMP,
    updated_at            TIMESTAMP     DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    INDEX idx_projects_status    (status),
    INDEX idx_projects_faculty   (faculty_id),
    INDEX idx_projects_deadline  (application_deadline),

    CONSTRAINT fk_project_faculty
        FOREIGN KEY (faculty_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 5. applications
-- ============================================================
CREATE TABLE IF NOT EXISTS applications (
    id           INT AUTO_INCREMENT PRIMARY KEY,
    project_id   INT,
    student_id   INT,
    sop          TEXT,                                            -- statement of purpose
    resume_path  VARCHAR(255),
    status       ENUM('pending','shortlisted','accepted','rejected') DEFAULT 'pending',
    applied_at   TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    updated_at   TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    UNIQUE KEY unique_application (project_id, student_id),      -- prevent duplicate applications

    INDEX idx_applications_status  (status),
    INDEX idx_applications_student (student_id),

    CONSTRAINT fk_application_project
        FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
    CONSTRAINT fk_application_student
        FOREIGN KEY (student_id) REFERENCES users(id)    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 6. milestones
-- ============================================================
CREATE TABLE IF NOT EXISTS milestones (
    id           INT AUTO_INCREMENT PRIMARY KEY,
    project_id   INT,
    title        VARCHAR(200) NOT NULL,
    description  TEXT,
    due_date     DATE,
    status       ENUM('pending','in_progress','completed') DEFAULT 'pending',
    created_at   TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,

    INDEX idx_milestones_project (project_id),
    INDEX idx_milestones_status  (status),

    CONSTRAINT fk_milestone_project
        FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 7. progress_reports
-- ============================================================
CREATE TABLE IF NOT EXISTS progress_reports (
    id                INT AUTO_INCREMENT PRIMARY KEY,
    milestone_id      INT,
    student_id        INT,
    report_text       TEXT         NOT NULL,
    attachment_path   VARCHAR(255),
    faculty_feedback  TEXT,
    submitted_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    feedback_at       TIMESTAMP    NULL,

    INDEX idx_reports_milestone (milestone_id),
    INDEX idx_reports_student   (student_id),

    CONSTRAINT fk_report_milestone
        FOREIGN KEY (milestone_id) REFERENCES milestones(id) ON DELETE CASCADE,
    CONSTRAINT fk_report_student
        FOREIGN KEY (student_id)   REFERENCES users(id)      ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 8. notifications
-- ============================================================
CREATE TABLE IF NOT EXISTS notifications (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    user_id     INT,
    message     TEXT NOT NULL,
    type        ENUM('info','success','warning') DEFAULT 'info',
    is_read     BOOLEAN   DEFAULT FALSE,
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    INDEX idx_notifications_user   (user_id),
    INDEX idx_notifications_unread (user_id, is_read),

    CONSTRAINT fk_notification_user
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
