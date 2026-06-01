/**
 * ============================================================
 * RPCMS - Student Dashboard
 * ============================================================
 * Tabs: Explore Projects | My Applications | My Projects | Progress
 */

let currentUser = null;
let allProjects = [];
let myApplications = [];

document.addEventListener('DOMContentLoaded', async () => {
  // ── Auth Guard ──
  currentUser = await checkAuth();
  if (!currentUser || currentUser.role !== 'student') {
    showToast('Access denied. Students only.', 'error');
    window.location.href = '/index.html';
    return;
  }

  // ── Set student name in navbar ──
  const nameEl = document.querySelector('#userName, .user-name, #studentName');
  if (nameEl) nameEl.textContent = currentUser.name || 'Student';

  // ── Logout handler ──
  const logoutBtn = document.querySelector('#logoutBtn, .logout-btn');
  if (logoutBtn) logoutBtn.addEventListener('click', (e) => { e.preventDefault(); logout(); });

  // ── Tab Management ──
  initTabs();

  // ── Initial data load ──
  await loadProjects();
});

// ────────────────────────────────────────────────────────────
// Tab Management
// ────────────────────────────────────────────────────────────

function initTabs() {
  const tabButtons = document.querySelectorAll('.tab-btn, [data-tab]');
  const tabContents = document.querySelectorAll('.tab-content, [data-tab-content]');

  tabButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const tabId = btn.dataset.tab;

      // Update active button
      tabButtons.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');

      // Show/hide content sections
      tabContents.forEach((content) => {
        const contentId = content.dataset.tabContent || content.id;
        content.style.display = contentId === tabId ? 'block' : 'none';
      });

      // Load data for the selected tab
      onTabSwitch(tabId);
    });
  });
}

async function onTabSwitch(tabId) {
  switch (tabId) {
    case 'explore':
      await loadProjects();
      break;
    case 'applications':
      await loadMyApplications();
      break;
    case 'my-projects':
      await loadMyProjects();
      break;
    case 'progress':
      await loadProgress();
      break;
    case 'profile':
      await loadProfile();
      break;
  }
}

// ────────────────────────────────────────────────────────────
// Explore Projects Tab
// ────────────────────────────────────────────────────────────

/**
 * Load and render all open projects.
 */
async function loadProjects(searchQuery = '') {
  const container = document.getElementById('projectsGrid') || document.getElementById('explore');
  if (!container) return;

  showLoading(container);

  try {
    const endpoint = searchQuery ? `/projects?search=${encodeURIComponent(searchQuery)}` : '/projects';
    const data = await api.get(endpoint);
    allProjects = data.projects || data || [];

    renderProjects(container, allProjects);
  } catch (err) {
    container.innerHTML = `<p style="color:#ef4444;text-align:center;padding:24px;">Failed to load projects: ${escapeHtml(err.message)}</p>`;
    showToast('Failed to load projects.', 'error');
  }
}

function renderProjects(container, projects) {
  if (projects.length === 0) {
    container.innerHTML = `
      <div style="text-align:center; padding:48px; color:#94a3b8;">
        <p style="font-size:48px; margin-bottom:12px;">📭</p>
        <p style="font-size:16px;">No projects found.</p>
      </div>
    `;
    return;
  }

  // Include search bar at the top
  container.innerHTML = `
    <div style="margin-bottom:20px;">
      <input type="text" id="projectSearch" placeholder="Search projects..."
        style="
          width: 100%; padding: 12px 16px; border-radius: 10px;
          border: 1px solid rgba(255,255,255,0.1); background: rgba(255,255,255,0.05);
          color: #e2e8f0; font-size: 14px; outline: none;
          box-sizing: border-box;
        "
      />
    </div>
    <div class="projects-grid" style="
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
      gap: 20px;
    ">
      ${projects.map((p) => projectCard(p)).join('')}
    </div>
  `;

  // Search handler with debounce
  const searchInput = document.getElementById('projectSearch');
  if (searchInput) {
    searchInput.addEventListener('input', debounce((e) => {
      loadProjects(e.target.value.trim());
    }, 400));
  }

  // Card click & apply button handlers
  container.querySelectorAll('.project-card').forEach((card) => {
    card.addEventListener('click', () => {
      const projectId = card.dataset.projectId;
      const project = allProjects.find((p) => String(p._id || p.id) === String(projectId));
      if (project) showProjectDetailModal(project);
    });
  });
}

