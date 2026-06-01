/**
 * ============================================================
 * RPCMS - Authentication Handler
 * ============================================================
 * Handles login, registration, and password reset flows.
 * Detects the current page by checking for form element IDs.
 */

document.addEventListener('DOMContentLoaded', async () => {
  // ── Check if already authenticated → redirect to dashboard ──
  try {
    const data = await api.get('/auth/me');
    const user = data.user || data;
    if (user && user.role) {
      redirectToDashboard(user.role);
      return; // stop initializing forms
    }
  } catch (e) {
    // Not logged in — continue with page initialization
  }

  // ── Initialize Login Form ──
  const loginForm = document.getElementById('loginForm');
  if (loginForm) {
    initLoginForm(loginForm);
  }

  // ── Initialize Register Form ──
  const registerForm = document.getElementById('registerForm');
  if (registerForm) {
    initRegisterForm(registerForm);
  }

  // ── Initialize Forgot Password Link ──
  initForgotPassword();
});

// ────────────────────────────────────────────────────────────
// Dashboard Redirect Helper
// ────────────────────────────────────────────────────────────

/**
 * Redirects to the appropriate dashboard based on user role.
 */
function redirectToDashboard(role) {
  const dashboards = {
    admin: '/admin/dashboard.html',
    faculty: '/faculty/dashboard.html',
    student: '/student/dashboard.html',
  };
  window.location.href = dashboards[role] || '/index.html';
}

// ────────────────────────────────────────────────────────────
// Login Form
// ────────────────────────────────────────────────────────────

function initLoginForm(form) {
  const submitBtn = form.querySelector('button[type="submit"]');
  const originalBtnText = submitBtn ? submitBtn.textContent : 'Login';

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const email = form.querySelector('#email, [name="email"]')?.value?.trim();
    const password = form.querySelector('#password, [name="password"]')?.value;

    // Basic validation
    if (!email || !password) {
      showToast('Please enter both email and password.', 'warning');
      return;
    }

    // Disable button and show loading state
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Signing in...';
    }

    try {
      const data = await api.post('/auth/login', { email, password });
      const user = data.user || data;

      showToast(`Welcome back, ${user.name || 'User'}!`, 'success');

      // Small delay so the toast is visible
      setTimeout(() => redirectToDashboard(user.role), 500);
    } catch (err) {
      showToast(err.message || 'Login failed. Please check your credentials.', 'error');
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = originalBtnText;
      }
    }
  });
}

// ────────────────────────────────────────────────────────────
// Register Form
// ────────────────────────────────────────────────────────────

function initRegisterForm(form) {
  let selectedRole = 'student'; // default

  // ── Role Toggle Buttons ──
  const roleButtons = form.querySelectorAll('.role-toggle-btn, [data-role]');
  const facultyFields = form.querySelector('#facultyFields, .faculty-fields');
  const studentFields = form.querySelector('#studentFields, .student-fields');

  roleButtons.forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();

      // Toggle active class
      roleButtons.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');

      selectedRole = btn.dataset.role || btn.textContent.trim().toLowerCase();

      // Show/hide conditional fields
      if (facultyFields) {
        facultyFields.style.display = selectedRole === 'faculty' ? 'block' : 'none';
      }
      if (studentFields) {
        studentFields.style.display = selectedRole === 'student' ? 'block' : 'none';
      }
    });
  });

  // ── Handle a hidden role input or select ──
  const roleInput = form.querySelector('#role, [name="role"]');

  // ── Form Submit ──
  const submitBtn = form.querySelector('button[type="submit"]');
  const originalBtnText = submitBtn ? submitBtn.textContent : 'Register';

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    // Gather common fields
    const name = form.querySelector('#name, [name="name"]')?.value?.trim();
    const email = form.querySelector('#email, [name="email"]')?.value?.trim();
    const password = form.querySelector('#password, [name="password"]')?.value;
    const confirmPassword = form.querySelector('#confirmPassword, [name="confirmPassword"]')?.value;

    // Determine role from toggle, hidden input, or select
    const role = roleInput?.value || selectedRole;

    // ── Validation ──
    if (!name || !email || !password) {
      showToast('Please fill in all required fields.', 'warning');
      return;
    }

    if (password !== confirmPassword) {
      showToast('Passwords do not match.', 'error');
      return;
    }

    if (password.length < 6) {
      showToast('Password must be at least 6 characters.', 'warning');
      return;
    }

    // Build request body
    const body = { name, email, password, role };

    // Role-specific fields
    if (role === 'faculty') {
      const department = form.querySelector('#department, [name="department"]')?.value?.trim();
      const designation = form.querySelector('#designation, [name="designation"]')?.value?.trim();
      if (department) body.department = department;
      if (designation) body.designation = designation;
    }

    if (role === 'student') {
      const department = form.querySelector('#studentDepartment, #department, [name="department"]')?.value?.trim();
      const year = form.querySelector('#year, [name="year"]')?.value?.trim();
      const skills = form.querySelector('#skills, [name="skills"]')?.value?.trim();
      const rollNumber = form.querySelector('#rollNumber, [name="rollNumber"]')?.value?.trim();
      if (department) body.department = department;
      if (year) body.year = parseInt(year, 10);
      if (skills) body.skills = skills;
      if (rollNumber) body.roll_number = rollNumber;
    }

    // Disable button
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Creating account...';
    }

    try {
      await api.post('/auth/register', body);
      showToast('Registration successful! Please log in.', 'success');

      // Redirect to login after a short delay
      setTimeout(() => {
        window.location.href = '/index.html';
      }, 1500);
    } catch (err) {
      showToast(err.message || 'Registration failed. Please try again.', 'error');
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = originalBtnText;
      }
    }
  });
}

