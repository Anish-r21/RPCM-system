/**
 * ============================================================
 * RPCMS - Faculty Dashboard
 * ============================================================
 * Tabs: My Projects | Applications | Milestones | Create Project
 */

let currentUser = null;
let myProjects = [];

document.addEventListener('DOMContentLoaded', async () => {
  // ── Auth Guard ──
  currentUser = await checkAuth();
  if (!currentUser || currentUser.role !== 'faculty') {
    showToast('Access denied. Faculty only.', 'error');
    window.location.href = '/index.html';
    return;
  }

  // ── Set faculty name in navbar ──
  const nameEl = document.querySelector('#userName, .user-name, #facultyName');
  if (nameEl) nameEl.textContent = currentUser.name || 'Faculty';

  // ── Logout handler ──
  const logoutBtn = document.querySelector('#logoutBtn, .logout-btn');
  if (logoutBtn) logoutBtn.addEventListener('click', (e) => { e.preventDefault(); logout(); });

  // ── Tab Management ──
  initTabs();

  // ── Initial data load ──
  await loadMyProjects();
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

      tabButtons.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');

      tabContents.forEach((content) => {
        const contentId = content.dataset.tabContent || content.id;
        content.style.display = contentId === tabId ? 'block' : 'none';
      });

      onTabSwitch(tabId);
    });
  });
}

async function onTabSwitch(tabId) {
  switch (tabId) {
    case 'my-projects':
      await loadMyProjects();
      break;
    case 'applications':
      await loadApplicationsTab();
      break;
    case 'milestones':
      await loadMilestonesTab();
      break;
    case 'create-project':
      initCreateProjectForm();
      break;
  }
}

// ────────────────────────────────────────────────────────────
// My Projects Tab
// ────────────────────────────────────────────────────────────

async function loadMyProjects() {
  const container = document.getElementById('myProjectsList') || document.getElementById('my-projects');
  if (!container) return;

  showLoading(container);

  try {
    const data = await api.get('/projects/faculty/my');
    myProjects = data.projects || data || [];

    if (myProjects.length === 0) {
      container.innerHTML = `
        <div style="text-align:center; padding:48px; color:#94a3b8;">
          <p style="font-size:48px; margin-bottom:12px;">📁</p>
          <p style="font-size:16px;">You haven't created any projects yet.</p>
          <p style="color:#64748b; font-size:14px;">Go to the "Create Project" tab to get started.</p>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(340px, 1fr)); gap:16px;">
        ${myProjects.map((p) => facultyProjectCard(p)).join('')}
      </div>
    `;

    // ── Attach Edit & Close handlers ──
    container.querySelectorAll('.edit-project-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.dataset.projectId;
        const project = myProjects.find((p) => String(p._id || p.id) === String(id));
        if (project) showEditProjectModal(project);
      });
    });

    container.querySelectorAll('.close-project-btn').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const id = btn.dataset.projectId;
        if (confirm('Are you sure you want to close this project? No more applications will be accepted.')) {
          try {
            await api.patch(`/projects/${id}/close`);
            showToast('Project closed successfully.', 'success');
            await loadMyProjects();
          } catch (err) {
            showToast(err.message || 'Failed to close project.', 'error');
          }
        }
      });
    });
  } catch (err) {
    container.innerHTML = `<p style="color:#ef4444;text-align:center;padding:24px;">Failed to load projects.</p>`;
    showToast('Failed to load projects.', 'error');
  }
}