function projectCard(project) {
  const id = project._id || project.id;
  const skills = (project.required_skills || project.skills || []);
  const skillBadges = (Array.isArray(skills) ? skills : skills.split(','))
    .slice(0, 4)
    .map((s) => `<span style="
      padding: 3px 10px; border-radius: 12px; font-size: 11px;
      background: rgba(99,102,241,0.15); color: #818cf8;
      border: 1px solid rgba(99,102,241,0.25);
    ">${escapeHtml(s.trim())}</span>`)
    .join('');

  const description = (project.description || '').substring(0, 120);
  const facultyName = project.faculty?.name || project.faculty_name || 'Faculty';
  const facultyDept = project.faculty_department ? ` (${project.faculty_department})` : '';

  return `
    <div class="project-card" data-project-id="${id}" style="
      background: rgba(255,255,255,0.03);
      border: 1px solid rgba(255,255,255,0.08);
      border-radius: 14px; padding: 24px; cursor: pointer;
      transition: all 0.25s ease;
    " onmouseenter="this.style.borderColor='rgba(99,102,241,0.4)';this.style.transform='translateY(-2px)'"
       onmouseleave="this.style.borderColor='rgba(255,255,255,0.08)';this.style.transform='translateY(0)'">
      <h3 style="margin:0 0 8px; color:#e2e8f0; font-size:17px;">${escapeHtml(project.title)}</h3>
      <p style="color:#94a3b8; font-size:13px; margin:0 0 12px;">
        👨‍🏫 ${escapeHtml(facultyName)}${escapeHtml(facultyDept)} &nbsp;·&nbsp; 📅 ${formatDate(project.application_deadline || project.deadline)}
      </p>
      <div style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:12px;">${skillBadges}</div>
      <p style="color:#64748b; font-size:13px; margin:0 0 16px; line-height:1.5;">${escapeHtml(description)}${description.length >= 120 ? '...' : ''}</p>
      <button class="apply-btn" style="
        padding: 8px 20px; border: none; border-radius: 8px;
        background: linear-gradient(135deg, #6366f1, #8b5cf6);
        color: #fff; font-size: 13px; font-weight: 600;
        cursor: pointer; transition: opacity 0.2s;
      ">Apply</button>
    </div>
  `;
}

// ────────────────────────────────────────────────────────────
// Project Detail Modal
// ────────────────────────────────────────────────────────────

