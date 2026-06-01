/**
 * ============================================================
 * RPCMS - Admin Dashboard
 * ============================================================
 * Tabs: Overview | Users | Projects
 */

let currentUser = null;
let allUsers = [];
let allProjects = [];

document.addEventListener('DOMContentLoaded', async () => {
  // ── Auth Guard ──
  currentUser = await checkAuth();
  if (!currentUser || currentUser.role !== 'admin') {
    showToast('Access denied. Admins only.', 'error');
    window.location.href = '/index.html';
    return;
  }

  // ── Set admin name in navbar ──
  const nameEl = document.querySelector('#userName, .user-name, #adminName');
  if (nameEl) nameEl.textContent = currentUser.name || 'Admin';

  // ── Logout handler ──
  const logoutBtn = document.querySelector('#logoutBtn, .logout-btn');
  if (logoutBtn) logoutBtn.addEventListener('click', (e) => { e.preventDefault(); logout(); });

  // ── Tab Management ──
  initTabs();

  // ── Load initial data ──
  await loadStats();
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
    case 'overview':
      await loadStats();
      break;
    case 'users':
      await loadUsers();
      break;
    case 'projects':
      await loadAllProjects();
      break;
  }
}

// ────────────────────────────────────────────────────────────
// Overview Tab
// ────────────────────────────────────────────────────────────