// ────────────────────────────────────────────────────────────
// Forgot Password
// ────────────────────────────────────────────────────────────

function initForgotPassword() {
  const forgotLink = document.querySelector('#forgotPassword, .forgot-password-link, a[href="#forgot"]');
  if (!forgotLink) return;

  forgotLink.addEventListener('click', (e) => {
    e.preventDefault();
    showResetPasswordModal();
  });
}

/**
 * Creates and shows a password reset modal.
 */
function showResetPasswordModal() {
  // Remove existing modal if any
  const existing = document.getElementById('resetPasswordModal');
  if (existing) existing.remove();

  const modal = document.createElement('div');
  modal.id = 'resetPasswordModal';
  modal.style.cssText = `
    position: fixed; inset: 0; z-index: 9999;
    display: flex; align-items: center; justify-content: center;
    background: rgba(0,0,0,0.6); backdrop-filter: blur(4px);
    animation: fadeIn 0.25s ease;
  `;

  modal.innerHTML = `
    <div style="
      background: #1e1e2e; border-radius: 16px; padding: 32px;
      width: 90%; max-width: 420px; position: relative;
      box-shadow: 0 24px 48px rgba(0,0,0,0.4);
      border: 1px solid rgba(255,255,255,0.08);
    ">
      <button id="closeResetModal" style="
        position: absolute; top: 12px; right: 16px;
        background: none; border: none; color: #888;
        font-size: 24px; cursor: pointer; line-height: 1;
      ">&times;</button>

      <h3 style="margin: 0 0 8px; color: #e2e8f0; font-size: 20px;">Reset Password</h3>
      <p style="margin: 0 0 20px; color: #94a3b8; font-size: 14px;">Enter your email and new password.</p>

      <form id="resetPasswordForm">
        <div style="margin-bottom: 16px;">
          <label style="display:block; margin-bottom:6px; color:#cbd5e1; font-size:13px;">Email</label>
          <input type="email" id="resetEmail" required style="
            width: 100%; padding: 10px 14px; border-radius: 8px;
            border: 1px solid rgba(255,255,255,0.1); background: #2a2a3e;
            color: #e2e8f0; font-size: 14px; outline: none;
            box-sizing: border-box;
          " />
        </div>
        <div style="margin-bottom: 20px;">
          <label style="display:block; margin-bottom:6px; color:#cbd5e1; font-size:13px;">New Password</label>
          <input type="password" id="resetPassword" required minlength="6" style="
            width: 100%; padding: 10px 14px; border-radius: 8px;
            border: 1px solid rgba(255,255,255,0.1); background: #2a2a3e;
            color: #e2e8f0; font-size: 14px; outline: none;
            box-sizing: border-box;
          " />
        </div>
        <button type="submit" style="
          width: 100%; padding: 12px; border: none; border-radius: 10px;
          background: linear-gradient(135deg, #6366f1, #8b5cf6);
          color: #fff; font-size: 15px; font-weight: 600;
          cursor: pointer; transition: opacity 0.2s;
        ">Reset Password</button>
      </form>
    </div>
  `;

  document.body.appendChild(modal);

  // Inject fade-in keyframe
  if (!document.getElementById('fadeIn-keyframe')) {
    const s = document.createElement('style');
    s.id = 'fadeIn-keyframe';
    s.textContent = `@keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }`;
    document.head.appendChild(s);
  }

  // Close modal
  document.getElementById('closeResetModal').addEventListener('click', () => modal.remove());
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.remove();
  });

  // Handle reset form
  document.getElementById('resetPasswordForm').addEventListener('submit', async (ev) => {
    ev.preventDefault();

    const email = document.getElementById('resetEmail').value.trim();
    const newPassword = document.getElementById('resetPassword').value;

    if (!email || !newPassword) {
      showToast('Please fill in all fields.', 'warning');
      return;
    }

    try {
      await api.post('/auth/reset-password', { email, newPassword });
      showToast('Password reset successfully! Please log in.', 'success');
      modal.remove();
    } catch (err) {
      showToast(err.message || 'Password reset failed.', 'error');
    }
  });
}