function showProjectDetailModal(project) {
  const existing = document.getElementById('projectDetailModal');
  if (existing) existing.remove();

  const id = project._id || project.id;
  const skills = project.required_skills || project.skills || [];
  const skillList = (Array.isArray(skills) ? skills : skills.split(',')).map((s) => s.trim());

  const modal = document.createElement('div');
  modal.id = 'projectDetailModal';
  modal.style.cssText = `
    position:fixed; inset:0; z-index:9999;
    display:flex; align-items:center; justify-content:center;
    background:rgba(0,0,0,0.7); backdrop-filter:blur(6px);
  `;

  modal.innerHTML = `
    <div style="
      background:#1e1e2e; border-radius:16px; padding:32px;
      width:90%; max-width:600px; max-height:85vh; overflow-y:auto;
      box-shadow:0 24px 48px rgba(0,0,0,0.5);
      border:1px solid rgba(255,255,255,0.08); position:relative;
    ">
      <button id="closeProjectModal" style="
        position:absolute; top:12px; right:16px;
        background:none; border:none; color:#888;
        font-size:24px; cursor:pointer;
      ">&times;</button>

      <h2 style="color:#e2e8f0; margin:0 0 8px; font-size:22px;">${escapeHtml(project.title)}</h2>
      <p style="color:#94a3b8; font-size:14px; margin:0 0 16px;">
        by ${escapeHtml(project.faculty?.name || project.faculty_name || 'Faculty')}${escapeHtml(project.faculty_department ? ` (${project.faculty_department})` : '')}
      </p>

      <div style="margin-bottom:16px;">
        <p style="color:#cbd5e1; font-size:14px; line-height:1.7;">${escapeHtml(project.description || '')}</p>
      </div>

      <div style="display:flex; flex-wrap:wrap; gap:8px; margin-bottom:16px;">
        ${skillList.map((s) => `<span style="padding:4px 12px;border-radius:12px;font-size:12px;background:rgba(99,102,241,0.15);color:#818cf8;">${escapeHtml(s)}</span>`).join('')}
      </div>

      <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-bottom:24px; color:#94a3b8; font-size:13px;">
        <div>📅 Deadline: <strong style="color:#e2e8f0;">${formatDate(project.application_deadline || project.deadline)}</strong></div>
        <div>👥 Team Size: <strong style="color:#e2e8f0;">${project.max_team_size || '—'}</strong></div>
        <div>📊 Status: ${statusBadge(project.status || 'open')}</div>
      </div>

      <hr style="border:none;border-top:1px solid rgba(255,255,255,0.08);margin-bottom:20px;">

      <h3 style="color:#e2e8f0; font-size:16px; margin:0 0 12px;">Apply to this Project</h3>

      <form id="applyForm">
        <div style="margin-bottom:14px;">
          <label style="display:block;margin-bottom:6px;color:#cbd5e1;font-size:13px;">Statement of Purpose *</label>
          <textarea id="sopInput" rows="5" required placeholder="Why are you interested in this project? What skills do you bring?"
            style="
              width:100%; padding:12px; border-radius:10px;
              border:1px solid rgba(255,255,255,0.1); background:#2a2a3e;
              color:#e2e8f0; font-size:14px; resize:vertical; outline:none;
              box-sizing:border-box;
            "></textarea>
        </div>
        <div style="margin-bottom:20px;">
          <label style="display:block;margin-bottom:6px;color:#cbd5e1;font-size:13px;">Resume (optional)</label>
          <input type="file" id="resumeInput" accept=".pdf,.doc,.docx"
            style="color:#94a3b8; font-size:13px;" />
        </div>
        <button type="submit" id="applySubmitBtn" style="
          width:100%; padding:12px; border:none; border-radius:10px;
          background:linear-gradient(135deg,#6366f1,#8b5cf6);
          color:#fff; font-size:15px; font-weight:600;
          cursor:pointer; transition:opacity 0.2s;
        ">Submit Application</button>
      </form>
    </div>
  `;

  document.body.appendChild(modal);

  // Close handlers
  document.getElementById('closeProjectModal').addEventListener('click', () => modal.remove());
  modal.addEventListener('click', (e) => { if (e.target === modal) modal.remove(); });

  // Apply form submission
  document.getElementById('applyForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    await applyToProject(id);
    modal.remove();
  });
}

/**
 * Submit application for a project.
 */
async function applyToProject(projectId) {
  const sop = document.getElementById('sopInput')?.value?.trim();
  const resumeFile = document.getElementById('resumeInput')?.files[0];

  if (!sop) {
    showToast('Please write a Statement of Purpose.', 'warning');
    return;
  }

  const btn = document.getElementById('applySubmitBtn');
  if (btn) { btn.disabled = true; btn.textContent = 'Submitting...'; }

  try {
    const formData = new FormData();
    formData.append('project_id', projectId);
    formData.append('sop', sop);
    if (resumeFile) formData.append('resume', resumeFile);

    await api.postFormData('/applications', formData);
    showToast('Application submitted successfully!', 'success');
    await loadProjects(); // refresh
  } catch (err) {
    showToast(err.message || 'Failed to submit application.', 'error');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = 'Submit Application'; }
  }
}

