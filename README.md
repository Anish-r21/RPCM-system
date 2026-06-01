# RPCMS — Research Project Collaboration & Management System

A full-stack web application for managing research project postings, student applications, selection workflows, and project tracking within a single college.

## 🏗️ Technology Stack

| Layer | Technology |
|-------|-----------|
| Frontend | HTML5, Vanilla CSS, Vanilla JavaScript |
| Backend | Node.js + Express.js |
| Database | MySQL 8.0+ |
| Auth | bcrypt + express-session |
| File Uploads | multer |

---

## 🚀 Local Setup Instructions

### Prerequisites

1. **Node.js** (v18 or higher) — [Download here](https://nodejs.org/)
2. **MySQL** (v8.0 or higher) — [Download here](https://dev.mysql.com/downloads/mysql/)

### Step 1: Install Node.js

1. Go to https://nodejs.org/
2. Download the **LTS** version (recommended)
3. Run the installer — **make sure to check "Add to PATH"**
4. Restart your terminal/PowerShell after installation
5. Verify installation:
   ```bash
   node --version    # Should show v18.x or higher
   npm --version     # Should show 9.x or higher
   ```

### Step 2: Install MySQL

#### Option A: MySQL Installer (Recommended for Windows)
1. Go to https://dev.mysql.com/downloads/installer/
2. Download "MySQL Installer for Windows"
3. Run the installer and select **"MySQL Server"** (at minimum)
4. During setup:
   - Set the root password (remember this — you'll need it for `.env`)
   - Leave the port as default **3306**
   - Select "Start MySQL Server at System Startup" for convenience
5. Verify MySQL is running:
   ```bash
   mysql -u root -p
   ```

#### Option B: XAMPP (Alternative — includes MySQL/MariaDB)
1. Download XAMPP from https://www.apachefriends.org/
2. Install and open the XAMPP Control Panel
3. Start **MySQL** from the control panel
4. MySQL will be available on port **3306** with user `root` and **empty password**
5. If using XAMPP, update `.env`:
   ```
   DB_PASSWORD=
   ```

### Step 3: Create the Database

Open a terminal and run:

```bash
mysql -u root -p < database/schema.sql
```

Or open MySQL Workbench / phpMyAdmin and execute the contents of `database/schema.sql`.

This creates:
- Database: `rpcms_db`
- 8 tables: users, faculty_profiles, student_profiles, projects, applications, milestones, progress_reports, notifications

### Step 4: Configure Environment

Edit the `.env` file in the project root:

```env
# Database Configuration
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_mysql_password_here    # ← Change this!
DB_NAME=rpcms_db
DB_PORT=3306

# Session Configuration
SESSION_SECRET=rpcms_secret_key_2024

# Server Configuration
PORT=3000
```

> **Important:** Set `DB_PASSWORD` to match your MySQL root password.
> If using XAMPP with no password, leave it empty: `DB_PASSWORD=`

### Step 5: Install Dependencies

```bash
cd "d:\college\SEM 4\SE LAB\RPCM-system2"
npm install
```

### Step 6: Seed Sample Data

```bash
node database/seed.js
```

This creates demo accounts and sample data:

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@college.edu | admin123 |
| Faculty | faculty1@college.edu | faculty123 |
| Faculty | faculty2@college.edu | faculty123 |
| Student | student1@college.edu | student123 |
| Student | student2@college.edu | student123 |
| Student | student3@college.edu | student123 |

### Step 7: Start the Server

```bash
npm run dev
```

Or for production mode:
```bash
npm start
```

### Step 8: Open in Browser

Visit: **http://localhost:3000**

---

## 📁 Project Structure

```
RPCM-system2/
├── server.js                  # Express entry point
├── package.json               # Dependencies & scripts
├── .env                       # Database & app config
├── .env.example               # Config template
├── config/
│   └── db.js                  # MySQL connection pool
├── database/
│   ├── schema.sql             # Full database DDL
│   └── seed.js                # Sample data seeder
├── middleware/
│   └── auth.js                # Auth & RBAC middleware
├── routes/
│   ├── auth.js                # Registration, login, password reset
│   ├── projects.js            # Project CRUD, search, filters
│   ├── applications.js        # Apply, review, shortlist/reject
│   ├── milestones.js          # Milestones, reports, feedback
│   └── admin.js               # User management, analytics
├── uploads/                   # Uploaded files (SOP, resume)
└── public/
    ├── index.html             # Login page
    ├── register.html          # Registration page
    ├── student/
    │   └── dashboard.html     # Student dashboard
    ├── faculty/
    │   └── dashboard.html     # Faculty dashboard
    ├── admin/
    │   └── dashboard.html     # Admin dashboard
    ├── css/
    │   └── style.css          # Design system (dark theme + glassmorphism)
    └── js/
        ├── api.js             # API client & utilities
        ├── auth.js            # Login/register logic
        ├── student.js         # Student dashboard logic
        ├── faculty.js         # Faculty dashboard logic
        └── admin.js           # Admin dashboard logic
```

---

## 👥 User Roles

### Admin
- View system analytics and statistics
- Manage all user accounts (activate/deactivate/delete)
- View all projects across the system

### Faculty
- Create and manage research projects
- Define required skills and deadlines
- Review student applications (shortlist/accept/reject)
- Create milestones and track progress
- Provide feedback on student reports

### Student
- Browse and search active research projects
- Apply to projects with SOP and resume
- Track application status
- Submit progress reports on milestones
- View faculty feedback

---

## 🔧 Troubleshooting

### "Cannot connect to database"
- Ensure MySQL is running (`services.msc` → MySQL80)
- Check your `.env` file has the correct password
- Make sure you ran `database/schema.sql` first

### "Port 3000 already in use"
- Change `PORT=3001` in `.env`
- Or kill the process: `npx kill-port 3000`

### "bcrypt installation fails"
- Make sure you have Python and C++ build tools:
  ```bash
  npm install --global windows-build-tools
  ```
- Or try: `npm install bcryptjs` and update `require('bcrypt')` to `require('bcryptjs')` in the route files

---

## 📋 SRS Requirements Traceability

| REQ | Description | Status |
|-----|-------------|--------|
| REQ-1 | Register with email | ✅ |
| REQ-2 | Secure login | ✅ |
| REQ-3 | Role assignment (Admin/Faculty/Student) | ✅ |
| REQ-4 | Password reset | ✅ |
| REQ-5 | Faculty creates projects | ✅ |
| REQ-6 | Define required skills | ✅ |
| REQ-7 | Set application deadlines | ✅ |
| REQ-8 | Edit/close projects | ✅ |
| REQ-9 | Students view active projects | ✅ |
| REQ-10 | Students apply to projects | ✅ |
| REQ-11 | Upload SOP and resume | ✅ |
| REQ-12 | Faculty reviews applications | ✅ |
| REQ-13 | Shortlist/reject applicants | ✅ |
| REQ-14 | Students view application status | ✅ |
| REQ-15 | Faculty creates milestones | ✅ |
| REQ-16 | Students submit progress reports | ✅ |
| REQ-17 | Faculty provides feedback | ✅ |
| REQ-18 | Admin views active projects | ✅ |
| REQ-19 | Admin views participation stats | ✅ |
| REQ-20 | Admin manages user accounts | ✅ |