function facultyProjectCard(project) {
  const id = project._id || project.id;
  const appCount = project.application_count || project.applicationCount || 0;
  return `
    <div style="
      background:rgba(255,255,255,0.03);
      border:1px solid rgba(255,255,255,0.08);
      border-radius:14px; padding:24px;
      transition: border-color 0.25s;
    ">
      <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:12px;">
        <h4 style="margin:0; color:#e2e8f0; font-size:16px; flex:1;">${escapeHtml(project.title)}</h4>
        ${statusBadge(project.status || 'open')}
      </div>
      <div style="display:flex; flex-wrap:wrap; gap:12px; color:#94a3b8; font-size:13px; margin-bottom:16px;">
        <span>📅 ${formatDate(project.application_deadline || project.deadline)}</span>
        <span>👥 ${project.max_team_size || '—'} max</span>
        <span>📩 ${appCount} applications</span>
      </div>
      <div style="display:flex; gap:8px;">
        <button class="edit-project-btn" data-project-id="${id}" style="
          padding:7px 16px; border-radius:8px; font-size:12px; font-weight:600;
          border:1px solid rgba(99,102,241,0.4); background:transparent;
          color:#818cf8; cursor:pointer; transition:all 0.2s;
        ">✏️ Edit</button>
        ${(project.status || 'open') !== 'closed' ? `
          <button class="close-project-btn" data-project-id="${id}" style="
            padding:7px 16px; border-radius:8px; font-size:12px; font-weight:600;
            border:1px solid rgba(239,68,68,0.4); background:transparent;
            color:#f87171; cursor:pointer; transition:all 0.2s;
          ">🔒 Close</button>
        ` : ''}
      </div>
    </div>
  `;
}

// ────────────────────────────────────────────────────────────
// Edit Project Modal
// ────────────────────────────────────────────────────────────

function showEditProjectModal(project) {
  const existing = document.getElementById('editProjectModal');
  if (existing) existing.remove();

  const id = project._id || project.id;
  const skills = project.required_skills || project.skills || [];
  const skillsStr = Array.isArray(skills) ? skills.join(', ') : skills;

  const modal = document.createElement('div');
  modal.id = 'editProjectModal';
  modal.style.cssText = `
    position:fixed; inset:0; z-index:9999;
    display:flex; align-items:center; justify-content:center;
    background:rgba(0,0,0,0.7); backdrop-filter:blur(6px);
  `;

  // Format deadline for input
  const deadlineVal = project.application_deadline || project.deadline || '';
  const deadlineFormatted = deadlineVal ? new Date(deadlineVal).toISOString().split('T')[0] : '';

  modal.innerHTML = `
    <div style="
      background:#1e1e2e; border-radius:16px; padding:32px;
      width:90%; max-width:520px; max-height:85vh; overflow-y:auto;
      box-shadow:0 24px 48px rgba(0,0,0,0.5);
      border:1px solid rgba(255,255,255,0.08); position:relative;
    ">
      <button id="closeEditModal" style="
        position:absolute;top:12px;right:16px;
        background:none;border:none;color:#888;
        font-size:24px;cursor:pointer;
      ">&times;</button>

      <h2 style="color:#e2e8f0;margin:0 0 20px;font-size:20px;">Edit Project</h2>

      <form id="editProjectForm">
        <div style="margin-bottom:14px;">
          <label style="display:block;margin-bottom:6px;color:#cbd5e1;font-size:13px;">Title</label>
          <input type="text" id="editTitle" value="${escapeHtml(project.title)}" required style="
            width:100%;padding:10px 14px;border-radius:8px;
            border:1px solid rgba(255,255,255,0.1);background:#2a2a3e;
            color:#e2e8f0;font-size:14px;outline:none;box-sizing:border-box;
          " />
        </div>
        <div style="margin-bottom:14px;">
          <label style="display:block;margin-bottom:6px;color:#cbd5e1;font-size:13px;">Description</label>
          <textarea id="editDescription" rows="4" required style="
            width:100%;padding:10px 14px;border-radius:8px;
            border:1px solid rgba(255,255,255,0.1);background:#2a2a3e;
            color:#e2e8f0;font-size:14px;resize:vertical;outline:none;box-sizing:border-box;
          ">${escapeHtml(project.description || '')}</textarea>
        </div>
        <div style="margin-bottom:14px;">
          <label style="display:block;margin-bottom:6px;color:#cbd5e1;font-size:13px;">Required Skills (comma-separated)</label>
          <input type="text" id="editSkills" value="${escapeHtml(skillsStr)}" style="
            width:100%;padding:10px 14px;border-radius:8px;
            border:1px solid rgba(255,255,255,0.1);background:#2a2a3e;
            color:#e2e8f0;font-size:14px;outline:none;box-sizing:border-box;
          " />
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:20px;">
          <div>
            <label style="display:block;margin-bottom:6px;color:#cbd5e1;font-size:13px;">Max Team Size</label>
            <input type="number" id="editTeamSize" value="${project.max_team_size || ''}" min="1" style="
              width:100%;padding:10px 14px;border-radius:8px;
              border:1px solid rgba(255,255,255,0.1);background:#2a2a3e;
              color:#e2e8f0;font-size:14px;outline:none;box-sizing:border-box;
            " />
          </div>
          <div>
            <label style="display:block;margin-bottom:6px;color:#cbd5e1;font-size:13px;">Deadline</label>
            <input type="date" id="editDeadline" value="${deadlineFormatted}" style="
              width:100%;padding:10px 14px;border-radius:8px;
              border:1px solid rgba(255,255,255,0.1);background:#2a2a3e;
              color:#e2e8f0;font-size:14px;outline:none;box-sizing:border-box;
            " />
          </div>
        </div>
        <button type="submit" style="
          width:100%;padding:12px;border:none;border-radius:10px;
          background:linear-gradient(135deg,#6366f1,#8b5cf6);
          color:#fff;font-size:15px;font-weight:600;cursor:pointer;
        ">Save Changes</button>
      </form>
    </div>
  `;

  document.body.appendChild(modal);

  document.getElementById('closeEditModal').addEventListener('click', () => modal.remove());
  modal.addEventListener('click', (e) => { if (e.target === modal) modal.remove(); });

  document.getElementById('editProjectForm').addEventListener('submit', async (e) => {
    e.preventDefault();

    const updatedData = {
      title: document.getElementById('editTitle').value.trim(),
      description: document.getElementById('editDescription').value.trim(),
      required_skills: document.getElementById('editSkills').value.split(',').map((s) => s.trim()).filter(Boolean),
      max_team_size: parseInt(document.getElementById('editTeamSize').value, 10) || undefined,
      application_deadline: document.getElementById('editDeadline').value || undefined,
    };

    try {
      await api.put(`/projects/${id}`, updatedData);
      showToast('Project updated successfully!', 'success');
      modal.remove();
      await loadMyProjects();
    } catch (err) {
      showToast(err.message || 'Failed to update project.', 'error');
    }
  });
}