// ────────────────────────────────────────────────────────────
// My Applications Tab
// ────────────────────────────────────────────────────────────

async function loadMyApplications() {
  const container = document.getElementById('applicationsList') || document.getElementById('applications');
  if (!container) return;

  showLoading(container);

  try {
    const data = await api.get('/applications/my');
    myApplications = data.applications || data || [];

    if (myApplications.length === 0) {
      container.innerHTML = `
        <div style="text-align:center; padding:48px; color:#94a3b8;">
          <p style="font-size:48px; margin-bottom:12px;">📋</p>
          <p style="font-size:16px;">You haven't applied to any projects yet.</p>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <div style="display:flex; flex-direction:column; gap:14px;">
        ${myApplications.map((app) => applicationCard(app)).join('')}
      </div>
    `;
  } catch (err) {
    container.innerHTML = `<p style="color:#ef4444;text-align:center;padding:24px;">Failed to load applications.</p>`;
    showToast('Failed to load applications.', 'error');
  }
}

function applicationCard(app) {
  const project = app.project || {};
  return `
    <div style="
      background:rgba(255,255,255,0.03);
      border:1px solid rgba(255,255,255,0.08);
      border-radius:12px; padding:20px;
    ">
      <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:8px;">
        <div>
          <h4 style="margin:0 0 6px; color:#e2e8f0; font-size:16px;">${escapeHtml(project.title || app.project_title || 'Project')}</h4>
          <p style="color:#94a3b8; font-size:13px; margin:0;">
            👨‍🏫 ${escapeHtml(project.faculty?.name || app.faculty_name || 'Faculty')}
            &nbsp;·&nbsp; Applied: ${formatDate(app.applied_at)}
          </p>
        </div>
        ${statusBadge(app.status)}
      </div>
      ${app.sop ? `<p style="color:#64748b; font-size:13px; margin:12px 0 0; line-height:1.5;">${escapeHtml(app.sop.substring(0, 200))}${app.sop.length > 200 ? '...' : ''}</p>` : ''}
    </div>
  `;
}

// ────────────────────────────────────────────────────────────
// My Projects Tab (Accepted Applications)
// ────────────────────────────────────────────────────────────

async function loadMyProjects() {
  const container = document.getElementById('myProjectsList') || document.getElementById('my-projects');
  if (!container) return;

  showLoading(container);

  try {
    // Load applications and filter for accepted ones
    const data = await api.get('/applications/my');
    const apps = data.applications || data || [];
    const accepted = apps.filter((a) => a.status === 'accepted');

    if (accepted.length === 0) {
      container.innerHTML = `
        <div style="text-align:center; padding:48px; color:#94a3b8;">
          <p style="font-size:48px; margin-bottom:12px;">🎯</p>
          <p style="font-size:16px;">No accepted projects yet. Keep applying!</p>
        </div>
      `;
      return;
    }

    let html = '<div style="display:flex; flex-direction:column; gap:16px;">';
    for (const app of accepted) {
      const projectId = app.project_id;

      // Load milestones for each project
      let milestones = [];
      try {
        const mData = await api.get(`/milestones/project/${projectId}`);
        milestones = mData.milestones || mData || [];
      } catch (e) { /* ignore */ }

      html += `
        <div style="
          background:rgba(255,255,255,0.03);
          border:1px solid rgba(255,255,255,0.08);
          border-radius:14px; padding:24px;
        ">
          <h4 style="margin:0 0 8px; color:#e2e8f0; font-size:17px;">${escapeHtml(app.project_title || 'Project')}</h4>
          <p style="color:#94a3b8; font-size:13px; margin:0 0 12px;">
            👨‍🏫 ${escapeHtml(app.faculty_name || 'Faculty')}
          </p>
          <div style="color:#64748b; font-size:13px;">
            📊 Milestones: ${milestones.length} &nbsp;·&nbsp;
            ✅ Completed: ${milestones.filter((m) => m.status === 'completed').length}
          </div>
        </div>
      `;
    }
    html += '</div>';
    container.innerHTML = html;
  } catch (err) {
    container.innerHTML = `<p style="color:#ef4444;text-align:center;padding:24px;">Failed to load projects.</p>`;
    showToast('Failed to load projects.', 'error');
  }
}

// ────────────────────────────────────────────────────────────
// Progress Tab
// ────────────────────────────────────────────────────────────

async function loadProgress() {
  const container = document.getElementById('progressSection') || document.getElementById('progress');
  if (!container) return;

  showLoading(container);

  try {
    const data = await api.get('/applications/my');
    const apps = data.applications || data || [];
    const accepted = apps.filter((a) => a.status === 'accepted');

    if (accepted.length === 0) {
      container.innerHTML = `
        <div style="text-align:center; padding:48px; color:#94a3b8;">
          <p style="font-size:48px; margin-bottom:12px;">📈</p>
          <p style="font-size:16px;">No active projects to track progress for.</p>
        </div>
      `;
      return;
    }

    let html = '';
    for (const app of accepted) {
      const project = app.project || {};
      const projectId = project._id || project.id || app.project;

      let milestones = [];
      try {
        const mData = await api.get(`/milestones/project/${projectId}`);
        milestones = mData.milestones || mData || [];
      } catch (e) { /* ignore */ }

      html += `
        <div style="margin-bottom:32px;">
          <h3 style="color:#e2e8f0; font-size:18px; margin:0 0 16px;
            padding-bottom:12px; border-bottom:1px solid rgba(255,255,255,0.08);">
            ${escapeHtml(project.title || 'Project')}
          </h3>
          ${milestones.length === 0
            ? '<p style="color:#64748b; font-size:14px;">No milestones set yet.</p>'
            : milestones.map((m) => milestoneCard(m, projectId)).join('')}
        </div>
      `;
    }

    container.innerHTML = html;

    // Attach report form handlers
    container.querySelectorAll('.report-form').forEach((form) => {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const milestoneId = form.dataset.milestoneId;
        await submitReport(milestoneId, form);
      });
    });
  } catch (err) {
    container.innerHTML = `<p style="color:#ef4444;text-align:center;padding:24px;">Failed to load progress.</p>`;
    showToast('Failed to load progress.', 'error');
  }
}

