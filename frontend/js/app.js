(function () {
  const api = window.EduAPI;
  const appEl = document.getElementById('app');
  let modalInstance = null;
  let activeCharts = [];

  const state = {
    user: api.getUser(),
    selectedChildId: null,
  };

  const NAV_BY_ROLE = {
    admin: [
      { label: 'Dashboard', route: '/admin/dashboard', icon: 'bi-speedometer2' },
      { label: 'Students', route: '/admin/students', icon: 'bi-mortarboard' },
      { label: 'Teachers', route: '/admin/teachers', icon: 'bi-people' },
      { label: 'Academics', route: '/admin/academics', icon: 'bi-book' },
      { label: 'Teacher Assignments', route: '/admin/teacher-assignments', icon: 'bi-person-check' },
      { label: 'Timetable', route: '/admin/timetable', icon: 'bi-calendar3' },
      { label: 'Exams', route: '/admin/exams', icon: 'bi-award' },
      { label: 'Marks Overview', route: '/admin/marks', icon: 'bi-file-earmark-spreadsheet' },
      { label: 'Announcements', route: '/admin/announcements', icon: 'bi-megaphone' },
      { label: 'Reports', route: '/admin/reports', icon: 'bi-bar-chart-line' },
      { label: 'Users', route: '/admin/users', icon: 'bi-person-gear' },
      { label: 'Audit Logs', route: '/admin/audit-logs', icon: 'bi-clock-history' },
    ],
    teacher: [
      { label: 'Dashboard', route: '/teacher/dashboard', icon: 'bi-speedometer2' },
      { label: 'My Classes', route: '/teacher/classes', icon: 'bi-book' },
      { label: 'Attendance Grid', route: '/teacher/attendance', icon: 'bi-clipboard-check' },
      { label: 'Assignments', route: '/teacher/assignments', icon: 'bi-file-earmark-text' },
      { label: 'Marks Entry', route: '/teacher/marks', icon: 'bi-award' },
      { label: 'Timetable', route: '/teacher/timetable', icon: 'bi-calendar3' },
    ],
    student: [
      { label: 'Dashboard', route: '/student/dashboard', icon: 'bi-speedometer2' },
      { label: 'Attendance', route: '/student/attendance', icon: 'bi-clipboard-check' },
      { label: 'Timetable', route: '/student/timetable', icon: 'bi-calendar3' },
      { label: 'Assignments', route: '/student/assignments', icon: 'bi-file-earmark-text' },
      { label: 'Results & Report Card', route: '/student/results', icon: 'bi-award' },
      { label: 'Announcements', route: '/student/announcements', icon: 'bi-megaphone' },
    ],
    parent: [
      { label: 'Dashboard', route: '/parent/dashboard', icon: 'bi-speedometer2' },
      { label: 'Attendance', route: '/parent/attendance', icon: 'bi-clipboard-check' },
      { label: 'Timetable', route: '/parent/timetable', icon: 'bi-calendar3' },
      { label: 'Assignments', route: '/parent/assignments', icon: 'bi-file-earmark-text' },
      { label: 'Results & Report Card', route: '/parent/results', icon: 'bi-award' },
      { label: 'Announcements', route: '/parent/announcements', icon: 'bi-megaphone' },
    ],
  };

  function esc(val) {
    return String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    const bg = type === 'error' ? 'text-bg-danger' : 'text-bg-success';
    const el = document.createElement('div');
    el.className = `toast align-items-center ${bg} border-0 show`;
    el.setAttribute('role', 'alert');
    el.innerHTML = `
      <div class="d-flex">
        <div class="toast-body small fw-semibold">${esc(message)}</div>
        <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button>
      </div>`;
    container.appendChild(el);
    setTimeout(() => el.remove(), 3500);
  }

  function openModal(title, html) {
    document.getElementById('appModalTitle').textContent = title;
    document.getElementById('appModalBody').innerHTML = html;
    if (!modalInstance) {
      modalInstance = new bootstrap.Modal(document.getElementById('appModal'));
    }
    modalInstance.show();
  }

  function closeModal() {
    if (modalInstance) modalInstance.hide();
  }

  function roleHome(role) {
    if (role === 'admin') return '/admin/dashboard';
    if (role === 'teacher') return '/teacher/dashboard';
    if (role === 'student') return '/student/dashboard';
    if (role === 'parent') return '/parent/dashboard';
    return '/login';
  }

  function getInitials(name = '') {
    return (
      name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0].toUpperCase())
        .join('') || 'ET'
    );
  }

  function destroyCharts() {
    activeCharts.forEach((c) => c.destroy());
    activeCharts = [];
  }

  function currentRoute() {
    const hash = window.location.hash.replace(/^#/, '');
    return hash || (state.user ? roleHome(state.user.role) : '/login');
  }

  function navigate(route) {
    window.location.hash = `#${route}`;
  }

  async function refreshMe() {
    if (!api.getToken()) {
      state.user = null;
      return null;
    }
    try {
      const me = await api.get('/auth/me');
      state.user = me;
      api.setUser(me);
      if (me.role === 'parent' && me.children?.length) {
        if (!state.selectedChildId || !me.children.some((c) => c.student_id === state.selectedChildId)) {
          state.selectedChildId = me.children[0].student_id;
        }
      }
      return me;
    } catch {
      api.clearSession();
      state.user = null;
      return null;
    }
  }

  // --- Layout Shell ---
  function renderLayout(route, contentHtml) {
    const u = state.user;
    const navItems = NAV_BY_ROLE[u.role] || [];
    const activeItem = navItems.find((n) => n.route === route);

    const navLinksHtml = navItems
      .map(
        (n) => `
      <a href="#${n.route}" class="et-nav-link ${route === n.route ? 'active' : ''}">
        <i class="bi ${n.icon}"></i>
        <span>${esc(n.label)}</span>
      </a>`
      )
      .join('');

    const childSwitcherHtml =
      u.role === 'parent' && u.children?.length
        ? `<div class="d-flex align-items-center gap-2">
             <span class="d-none d-sm-inline small fw-semibold text-secondary">Child:</span>
             <select id="globalChildSwitcher" class="form-select form-select-sm border-primary-subtle bg-primary-subtle text-primary-emphasis fw-semibold" style="max-width: 190px;">
               ${u.children
                 .map(
                   (ch) =>
                     `<option value="${ch.student_id}" ${
                       Number(state.selectedChildId) === Number(ch.student_id) ? 'selected' : ''
                     }>${esc(ch.full_name)} (${esc(ch.class_name)}-${esc(ch.section_name)})</option>`
                 )
                 .join('')}
             </select>
           </div>`
        : '';

    appEl.innerHTML = `
      <div class="d-flex min-vh-100">
        <!-- Desktop Sidebar -->
        <aside class="et-sidebar d-none d-lg-flex flex-column">
          <div class="d-flex align-items-center gap-2 px-3 py-3 border-bottom border-white border-opacity-10" style="height:64px">
            <div class="rounded-3 bg-primary d-flex align-items-center justify-content-center text-white" style="width:36px;height:36px">
              <i class="bi bi-mortarboard-fill"></i>
            </div>
            <div>
              <div class="fw-bold text-white lh-1">EduTrack</div>
              <small class="text-info text-uppercase" style="font-size:10px;letter-spacing:1px">${esc(u.role)} Portal</small>
            </div>
          </div>
          <nav class="flex-grow-1 p-3 d-flex flex-column gap-1 overflow-auto">
            ${navLinksHtml}
          </nav>
          <div class="p-3 border-top border-white border-opacity-10 d-flex flex-column gap-1">
            <a href="#/profile" class="et-nav-link ${route === '/profile' ? 'active' : ''}">
              <i class="bi bi-shield-lock"></i><span>Profile &amp; Password</span>
            </a>
            <button id="btnLogoutDesktop" class="et-nav-link border-0 bg-transparent text-danger-emphasis text-start w-100">
              <i class="bi bi-box-arrow-right"></i><span>Sign Out</span>
            </button>
          </div>
        </aside>

        <!-- Mobile Offcanvas Sidebar -->
        <div class="offcanvas offcanvas-start et-sidebar text-white" tabindex="-1" id="mobileSidebar">
          <div class="offcanvas-header border-bottom border-white border-opacity-10">
            <h5 class="offcanvas-title fw-bold">EduTrack (${esc(u.role.toUpperCase())})</h5>
            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="offcanvas"></button>
          </div>
          <div class="offcanvas-body d-flex flex-column gap-1">
            ${navLinksHtml}
            <hr class="border-white border-opacity-10" />
            <a href="#/profile" class="et-nav-link"><i class="bi bi-shield-lock"></i><span>Profile &amp; Password</span></a>
            <button id="btnLogoutMobile" class="et-nav-link border-0 bg-transparent text-danger-emphasis text-start w-100">
              <i class="bi bi-box-arrow-right"></i><span>Sign Out</span>
            </button>
          </div>
        </div>

        <!-- Main Area -->
        <div class="flex-grow-1 d-flex flex-column min-w-0">
          <header class="et-topbar sticky-top d-flex align-items-center justify-content-between px-3 px-lg-4">
            <div class="d-flex align-items-center gap-2">
              <button class="btn btn-light btn-sm d-lg-none" data-bs-toggle="offcanvas" data-bs-target="#mobileSidebar">
                <i class="bi bi-list fs-5"></i>
              </button>
              <div class="small">
                <span class="text-primary fw-semibold text-capitalize">${esc(u.role)}</span>
                <span class="text-muted mx-1">/</span>
                <span class="fw-semibold text-dark">${esc(activeItem?.label || (route === '/profile' ? 'Profile' : 'Overview'))}</span>
              </div>
            </div>
            <div class="d-flex align-items-center gap-3">
              ${childSwitcherHtml}
              <a href="#/profile" class="d-flex align-items-center gap-2 text-decoration-none text-dark">
                <span class="et-avatar">${esc(getInitials(u.full_name))}</span>
                <div class="d-none d-sm-block lh-sm">
                  <div class="small fw-semibold">${esc(u.full_name)}</div>
                  <div class="text-muted" style="font-size:11px">${esc(u.email)}</div>
                </div>
              </a>
            </div>
          </header>
          <main class="container-fluid py-4 px-3 px-lg-4 flex-grow-1" id="pageContent">
            ${contentHtml}
          </main>
        </div>
      </div>
    `;

    document.getElementById('btnLogoutDesktop')?.addEventListener('click', logout);
    document.getElementById('btnLogoutMobile')?.addEventListener('click', logout);
    document.getElementById('globalChildSwitcher')?.addEventListener('change', (e) => {
      state.selectedChildId = Number(e.target.value);
      renderRoute();
    });
  }

  function logout() {
    api.clearSession();
    state.user = null;
    state.selectedChildId = null;
    navigate('/login');
  }

  // --- Login View ---
  function renderLogin() {
    appEl.innerHTML = `
      <div class="min-vh-100 d-flex flex-column align-items-center justify-content-center px-3 py-5" style="background: linear-gradient(180deg, #f8fafc 0%, #eff6ff 55%, #f1f5f9 100%);">
        <div class="w-100" style="max-width: 420px;">
          <div class="text-center mb-4">
            <div class="mx-auto mb-2 rounded-4 bg-primary text-white d-flex align-items-center justify-content-center shadow" style="width:48px;height:48px">
              <i class="bi bi-mortarboard-fill fs-4"></i>
            </div>
            <h1 class="h3 fw-bold mb-1">EduTrack</h1>
            <p class="small text-secondary mb-0">Academic Management Portal</p>
          </div>

          <div class="card et-card p-4 bg-white">
            <h2 class="h5 fw-bold mb-1">Sign in to your account</h2>
            <p class="small text-secondary mb-3">Enter your institutional email and password</p>
            <div id="loginError" class="alert alert-danger py-2 small d-none"></div>

            <form id="loginForm" class="vstack gap-3">
              <div>
                <label class="form-label small fw-semibold">Email Address</label>
                <input type="email" id="loginEmail" class="form-control" placeholder="name@edutrack.edu" required />
              </div>
              <div>
                <label class="form-label small fw-semibold">Password</label>
                <div class="input-group">
                  <input type="password" id="loginPassword" class="form-control" placeholder="Enter password" required />
                  <button class="btn btn-outline-secondary" type="button" id="togglePw"><i class="bi bi-eye"></i></button>
                </div>
              </div>
              <button type="submit" id="loginBtn" class="btn btn-primary fw-semibold py-2">Sign In</button>
            </form>

            <div class="border-top mt-4 pt-3">
              <div class="d-flex justify-content-between text-muted mb-2" style="font-size:11px">
                <span class="fw-semibold text-uppercase">Demo Accounts</span>
                <span>Pass: Demo@123</span>
              </div>
              <div class="row g-2">
                <div class="col-4"><button type="button" class="btn btn-outline-secondary btn-sm w-100 demo-fill" data-email="teacher1@edutrack.edu">Teacher</button></div>
                <div class="col-4"><button type="button" class="btn btn-outline-secondary btn-sm w-100 demo-fill" data-email="student1@edutrack.edu">Student</button></div>
                <div class="col-4"><button type="button" class="btn btn-outline-secondary btn-sm w-100 demo-fill" data-email="parent1@edutrack.edu">Parent</button></div>
              </div>
            </div>
          </div>
          <p class="text-center text-muted mt-4" style="font-size:12px">EduTrack • Student, Faculty &amp; Academic Management System</p>
        </div>
      </div>
    `;

    document.getElementById('togglePw').addEventListener('click', () => {
      const inp = document.getElementById('loginPassword');
      inp.type = inp.type === 'password' ? 'text' : 'password';
    });

    document.querySelectorAll('.demo-fill').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.getElementById('loginEmail').value = btn.dataset.email;
        document.getElementById('loginPassword').value = 'Demo@123';
      });
    });

    document.getElementById('loginForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errBox = document.getElementById('loginError');
      const btn = document.getElementById('loginBtn');
      errBox.classList.add('d-none');
      btn.disabled = true;
      btn.textContent = 'Signing in...';
      try {
        const res = await api.post('/auth/login', {
          email: document.getElementById('loginEmail').value.trim(),
          password: document.getElementById('loginPassword').value,
        });
        api.setToken(res.token);
        const me = await refreshMe();
        showToast(`Welcome back, ${me.full_name}`);
        navigate(roleHome(me.role));
      } catch (err) {
        errBox.textContent = err.message;
        errBox.classList.remove('d-none');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Sign In';
      }
    });
  }

  // --- Timetable Helper (Weekly Grid + Mobile Cards + List) ---
  function renderTimetableMatrix(slots, role, allowDelete = false) {
    if (!slots || !slots.length) {
      return '<div class="alert alert-light border text-center text-secondary py-4">No timetable slots scheduled.</div>';
    }
    const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
    if (slots.some((s) => s.day_of_week === 'Saturday')) days.push('Saturday');

    const periodMap = new Map();
    const cellMap = new Map();
    slots.forEach((s) => {
      const p = Number(s.period_number);
      if (!periodMap.has(p)) {
        periodMap.set(p, { period: p, start: String(s.start_time).slice(0, 5), end: String(s.end_time).slice(0, 5) });
      }
      const key = `${s.day_of_week}::${p}`;
      if (!cellMap.has(key)) cellMap.set(key, []);
      cellMap.get(key).push(s);
    });
    const periods = Array.from(periodMap.values()).sort((a, b) => a.period - b.period);

    const desktopRows = periods
      .map(
        (p) => `
      <tr>
        <td class="bg-light fw-semibold p-3" style="width:130px">
          <span class="badge text-bg-primary mb-1">Period ${p.period}</span>
          <div class="small text-secondary">${p.start} – ${p.end}</div>
        </td>
        ${days
          .map((d) => {
            const list = cellMap.get(`${d}::${p.period}`) || [];
            if (!list.length) return `<td class="p-2"><div class="et-tt-free">Free</div></td>`;
            return `<td class="p-2">${list
              .map(
                (s) => `
              <div class="et-tt-slot mb-1">
                <div class="d-flex justify-content-between align-items-center mb-1">
                  <span class="badge text-bg-primary" style="font-size:10px">${esc(s.subject_code)}</span>
                  ${
                    allowDelete
                      ? `<button class="btn btn-sm p-0 text-danger del-slot" data-id="${s.id}" title="Delete"><i class="bi bi-trash"></i></button>`
                      : ''
                  }
                </div>
                <div class="fw-bold small text-dark">${esc(s.subject_name)}</div>
                <div class="text-secondary" style="font-size:11px">${
                  role === 'teacher' || role === 'admin' ? `${esc(s.class_name)}-${esc(s.section_name)}` : esc(s.teacher_name)
                }</div>
                ${s.room_no ? `<div class="text-muted" style="font-size:10px"><i class="bi bi-geo-alt"></i> ${esc(s.room_no)}</div>` : ''}
              </div>`
              )
              .join('')}</td>`;
          })
          .join('')}
      </tr>`
      )
      .join('');

    const mobileCards = days
      .map((d) => {
        const daySlots = periods
          .flatMap((p) => (cellMap.get(`${d}::${p.period}`) || []).map((s) => ({ ...s, _p: p })))
          .sort((a, b) => a._p.period - b._p.period);
        return `
        <div class="card et-card mb-3 overflow-hidden">
          <div class="card-header bg-dark text-white fw-bold small text-uppercase">${d}</div>
          <div class="card-body p-2">
            ${
              daySlots.length
                ? daySlots
                    .map(
                      (s) => `
                  <div class="et-tt-slot mb-2">
                    <div class="d-flex justify-content-between small">
                      <span class="badge text-bg-primary">${esc(s.subject_code)}</span>
                      <span class="fw-semibold text-secondary">P${s._p.period} (${s._p.start}–${s._p.end})</span>
                    </div>
                    <div class="fw-bold small mt-1">${esc(s.subject_name)}</div>
                    <div class="d-flex justify-content-between text-secondary" style="font-size:11px">
                      <span>${role === 'teacher' ? `${esc(s.class_name)}-${esc(s.section_name)}` : esc(s.teacher_name)}</span>
                      <span>${esc(s.room_no || '')}</span>
                    </div>
                  </div>`
                    )
                    .join('')
                : '<p class="text-muted small p-2 mb-0">No lectures scheduled</p>'
            }
          </div>
        </div>`;
      })
      .join('');

    return `
      <div class="d-md-none">${mobileCards}</div>
      <div class="d-none d-md-block table-responsive rounded-4 border bg-white">
        <table class="table table-bordered mb-0 align-middle">
          <thead class="et-tt-header">
            <tr>
              <th class="p-3">Period / Time</th>
              ${days.map((d) => `<th class="p-3 text-center">${d}</th>`).join('')}
            </tr>
          </thead>
          <tbody>${desktopRows}</tbody>
        </table>
      </div>`;
  }

  // --- Profile View ---
  async function renderProfile(route) {
    const u = state.user;
    renderLayout(
      route,
      `
      <div class="row g-4">
        <div class="col-lg-6">
          <div class="card et-card p-4 bg-white">
            <h4 class="fw-bold mb-3">My Profile</h4>
            <dl class="row mb-0 small">
              <dt class="col-4 text-secondary">Full Name</dt><dd class="col-8 fw-semibold">${esc(u.full_name)}</dd>
              <dt class="col-4 text-secondary">Email</dt><dd class="col-8 fw-semibold">${esc(u.email)}</dd>
              <dt class="col-4 text-secondary">Role</dt><dd class="col-8"><span class="badge text-bg-primary text-uppercase">${esc(u.role)}</span></dd>
              <dt class="col-4 text-secondary">Phone</dt><dd class="col-8">${esc(u.phone || '-')}</dd>
            </dl>
          </div>
        </div>
        <div class="col-lg-6">
          <div class="card et-card p-4 bg-white">
            <h4 class="fw-bold mb-3">Change Password</h4>
            <form id="pwForm" class="vstack gap-3">
              <div><label class="form-label small fw-semibold">Current Password</label><input type="password" id="curPw" class="form-control" required /></div>
              <div><label class="form-label small fw-semibold">New Password (min 6 chars)</label><input type="password" id="newPw" class="form-control" required /></div>
              <button type="submit" class="btn btn-primary fw-semibold">Update Password</button>
            </form>
          </div>
        </div>
      </div>`
    );

    document.getElementById('pwForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await api.put('/auth/change-password', {
          currentPassword: document.getElementById('curPw').value,
          newPassword: document.getElementById('newPw').value,
        });
        showToast('Password updated successfully');
        e.target.reset();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  }

  // --- Admin Views ---
  async function renderAdminDashboard(route) {
    renderLayout(route, '<div class="text-center py-5"><div class="spinner-border text-primary"></div></div>');
    const data = await api.get('/dashboard/admin');
    const k = data.kpis;
    document.getElementById('pageContent').innerHTML = `
      <div class="mb-4"><h3 class="fw-bold mb-1">Admin Dashboard</h3><p class="small text-secondary mb-0">Institution-wide academic overview</p></div>
      <div class="row g-3 mb-4">
        <div class="col-6 col-lg-3"><div class="card et-stat-card et-stat-blue p-3 bg-white"><div class="text-muted small fw-semibold">ACTIVE STUDENTS</div><div class="h2 fw-bold mt-1 mb-0">${k.totalStudents}</div></div></div>
        <div class="col-6 col-lg-3"><div class="card et-stat-card et-stat-emerald p-3 bg-white"><div class="text-muted small fw-semibold">FACULTY</div><div class="h2 fw-bold mt-1 mb-0">${k.totalTeachers}</div></div></div>
        <div class="col-6 col-lg-3"><div class="card et-stat-card et-stat-amber p-3 bg-white"><div class="text-muted small fw-semibold">CLASSES</div><div class="h2 fw-bold mt-1 mb-0">${k.totalClasses}</div><small class="text-muted">${k.totalSubjects} subjects</small></div></div>
        <div class="col-6 col-lg-3"><div class="card et-stat-card et-stat-red p-3 bg-white"><div class="text-muted small fw-semibold">DEFAULTERS (&lt;75%)</div><div class="h2 fw-bold mt-1 mb-0 text-danger">${k.defaultersCount}</div></div></div>
      </div>
      <div class="row g-4 mb-4">
        <div class="col-lg-6"><div class="card et-card p-3 bg-white"><h6 class="fw-bold mb-3">Attendance Trend (Last 10 Days)</h6><canvas id="attChart" height="170"></canvas></div></div>
        <div class="col-lg-6"><div class="card et-card p-3 bg-white"><h6 class="fw-bold mb-3">Students per Class</h6><canvas id="clsChart" height="170"></canvas></div></div>
      </div>
      <div class="card et-card p-3 bg-white">
        <h6 class="fw-bold mb-3">Recent Announcements</h6>
        ${(data.announcements || []).map((a) => `<div class="border-bottom py-2"><div class="fw-semibold small">${esc(a.title)} <span class="badge text-bg-primary ms-1">${esc(a.target_type)}</span></div><div class="small text-secondary">${esc(a.content)}</div></div>`).join('') || '<p class="small text-muted mb-0">No announcements.</p>'}
      </div>`;

    activeCharts.push(
      new Chart(document.getElementById('attChart'), {
        type: 'bar',
        data: {
          labels: data.attendanceTrend.map((x) => x.date),
          datasets: [
            { label: 'Present', data: data.attendanceTrend.map((x) => x.present), backgroundColor: '#2563eb' },
            { label: 'Absent', data: data.attendanceTrend.map((x) => x.absent), backgroundColor: '#dc2626' },
          ],
        },
      }),
      new Chart(document.getElementById('clsChart'), {
        type: 'bar',
        data: {
          labels: data.classDistribution.map((x) => x.className),
          datasets: [{ label: 'Students', data: data.classDistribution.map((x) => x.students), backgroundColor: '#1d4ed8' }],
        },
      })
    );
  }

  async function renderAdminStudents(route) {
    renderLayout(route, '<div class="text-center py-5"><div class="spinner-border text-primary"></div></div>');
    const [classes, sections] = await Promise.all([api.get('/academics/classes'), api.get('/academics/sections')]);
    let page = 1;
    let search = '';
    let classId = '';

    async function load() {
      const q = new URLSearchParams({ page, limit: 10, search, classId });
      const res = await api.get(`/students?${q.toString()}`);
      const rows = res.items || [];
      const pag = res.pagination || {};
      document.getElementById('studentsBody').innerHTML = rows
        .map(
          (r) => `
        <tr>
          <td>${esc(r.admission_no)}</td>
          <td class="fw-semibold">${esc(r.full_name)}</td>
          <td>${esc(r.email)}</td>
          <td><span class="badge text-bg-primary">${esc(r.class_name)} - ${esc(r.section_name)}</span></td>
          <td>${esc(r.roll_no)}</td>
          <td>
            <button class="btn btn-sm btn-outline-primary view-st" data-id="${r.id}" title="View"><i class="bi bi-eye"></i></button>
            <button class="btn btn-sm btn-outline-secondary edit-st" data-id="${r.id}" title="Edit"><i class="bi bi-pencil"></i></button>
            <button class="btn btn-sm btn-outline-danger del-st" data-id="${r.id}" data-name="${esc(r.full_name)}" title="Remove"><i class="bi bi-trash"></i></button>
          </td>
        </tr>`
        )
        .join('') || '<tr><td colspan="6" class="text-center text-muted py-4">No students found</td></tr>';

      document.getElementById('stPagInfo').textContent = `Page ${pag.page || 1} of ${pag.totalPages || 1} (${pag.total || 0} students)`;
      document.getElementById('prevSt').disabled = (pag.page || 1) <= 1;
      document.getElementById('nextSt').disabled = (pag.page || 1) >= (pag.totalPages || 1);

      document.querySelectorAll('.view-st').forEach((b) =>
        b.addEventListener('click', async () => {
          const st = await api.get(`/students/${b.dataset.id}`);
          openModal(
            'Student Profile & Parents',
            `<p><strong>Name:</strong> ${esc(st.full_name)}</p><p><strong>Adm No:</strong> ${esc(st.admission_no)}</p><p><strong>Class:</strong> ${esc(st.class_name)} - ${esc(st.section_name)}</p><p><strong>Email:</strong> ${esc(st.email)}</p>
             <hr/><h6>Linked Parents / Guardians</h6>
             <div id="gList">${(st.guardians || []).map((g) => `<div class="small border rounded p-2 mb-1">${esc(g.full_name)} (${esc(g.relationship)}) — ${esc(g.email)}</div>`).join('') || '<p class="small text-muted">None</p>'}</div>
             <hr/><h6>Add / Link Parent</h6>
             <form id="linkGForm" class="row g-2">
               <div class="col-sm-4"><input id="lgName" class="form-control form-control-sm" placeholder="Parent Name" required /></div>
               <div class="col-sm-4"><input id="lgEmail" type="email" class="form-control form-control-sm" placeholder="Parent Email" required /></div>
               <div class="col-sm-2"><select id="lgRel" class="form-select form-select-sm"><option>Father</option><option>Mother</option><option>Guardian</option></select></div>
               <div class="col-sm-2"><button type="submit" class="btn btn-primary btn-sm w-100">Add</button></div>
             </form>`
          );
          document.getElementById('linkGForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            try {
              await api.post(`/students/${b.dataset.id}/guardians`, {
                fullName: document.getElementById('lgName').value,
                email: document.getElementById('lgEmail').value,
                relationship: document.getElementById('lgRel').value,
              });
              closeModal();
              showToast('Parent linked to student');
              load();
            } catch (err) {
              showToast(err.message, 'error');
            }
          });
        })
      );

      document.querySelectorAll('.edit-st').forEach((b) =>
        b.addEventListener('click', async () => {
          const st = await api.get(`/students/${b.dataset.id}`);
          openModal(
            'Edit Student',
            `<form id="editStForm" class="row g-2">
              <div class="col-sm-6"><label class="form-label small">Full Name</label><input id="eStName" class="form-control form-control-sm" value="${esc(st.full_name)}" required /></div>
              <div class="col-sm-6"><label class="form-label small">Phone</label><input id="eStPhone" class="form-control form-control-sm" value="${esc(st.phone || '')}" /></div>
              <div class="col-sm-4"><label class="form-label small">Roll No</label><input id="eStRoll" class="form-control form-control-sm" value="${esc(st.roll_no)}" required /></div>
              <div class="col-sm-4"><label class="form-label small">Class</label><select id="eStCls" class="form-select form-select-sm">${classes.map((c) => `<option value="${c.id}" ${Number(c.id) === Number(st.class_id) ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>
              <div class="col-sm-4"><label class="form-label small">Section</label><select id="eStSec" class="form-select form-select-sm">${sections.map((s) => `<option value="${s.id}" ${Number(s.id) === Number(st.section_id) ? 'selected' : ''}>${esc(s.class_name)} - ${esc(s.name)}</option>`).join('')}</select></div>
              <div class="col-12 text-end mt-3"><button type="submit" class="btn btn-primary btn-sm">Save Changes</button></div>
            </form>`
          );
          document.getElementById('editStForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            try {
              await api.put(`/students/${b.dataset.id}`, {
                fullName: document.getElementById('eStName').value,
                phone: document.getElementById('eStPhone').value,
                rollNo: document.getElementById('eStRoll').value,
                classId: Number(document.getElementById('eStCls').value),
                sectionId: Number(document.getElementById('eStSec').value),
                gender: st.gender || 'Male',
              });
              closeModal();
              showToast('Student updated');
              load();
            } catch (err) {
              showToast(err.message, 'error');
            }
          });
        })
      );

      document.querySelectorAll('.del-st').forEach((b) =>
        b.addEventListener('click', () => {
          openModal(
            'Remove Student',
            `<p>Are you sure you want to permanently remove <strong>${esc(b.dataset.name)}</strong>?</p>
             <div class="text-end"><button class="btn btn-danger" id="confirmDelSt">Remove</button></div>`
          );
          document.getElementById('confirmDelSt').addEventListener('click', async () => {
            try {
              await api.del(`/students/${b.dataset.id}`);
              closeModal();
              showToast('Student removed permanently');
              load();
            } catch (err) {
              showToast(err.message, 'error');
            }
          });
        })
      );
    }

    document.getElementById('pageContent').innerHTML = `
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div><h3 class="fw-bold mb-0">Students Management</h3><p class="small text-secondary mb-0">Admit students, view guardians, or bulk import CSV</p></div>
        <div class="d-flex gap-2">
          <button class="btn btn-outline-secondary btn-sm" id="btnCsv"><i class="bi bi-upload"></i> Bulk CSV</button>
          <button class="btn btn-primary btn-sm" id="btnAdmit"><i class="bi bi-plus-lg"></i> Admit Student</button>
        </div>
      </div>
      <div class="card et-card p-3 bg-white">
        <div class="row g-2 mb-3">
          <div class="col-sm-6"><input id="stSearch" class="form-control form-control-sm" placeholder="Search name, email, admission no..." /></div>
          <div class="col-sm-4"><select id="stClass" class="form-select form-select-sm"><option value="">All Classes</option>${classes.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></div>
        </div>
        <div class="table-responsive">
          <table class="table table-hover align-middle small">
            <thead class="table-light"><tr><th>Adm No</th><th>Name</th><th>Email</th><th>Class</th><th>Roll</th><th>Actions</th></tr></thead>
            <tbody id="studentsBody"></tbody>
          </table>
        </div>
        <div class="d-flex justify-content-between align-items-center small text-secondary mt-2">
          <span id="stPagInfo"></span>
          <div class="btn-group btn-group-sm"><button class="btn btn-outline-secondary" id="prevSt">Prev</button><button class="btn btn-outline-secondary" id="nextSt">Next</button></div>
        </div>
      </div>`;

    document.getElementById('stSearch').addEventListener('input', (e) => { search = e.target.value; page = 1; load(); });
    document.getElementById('stClass').addEventListener('change', (e) => { classId = e.target.value; page = 1; load(); });
    document.getElementById('prevSt').addEventListener('click', () => { page--; load(); });
    document.getElementById('nextSt').addEventListener('click', () => { page++; load(); });

    document.getElementById('btnAdmit').addEventListener('click', () => {
      const rand = Math.floor(100 + Math.random() * 900);
      openModal(
        'Admit New Student',
        `<form id="admitForm" class="row g-2">
          <div class="col-sm-6"><label class="form-label small">Full Name</label><input id="aName" class="form-control form-control-sm" required /></div>
          <div class="col-sm-6"><label class="form-label small">Email</label><input id="aEmail" type="email" class="form-control form-control-sm" required /></div>
          <div class="col-sm-6"><label class="form-label small">Admission No</label><input id="aAdm" class="form-control form-control-sm" value="ADM2026${rand}" required /></div>
          <div class="col-sm-6"><label class="form-label small">Roll No</label><input id="aRoll" class="form-control form-control-sm" required /></div>
          <div class="col-sm-6"><label class="form-label small">Class</label><select id="aCls" class="form-select form-select-sm" required>${classes.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></div>
          <div class="col-sm-6"><label class="form-label small">Section</label><select id="aSec" class="form-select form-select-sm" required>${sections.map((s) => `<option value="${s.id}">${esc(s.class_name)} - ${esc(s.name)}</option>`).join('')}</select></div>
          <div class="col-12 border-top pt-2 mt-2"><small class="fw-bold text-secondary">Parent / Guardian (Optional)</small></div>
          <div class="col-sm-4"><input id="aGName" class="form-control form-control-sm" placeholder="Parent Name" /></div>
          <div class="col-sm-5"><input id="aGEmail" type="email" class="form-control form-control-sm" placeholder="Parent Email" /></div>
          <div class="col-sm-3"><select id="aGRel" class="form-select form-select-sm"><option>Father</option><option>Mother</option><option>Guardian</option></select></div>
          <div class="col-12 text-end mt-3"><button type="submit" class="btn btn-primary btn-sm">Admit Student</button></div>
        </form>`
      );
      document.getElementById('admitForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          const payload = {
            fullName: document.getElementById('aName').value,
            email: document.getElementById('aEmail').value,
            admissionNo: document.getElementById('aAdm').value,
            rollNo: document.getElementById('aRoll').value,
            classId: Number(document.getElementById('aCls').value),
            sectionId: Number(document.getElementById('aSec').value),
            admissionDate: new Date().toISOString().slice(0, 10),
          };
          const gEmail = document.getElementById('aGEmail').value.trim();
          if (gEmail) {
            payload.guardian = {
              fullName: document.getElementById('aGName').value.trim() || 'Parent',
              email: gEmail,
              relationship: document.getElementById('aGRel').value,
            };
          }
          await api.post('/students', payload);
          closeModal();
          showToast('Student admitted');
          load();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });

    document.getElementById('btnCsv').addEventListener('click', () => {
      openModal(
        'Bulk CSV Student Import',
        `<form id="csvForm" class="vstack gap-2">
          <small class="text-secondary">Columns: full_name,email,admission_no,roll_no,class_code,section_name</small>
          <textarea id="csvInput" rows="5" class="form-control font-monospace small" placeholder="full_name,email,admission_no,roll_no,class_code,section_name&#10;Riya,riya.csv@edutrack.edu,ADM991,21,MCA-S1,A" required></textarea>
          <div id="csvOut" class="small"></div>
          <button type="submit" class="btn btn-primary btn-sm">Import CSV</button>
        </form>`
      );
      document.getElementById('csvForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          const r = await api.post('/students/bulk-import', { csvText: document.getElementById('csvInput').value });
          document.getElementById('csvOut').innerHTML = `<div class="alert alert-info py-2">Created: ${r.createdCount}, Failed: ${r.failedCount}</div>`;
          load();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });

    load();
  }

  async function renderAdminTeachers(route) {
    renderLayout(route, '<div class="text-center py-5"><div class="spinner-border text-primary"></div></div>');
    async function load() {
      const res = await api.get('/teachers?limit=100');
      const rows = res.items || [];
      document.getElementById('pageContent').innerHTML = `
        <div class="d-flex justify-content-between align-items-center mb-3">
          <div><h3 class="fw-bold mb-0">Faculty Management</h3><p class="small text-secondary mb-0">Teacher profiles and workload</p></div>
          <button class="btn btn-primary btn-sm" id="btnAddTeacher"><i class="bi bi-plus-lg"></i> Add Teacher</button>
        </div>
        <div class="card et-card p-3 bg-white">
          <div class="table-responsive">
            <table class="table table-hover align-middle small">
              <thead class="table-light"><tr><th>Code</th><th>Name</th><th>Email</th><th>Department</th><th>Workload</th><th>Actions</th></tr></thead>
              <tbody>
                ${rows
                  .map(
                    (t) => `
                  <tr>
                    <td>${esc(t.employee_code)}</td>
                    <td class="fw-semibold">${esc(t.full_name)}</td>
                    <td>${esc(t.email)}</td>
                    <td>${esc(t.department)}</td>
                    <td><span class="badge text-bg-primary">${t.assignment_count} subj / ${t.weekly_periods} hrs</span></td>
                    <td>
                      <button class="btn btn-sm btn-outline-primary wl-btn" data-id="${t.id}" title="Workload"><i class="bi bi-briefcase"></i></button>
                      <button class="btn btn-sm btn-outline-secondary edit-t" data-id="${t.id}" data-name="${esc(t.full_name)}" data-dept="${esc(t.department)}" data-qual="${esc(t.qualification)}" data-phone="${esc(t.phone || '')}" title="Edit"><i class="bi bi-pencil"></i></button>
                      <button class="btn btn-sm btn-outline-danger del-t" data-id="${t.id}" data-name="${esc(t.full_name)}" title="Remove"><i class="bi bi-trash"></i></button>
                    </td>
                  </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>`;

      document.querySelectorAll('.wl-btn').forEach((b) =>
        b.addEventListener('click', async () => {
          const w = await api.get(`/teachers/${b.dataset.id}/workload`);
          openModal(
            'Faculty Workload',
            `<p><strong>${esc(w.teacher.full_name)}</strong> (${esc(w.teacher.department)}) — ${w.weeklyPeriods} hrs/week</p>
             ${(w.assignments || []).map((a) => `<div class="border rounded p-2 mb-1 small">${esc(a.subject_code)} ${esc(a.subject_name)} — ${esc(a.class_name)}-${esc(a.section_name)}</div>`).join('')}`
          );
        })
      );

      document.querySelectorAll('.edit-t').forEach((b) =>
        b.addEventListener('click', () => {
          openModal(
            'Edit Teacher',
            `<form id="editTForm" class="vstack gap-2">
              <input id="eTName" class="form-control form-control-sm" value="${esc(b.dataset.name)}" placeholder="Full Name" required />
              <input id="eTPhone" class="form-control form-control-sm" value="${esc(b.dataset.phone)}" placeholder="Phone" />
              <input id="eTDept" class="form-control form-control-sm" value="${esc(b.dataset.dept)}" placeholder="Department" required />
              <input id="eTQual" class="form-control form-control-sm" value="${esc(b.dataset.qual)}" placeholder="Qualification" required />
              <button type="submit" class="btn btn-primary btn-sm">Save Changes</button>
            </form>`
          );
          document.getElementById('editTForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            try {
              await api.put(`/teachers/${b.dataset.id}`, {
                fullName: document.getElementById('eTName').value,
                phone: document.getElementById('eTPhone').value,
                department: document.getElementById('eTDept').value,
                qualification: document.getElementById('eTQual').value,
              });
              closeModal();
              showToast('Teacher updated');
              load();
            } catch (err) {
              showToast(err.message, 'error');
            }
          });
        })
      );

      document.querySelectorAll('.del-t').forEach((b) =>
        b.addEventListener('click', () => {
          openModal(
            'Remove Teacher',
            `<p>Permanently remove <strong>${esc(b.dataset.name)}</strong>?</p><div class="text-end"><button class="btn btn-danger" id="confirmDelT">Remove</button></div>`
          );
          document.getElementById('confirmDelT').addEventListener('click', async () => {
            await api.del(`/teachers/${b.dataset.id}`);
            closeModal();
            showToast('Teacher removed permanently');
            load();
          });
        })
      );

      document.getElementById('btnAddTeacher').addEventListener('click', () => {
        openModal(
          'Add Teacher',
          `<form id="tForm" class="vstack gap-2">
            <input id="tName" class="form-control form-control-sm" placeholder="Full Name" required />
            <input id="tEmail" type="email" class="form-control form-control-sm" placeholder="Email" required />
            <input id="tCode" class="form-control form-control-sm" placeholder="Employee Code (e.g. EMP202699)" required />
            <input id="tDept" class="form-control form-control-sm" value="Computer Applications" required />
            <input id="tQual" class="form-control form-control-sm" value="M.Tech CSE" required />
            <button type="submit" class="btn btn-primary btn-sm">Save Teacher</button>
          </form>`
        );
        document.getElementById('tForm').addEventListener('submit', async (e) => {
          e.preventDefault();
          try {
            await api.post('/teachers', {
              fullName: document.getElementById('tName').value,
              email: document.getElementById('tEmail').value,
              employeeCode: document.getElementById('tCode').value,
              department: document.getElementById('tDept').value,
              qualification: document.getElementById('tQual').value,
              joiningDate: new Date().toISOString().slice(0, 10),
            });
            closeModal();
            showToast('Teacher added');
            load();
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
      });
    }
    load();
  }

  async function renderAdminAcademics(route) {
    renderLayout(route, '<div class="text-center py-5"><div class="spinner-border text-primary"></div></div>');
    async function load() {
      const [sessions, classes, sections, subjects] = await Promise.all([
        api.get('/academics/sessions'),
        api.get('/academics/classes'),
        api.get('/academics/sections'),
        api.get('/academics/subjects'),
      ]);
      document.getElementById('pageContent').innerHTML = `
        <h3 class="fw-bold mb-3">Academic Structure</h3>
        <div class="row g-3">
          <div class="col-md-6">
            <div class="card et-card p-3 bg-white">
              <div class="d-flex justify-content-between align-items-center mb-2"><h6 class="fw-bold mb-0">Sessions</h6></div>
              <form id="addSessForm" class="row g-1 mb-2">
                <div class="col-4"><input id="sName" class="form-control form-control-sm" placeholder="2027-28" required /></div>
                <div class="col-3"><input id="sStart" type="date" class="form-control form-control-sm" required /></div>
                <div class="col-3"><input id="sEnd" type="date" class="form-control form-control-sm" required /></div>
                <div class="col-2"><button class="btn btn-primary btn-sm w-100">Add</button></div>
              </form>
              ${sessions.map((s) => `<div class="small py-1 border-bottom d-flex justify-content-between align-items-center"><span>${esc(s.name)} (${s.start_date} to ${s.end_date})</span>${s.is_current ? '<span class="badge text-bg-success">Current</span>' : `<button class="btn btn-xs btn-outline-primary set-cur" data-id="${s.id}">Set Current</button>`}</div>`).join('')}
            </div>
          </div>
          <div class="col-md-6">
            <div class="card et-card p-3 bg-white">
              <h6 class="fw-bold mb-2">Classes</h6>
              <form id="addClsForm" class="row g-1 mb-2">
                <div class="col-4"><select id="cSess" class="form-select form-select-sm">${sessions.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select></div>
                <div class="col-4"><input id="cName" class="form-control form-control-sm" placeholder="Class Name" required /></div>
                <div class="col-2"><input id="cCode" class="form-control form-control-sm" placeholder="Code" required /></div>
                <div class="col-2"><button class="btn btn-primary btn-sm w-100">Add</button></div>
              </form>
              ${classes.map((c) => `<div class="small py-1 border-bottom d-flex justify-content-between align-items-center"><span>${esc(c.code)} — ${esc(c.name)} (${c.student_count})</span><button class="btn btn-sm p-0 text-danger del-cls" data-id="${c.id}"><i class="bi bi-trash"></i></button></div>`).join('')}
            </div>
          </div>
          <div class="col-md-6">
            <div class="card et-card p-3 bg-white">
              <h6 class="fw-bold mb-2">Sections</h6>
              <form id="addSecForm" class="row g-1 mb-2">
                <div class="col-5"><select id="secCls" class="form-select form-select-sm">${classes.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></div>
                <div class="col-3"><input id="secName" class="form-control form-control-sm" placeholder="Sec (C)" required /></div>
                <div class="col-2"><input id="secCap" type="number" value="40" class="form-control form-control-sm" required /></div>
                <div class="col-2"><button class="btn btn-primary btn-sm w-100">Add</button></div>
              </form>
              ${sections.map((s) => `<div class="small py-1 border-bottom d-flex justify-content-between align-items-center"><span>${esc(s.class_name)} — Sec ${esc(s.name)} (Cap: ${s.capacity})</span><button class="btn btn-sm p-0 text-danger del-sec" data-id="${s.id}"><i class="bi bi-trash"></i></button></div>`).join('')}
            </div>
          </div>
          <div class="col-md-6">
            <div class="card et-card p-3 bg-white">
              <h6 class="fw-bold mb-2">Subjects</h6>
              <form id="addSubForm" class="row g-1 mb-2">
                <div class="col-3"><input id="subCode" class="form-control form-control-sm" placeholder="CS107" required /></div>
                <div class="col-5"><input id="subName" class="form-control form-control-sm" placeholder="Subject Name" required /></div>
                <div class="col-2"><input id="subCred" type="number" value="4" class="form-control form-control-sm" required /></div>
                <div class="col-2"><button class="btn btn-primary btn-sm w-100">Add</button></div>
              </form>
              ${subjects.map((s) => `<div class="small py-1 border-bottom d-flex justify-content-between align-items-center"><span>${esc(s.code)} — ${esc(s.name)} (${s.credits} cr)</span><button class="btn btn-sm p-0 text-danger del-sub" data-id="${s.id}"><i class="bi bi-trash"></i></button></div>`).join('')}
            </div>
          </div>
        </div>`;

      document.getElementById('addSessForm').addEventListener('submit', async (e) => { e.preventDefault(); await api.post('/academics/sessions', { name: document.getElementById('sName').value, startDate: document.getElementById('sStart').value, endDate: document.getElementById('sEnd').value }); showToast('Session added'); load(); });
      document.querySelectorAll('.set-cur').forEach((b) => b.addEventListener('click', async () => { await api.patch(`/academics/sessions/${b.dataset.id}/current`, {}); showToast('Current session updated'); load(); }));
      document.getElementById('addClsForm').addEventListener('submit', async (e) => { e.preventDefault(); await api.post('/academics/classes', { sessionId: Number(document.getElementById('cSess').value), name: document.getElementById('cName').value, code: document.getElementById('cCode').value }); showToast('Class added'); load(); });
      document.querySelectorAll('.del-cls').forEach((b) => b.addEventListener('click', async () => { await api.del(`/academics/classes/${b.dataset.id}`); showToast('Class removed'); load(); }));
      document.getElementById('addSecForm').addEventListener('submit', async (e) => { e.preventDefault(); await api.post('/academics/sections', { classId: Number(document.getElementById('secCls').value), name: document.getElementById('secName').value, capacity: Number(document.getElementById('secCap').value) }); showToast('Section added'); load(); });
      document.querySelectorAll('.del-sec').forEach((b) => b.addEventListener('click', async () => { await api.del(`/academics/sections/${b.dataset.id}`); showToast('Section removed'); load(); }));
      document.getElementById('addSubForm').addEventListener('submit', async (e) => { e.preventDefault(); await api.post('/academics/subjects', { code: document.getElementById('subCode').value, name: document.getElementById('subName').value, credits: Number(document.getElementById('subCred').value) }); showToast('Subject added'); load(); });
      document.querySelectorAll('.del-sub').forEach((b) => b.addEventListener('click', async () => { await api.del(`/academics/subjects/${b.dataset.id}`); showToast('Subject removed'); load(); }));
    }
    load();
  }

  async function renderAdminTeacherAssignments(route) {
    renderLayout(route, '<div class="text-center py-5"><div class="spinner-border text-primary"></div></div>');
    async function load() {
      const [list, teachersRes, sections, subjects] = await Promise.all([
        api.get('/teachers/assignments'),
        api.get('/teachers?limit=100'),
        api.get('/academics/sections'),
        api.get('/academics/subjects'),
      ]);
      const teachers = teachersRes.items || [];
      document.getElementById('pageContent').innerHTML = `
        <h3 class="fw-bold mb-3">Teacher Assignments</h3>
        <div class="card et-card p-3 bg-white mb-3">
          <form id="taForm" class="row g-2 align-items-end">
            <div class="col-md-4"><label class="form-label small">Teacher</label><select id="taT" class="form-select form-select-sm">${teachers.map((t) => `<option value="${t.id}">${esc(t.full_name)}</option>`).join('')}</select></div>
            <div class="col-md-4"><label class="form-label small">Section</label><select id="taSec" class="form-select form-select-sm">${sections.map((s) => `<option value="${s.id}" data-cls="${s.class_id}">${esc(s.class_name)} - ${esc(s.name)}</option>`).join('')}</select></div>
            <div class="col-md-3"><label class="form-label small">Subject</label><select id="taSub" class="form-select form-select-sm">${subjects.map((s) => `<option value="${s.id}">${esc(s.code)} - ${esc(s.name)}</option>`).join('')}</select></div>
            <div class="col-md-1"><button class="btn btn-primary btn-sm w-100">Assign</button></div>
          </form>
        </div>
        <div class="card et-card p-3 bg-white">
          <div class="table-responsive">
            <table class="table table-hover small align-middle">
              <thead class="table-light"><tr><th>Teacher</th><th>Class</th><th>Section</th><th>Subject</th><th>Students</th><th>Action</th></tr></thead>
              <tbody>${list.map((a) => `<tr><td class="fw-semibold">${esc(a.teacher_name)}</td><td>${esc(a.class_name)}</td><td>${esc(a.section_name)}</td><td>${esc(a.subject_code)} - ${esc(a.subject_name)}</td><td>${a.student_count}</td><td><button class="btn btn-sm btn-outline-danger del-ta" data-id="${a.id}"><i class="bi bi-trash"></i></button></td></tr>`).join('')}</tbody>
            </table>
          </div>
        </div>`;

      document.getElementById('taForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const sel = document.getElementById('taSec');
        await api.post('/teachers/assignments', {
          teacherId: Number(document.getElementById('taT').value),
          classId: Number(sel.options[sel.selectedIndex].dataset.cls),
          sectionId: Number(sel.value),
          subjectId: Number(document.getElementById('taSub').value),
        });
        showToast('Teacher assigned');
        load();
      });
      document.querySelectorAll('.del-ta').forEach((b) => b.addEventListener('click', async () => { await api.del(`/teachers/assignments/${b.dataset.id}`); showToast('Assignment removed'); load(); }));
    }
    load();
  }

  async function renderAdminTimetable(route) {
    renderLayout(route, '<div class="text-center py-5"><div class="spinner-border text-primary"></div></div>');
    const [sections, subjects, teachersRes] = await Promise.all([
      api.get('/academics/sections'),
      api.get('/academics/subjects'),
      api.get('/teachers?limit=100'),
    ]);
    const teachers = teachersRes.items || [];
    let secId = sections[0] ? String(sections[0].id) : '';

    async function loadSlots() {
      const slots = await api.get(`/timetable${secId ? `?sectionId=${secId}` : ''}`);
      document.getElementById('ttWrap').innerHTML = renderTimetableMatrix(slots, 'admin', true);
      document.querySelectorAll('.del-slot').forEach((b) =>
        b.addEventListener('click', async () => {
          await api.del(`/timetable/${b.dataset.id}`);
          showToast('Slot removed');
          loadSlots();
        })
      );
    }

    document.getElementById('pageContent').innerHTML = `
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div><h3 class="fw-bold mb-0">Timetable Builder</h3><p class="small text-secondary mb-0">Clash-free weekly schedule</p></div>
        <select id="ttSecFilter" class="form-select form-select-sm" style="max-width:240px">${sections.map((s) => `<option value="${s.id}">${esc(s.class_name)} - Sec ${esc(s.name)}</option>`).join('')}</select>
      </div>
      <div class="card et-card p-3 bg-white mb-3">
        <form id="ttForm" class="row g-2 align-items-end">
          <div class="col-6 col-md-2"><label class="form-label small">Section</label><select id="ttSec" class="form-select form-select-sm">${sections.map((s) => `<option value="${s.id}" data-cls="${s.class_id}">${esc(s.class_name)}-${esc(s.name)}</option>`).join('')}</select></div>
          <div class="col-6 col-md-2"><label class="form-label small">Subject</label><select id="ttSub" class="form-select form-select-sm">${subjects.map((s) => `<option value="${s.id}">${esc(s.code)}</option>`).join('')}</select></div>
          <div class="col-6 col-md-2"><label class="form-label small">Teacher</label><select id="ttTea" class="form-select form-select-sm">${teachers.map((t) => `<option value="${t.id}">${esc(t.full_name)}</option>`).join('')}</select></div>
          <div class="col-6 col-md-2"><label class="form-label small">Day</label><select id="ttDay" class="form-select form-select-sm">${['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'].map((d) => `<option>${d}</option>`).join('')}</select></div>
          <div class="col-4 col-md-1"><label class="form-label small">Period</label><input id="ttPer" type="number" min="1" max="10" value="1" class="form-control form-control-sm" /></div>
          <div class="col-4 col-md-1"><label class="form-label small">Start</label><input id="ttSt" type="time" value="09:00" class="form-control form-control-sm" /></div>
          <div class="col-4 col-md-1"><label class="form-label small">End</label><input id="ttEn" type="time" value="09:55" class="form-control form-control-sm" /></div>
          <div class="col-12 col-md-1"><button type="submit" class="btn btn-primary btn-sm w-100">Add</button></div>
        </form>
      </div>
      <div id="ttWrap"></div>`;

    document.getElementById('ttSecFilter').addEventListener('change', (e) => { secId = e.target.value; loadSlots(); });
    document.getElementById('ttForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const sel = document.getElementById('ttSec');
      const clsId = sel.options[sel.selectedIndex].dataset.cls;
      try {
        await api.post('/timetable', {
          classId: Number(clsId),
          sectionId: Number(sel.value),
          subjectId: Number(document.getElementById('ttSub').value),
          teacherId: Number(document.getElementById('ttTea').value),
          dayOfWeek: document.getElementById('ttDay').value,
          periodNumber: Number(document.getElementById('ttPer').value),
          startTime: document.getElementById('ttSt').value,
          endTime: document.getElementById('ttEn').value,
        });
        showToast('Slot added');
        loadSlots();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
    loadSlots();
  }

  async function renderAdminExams(route) {
    renderLayout(route, '<div class="text-center py-5"><div class="spinner-border text-primary"></div></div>');
    const [sessions, classes, subjects] = await Promise.all([
      api.get('/academics/sessions'),
      api.get('/academics/classes'),
      api.get('/academics/subjects'),
    ]);
    async function load() {
      const exams = await api.get('/exams');
      document.getElementById('pageContent').innerHTML = `
        <div class="d-flex justify-content-between align-items-center mb-3">
          <div><h3 class="fw-bold mb-0">Examinations</h3><p class="small text-secondary mb-0">Create, edit, or remove exams and schedule subjects</p></div>
          <button class="btn btn-primary btn-sm" id="btnAddExam"><i class="bi bi-plus-lg"></i> Create Exam</button>
        </div>
        ${exams.map((ex) => `
          <div class="card et-card p-3 bg-white mb-3">
            <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
              <div><h5 class="fw-bold mb-0">${esc(ex.name)}</h5><small class="text-secondary">${esc(ex.session_name)} | ${ex.start_date} to ${ex.end_date}</small></div>
              <div class="d-flex align-items-center gap-1">
                <span class="badge text-bg-primary me-1">${esc(ex.exam_type)}</span>
                <button class="btn btn-sm btn-outline-primary add-es" data-id="${ex.id}">+ Subject</button>
                <button class="btn btn-sm btn-outline-secondary edit-ex" data-id="${ex.id}" data-name="${esc(ex.name)}" data-type="${esc(ex.exam_type)}" data-st="${ex.start_date}" data-en="${ex.end_date}"><i class="bi bi-pencil"></i></button>
                <button class="btn btn-sm btn-outline-danger del-ex" data-id="${ex.id}" data-name="${esc(ex.name)}"><i class="bi bi-trash"></i></button>
              </div>
            </div>
            <div class="row g-2">
              ${(ex.subjects || []).map((s) => `<div class="col-md-4"><div class="border rounded p-2 small"><strong>${esc(s.class_name)} — ${esc(s.subject_code)}</strong><div class="text-secondary">${esc(s.subject_name)}</div><div class="text-muted">Max: ${s.max_marks} | Pass: ${s.pass_marks}</div></div></div>`).join('') || '<div class="col-12 small text-muted">No subjects scheduled.</div>'}
            </div>
          </div>`).join('')}`;

      document.getElementById('btnAddExam').addEventListener('click', () => {
        openModal('Create Exam', `<form id="exForm" class="vstack gap-2"><select id="exSess" class="form-select form-select-sm">${sessions.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select><input id="exName" class="form-control form-control-sm" placeholder="Exam Name" required /><select id="exType" class="form-select form-select-sm"><option value="mid_term">Mid Term</option><option value="unit_test">Unit Test</option><option value="final">Final</option><option value="practical">Practical</option></select><div class="row g-2"><div class="col-6"><input id="exSt" type="date" class="form-control form-control-sm" required /></div><div class="col-6"><input id="exEn" type="date" class="form-control form-control-sm" required /></div></div><button class="btn btn-primary btn-sm">Create Exam</button></form>`);
        document.getElementById('exForm').addEventListener('submit', async (e) => {
          e.preventDefault();
          await api.post('/exams', { sessionId: Number(document.getElementById('exSess').value), name: document.getElementById('exName').value, examType: document.getElementById('exType').value, startDate: document.getElementById('exSt').value, endDate: document.getElementById('exEn').value });
          closeModal(); showToast('Exam created'); load();
        });
      });

      document.querySelectorAll('.edit-ex').forEach((b) => b.addEventListener('click', () => {
        openModal('Edit Exam', `<form id="eExForm" class="vstack gap-2"><input id="eExName" class="form-control form-control-sm" value="${esc(b.dataset.name)}" required /><select id="eExType" class="form-select form-select-sm">${['mid_term', 'unit_test', 'final', 'practical'].map((t) => `<option value="${t}" ${t === b.dataset.type ? 'selected' : ''}>${t}</option>`).join('')}</select><div class="row g-2"><div class="col-6"><input id="eExSt" type="date" class="form-control form-control-sm" value="${b.dataset.st}" required /></div><div class="col-6"><input id="eExEn" type="date" class="form-control form-control-sm" value="${b.dataset.en}" required /></div></div><button class="btn btn-primary btn-sm">Save Changes</button></form>`);
        document.getElementById('eExForm').addEventListener('submit', async (e) => {
          e.preventDefault();
          await api.put(`/exams/${b.dataset.id}`, { name: document.getElementById('eExName').value, examType: document.getElementById('eExType').value, startDate: document.getElementById('eExSt').value, endDate: document.getElementById('eExEn').value });
          closeModal(); showToast('Exam updated'); load();
        });
      }));

      document.querySelectorAll('.del-ex').forEach((b) => b.addEventListener('click', async () => {
        await api.del(`/exams/${b.dataset.id}`);
        showToast('Exam removed'); load();
      }));

      document.querySelectorAll('.add-es').forEach((b) => b.addEventListener('click', () => {
        openModal('Schedule Exam Subject', `<form id="esForm" class="vstack gap-2"><select id="esCls" class="form-select form-select-sm">${classes.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select><select id="esSub" class="form-select form-select-sm">${subjects.map((s) => `<option value="${s.id}">${esc(s.code)} - ${esc(s.name)}</option>`).join('')}</select><input id="esDt" type="date" class="form-control form-control-sm" required /><div class="row g-2"><div class="col-6"><input id="esMax" type="number" value="100" class="form-control form-control-sm" /></div><div class="col-6"><input id="esPass" type="number" value="40" class="form-control form-control-sm" /></div></div><button class="btn btn-primary btn-sm">Schedule</button></form>`);
        document.getElementById('esForm').addEventListener('submit', async (e) => {
          e.preventDefault();
          await api.post(`/exams/${b.dataset.id}/subjects`, { classId: Number(document.getElementById('esCls').value), subjectId: Number(document.getElementById('esSub').value), examDate: document.getElementById('esDt').value, maxMarks: Number(document.getElementById('esMax').value), passMarks: Number(document.getElementById('esPass').value) });
          closeModal(); showToast('Subject scheduled'); load();
        });
      }));
    }
    load();
  }

  async function renderAdminMarks(route) {
    renderLayout(route, '<div class="text-center py-5"><div class="spinner-border text-primary"></div></div>');
    const [exams, sections, subjects] = await Promise.all([api.get('/exams'), api.get('/academics/sections'), api.get('/academics/subjects')]);
    let exId = exams[0] ? String(exams[0].id) : '1';

    async function load() {
      const res = await api.get(`/exams/${exId}/results`);
      const rows = res.results || [];
      document.getElementById('pageContent').innerHTML = `
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <h3 class="fw-bold mb-0">Marks &amp; Results Management</h3>
          <div class="d-flex gap-2">
            <button class="btn btn-primary btn-sm" id="btnEnterMarks"><i class="bi bi-pencil-square"></i> Add / Edit Marks</button>
            <button class="btn btn-outline-primary btn-sm" id="btnExpCsv"><i class="bi bi-download"></i> Export CSV</button>
          </div>
        </div>
        <div class="card et-card p-3 bg-white">
          <div class="table-responsive">
            <table class="table table-hover small align-middle">
              <thead class="table-light"><tr><th>Rank</th><th>Adm No</th><th>Student</th><th>Class</th><th>Marks</th><th>%</th><th>Grade</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>${rows.map((r) => `<tr><td>${r.rank ? `#${r.rank}` : '-'}</td><td>${esc(r.admission_no)}</td><td class="fw-semibold">${esc(r.full_name)}</td><td>${esc(r.class_name)}-${esc(r.section_name)}</td><td>${r.totalObtained}/${r.totalMax}</td><td>${r.percentage}%</td><td><span class="badge text-bg-primary">${esc(r.grade)}</span></td><td><span class="badge ${r.result === 'PASS' ? 'text-bg-success' : 'text-bg-danger'}">${esc(r.result)}</span></td><td><button class="btn btn-sm btn-outline-danger del-mk" data-sid="${r.student_id}" title="Remove Marks"><i class="bi bi-trash"></i></button></td></tr>`).join('')}</tbody>
            </table>
          </div>
        </div>`;

      document.getElementById('btnExpCsv').addEventListener('click', () => api.download(`/exams/${exId}/results.csv`, `exam-${exId}-results.csv`));
      document.querySelectorAll('.del-mk').forEach((b) => b.addEventListener('click', async () => {
        await api.del(`/exams/${exId}/marks/${b.dataset.sid}`);
        showToast('Marks removed'); load();
      }));
      document.getElementById('btnEnterMarks').addEventListener('click', () => {
        openModal('Add / Edit Marks', `<div class="row g-2 mb-3"><div class="col-6"><select id="amSec" class="form-select form-select-sm">${sections.map((s) => `<option value="${s.id}">${esc(s.class_name)}-${esc(s.name)}</option>`).join('')}</select></div><div class="col-4"><select id="amSub" class="form-select form-select-sm">${subjects.map((s) => `<option value="${s.id}">${esc(s.code)}</option>`).join('')}</select></div><div class="col-2"><button id="amLoad" class="btn btn-primary btn-sm w-100">Load</button></div></div><div id="amSheet"></div>`);
        document.getElementById('amLoad').addEventListener('click', async () => {
          const secId = document.getElementById('amSec').value;
          const subId = document.getElementById('amSub').value;
          try {
            const data = await api.get(`/exams/${exId}/marks-sheet?sectionId=${secId}&subjectId=${subId}`);
            document.getElementById('amSheet').innerHTML = `<table class="table table-sm small"><thead><tr><th>Roll</th><th>Student</th><th>Marks (0-${data.examSubject.max_marks})</th></tr></thead><tbody>${data.students.map((s) => `<tr><td>${esc(s.roll_no)}</td><td>${esc(s.full_name)}</td><td><input type="number" step="0.5" min="0" max="${data.examSubject.max_marks}" class="form-control form-control-sm am-inp" data-sid="${s.student_id}" value="${s.marks_obtained ?? ''}" style="max-width:100px" /></td></tr>`).join('')}</tbody></table><button id="amSave" class="btn btn-primary btn-sm">Save Marks</button>`;
            document.getElementById('amSave').addEventListener('click', async () => {
              const marks = Array.from(document.querySelectorAll('.am-inp')).filter((i) => i.value !== '').map((i) => ({ studentId: Number(i.dataset.sid), marksObtained: Number(i.value) }));
              await api.post(`/exams/${exId}/marks`, { sectionId: Number(secId), subjectId: Number(subId), marks });
              closeModal(); showToast('Marks saved'); load();
            });
          } catch (err) {
            document.getElementById('amSheet').innerHTML = `<div class="alert alert-warning small">${esc(err.message)}</div>`;
          }
        });
      });
    }
    load();
  }

  async function renderAdminAnnouncements(route) {
    renderLayout(route, '<div class="text-center py-5"><div class="spinner-border text-primary"></div></div>');
    async function load() {
      const items = await api.get('/announcements?includeExpired=true');
      document.getElementById('pageContent').innerHTML = `
        <h3 class="fw-bold mb-3">Announcements</h3>
        <div class="card et-card p-3 bg-white mb-3">
          <form id="annForm" class="vstack gap-2">
            <div class="row g-2">
              <div class="col-md-6"><input id="annTitle" class="form-control form-control-sm" placeholder="Title" required /></div>
              <div class="col-md-6"><select id="annTarget" class="form-select form-select-sm"><option value="all">All Users</option><option value="role">Students</option></select></div>
            </div>
            <textarea id="annBody" rows="2" class="form-control form-control-sm" placeholder="Announcement message..." required></textarea>
            <div><button type="submit" class="btn btn-primary btn-sm">Publish Notice</button></div>
          </form>
        </div>
        <div class="card et-card p-3 bg-white">
          ${items.map((a) => `<div class="border-bottom py-2 d-flex justify-content-between"><div><strong>${esc(a.title)}</strong> <span class="badge text-bg-primary">${esc(a.target_type)}</span><div class="small text-secondary">${esc(a.content)}</div></div><button class="btn btn-sm text-danger del-ann" data-id="${a.id}"><i class="bi bi-trash"></i></button></div>`).join('')}
        </div>`;

      document.getElementById('annForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const t = document.getElementById('annTarget').value;
        await api.post('/announcements', {
          title: document.getElementById('annTitle').value,
          content: document.getElementById('annBody').value,
          targetType: t,
          targetRole: t === 'role' ? 'student' : null,
        });
        showToast('Published');
        load();
      });
      document.querySelectorAll('.del-ann').forEach((b) => b.addEventListener('click', async () => { await api.del(`/announcements/${b.dataset.id}`); load(); }));
    }
    load();
  }

  async function renderAdminReports(route) {
    renderLayout(route, '<div class="text-center py-5"><div class="spinner-border text-primary"></div></div>');
    let tab = 'attendance';
    async function load() {
      const rows = await api.get(`/reports/${tab}${tab === 'results' ? '?examId=1' : ''}`);
      document.getElementById('repTable').innerHTML = rows.length
        ? `<table class="table table-hover small align-middle"><thead class="table-light"><tr>${Object.keys(rows[0]).map((k) => `<th>${esc(k)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${Object.values(r).map((v) => `<td>${esc(v ?? '-')}</td>`).join('')}</tr>`).join('')}</tbody></table>`
        : '<p class="text-muted small">No data</p>';
    }
    document.getElementById('pageContent').innerHTML = `
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <h3 class="fw-bold mb-0">Academic Reports</h3>
        <div class="d-flex gap-2">
          <button class="btn btn-outline-secondary btn-sm" id="expCsv"><i class="bi bi-download"></i> Export CSV</button>
          <button class="btn btn-primary btn-sm" id="expPdf"><i class="bi bi-file-earmark-pdf"></i> Export PDF</button>
        </div>
      </div>
      <ul class="nav nav-tabs mb-3">
        <li class="nav-item"><button class="nav-link active rep-tab" data-tab="attendance">Attendance</button></li>
        <li class="nav-item"><button class="nav-link rep-tab" data-tab="defaulters">Defaulters (&lt;75%)</button></li>
        <li class="nav-item"><button class="nav-link rep-tab" data-tab="results">Exam Results</button></li>
      </ul>
      <div class="card et-card p-3 bg-white table-responsive" id="repTable"></div>`;

    document.querySelectorAll('.rep-tab').forEach((b) =>
      b.addEventListener('click', () => {
        document.querySelectorAll('.rep-tab').forEach((x) => x.classList.remove('active'));
        b.classList.add('active');
        tab = b.dataset.tab;
        load();
      })
    );
    document.getElementById('expCsv').addEventListener('click', () => api.download(`/reports/${tab}?format=csv`, `${tab}-report.csv`));
    document.getElementById('expPdf').addEventListener('click', () => api.download(`/reports/${tab}?format=pdf`, `${tab}-report.pdf`));
    load();
  }

  async function renderAdminUsers(route) {
    renderLayout(route, '<div class="text-center py-5"><div class="spinner-border text-primary"></div></div>');
    async function load() {
      const res = await api.get('/users?limit=50');
      const rows = res.items || [];
      document.getElementById('pageContent').innerHTML = `
        <div class="d-flex justify-content-between align-items-center mb-3">
          <div><h3 class="fw-bold mb-0">User Accounts</h3><p class="small text-secondary mb-0">Create accounts, reset passwords, or remove users</p></div>
          <button class="btn btn-primary btn-sm" id="btnAddUser"><i class="bi bi-plus-lg"></i> Add User</button>
        </div>
        <div class="card et-card p-3 bg-white table-responsive">
          <table class="table table-hover small align-middle">
            <thead class="table-light"><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              ${rows
                .map(
                  (r) => `
                <tr>
                  <td class="fw-semibold">${esc(r.full_name)}</td>
                  <td>${esc(r.email)}</td>
                  <td><span class="badge text-bg-primary text-uppercase">${esc(r.role)}</span></td>
                  <td><span class="badge ${r.is_active ? 'text-bg-success' : 'text-bg-danger'}">${r.is_active ? 'Active' : 'Inactive'}</span></td>
                  <td>
                    <button class="btn btn-sm btn-outline-secondary rst-pw" data-id="${r.id}" title="Reset Password"><i class="bi bi-key"></i></button>
                    ${Number(r.id) !== Number(state.user.id) ? `<button class="btn btn-sm btn-outline-danger del-u" data-id="${r.id}" data-name="${esc(r.full_name)}" title="Remove"><i class="bi bi-trash"></i></button>` : ''}
                  </td>
                </tr>`
                )
                .join('')}
            </tbody>
          </table>
        </div>`;

      document.getElementById('btnAddUser').addEventListener('click', () => {
        openModal(
          'Create User Account',
          `<form id="uForm" class="vstack gap-2">
            <input id="uName" class="form-control form-control-sm" placeholder="Full Name" required />
            <input id="uEmail" type="email" class="form-control form-control-sm" placeholder="Email" required />
            <input id="uPw" type="password" class="form-control form-control-sm" value="Demo@123" placeholder="Password" required />
            <select id="uRole" class="form-select form-select-sm"><option value="admin">Admin</option><option value="teacher">Teacher</option><option value="student">Student</option><option value="parent">Parent</option></select>
            <button type="submit" class="btn btn-primary btn-sm">Create User</button>
          </form>`
        );
        document.getElementById('uForm').addEventListener('submit', async (e) => {
          e.preventDefault();
          try {
            await api.post('/users', {
              fullName: document.getElementById('uName').value,
              email: document.getElementById('uEmail').value,
              password: document.getElementById('uPw').value,
              role: document.getElementById('uRole').value,
            });
            closeModal();
            showToast('User created');
            load();
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
      });

      document.querySelectorAll('.rst-pw').forEach((b) =>
        b.addEventListener('click', async () => {
          await api.patch(`/users/${b.dataset.id}/reset-password`, { newPassword: 'Demo@123' });
          showToast('Password reset to Demo@123');
        })
      );
      document.querySelectorAll('.del-u').forEach((b) =>
        b.addEventListener('click', () => {
          openModal('Remove User', `<p>Permanently remove <strong>${esc(b.dataset.name)}</strong>?</p><div class="text-end"><button class="btn btn-danger" id="cfDelU">Remove</button></div>`);
          document.getElementById('cfDelU').addEventListener('click', async () => {
            await api.del(`/users/${b.dataset.id}`);
            closeModal();
            showToast('User removed permanently');
            load();
          });
        })
      );
    }
    load();
  }

  async function renderAdminAuditLogs(route) {
    renderLayout(route, '<div class="text-center py-5"><div class="spinner-border text-primary"></div></div>');
    const res = await api.get('/audit-logs?limit=25');
    document.getElementById('pageContent').innerHTML = `
      <h3 class="fw-bold mb-3">Audit Logs</h3>
      <div class="card et-card p-3 bg-white table-responsive">
        <table class="table table-hover small align-middle">
          <thead class="table-light"><tr><th>Timestamp</th><th>Action</th><th>Actor</th><th>Entity</th><th>IP</th></tr></thead>
          <tbody>${(res.items || []).map((l) => `<tr><td>${esc(l.created_at)}</td><td><span class="badge ${String(l.action).includes('FAILED') ? 'text-bg-danger' : 'text-bg-primary'}">${esc(l.action)}</span></td><td>${esc(l.user_email || 'Anonymous')}</td><td>${esc(l.entity_type)} #${esc(l.entity_id || '')}</td><td>${esc(l.ip_address || '-')}</td></tr>`).join('')}</tbody>
        </table>
      </div>`;
  }

  // --- Teacher Views ---
  async function renderTeacherDashboard(route) {
    renderLayout(route, '<div class="text-center py-5"><div class="spinner-border text-primary"></div></div>');
    const data = await api.get('/dashboard/teacher');
    const k = data.kpis;
    document.getElementById('pageContent').innerHTML = `
      <h3 class="fw-bold mb-1">Faculty Dashboard</h3>
      <p class="small text-secondary mb-4">${esc(data.teacher?.department)} • ${esc(data.teacher?.qualification)}</p>
      <div class="row g-3 mb-4">
        <div class="col-6 col-lg-3"><div class="card et-stat-card et-stat-blue p-3 bg-white"><div class="text-muted small fw-semibold">ASSIGNED SUBJECTS</div><div class="h2 fw-bold mt-1 mb-0">${k.assignedSubjects}</div></div></div>
        <div class="col-6 col-lg-3"><div class="card et-stat-card et-stat-emerald p-3 bg-white"><div class="text-muted small fw-semibold">WEEKLY PERIODS</div><div class="h2 fw-bold mt-1 mb-0">${k.weeklyPeriods}</div></div></div>
        <div class="col-6 col-lg-3"><div class="card et-stat-card et-stat-amber p-3 bg-white"><div class="text-muted small fw-semibold">PENDING GRADING</div><div class="h2 fw-bold mt-1 mb-0">${k.pendingGrading}</div></div></div>
        <div class="col-6 col-lg-3"><div class="card et-stat-card et-stat-blue p-3 bg-white"><div class="text-muted small fw-semibold">CLASS SEATS</div><div class="h2 fw-bold mt-1 mb-0">${k.totalStudents}</div></div></div>
      </div>
      <div class="card et-card p-3 bg-white">
        <h6 class="fw-bold mb-3">Section Attendance (%)</h6>
        <canvas id="tAttChart" height="110"></canvas>
      </div>`;

    activeCharts.push(
      new Chart(document.getElementById('tAttChart'), {
        type: 'bar',
        data: {
          labels: data.sectionAttendance.map((x) => x.sectionName),
          datasets: [{ label: 'Attendance %', data: data.sectionAttendance.map((x) => x.percentage), backgroundColor: '#2563eb' }],
        },
        options: { scales: { y: { min: 0, max: 100 } } },
      })
    );
  }

  async function renderTeacherClasses(route) {
    renderLayout(route, '<div class="text-center py-5"><div class="spinner-border text-primary"></div></div>');
    const list = await api.get('/teachers/assignments');
    document.getElementById('pageContent').innerHTML = `
      <h3 class="fw-bold mb-3">My Assigned Classes</h3>
      <div class="card et-card p-3 bg-white table-responsive">
        <table class="table table-hover small align-middle">
          <thead class="table-light"><tr><th>Class</th><th>Section</th><th>Subject</th><th>Students</th></tr></thead>
          <tbody>${list.map((a) => `<tr><td>${esc(a.class_name)}</td><td>${esc(a.section_name)}</td><td class="fw-semibold">${esc(a.subject_code)} — ${esc(a.subject_name)}</td><td>${a.student_count}</td></tr>`).join('')}</tbody>
        </table>
      </div>`;
  }

  async function renderTeacherAttendance(route) {
    renderLayout(route, '<div class="text-center py-5"><div class="spinner-border text-primary"></div></div>');
    const allocs = await api.get('/teachers/assignments');
    const uniqueSecs = Array.from(new Map(allocs.map((a) => [a.section_id, a])).values());
    let secId = uniqueSecs[0] ? String(uniqueSecs[0].section_id) : '';
    let clsId = uniqueSecs[0] ? String(uniqueSecs[0].class_id) : '';
    let dateStr = new Date().toISOString().slice(0, 10);
    let sheet = [];

    async function loadSheet() {
      if (!secId) return;
      const rows = await api.get(`/attendance/sheet?sectionId=${secId}&date=${dateStr}`);
      sheet = rows.map((r) => ({ ...r, status: r.status || 'present', remarks: r.remarks || '' }));
      renderTable();
    }

    function renderTable() {
      document.getElementById('attBody').innerHTML = sheet
        .map(
          (r, i) => `
        <tr>
          <td>${esc(r.roll_no)}</td>
          <td class="fw-semibold">${esc(r.full_name)}</td>
          <td>
            <select class="form-select form-select-sm att-st" data-idx="${i}">
              ${['present', 'absent', 'late', 'excused'].map((st) => `<option value="${st}" ${r.status === st ? 'selected' : ''}>${st}</option>`).join('')}
            </select>
          </td>
        </tr>`
        )
        .join('');
      document.querySelectorAll('.att-st').forEach((sel) => sel.addEventListener('change', (e) => { sheet[Number(e.target.dataset.idx)].status = e.target.value; }));
    }

    document.getElementById('pageContent').innerHTML = `
      <h3 class="fw-bold mb-3">Attendance Grid</h3>
      <div class="card et-card p-3 bg-white">
        <div class="row g-2 align-items-end mb-3">
          <div class="col-sm-4"><label class="form-label small">Section</label><select id="attSec" class="form-select form-select-sm">${uniqueSecs.map((s) => `<option value="${s.section_id}" data-cls="${s.class_id}">${esc(s.class_name)} - ${esc(s.section_name)}</option>`).join('')}</select></div>
          <div class="col-sm-3"><label class="form-label small">Date</label><input id="attDate" type="date" class="form-control form-control-sm" value="${dateStr}" max="${dateStr}" /></div>
          <div class="col-sm-5 text-sm-end">
            <button class="btn btn-outline-secondary btn-sm" id="markAllP">Mark All Present</button>
            <button class="btn btn-primary btn-sm" id="saveAtt">Save Attendance</button>
          </div>
        </div>
        <div class="table-responsive"><table class="table table-hover small align-middle"><thead class="table-light"><tr><th>Roll</th><th>Student</th><th>Status</th></tr></thead><tbody id="attBody"></tbody></table></div>
      </div>`;

    document.getElementById('attSec').addEventListener('change', (e) => { secId = e.target.value; clsId = e.target.options[e.target.selectedIndex].dataset.cls; loadSheet(); });
    document.getElementById('attDate').addEventListener('change', (e) => { dateStr = e.target.value; loadSheet(); });
    document.getElementById('markAllP').addEventListener('click', () => { sheet.forEach((r) => (r.status = 'present')); renderTable(); });
    document.getElementById('saveAtt').addEventListener('click', async () => {
      try {
        await api.post('/attendance/bulk', {
          classId: Number(clsId),
          sectionId: Number(secId),
          attendanceDate: dateStr,
          records: sheet.map((r) => ({ studentId: r.student_id, status: r.status, remarks: r.remarks })),
        });
        showToast('Attendance saved');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
    loadSheet();
  }

  async function renderTeacherAssignments(route) {
    renderLayout(route, '<div class="text-center py-5"><div class="spinner-border text-primary"></div></div>');
    const items = await api.get('/assignments');
    document.getElementById('pageContent').innerHTML = `
      <h3 class="fw-bold mb-3">Assignments &amp; Grading</h3>
      <div class="card et-card p-3 bg-white table-responsive">
        <table class="table table-hover small align-middle">
          <thead class="table-light"><tr><th>Title</th><th>Class</th><th>Subject</th><th>Due Date</th><th>Submissions</th></tr></thead>
          <tbody>${items.map((a) => `<tr><td class="fw-semibold">${esc(a.title)}</td><td>${esc(a.class_name)}-${esc(a.section_name)}</td><td>${esc(a.subject_code)}</td><td>${esc(a.due_date)}</td><td><span class="badge text-bg-primary">${a.submission_count}</span></td></tr>`).join('')}</tbody>
        </table>
      </div>`;
  }

  async function renderTeacherMarks(route) {
    renderLayout(route, '<div class="text-center py-5"><div class="spinner-border text-primary"></div></div>');
    const [exams, allocs] = await Promise.all([api.get('/exams'), api.get('/teachers/assignments')]);
    document.getElementById('pageContent').innerHTML = `
      <h3 class="fw-bold mb-3">Marks Entry</h3>
      <div class="card et-card p-3 bg-white">
        <div class="row g-2 mb-3">
          <div class="col-sm-4"><select id="mExam" class="form-select form-select-sm">${exams.map((e) => `<option value="${e.id}">${esc(e.name)}</option>`).join('')}</select></div>
          <div class="col-sm-5"><select id="mAlloc" class="form-select form-select-sm">${allocs.map((a, i) => `<option value="${i}">${esc(a.class_name)}-${esc(a.section_name)} (${esc(a.subject_code)})</option>`).join('')}</select></div>
          <div class="col-sm-3"><button id="loadMarksBtn" class="btn btn-primary btn-sm w-100">Load Sheet</button></div>
        </div>
        <div id="marksArea"></div>
      </div>`;

    async function loadMarks() {
      const exId = document.getElementById('mExam').value;
      const al = allocs[Number(document.getElementById('mAlloc').value)];
      if (!exId || !al) return;
      try {
        const res = await api.get(`/exams/${exId}/marks-sheet?sectionId=${al.section_id}&subjectId=${al.subject_id}`);
        document.getElementById('marksArea').innerHTML = `
          <table class="table table-sm align-middle small"><thead><tr><th>Roll</th><th>Student</th><th>Marks (0-${res.examSubject.max_marks})</th></tr></thead>
          <tbody>${res.students.map((s) => `<tr><td>${esc(s.roll_no)}</td><td>${esc(s.full_name)}</td><td><input type="number" step="0.5" min="0" max="${res.examSubject.max_marks}" class="form-control form-control-sm m-inp" data-sid="${s.student_id}" value="${s.marks_obtained ?? ''}" style="max-width:110px"/></td></tr>`).join('')}</tbody></table>
          <button class="btn btn-primary btn-sm" id="saveMarksBtn">Save Marks</button>`;
        document.getElementById('saveMarksBtn').addEventListener('click', async () => {
          const marks = Array.from(document.querySelectorAll('.m-inp'))
            .filter((i) => i.value !== '')
            .map((i) => ({ studentId: Number(i.dataset.sid), marksObtained: Number(i.value) }));
          try {
            await api.post(`/exams/${exId}/marks`, { sectionId: al.section_id, subjectId: al.subject_id, marks });
            showToast('Marks saved');
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
      } catch (err) {
        document.getElementById('marksArea').innerHTML = `<div class="alert alert-warning small">${esc(err.message)}</div>`;
      }
    }
    document.getElementById('loadMarksBtn').addEventListener('click', loadMarks);
    loadMarks();
  }

  // --- Student & Parent Portal Views ---
  async function renderPortalDashboard(route) {
    renderLayout(route, '<div class="text-center py-5"><div class="spinner-border text-primary"></div></div>');
    const isParent = state.user.role === 'parent';
    const raw = isParent
      ? await api.get(`/dashboard/parent${state.selectedChildId ? `?studentId=${state.selectedChildId}` : ''}`)
      : await api.get('/dashboard/student');
    const data = isParent ? raw.activeChild : raw;
    if (!data) {
      document.getElementById('pageContent').innerHTML = '<div class="alert alert-warning">No student linked.</div>';
      return;
    }
    const s = data.attendanceSummary;
    document.getElementById('pageContent').innerHTML = `
      <h3 class="fw-bold mb-1">${isParent ? `Parent Dashboard — ${esc(data.student.full_name)}` : 'Student Dashboard'}</h3>
      <p class="small text-secondary mb-4">${esc(data.student.class_name)} - Section ${esc(data.student.section_name)} • Adm No: ${esc(data.student.admission_no)}</p>
      <div class="row g-3 mb-4">
        <div class="col-6 col-lg-3"><div class="card et-stat-card ${s.percentage < 75 ? 'et-stat-red' : 'et-stat-emerald'} p-3 bg-white"><div class="text-muted small fw-semibold">ATTENDANCE</div><div class="h2 fw-bold mt-1 mb-0">${s.percentage}%</div><small class="text-muted">${s.attendedDays}/${s.totalDays} days</small></div></div>
        <div class="col-6 col-lg-3"><div class="card et-stat-card et-stat-amber p-3 bg-white"><div class="text-muted small fw-semibold">PENDING TASKS</div><div class="h2 fw-bold mt-1 mb-0">${data.pendingAssignments.length}</div></div></div>
        <div class="col-6 col-lg-3"><div class="card et-stat-card et-stat-blue p-3 bg-white"><div class="text-muted small fw-semibold">SUBJECTS GRADED</div><div class="h2 fw-bold mt-1 mb-0">${data.subjectMarks.length}</div></div></div>
        <div class="col-6 col-lg-3"><div class="card et-stat-card et-stat-blue p-3 bg-white"><div class="text-muted small fw-semibold">ROLL NUMBER</div><div class="h2 fw-bold mt-1 mb-0">${esc(data.student.roll_no)}</div></div></div>
      </div>
      <div class="row g-4">
        <div class="col-lg-6"><div class="card et-card p-3 bg-white"><h6 class="fw-bold mb-3">Recent Exam Marks</h6><canvas id="stMarksChart" height="160"></canvas></div></div>
        <div class="col-lg-6"><div class="card et-card p-3 bg-white"><h6 class="fw-bold mb-3">Latest Announcements</h6>${data.announcements.map((a) => `<div class="border-bottom py-2"><div class="fw-semibold small">${esc(a.title)}</div><div class="small text-secondary">${esc(a.content)}</div></div>`).join('') || '<p class="small text-muted">None</p>'}</div></div>
      </div>`;

    activeCharts.push(
      new Chart(document.getElementById('stMarksChart'), {
        type: 'bar',
        data: {
          labels: data.subjectMarks.map((x) => x.subjectCode),
          datasets: [{ label: 'Marks', data: data.subjectMarks.map((x) => x.marks), backgroundColor: '#2563eb' }],
        },
        options: { scales: { y: { min: 0, max: 100 } } },
      })
    );
  }

  async function renderPortalAttendance(route) {
    renderLayout(route, '<div class="text-center py-5"><div class="spinner-border text-primary"></div></div>');
    const studentId = state.user.role === 'parent' ? state.selectedChildId : state.user.student?.id;
    let month = '2026-12';
    async function load() {
      const data = await api.get(`/attendance/student/${studentId}?month=${month}`);
      const s = data.summary;
      const [yStr, mStr] = month.split('-');
      const firstDay = new Date(Number(yStr), Number(mStr) - 1, 1).getDay();
      const daysInMonth = new Date(Number(yStr), Number(mStr), 0).getDate();
      const recMap = new Map(data.records.map((r) => [String(r.attendance_date).slice(0, 10), r.status]));
      const cells = [];
      for (let i = 0; i < firstDay; i++) cells.push('<div class="et-cal-cell bg-light"></div>');
      for (let d = 1; d <= daysInMonth; d++) {
        const dt = `${yStr}-${mStr}-${String(d).padStart(2, '0')}`;
        const st = recMap.get(dt);
        cells.push(`<div class="et-cal-cell ${st ? `et-cal-${st}` : ''}"><strong>${d}</strong>${st ? `<span style="font-size:10px">${st}</span>` : ''}</div>`);
      }

      document.getElementById('pageContent').innerHTML = `
        <div class="d-flex justify-content-between align-items-center mb-3">
          <h3 class="fw-bold mb-0">Attendance Calendar</h3>
          <input type="month" id="attMonth" class="form-control form-control-sm" value="${month}" style="max-width:160px" />
        </div>
        <div class="row g-3 mb-3">
          <div class="col-6 col-sm-3"><div class="card et-card p-3 bg-white"><small class="text-muted">Percentage</small><div class="h4 fw-bold mb-0">${s.percentage}%</div></div></div>
          <div class="col-6 col-sm-3"><div class="card et-card p-3 bg-white"><small class="text-muted">Present</small><div class="h4 fw-bold mb-0 text-success">${s.presentDays}</div></div></div>
          <div class="col-6 col-sm-3"><div class="card et-card p-3 bg-white"><small class="text-muted">Absent</small><div class="h4 fw-bold mb-0 text-danger">${s.absentDays}</div></div></div>
          <div class="col-6 col-sm-3"><div class="card et-card p-3 bg-white"><small class="text-muted">Late/Excused</small><div class="h4 fw-bold mb-0 text-warning">${s.lateDays + s.excusedDays}</div></div></div>
        </div>
        <div class="card et-card p-3 bg-white">
          <div class="et-cal-grid text-center small fw-semibold text-secondary mb-2"><div>Sun</div><div>Mon</div><div>Tue</div><div>Wed</div><div>Thu</div><div>Fri</div><div>Sat</div></div>
          <div class="et-cal-grid">${cells.join('')}</div>
        </div>`;

      document.getElementById('attMonth').addEventListener('change', (e) => { month = e.target.value; load(); });
    }
    load();
  }

  async function renderTimetablePage(route) {
    renderLayout(route, '<div class="text-center py-5"><div class="spinner-border text-primary"></div></div>');
    const q = state.user.role === 'parent' && state.selectedChildId ? `?studentId=${state.selectedChildId}` : '';
    const slots = await api.get(`/timetable${q}`);
    document.getElementById('pageContent').innerHTML = `
      <h3 class="fw-bold mb-3">Weekly Timetable</h3>
      ${renderTimetableMatrix(slots, state.user.role, false)}`;
  }

  async function renderPortalAssignments(route) {
    renderLayout(route, '<div class="text-center py-5"><div class="spinner-border text-primary"></div></div>');
    const isStudent = state.user.role === 'student';
    const items = await api.get(`/assignments${!isStudent && state.selectedChildId ? `?studentId=${state.selectedChildId}` : ''}`);
    document.getElementById('pageContent').innerHTML = `
      <h3 class="fw-bold mb-3">Assignments</h3>
      <div class="row g-3">
        ${items
          .map(
            (a) => `
          <div class="col-md-6">
            <div class="card et-card p-3 bg-white h-100">
              <div class="d-flex justify-content-between align-items-start mb-1">
                <h6 class="fw-bold mb-0">${esc(a.title)}</h6>
                <span class="badge ${a.my_submission_status === 'on_time' ? 'text-bg-success' : a.my_submission_status === 'late' ? 'text-bg-warning' : 'text-bg-secondary'}">${esc(a.my_submission_status || 'Pending')}</span>
              </div>
              <small class="text-muted mb-2">${esc(a.subject_code)} - ${esc(a.subject_name)} • Due ${esc(a.due_date)}</small>
              <p class="small text-secondary">${esc(a.description)}</p>
              <div class="mt-auto d-flex justify-content-between align-items-center small">
                <span>Max: <strong>${a.max_marks}</strong> ${a.my_marks !== null && a.my_marks !== undefined ? `| Marks: <strong class="text-primary">${a.my_marks}</strong>` : ''}</span>
                ${isStudent ? `<button class="btn btn-primary btn-sm sub-asg" data-id="${a.id}" data-title="${esc(a.title)}">Submit</button>` : ''}
              </div>
            </div>
          </div>`
          )
          .join('')}
      </div>`;

    document.querySelectorAll('.sub-asg').forEach((b) =>
      b.addEventListener('click', () => {
        openModal(
          `Submit — ${b.dataset.title}`,
          `<form id="subForm" class="vstack gap-2">
            <textarea id="subTxt" rows="3" class="form-control form-control-sm" placeholder="Answer / Notes"></textarea>
            <input id="subLnk" type="url" class="form-control form-control-sm" placeholder="https://github.com/..." />
            <button type="submit" class="btn btn-primary btn-sm">Submit Work</button>
          </form>`
        );
        document.getElementById('subForm').addEventListener('submit', async (e) => {
          e.preventDefault();
          try {
            await api.post(`/assignments/${b.dataset.id}/submit`, {
              submissionText: document.getElementById('subTxt').value,
              submissionLink: document.getElementById('subLnk').value,
            });
            closeModal();
            showToast('Assignment submitted');
            renderPortalAssignments(route);
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
      })
    );
  }

  async function renderPortalResults(route) {
    renderLayout(route, '<div class="text-center py-5"><div class="spinner-border text-primary"></div></div>');
    const studentId = state.user.role === 'parent' ? state.selectedChildId : state.user.student?.id;
    const data = await api.get(`/exams/1/student/${studentId}/result`);
    const r = data.result;
    document.getElementById('pageContent').innerHTML = `
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div><h3 class="fw-bold mb-0">Examination Results</h3><small class="text-secondary">${esc(data.exam.name)} • ${r.totalObtained}/${r.totalMax} (${r.percentage}%) • Grade: ${esc(r.grade)}</small></div>
        <button class="btn btn-primary btn-sm" id="dlPdf"><i class="bi bi-download"></i> Download Report Card PDF</button>
      </div>
      <div class="card et-card p-3 bg-white table-responsive">
        <table class="table table-hover small align-middle">
          <thead class="table-light"><tr><th>Code</th><th>Subject</th><th>Max</th><th>Pass</th><th>Obtained</th><th>Grade</th><th>Status</th></tr></thead>
          <tbody>${r.subjects.map((s) => `<tr><td>${esc(s.subject_code)}</td><td class="fw-semibold">${esc(s.subject_name)}</td><td>${s.max_marks}</td><td>${s.pass_marks}</td><td>${s.marks_obtained}</td><td><span class="badge text-bg-primary">${esc(s.grade)}</span></td><td><span class="badge ${s.status === 'PASS' ? 'text-bg-success' : 'text-bg-danger'}">${esc(s.status)}</span></td></tr>`).join('')}</tbody>
        </table>
      </div>`;

    document.getElementById('dlPdf').addEventListener('click', () => api.download(`/exams/1/student/${studentId}/report-card.pdf`, `report-card-exam-1.pdf`));
  }

  async function renderPortalAnnouncements(route) {
    renderLayout(route, '<div class="text-center py-5"><div class="spinner-border text-primary"></div></div>');
    const items = await api.get('/announcements');
    document.getElementById('pageContent').innerHTML = `
      <h3 class="fw-bold mb-3">Announcements &amp; Circulars</h3>
      ${items.map((a) => `<div class="card et-card p-3 bg-white mb-2"><div class="fw-bold">${esc(a.title)} <span class="badge text-bg-primary">${esc(a.target_type)}</span></div><div class="small text-secondary mt-1">${esc(a.content)}</div></div>`).join('') || '<p class="text-muted">No announcements</p>'}`;
  }

  // --- Router ---
  const ROUTES = {
    '/profile': renderProfile,
    '/admin/dashboard': renderAdminDashboard,
    '/admin/students': renderAdminStudents,
    '/admin/teachers': renderAdminTeachers,
    '/admin/academics': renderAdminAcademics,
    '/admin/teacher-assignments': renderAdminTeacherAssignments,
    '/admin/timetable': renderAdminTimetable,
    '/admin/exams': renderAdminExams,
    '/admin/marks': renderAdminMarks,
    '/admin/announcements': renderAdminAnnouncements,
    '/admin/reports': renderAdminReports,
    '/admin/users': renderAdminUsers,
    '/admin/audit-logs': renderAdminAuditLogs,
    '/teacher/dashboard': renderTeacherDashboard,
    '/teacher/classes': renderTeacherClasses,
    '/teacher/attendance': renderTeacherAttendance,
    '/teacher/assignments': renderTeacherAssignments,
    '/teacher/marks': renderTeacherMarks,
    '/teacher/timetable': renderTimetablePage,
    '/student/dashboard': renderPortalDashboard,
    '/student/attendance': renderPortalAttendance,
    '/student/timetable': renderTimetablePage,
    '/student/assignments': renderPortalAssignments,
    '/student/results': renderPortalResults,
    '/student/announcements': renderPortalAnnouncements,
    '/parent/dashboard': renderPortalDashboard,
    '/parent/attendance': renderPortalAttendance,
    '/parent/timetable': renderTimetablePage,
    '/parent/assignments': renderPortalAssignments,
    '/parent/results': renderPortalResults,
    '/parent/announcements': renderPortalAnnouncements,
  };

  async function renderRoute() {
    destroyCharts();
    const route = currentRoute();
    if (route === '/login') {
      renderLogin();
      return;
    }
    if (!state.user) {
      await refreshMe();
    }
    if (!state.user) {
      navigate('/login');
      return;
    }
    const handler = ROUTES[route];
    if (!handler) {
      navigate(roleHome(state.user.role));
      return;
    }
    try {
      await handler(route);
    } catch (err) {
      showToast(err.message || 'Failed to load view', 'error');
    }
  }

  window.addEventListener('hashchange', renderRoute);
  window.addEventListener('DOMContentLoaded', async () => {
    if (api.getToken()) await refreshMe();
    renderRoute();
  });
})();