// ────────────────────────────────────────────────────────────
// Applications Tab
// ────────────────────────────────────────────────────────────

async function loadApplicationsTab() {
  const container = document.getElementById('applicationsSection') || document.getElementById('applications');
  if (!container) return;

  // Ensure we have projects loaded for the selector
  if (myProjects.length === 0) {
    try {
      const data = await api.get('/projects/faculty/my');
      myProjects = data.projects || data || [];
    } catch (e) { /* ignore */ }
  }

  container.innerHTML = `
    <div style="margin-bottom:20px;">
      <label style="color:#cbd5e1;font-size:13px;margin-bottom:8px;display:block;">Select Project</label>
      <select id="appProjectSelector" style="
        width:100%;max-width:400px;padding:10px 14px;border-radius:8px;
        border:1px solid rgba(255,255,255,0.1);background:#2a2a3e;
        color:#e2e8f0;font-size:14px;outline:none;
      ">
        <option value="">— Choose a project —</option>
        ${myProjects.map((p) => `<option value="${p._id || p.id}">${escapeHtml(p.title)}</option>`).join('')}
      </select>
    </div>
    <div id="applicationsTable"></div>
  `;

  document.getElementById('appProjectSelector').addEventListener('change', async (e) => {
    if (e.target.value) {
      await loadApplications(e.target.value);
    } else {
      document.getElementById('applicationsTable').innerHTML = '';
    }
  });
}