function milestoneCard(milestone, projectId) {
  const id = milestone._id || milestone.id;
  return `
    <div style="
      background:rgba(255,255,255,0.03);
      border:1px solid rgba(255,255,255,0.08);
      border-radius:12px; padding:20px; margin-bottom:12px;
    ">
      <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:8px;">
        <div>
          <h4 style="margin:0 0 4px; color:#e2e8f0; font-size:15px;">${escapeHtml(milestone.title)}</h4>
          <p style="color:#94a3b8; font-size:13px; margin:0;">
            📅 Due: ${formatDate(milestone.due_date)} &nbsp;·&nbsp; ${statusBadge(milestone.status || 'not-started')}
          </p>
        </div>
      </div>

      ${milestone.description ? `<p style="color:#64748b; font-size:13px; margin:12px 0; line-height:1.5;">${escapeHtml(milestone.description)}</p>` : ''}

      ${milestone.feedback ? `
        <div style="
          margin:12px 0; padding:12px 16px; border-radius:8px;
          background:rgba(16,185,129,0.08); border-left:3px solid #10b981;
        ">
          <p style="color:#10b981; font-size:12px; font-weight:600; margin:0 0 4px;">Faculty Feedback</p>
          <p style="color:#94a3b8; font-size:13px; margin:0;">${escapeHtml(milestone.feedback)}</p>
        </div>
      ` : ''}

      <div style="margin-top:16px; padding-top:14px; border-top:1px solid rgba(255,255,255,0.06);">
        <p style="color:#cbd5e1; font-size:13px; font-weight:600; margin:0 0 10px;">Submit Progress Report</p>
        <form class="report-form" data-milestone-id="${id}">
          <textarea class="report-text" rows="3" placeholder="Describe your progress..."
            style="
              width:100%; padding:10px 12px; border-radius:8px;
              border:1px solid rgba(255,255,255,0.1); background:#2a2a3e;
              color:#e2e8f0; font-size:13px; resize:vertical; outline:none;
              margin-bottom:10px; box-sizing:border-box;
            "></textarea>
          <div style="display:flex; align-items:center; gap:12px;">
            <input type="file" class="report-file" style="color:#94a3b8; font-size:12px; flex:1;" />
            <button type="submit" style="
              padding:8px 18px; border:none; border-radius:8px;
              background:linear-gradient(135deg,#6366f1,#8b5cf6);
              color:#fff; font-size:13px; font-weight:600;
              cursor:pointer; white-space:nowrap;
            ">Submit Report</button>
          </div>
        </form>
      </div>
    </div>
  `;
}

