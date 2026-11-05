// 3XMAG Client Portal (demo — no real authentication)

const FILES = [
  { name: 'magnetic_grid.grd', type: 'Magnetic grid', status: 'ready' },
  { name: 'survey_flight_lines.kmz', type: 'Flight lines', status: 'ready' },
  { name: 'final_report.pdf', type: 'Report', status: 'pending' }
];

const $ = (id) => document.getElementById(id);

function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove('show'), 2400);
}

function showDashboard() {
  $('view-login').style.display = 'none';
  $('view-dashboard').style.display = 'block';
  $('btn-signout').style.display = 'inline-flex';
  sessionStorage.setItem('3xmag_client_demo', '1');
}

function showLogin() {
  $('view-dashboard').style.display = 'none';
  $('view-login').style.display = 'block';
  $('btn-signout').style.display = 'none';
  sessionStorage.removeItem('3xmag_client_demo');
}

function renderFiles() {
  $('file-list').innerHTML = FILES.map((f, i) => `
    <li class="file-item">
      <div>
        <div class="file-name">${f.name}</div>
        <div class="cell-sub">${f.type}</div>
      </div>
      ${f.status === 'ready'
      ? `<button class="btn btn-sm" data-index="${i}">Download</button>`
      : `<span class="badge">Not ready yet</span>`}
    </li>`).join('');
}

$('file-list').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-index]');
  if (!btn) return;
  const file = FILES[btn.dataset.index];
  const blob = new Blob([`3XMAG demo placeholder for ${file.name}\nThis is not real survey data.\n`], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name + '.txt';
  a.click();
  URL.revokeObjectURL(url);
  toast('Downloaded ' + file.name);
});

$('login-form').addEventListener('submit', (e) => {
  e.preventDefault();
  $('login-msg').style.display = 'block';
});

$('btn-demo').addEventListener('click', showDashboard);
$('btn-signout').addEventListener('click', showLogin);

renderFiles();
if (sessionStorage.getItem('3xmag_client_demo')) showDashboard();