async function loadApplications(projectId) {
  const container = document.getElementById('applicationsTable');
  if (!container) return;

  showLoading(container);

  try {
    const data = await api.get(`/applications/project/${projectId}`);
    const applications = data.applications || data || [];

    if (applications.length === 0) {
      container.innerHTML = `<p style="color:#94a3b8; text-align:center; padding:32px;">No applications received yet.</p>`;
      return;
    }

    container.innerHTML = `
      <div style="overflow-x:auto;">
        <table style="width:100%;border-collapse:collapse;font-size:14px;">
          <thead>
            <tr style="border-bottom:1px solid rgba(255,255,255,0.1);">
              <th style="padding:12px;text-align:left;color:#94a3b8;font-weight:600;">Student</th>
              <th style="padding:12px;text-align:left;color:#94a3b8;font-weight:600;">Department</th>
              <th style="padding:12px;text-align:left;color:#94a3b8;font-weight:600;">Year</th>
              <th style="padding:12px;text-align:left;color:#94a3b8;font-weight:600;">Status</th>
              <th style="padding:12px;text-align:center;color:#94a3b8;font-weight:600;">Actions</th>
            </tr>
          </thead>
          <tbody>
            ${applications.map((app) => applicationRow(app, projectId)).join('')}
          </tbody>
        </table>
      </div>
    `;

    // ── Attach action handlers ──
    container.querySelectorAll('.view-app-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const appId = btn.dataset.appId;
        const app = applications.find((a) => String(a._id || a.id) === String(appId));
        if (app) showApplicationDetailModal(app);
      });
    });

    container.querySelectorAll('.status-action-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const appId = btn.dataset.appId;
        const newStatus = btn.dataset.status;
        try {
          await api.patch(`/applications/${appId}/status`, { status: newStatus });
          showToast(`Application ${newStatus}.`, 'success');
          await loadApplications(projectId);
        } catch (err) {
          showToast(err.message || `Failed to ${newStatus} application.`, 'error');
        }
      });
    });
  } catch (err) {
    container.innerHTML = `<p style="color:#ef4444;text-align:center;padding:24px;">Failed to load applications.</p>`;
    showToast('Failed to load applications.', 'error');
  }
}

function applicationRow(app, projectId) {
  const id = app._id || app.id;
  const student = app.student || {};
  return `
    <tr style="border-bottom:1px solid rgba(255,255,255,0.05);">
      <td style="padding:12px;color:#e2e8f0;">${escapeHtml(student.name || app.student_name || 'Student')}</td>
      <td style="padding:12px;color:#94a3b8;">${escapeHtml(student.department || app.department || '—')}</td>
      <td style="padding:12px;color:#94a3b8;">${student.year || app.year || '—'}</td>
      <td style="padding:12px;">${statusBadge(app.status)}</td>
      <td style="padding:12px;text-align:center;">
        <div style="display:flex;gap:6px;justify-content:center;flex-wrap:wrap;">
          <button class="view-app-btn" data-app-id="${id}" style="
            padding:5px 12px;border-radius:6px;font-size:11px;font-weight:600;
            border:1px solid rgba(99,102,241,0.4);background:transparent;
            color:#818cf8;cursor:pointer;
          ">View</button>
          ${app.status === 'pending' ? `
            <button class="status-action-btn" data-app-id="${id}" data-status="shortlisted" style="
              padding:5px 12px;border-radius:6px;font-size:11px;font-weight:600;
              border:1px solid rgba(59,130,246,0.4);background:transparent;
              color:#60a5fa;cursor:pointer;
            ">Shortlist</button>
          ` : ''}
          ${app.status === 'pending' || app.status === 'shortlisted' ? `
            <button class="status-action-btn" data-app-id="${id}" data-status="accepted" style="
              padding:5px 12px;border-radius:6px;font-size:11px;font-weight:600;
              border:1px solid rgba(16,185,129,0.4);background:transparent;
              color:#34d399;cursor:pointer;
            ">Accept</button>
            <button class="status-action-btn" data-app-id="${id}" data-status="rejected" style="
              padding:5px 12px;border-radius:6px;font-size:11px;font-weight:600;
              border:1px solid rgba(239,68,68,0.4);background:transparent;
              color:#f87171;cursor:pointer;
            ">Reject</button>
          ` : ''}
        </div>
      </td>
    </tr>
  `;
}