/**
 * Submit a progress report for a milestone.
 */
async function submitReport(milestoneId, form) {
  const text = form.querySelector('.report-text')?.value?.trim();
  const file = form.querySelector('.report-file')?.files[0];

  if (!text) {
    showToast('Please describe your progress.', 'warning');
    return;
  }

  try {
    const formData = new FormData();
    formData.append('text', text);
    if (file) formData.append('attachment', file);

    await api.postFormData(`/milestones/${milestoneId}/report`, formData);
    showToast('Report submitted successfully!', 'success');

    // Refresh progress view
    await loadProgress();
  } catch (err) {
    showToast(err.message || 'Failed to submit report.', 'error');
  }
}

// ------------------------------------------------------------
// Profile Tab
// ------------------------------------------------------------

async function loadProfile() {
  const container = document.getElementById('profile');
  if (!container) return;

  showLoading(container);

  try {
    const data = await api.get('/profile');
    const profile = data.profile || {};

    container.innerHTML = `
      <div style="max-width:600px; margin:0 auto; background:rgba(30,30,46,0.5); padding:30px; border-radius:16px; border:1px solid rgba(255,255,255,0.05);">
        <h2 style="margin-top:0; color:#e2e8f0; font-size:22px; margin-bottom:24px;">My Profile</h2>
        <form id="profileForm">
          <div style="margin-bottom:16px;">
            <label style="display:block; color:#94a3b8; font-size:13px; margin-bottom:6px;">Full Name</label>
            <input type="text" name="name" value="${escapeHtml(profile.name || '')}" style="width:100%; padding:10px 14px; background:rgba(0,0,0,0.2); border:1px solid rgba(255,255,255,0.1); border-radius:8px; color:#e2e8f0; font-family:inherit; font-size:14px;" required>
          </div>
          <div style="margin-bottom:16px;">
            <label style="display:block; color:#94a3b8; font-size:13px; margin-bottom:6px;">Email Address (Cannot be changed)</label>
            <input type="email" name="email" value="${escapeHtml(profile.email || '')}" style="width:100%; padding:10px 14px; background:rgba(0,0,0,0.4); border:1px solid rgba(255,255,255,0.05); border-radius:8px; color:#94a3b8; font-family:inherit; font-size:14px;" disabled>
          </div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:16px; margin-bottom:16px;">
            <div>
              <label style="display:block; color:#94a3b8; font-size:13px; margin-bottom:6px;">Department</label>
              <select name="department" style="width:100%; padding:10px 14px; background:rgba(0,0,0,0.2); border:1px solid rgba(255,255,255,0.1); border-radius:8px; color:#e2e8f0; font-family:inherit; font-size:14px;">
                <option value="">Select department</option>
                <option value="Computer Science" ${profile.department === 'Computer Science' ? 'selected' : ''}>Computer Science</option>
                <option value="Electronics" ${profile.department === 'Electronics' ? 'selected' : ''}>Electronics</option>
                <option value="Mechanical" ${profile.department === 'Mechanical' ? 'selected' : ''}>Mechanical</option>
                <option value="Civil" ${profile.department === 'Civil' ? 'selected' : ''}>Civil</option>
                <option value="Electrical" ${profile.department === 'Electrical' ? 'selected' : ''}>Electrical</option>
                <option value="Information Technology" ${profile.department === 'Information Technology' ? 'selected' : ''}>Information Technology</option>
                <option value="Biotechnology" ${profile.department === 'Biotechnology' ? 'selected' : ''}>Biotechnology</option>
                <option value="Chemical" ${profile.department === 'Chemical' ? 'selected' : ''}>Chemical</option>
              </select>
            </div>
            <div>
              <label style="display:block; color:#94a3b8; font-size:13px; margin-bottom:6px;">Year of Study</label>
              <select name="year" style="width:100%; padding:10px 14px; background:rgba(0,0,0,0.2); border:1px solid rgba(255,255,255,0.1); border-radius:8px; color:#e2e8f0; font-family:inherit; font-size:14px;">
                <option value="">Select year</option>
                <option value="1" ${profile.year == 1 ? 'selected' : ''}>1st Year</option>
                <option value="2" ${profile.year == 2 ? 'selected' : ''}>2nd Year</option>
                <option value="3" ${profile.year == 3 ? 'selected' : ''}>3rd Year</option>
                <option value="4" ${profile.year == 4 ? 'selected' : ''}>4th Year</option>
              </select>
            </div>
          </div>
          <div style="margin-bottom:16px;">
            <label style="display:block; color:#94a3b8; font-size:13px; margin-bottom:6px;">Skills</label>
            <input type="text" name="skills" value="${escapeHtml(profile.skills || '')}" placeholder="e.g., Python, C++, React" style="width:100%; padding:10px 14px; background:rgba(0,0,0,0.2); border:1px solid rgba(255,255,255,0.1); border-radius:8px; color:#e2e8f0; font-family:inherit; font-size:14px;">
          </div>
          <div style="margin-bottom:24px;">
            <label style="display:block; color:#94a3b8; font-size:13px; margin-bottom:6px;">Bio</label>
            <textarea name="bio" rows="4" placeholder="Tell us about yourself..." style="width:100%; padding:10px 14px; background:rgba(0,0,0,0.2); border:1px solid rgba(255,255,255,0.1); border-radius:8px; color:#e2e8f0; font-family:inherit; font-size:14px; resize:vertical;">${escapeHtml(profile.bio || '')}</textarea>
          </div>
          <button type="submit" style="
            width:100%; padding:12px; border:none; border-radius:8px;
            background:linear-gradient(135deg,#6366f1,#8b5cf6);
            color:#fff; font-size:15px; font-weight:600; cursor:pointer;
          ">Save Profile</button>
        </form>
      </div>
    `;

    document.getElementById('profileForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const form = e.target;
      const submitBtn = form.querySelector('button[type="submit"]');
      submitBtn.disabled = true;
      submitBtn.textContent = 'Saving...';

      const body = {
        name: form.name.value.trim(),
        department: form.department.value,
        year: parseInt(form.year.value, 10) || null,
        skills: form.skills.value.trim(),
        bio: form.bio.value.trim()
      };

      try {
        await api.put('/profile', body);
        showToast('Profile updated successfully!', 'success');
        const nameEl = document.querySelector('#userName, .user-name, #studentName');
        if (nameEl) nameEl.textContent = body.name;
      } catch (err) {
        showToast(err.message || 'Failed to update profile.', 'error');
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Save Profile';
      }
    });

  } catch (err) {
    container.innerHTML = `<p style="color:#ef4444;text-align:center;padding:24px;">Failed to load profile.</p>`;
    showToast('Failed to load profile.', 'error');
  }
}