async function loadStats() {
  const container = document.getElementById('overviewSection') || document.getElementById('overview');
  if (!container) return;

  showLoading(container);

  try {
    const data = await api.get('/admin/stats');
    const stats = data.stats || data || {};

    const statCards = [
      { label: 'Total Users', value: stats.totalUsers || stats.total_users || 0, icon: '👥', color: '#6366f1' },
      { label: 'Faculty', value: stats.totalFaculty || stats.faculty_count || 0, icon: '👨‍🏫', color: '#8b5cf6' },
      { label: 'Students', value: stats.totalStudents || stats.student_count || 0, icon: '🎓', color: '#3b82f6' },
      { label: 'Projects', value: stats.totalProjects || stats.project_count || 0, icon: '📁', color: '#10b981' },
      { label: 'Applications', value: stats.totalApplications || stats.application_count || 0, icon: '📩', color: '#f59e0b' },
      { label: 'Active Projects', value: stats.activeProjects || stats.active_projects || 0, icon: '🚀', color: '#ec4899' },
    ];

    // Recent projects
    const recentProjects = stats.recentProjects || stats.recent_projects || [];
    // Department distribution
    const departments = stats.departmentDistribution || stats.departments || [];

    container.innerHTML = `
      <!-- Stat Cards -->
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:16px;margin-bottom:32px;">
        ${statCards.map((s) => `
          <div style="
            background:rgba(255,255,255,0.03);
            border:1px solid rgba(255,255,255,0.08);
            border-radius:14px;padding:24px;
            position:relative;overflow:hidden;
          ">
            <div style="
              position:absolute;top:-10px;right:-10px;
              font-size:48px;opacity:0.1;
            ">${s.icon}</div>
            <p style="color:#94a3b8;font-size:13px;margin:0 0 8px;">${s.label}</p>
            <p class="stat-number" data-target="${s.value}" style="
              color:${s.color};font-size:32px;font-weight:700;margin:0;
              font-family:'Inter',sans-serif;
            ">0</p>
          </div>
        `).join('')}
      </div>

      <div style="display:grid;grid-template-columns:2fr 1fr;gap:20px;">
        <!-- Recent Projects -->
        <div style="
          background:rgba(255,255,255,0.03);
          border:1px solid rgba(255,255,255,0.08);
          border-radius:14px;padding:24px;
        ">
          <h3 style="color:#e2e8f0;font-size:16px;margin:0 0 16px;">Recent Projects</h3>
          ${recentProjects.length > 0 ? `
            <div style="display:flex;flex-direction:column;gap:10px;">
              ${recentProjects.slice(0, 5).map((p) => `
                <div style="
                  display:flex;justify-content:space-between;align-items:center;
                  padding:12px 14px;border-radius:8px;
                  background:rgba(255,255,255,0.02);
                  border:1px solid rgba(255,255,255,0.05);
                ">
                  <div>
                    <p style="color:#e2e8f0;font-size:14px;margin:0;">${escapeHtml(p.title || 'Untitled')}</p>
                    <p style="color:#64748b;font-size:12px;margin:4px 0 0;">
                      ${escapeHtml(p.faculty?.name || p.faculty_name || 'Faculty')} · ${formatDate(p.createdAt)}
                    </p>
                  </div>
                  ${statusBadge(p.status || 'open')}
                </div>
              `).join('')}
            </div>
          ` : '<p style="color:#64748b;font-size:14px;">No projects yet.</p>'}
        </div>

        <!-- Department Distribution -->
        <div style="
          background:rgba(255,255,255,0.03);
          border:1px solid rgba(255,255,255,0.08);
          border-radius:14px;padding:24px;
        ">
          <h3 style="color:#e2e8f0;font-size:16px;margin:0 0 16px;">Departments</h3>
          ${departments.length > 0 ? `
            <div style="display:flex;flex-direction:column;gap:10px;">
              ${departments.map((d) => {
                const total = departments.reduce((sum, x) => sum + (x.count || 0), 0) || 1;
                const pct = Math.round(((d.count || 0) / total) * 100);
                return `
                  <div>
                    <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
                      <span style="color:#cbd5e1;font-size:13px;">${escapeHtml(d._id || d.name || 'Unknown')}</span>
                      <span style="color:#94a3b8;font-size:13px;">${d.count || 0}</span>
                    </div>
                    <div style="height:6px;border-radius:3px;background:rgba(255,255,255,0.08);overflow:hidden;">
                      <div style="height:100%;width:${pct}%;border-radius:3px;background:linear-gradient(90deg,#6366f1,#8b5cf6);transition:width 1s ease;"></div>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          ` : '<p style="color:#64748b;font-size:14px;">No department data.</p>'}
        </div>
      </div>
    `;

    // ── Animate stat numbers counting up ──
    animateStatNumbers();
  } catch (err) {
    container.innerHTML = `<p style="color:#ef4444;text-align:center;padding:24px;">Failed to load stats.</p>`;
    showToast('Failed to load dashboard stats.', 'error');
  }
}

/**
 * Animates stat numbers from 0 to their target values.
 */
function animateStatNumbers() {
  const statElements = document.querySelectorAll('.stat-number');
  statElements.forEach((el) => {
    const target = parseInt(el.dataset.target, 10) || 0;
    if (target === 0) return;

    const duration = 1200; // ms
    const startTime = performance.now();

    function updateNumber(currentTime) {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);

      // Ease-out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(target * eased);

      el.textContent = current.toLocaleString();

      if (progress < 1) {
        requestAnimationFrame(updateNumber);
      }
    }

    requestAnimationFrame(updateNumber);
  });
}

// ────────────────────────────────────────────────────────────
// Users Tab
// ────────────────────────────────────────────────────────────

async function loadUsers(searchQuery = '', roleFilter = '') {
  const container = document.getElementById('usersSection') || document.getElementById('users');
  if (!container) return;

  // Build filter controls only if they don't already exist,
  // otherwise just refresh the table.
  let tableContainer = document.getElementById('usersTableContainer');

  if (!tableContainer) {
    container.innerHTML = `
      <div style="display:flex;gap:12px;margin-bottom:20px;flex-wrap:wrap;">
        <input type="text" id="userSearch" placeholder="Search users..."
          style="
            flex:1;min-width:200px;padding:10px 14px;border-radius:8px;
            border:1px solid rgba(255,255,255,0.1);background:rgba(255,255,255,0.05);
            color:#e2e8f0;font-size:14px;outline:none;
          "
        />
        <select id="userRoleFilter" style="
          padding:10px 14px;border-radius:8px;
          border:1px solid rgba(255,255,255,0.1);background:#2a2a3e;
          color:#e2e8f0;font-size:14px;outline:none;
        ">
          <option value="">All Roles</option>
          <option value="student">Student</option>
          <option value="faculty">Faculty</option>
          <option value="admin">Admin</option>
        </select>
      </div>
      <div id="usersTableContainer"></div>
    `;

    // Search handler
    document.getElementById('userSearch').addEventListener('input', debounce((e) => {
      const role = document.getElementById('userRoleFilter')?.value || '';
      loadUsers(e.target.value.trim(), role);
    }, 400));

    // Role filter handler
    document.getElementById('userRoleFilter').addEventListener('change', (e) => {
      const search = document.getElementById('userSearch')?.value?.trim() || '';
      loadUsers(search, e.target.value);
    });

    tableContainer = document.getElementById('usersTableContainer');
  }

  showLoading(tableContainer);

  try {
    let endpoint = '/admin/users';
    const params = [];
    if (searchQuery) params.push(`search=${encodeURIComponent(searchQuery)}`);
    if (roleFilter) params.push(`role=${encodeURIComponent(roleFilter)}`);
    if (params.length) endpoint += '?' + params.join('&');

    const data = await api.get(endpoint);
    allUsers = data.users || data || [];

    if (allUsers.length === 0) {
      tableContainer.innerHTML = `<p style="color:#94a3b8;text-align:center;padding:32px;">No users found.</p>`;
      return;
    }

    tableContainer.innerHTML = `
      <div style="overflow-x:auto;">
        <table style="width:100%;border-collapse:collapse;font-size:14px;">
          <thead>
            <tr style="border-bottom:1px solid rgba(255,255,255,0.1);">
              <th style="padding:12px;text-align:left;color:#94a3b8;font-weight:600;">Name</th>
              <th style="padding:12px;text-align:left;color:#94a3b8;font-weight:600;">Email</th>
              <th style="padding:12px;text-align:left;color:#94a3b8;font-weight:600;">Role</th>
              <th style="padding:12px;text-align:left;color:#94a3b8;font-weight:600;">Status</th>
              <th style="padding:12px;text-align:left;color:#94a3b8;font-weight:600;">Joined</th>
              <th style="padding:12px;text-align:center;color:#94a3b8;font-weight:600;">Actions</th>
            </tr>
          </thead>
          <tbody>
            ${allUsers.map((u) => userRow(u)).join('')}
          </tbody>
        </table>
      </div>
    `;

    // ── Toggle active handlers ──
    tableContainer.querySelectorAll('.toggle-active-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const userId = btn.dataset.userId;
        const currentlyActive = btn.dataset.active === 'true';
        try {
          await api.patch(`/admin/users/${userId}`, { is_active: !currentlyActive });
          showToast(`User ${currentlyActive ? 'deactivated' : 'activated'}.`, 'success');
          const search = document.getElementById('userSearch')?.value?.trim() || '';
          const role = document.getElementById('userRoleFilter')?.value || '';
          await loadUsers(search, role);
        } catch (err) {
          showToast(err.message || 'Failed to update user.', 'error');
        }
      });
    });

    // ── Delete handlers ──
    tableContainer.querySelectorAll('.delete-user-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const userId = btn.dataset.userId;
        const userName = btn.dataset.userName;
        if (!confirm(`Are you sure you want to delete user "${userName}"? This action cannot be undone.`)) return;
        try {
          await api.delete(`/admin/users/${userId}`);
          showToast('User deleted.', 'success');
          const search = document.getElementById('userSearch')?.value?.trim() || '';
          const role = document.getElementById('userRoleFilter')?.value || '';
          await loadUsers(search, role);
        } catch (err) {
          showToast(err.message || 'Failed to delete user.', 'error');
        }
      });
    });
  } catch (err) {
    tableContainer.innerHTML = `<p style="color:#ef4444;text-align:center;padding:24px;">Failed to load users.</p>`;
    showToast('Failed to load users.', 'error');
  }
}

function userRow(user) {
  const id = user._id || user.id;
  const isActive = user.is_active !== false; // default true
  const roleBadgeColors = {
    admin: '#ec4899',
    faculty: '#8b5cf6',
    student: '#3b82f6',
  };
  const roleColor = roleBadgeColors[user.role] || '#6b7280';

  return `
    <tr style="border-bottom:1px solid rgba(255,255,255,0.05);">
      <td style="padding:12px;color:#e2e8f0;">${escapeHtml(user.name || '—')}</td>
      <td style="padding:12px;color:#94a3b8;">${escapeHtml(user.email || '—')}</td>
      <td style="padding:12px;">
        <span style="
          padding:3px 10px;border-radius:12px;font-size:11px;font-weight:600;
          text-transform:capitalize;
          background:${roleColor}20;color:${roleColor};
        ">${user.role || '—'}</span>
      </td>
      <td style="padding:12px;">
        <span style="
          display:inline-flex;align-items:center;gap:4px;
          font-size:13px;color:${isActive ? '#10b981' : '#ef4444'};
        ">
          <span style="width:8px;height:8px;border-radius:50%;background:${isActive ? '#10b981' : '#ef4444'};"></span>
          ${isActive ? 'Active' : 'Inactive'}
        </span>
      </td>
      <td style="padding:12px;color:#94a3b8;font-size:13px;">${formatDate(user.createdAt || user.joined_date)}</td>
      <td style="padding:12px;text-align:center;">
        <div style="display:flex;gap:6px;justify-content:center;">
          <button class="toggle-active-btn" data-user-id="${id}" data-active="${isActive}" style="
            padding:5px 12px;border-radius:6px;font-size:11px;font-weight:600;
            border:1px solid ${isActive ? 'rgba(239,68,68,0.4)' : 'rgba(16,185,129,0.4)'};
            background:transparent;
            color:${isActive ? '#f87171' : '#34d399'};cursor:pointer;
          ">${isActive ? 'Deactivate' : 'Activate'}</button>
          <button class="delete-user-btn" data-user-id="${id}" data-user-name="${escapeHtml(user.name || '')}" style="
            padding:5px 12px;border-radius:6px;font-size:11px;font-weight:600;
            border:1px solid rgba(239,68,68,0.4);background:transparent;
            color:#f87171;cursor:pointer;
          ">🗑️ Delete</button>
        </div>
      </td>
    </tr>
  `;
}

// ────────────────────────────────────────────────────────────
// Projects Tab
// ────────────────────────────────────────────────────────────

async function loadAllProjects(statusFilter = '') {
  const container = document.getElementById('projectsSection') || document.getElementById('projects');
  if (!container) return;

  let tableContainer = document.getElementById('adminProjectsTable');

  if (!tableContainer) {
    container.innerHTML = `
      <div style="display:flex;gap:10px;margin-bottom:20px;flex-wrap:wrap;">
        <button class="project-filter-btn active" data-filter="" style="
          padding:8px 18px;border-radius:8px;font-size:13px;font-weight:600;
          border:1px solid rgba(255,255,255,0.15);background:rgba(99,102,241,0.15);
          color:#818cf8;cursor:pointer;transition:all 0.2s;
        ">All</button>
        <button class="project-filter-btn" data-filter="open" style="
          padding:8px 18px;border-radius:8px;font-size:13px;font-weight:600;
          border:1px solid rgba(255,255,255,0.1);background:transparent;
          color:#94a3b8;cursor:pointer;transition:all 0.2s;
        ">Open</button>
        <button class="project-filter-btn" data-filter="closed" style="
          padding:8px 18px;border-radius:8px;font-size:13px;font-weight:600;
          border:1px solid rgba(255,255,255,0.1);background:transparent;
          color:#94a3b8;cursor:pointer;transition:all 0.2s;
        ">Closed</button>
      </div>
      <div id="adminProjectsTable"></div>
    `;

    // Filter button handlers
    container.querySelectorAll('.project-filter-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        container.querySelectorAll('.project-filter-btn').forEach((b) => {
          b.classList.remove('active');
          b.style.background = 'transparent';
          b.style.color = '#94a3b8';
        });
        btn.classList.add('active');
        btn.style.background = 'rgba(99,102,241,0.15)';
        btn.style.color = '#818cf8';
        loadAllProjects(btn.dataset.filter);
      });
    });

    tableContainer = document.getElementById('adminProjectsTable');
  }

  showLoading(tableContainer);

  try {
    let endpoint = '/admin/projects';
    if (statusFilter) endpoint += `?status=${encodeURIComponent(statusFilter)}`;

    const data = await api.get(endpoint);
    allProjects = data.projects || data || [];

    if (allProjects.length === 0) {
      tableContainer.innerHTML = `<p style="color:#94a3b8;text-align:center;padding:32px;">No projects found.</p>`;
      return;
    }

    tableContainer.innerHTML = `
      <div style="overflow-x:auto;">
        <table style="width:100%;border-collapse:collapse;font-size:14px;">
          <thead>
            <tr style="border-bottom:1px solid rgba(255,255,255,0.1);">
              <th style="padding:12px;text-align:left;color:#94a3b8;font-weight:600;">Title</th>
              <th style="padding:12px;text-align:left;color:#94a3b8;font-weight:600;">Faculty</th>
              <th style="padding:12px;text-align:left;color:#94a3b8;font-weight:600;">Status</th>
              <th style="padding:12px;text-align:left;color:#94a3b8;font-weight:600;">Applications</th>
              <th style="padding:12px;text-align:left;color:#94a3b8;font-weight:600;">Deadline</th>
            </tr>
          </thead>
          <tbody>
            ${allProjects.map((p) => `
              <tr style="border-bottom:1px solid rgba(255,255,255,0.05);">
                <td style="padding:12px;color:#e2e8f0;">${escapeHtml(p.title || 'Untitled')}</td>
                <td style="padding:12px;color:#94a3b8;">${escapeHtml(p.faculty?.name || p.faculty_name || '—')}</td>
                <td style="padding:12px;">${statusBadge(p.status || 'open')}</td>
                <td style="padding:12px;color:#94a3b8;">${p.application_count || p.applicationCount || 0}</td>
                <td style="padding:12px;color:#94a3b8;font-size:13px;">${formatDate(p.application_deadline || p.deadline)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  } catch (err) {
    tableContainer.innerHTML = `<p style="color:#ef4444;text-align:center;padding:24px;">Failed to load projects.</p>`;
    showToast('Failed to load projects.', 'error');
  }
}