function showApplicationDetailModal(app) {
  const existing = document.getElementById('appDetailModal');
  if (existing) existing.remove();

  const student = {
    name: app.student_name,
    email: app.student_email,
    department: app.department,
    year: app.year,
    skills: app.student_skills,
    bio: app.student_bio
  };

  const modal = document.createElement('div');
  modal.id = 'appDetailModal';
  modal.style.cssText = `
    position:fixed;inset:0;z-index:9999;
    display:flex;align-items:center;justify-content:center;
    background:rgba(0,0,0,0.7);backdrop-filter:blur(6px);
  `;

  modal.innerHTML = `
    <div style="
      background:#1e1e2e;border-radius:16px;padding:32px;
      width:90%;max-width:520px;max-height:85vh;overflow-y:auto;
      box-shadow:0 24px 48px rgba(0,0,0,0.5);
      border:1px solid rgba(255,255,255,0.08);position:relative;
    ">
      <button id="closeAppDetail" style="
        position:absolute;top:12px;right:16px;
        background:none;border:none;color:#888;
        font-size:24px;cursor:pointer;
      ">&times;</button>

      <h2 style="color:#e2e8f0;margin:0 0 4px;font-size:20px;">${escapeHtml(student.name || 'Student')}</h2>
      <p style="color:#94a3b8;font-size:13px;margin:0 0 16px;">${escapeHtml(student.email || '')}</p>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:20px;color:#94a3b8;font-size:13px;">
        <div>🏫 Dept: <strong style="color:#e2e8f0;">${escapeHtml(student.department || '—')}</strong></div>
        <div>📅 Year: <strong style="color:#e2e8f0;">${student.year || '—'}</strong></div>
        <div>🎯 Skills: <strong style="color:#e2e8f0;">${escapeHtml(student.skills || '—')}</strong></div>
        <div>📊 Status: ${statusBadge(app.status)}</div>
      </div>

      <div style="margin-bottom:16px;">
        <h4 style="color:#cbd5e1;font-size:14px;margin:0 0 8px;">Statement of Purpose</h4>
        <p style="color:#94a3b8;font-size:13px;line-height:1.6;
          padding:14px;border-radius:10px;background:rgba(255,255,255,0.03);
          border:1px solid rgba(255,255,255,0.06);
        ">${escapeHtml(app.sop || 'No SOP provided.')}</p>
      </div>

      ${app.resume ? `
        <a href="${app.resume}" target="_blank" style="
          display:inline-flex;align-items:center;gap:6px;
          color:#818cf8;font-size:13px;text-decoration:none;
        ">📎 View Resume</a>
      ` : '<p style="color:#64748b;font-size:13px;">No resume attached.</p>'}
    </div>
  `;

  document.body.appendChild(modal);

  document.getElementById('closeAppDetail').addEventListener('click', () => modal.remove());
  modal.addEventListener('click', (e) => { if (e.target === modal) modal.remove(); });
}

// ────────────────────────────────────────────────────────────
// Milestones Tab
// ────────────────────────────────────────────────────────────

async function loadMilestonesTab() {
  const container = document.getElementById('milestonesSection') || document.getElementById('milestones');
  if (!container) return;

  // Ensure projects are loaded
  if (myProjects.length === 0) {
    try {
      const data = await api.get('/projects/faculty/my');
      myProjects = data.projects || data || [];
    } catch (e) { /* ignore */ }
  }

  container.innerHTML = `
    <div style="margin-bottom:20px;">
      <label style="color:#cbd5e1;font-size:13px;margin-bottom:8px;display:block;">Select Project</label>
      <select id="milestoneProjectSelector" style="
        width:100%;max-width:400px;padding:10px 14px;border-radius:8px;
        border:1px solid rgba(255,255,255,0.1);background:#2a2a3e;
        color:#e2e8f0;font-size:14px;outline:none;
      ">
        <option value="">— Choose a project —</option>
        ${myProjects.map((p) => `<option value="${p._id || p.id}">${escapeHtml(p.title)}</option>`).join('')}
      </select>
    </div>

    <div id="milestoneCreateForm" style="display:none; margin-bottom:24px;
      padding:20px; border-radius:12px; background:rgba(255,255,255,0.03);
      border:1px solid rgba(255,255,255,0.08);
    ">
      <h4 style="color:#e2e8f0;margin:0 0 14px;font-size:15px;">Create Milestone</h4>
      <form id="createMilestoneForm">
        <div style="margin-bottom:12px;">
          <input type="text" id="msTitle" placeholder="Milestone title" required style="
            width:100%;padding:10px 14px;border-radius:8px;
            border:1px solid rgba(255,255,255,0.1);background:#2a2a3e;
            color:#e2e8f0;font-size:14px;outline:none;box-sizing:border-box;
          " />
        </div>
        <div style="margin-bottom:12px;">
          <textarea id="msDescription" rows="3" placeholder="Description" style="
            width:100%;padding:10px 14px;border-radius:8px;
            border:1px solid rgba(255,255,255,0.1);background:#2a2a3e;
            color:#e2e8f0;font-size:14px;resize:vertical;outline:none;box-sizing:border-box;
          "></textarea>
        </div>
        <div style="display:flex;gap:12px;align-items:flex-end;">
          <div style="flex:1;">
            <label style="display:block;margin-bottom:6px;color:#cbd5e1;font-size:12px;">Due Date</label>
            <input type="date" id="msDueDate" required style="
              width:100%;padding:10px 14px;border-radius:8px;
              border:1px solid rgba(255,255,255,0.1);background:#2a2a3e;
              color:#e2e8f0;font-size:14px;outline:none;box-sizing:border-box;
            " />
          </div>
          <button type="submit" style="
            padding:10px 24px;border:none;border-radius:8px;
            background:linear-gradient(135deg,#6366f1,#8b5cf6);
            color:#fff;font-size:13px;font-weight:600;cursor:pointer;
            white-space:nowrap;
          ">Add Milestone</button>
        </div>
      </form>
    </div>

    <div id="milestonesList"></div>
  `;

  document.getElementById('milestoneProjectSelector').addEventListener('change', async (e) => {
    const formContainer = document.getElementById('milestoneCreateForm');
    if (e.target.value) {
      formContainer.style.display = 'block';
      await loadMilestones(e.target.value);
    } else {
      formContainer.style.display = 'none';
      document.getElementById('milestonesList').innerHTML = '';
    }
  });

  document.getElementById('createMilestoneForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    await createMilestone();
  });
}

async function loadMilestones(projectId) {
  const container = document.getElementById('milestonesList');
  if (!container) return;

  showLoading(container);

  try {
    const data = await api.get(`/milestones/project/${projectId}`);
    const milestones = data.milestones || data || [];

    if (milestones.length === 0) {
      container.innerHTML = `<p style="color:#94a3b8;text-align:center;padding:24px;">No milestones yet. Create one above.</p>`;
      return;
    }

    container.innerHTML = milestones.map((m) => facultyMilestoneCard(m)).join('');

    // ── Expand/collapse report sections ──
    container.querySelectorAll('.toggle-reports-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const milestoneId = btn.dataset.milestoneId;
        const reportsDiv = document.getElementById(`reports-${milestoneId}`);
        if (reportsDiv.style.display === 'none') {
          reportsDiv.style.display = 'block';
          await loadReports(milestoneId);
        } else {
          reportsDiv.style.display = 'none';
        }
      });
    });
  } catch (err) {
    container.innerHTML = `<p style="color:#ef4444;text-align:center;padding:24px;">Failed to load milestones.</p>`;
    showToast('Failed to load milestones.', 'error');
  }
}

function facultyMilestoneCard(milestone) {
  const id = milestone._id || milestone.id;
  return `
    <div style="
      background:rgba(255,255,255,0.03);
      border:1px solid rgba(255,255,255,0.08);
      border-radius:12px;padding:20px;margin-bottom:12px;
    ">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
        <div>
          <h4 style="margin:0 0 4px;color:#e2e8f0;font-size:15px;">${escapeHtml(milestone.title)}</h4>
          <p style="color:#94a3b8;font-size:13px;margin:0;">
            📅 Due: ${formatDate(milestone.due_date)} &nbsp;·&nbsp; ${statusBadge(milestone.status || 'not-started')}
          </p>
        </div>
        <button class="toggle-reports-btn" data-milestone-id="${id}" style="
          padding:6px 14px;border-radius:8px;font-size:12px;font-weight:600;
          border:1px solid rgba(99,102,241,0.4);background:transparent;
          color:#818cf8;cursor:pointer;
        ">📄 View Reports</button>
      </div>
      ${milestone.description ? `<p style="color:#64748b;font-size:13px;margin:10px 0 0;line-height:1.5;">${escapeHtml(milestone.description)}</p>` : ''}
      <div id="reports-${id}" style="display:none;margin-top:16px;padding-top:14px;border-top:1px solid rgba(255,255,255,0.06);"></div>
    </div>
  `;
}

async function loadReports(milestoneId) {
  const container = document.getElementById(`reports-${milestoneId}`);
  if (!container) return;

  showLoading(container);

  try {
    const data = await api.get(`/milestones/${milestoneId}/reports`);
    const reports = data.reports || data || [];

    if (reports.length === 0) {
      container.innerHTML = `<p style="color:#64748b;font-size:13px;">No reports submitted yet.</p>`;
      return;
    }

    container.innerHTML = reports.map((r) => reportCard(r)).join('');

    // Feedback form handlers
    container.querySelectorAll('.feedback-form').forEach((form) => {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const reportId = form.dataset.reportId;
        const feedbackText = form.querySelector('.feedback-input').value.trim();
        if (!feedbackText) {
          showToast('Please enter feedback.', 'warning');
          return;
        }
        await submitFeedback(reportId, feedbackText, milestoneId);
      });
    });
  } catch (err) {
    container.innerHTML = `<p style="color:#ef4444;font-size:13px;">Failed to load reports.</p>`;
  }
}

function reportCard(report) {
  const id = report._id || report.id;
  const student = report.student || {};
  return `
    <div style="
      padding:14px;border-radius:10px;margin-bottom:10px;
      background:rgba(255,255,255,0.02);
      border:1px solid rgba(255,255,255,0.05);
    ">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <span style="color:#e2e8f0;font-size:13px;font-weight:600;">${escapeHtml(student.name || 'Student')}</span>
        <span style="color:#64748b;font-size:12px;">${formatDate(report.createdAt || report.submitted_date)}</span>
      </div>
      <p style="color:#94a3b8;font-size:13px;line-height:1.5;margin:0 0 8px;">${escapeHtml(report.text || report.content || '')}</p>
      ${report.attachment ? `<a href="${report.attachment}" target="_blank" style="color:#818cf8;font-size:12px;text-decoration:none;">📎 View Attachment</a>` : ''}

      ${report.feedback ? `
        <div style="margin-top:10px;padding:10px 14px;border-radius:8px;background:rgba(16,185,129,0.08);border-left:3px solid #10b981;">
          <p style="color:#10b981;font-size:11px;font-weight:600;margin:0 0 4px;">Your Feedback</p>
          <p style="color:#94a3b8;font-size:13px;margin:0;">${escapeHtml(report.feedback)}</p>
        </div>
      ` : `
        <form class="feedback-form" data-report-id="${id}" style="margin-top:10px;display:flex;gap:8px;">
          <input type="text" class="feedback-input" placeholder="Write feedback..." style="
            flex:1;padding:8px 12px;border-radius:8px;
            border:1px solid rgba(255,255,255,0.1);background:#2a2a3e;
            color:#e2e8f0;font-size:13px;outline:none;
          " />
          <button type="submit" style="
            padding:8px 14px;border:none;border-radius:8px;
            background:linear-gradient(135deg,#10b981,#059669);
            color:#fff;font-size:12px;font-weight:600;cursor:pointer;
            white-space:nowrap;
          ">Send</button>
        </form>
      `}
    </div>
  `;
}

async function submitFeedback(reportId, feedbackText, milestoneId) {
  try {
    await api.patch(`/milestones/report/${reportId}/feedback`, { feedback: feedbackText });
    showToast('Feedback submitted!', 'success');
    await loadReports(milestoneId);
  } catch (err) {
    showToast(err.message || 'Failed to submit feedback.', 'error');
  }
}

async function createMilestone() {
  const projectId = document.getElementById('milestoneProjectSelector')?.value;
  if (!projectId) {
    showToast('Please select a project first.', 'warning');
    return;
  }

  const title = document.getElementById('msTitle')?.value?.trim();
  const description = document.getElementById('msDescription')?.value?.trim();
  const dueDate = document.getElementById('msDueDate')?.value;

  if (!title || !dueDate) {
    showToast('Title and due date are required.', 'warning');
    return;
  }

  try {
    await api.post('/milestones', {
      project: projectId,
      title,
      description,
      due_date: dueDate,
    });

    showToast('Milestone created!', 'success');

    // Clear form
    document.getElementById('msTitle').value = '';
    document.getElementById('msDescription').value = '';
    document.getElementById('msDueDate').value = '';

    // Refresh list
    await loadMilestones(projectId);
  } catch (err) {
    showToast(err.message || 'Failed to create milestone.', 'error');
  }
}

// ────────────────────────────────────────────────────────────
// Create Project Tab
// ────────────────────────────────────────────────────────────

function initCreateProjectForm() {
  const form = document.getElementById('createProjectForm');
  if (!form) return;

  // Only attach once
  if (form.dataset.initialized) return;
  form.dataset.initialized = 'true';

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    await createProject(form);
  });
}

async function createProject(form) {
  const title = form.querySelector('#projectTitle, [name="title"]')?.value?.trim();
  const description = form.querySelector('#projectDescription, [name="description"]')?.value?.trim();
  const skillsRaw = form.querySelector('#projectSkills, [name="required_skills"]')?.value?.trim();
  const maxTeamSize = form.querySelector('#projectTeamSize, [name="max_team_size"]')?.value;
  const deadline = form.querySelector('#projectDeadline, [name="application_deadline"]')?.value;

  if (!title || !description) {
    showToast('Title and description are required.', 'warning');
    return;
  }

  const projectData = {
    title,
    description,
    required_skills: skillsRaw ? skillsRaw.split(',').map((s) => s.trim()).filter(Boolean) : [],
    max_team_size: parseInt(maxTeamSize, 10) || undefined,
    application_deadline: deadline || undefined,
  };

  const submitBtn = form.querySelector('button[type="submit"]');
  if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Creating...'; }

  try {
    await api.post('/projects', projectData);
    showToast('Project created successfully!', 'success');

    // Reset form
    form.reset();

    // Switch to My Projects tab and refresh
    const myProjectsTab = document.querySelector('[data-tab="my-projects"]');
    if (myProjectsTab) myProjectsTab.click();
    else await loadMyProjects();
  } catch (err) {
    showToast(err.message || 'Failed to create project.', 'error');
  } finally {
    if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Create Project'; }
  }
}
