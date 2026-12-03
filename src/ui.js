/* =====================================================================
   SSC HR & KPI — UI: helpers, layout, login, notifications, modal, signature
   ===================================================================== */
let ME = null;
const S = { page: 'dashboard', p: {} };

const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => (n == null || isNaN(n)) ? '-' : Number(n).toLocaleString('th-TH', { maximumFractionDigits: 0 });
const num2 = n => (n == null || isNaN(n)) ? '-' : Number(n).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const $ = id => document.getElementById(id);
const val = id => { const el = $(id); return el ? el.value : ''; };
function scoreBadge(score) {
  if (score == null) return '<span class="badge muted">N/A</span>';
  const g = gradeOf(score);
  return `<span class="badge g-${g.g}">${num2(score)} · ${g.g}</span>`;
}
function gradeChip(g) { return `<span class="chip">${esc(g)}</span>`; }
function empLabel(e) { return e ? `${esc(e.name)} <span class="muted">(${esc(e.id)})</span>` : '-'; }
function opt(v, label, sel) { return `<option value="${esc(v)}"${String(v) === String(sel) ? ' selected' : ''}>${esc(label)}</option>`; }

/* ---------- สิทธิ์ ---------- */
const PERM = {
  dashboard: ['employee', 'head', 'manager', 'hr', 'exec'],
  daily: ['employee', 'head', 'manager', 'hr'],
  mykpi: ['employee', 'head', 'manager', 'hr', 'exec'],
  tasks: ['employee', 'head', 'manager', 'hr'],
  compliance: ['head', 'manager', 'hr', 'exec'],
  deptkpi: ['head', 'manager', 'hr', 'exec'],
  employees: ['head', 'manager', 'hr', 'exec'],
  attendance: ['employee', 'head', 'manager', 'hr', 'exec'],
  evaluation: ['employee', 'head', 'manager', 'hr', 'exec'],
  promotion: ['head', 'manager', 'hr', 'exec'],
  payroll: ['hr', 'exec'],
  payslip: ['employee', 'head', 'manager', 'hr', 'exec'],
  kpisettings: ['hr', 'exec'],
  users: ['hr', 'exec'],
  settings: ['hr', 'exec'],
  audit: ['hr', 'exec'],
  guide: ['employee', 'head', 'manager', 'hr', 'exec']
};
const can = page => !!ME && (PERM[page] || []).includes(ME.role);
const isAdmin = () => ME && ['hr', 'exec'].includes(ME.role);
const seesAll = () => ME && ['hr', 'exec', 'manager'].includes(ME.role);
function scopeEmps() {
  if (!ME) return [];
  if (seesAll()) return DB.employees;
  if (ME.role === 'head') return DB.employees.filter(e => e.dept === ME.dept);
  return DB.employees.filter(e => e.id === ME.id);
}
const canEditEmpData = e => isAdmin() || (ME.role === 'head' && e.dept === ME.dept && e.id !== ME.id);

const NAV = [
  { group: 'หน้าหลัก', items: [['dashboard', '🏠', 'แดชบอร์ด']] },
  { group: 'งานประจำวัน & KPI', items: [['daily', '📝', 'บันทึกงานรายวัน'], ['mykpi', '📊', 'KPI ของฉัน / รายบุคคล'], ['tasks', '📌', 'งานที่มอบหมาย']] },
  { group: 'ติดตามทีม / แผนก', items: [['compliance', '🔔', 'ติดตามการกรอกงาน'], ['deptkpi', '🏆', 'KPI รายแผนก']] },
  { group: 'งานบุคคล', items: [['employees', '👥', 'รายชื่อพนักงาน & ประวัติ/อายุงาน'], ['attendance', '⏰', 'ขาด ลา มาสาย (วินัย)']] },
  { group: 'ประเมินผล', items: [['evaluation', '✅', 'ประเมินผลการปฏิบัติงาน'], ['promotion', '⬆️', 'ทดสอบ & เลื่อนตำแหน่ง']] },
  { group: 'เงินเดือน', items: [['payroll', '💵', 'ทำเงินเดือน (Payroll)'], ['payslip', '🧾', 'สลิปเงินเดือน']] },
  { group: 'ตั้งค่าระบบ', items: [['kpisettings', '🎯', 'ตั้งค่า KPI รายตำแหน่ง'], ['users', '🔑', 'ผู้ใช้ & รหัสเข้าระบบ'], ['settings', '⚙️', 'ตั้งค่าทั่วไป & สำรองข้อมูล'], ['audit', '🕵️', 'ประวัติการแก้ไข (Audit log)']] },
  { group: 'ช่วยเหลือ', items: [['guide', '📘', 'หลักเกณฑ์ & ข้อเสนอเพิ่มเติม']] }
];

/* ---------- แจ้งเตือน ---------- */
function myMissing() {
  if (!ME || !kpiSetOf(ME).length) return [];
  const t = todayStr();
  return missingDays(ME, addDays(t, -14), addDays(t, -1));
}
function notifications() {
  const out = []; const t = todayStr(); const y = prevWorkdayOf(t);
  const mm = myMissing();
  if (mm.length) out.push({ lvl: 'danger', text: `คุณยังไม่ได้กรอกงาน ${mm.length} วัน (ล่าสุด ${thDate(mm[mm.length - 1])}) — กรุณากรอกวันนี้`, go: ['daily', { date: mm[mm.length - 1] }] });
  DB.notices.filter(n => n.to === ME.id && !n.read).forEach(n => out.push({ lvl: 'warn', text: `📣 ${n.text} (จาก ${(empById(n.from) || {}).name || n.from})`, go: ['daily', { date: n.date }], noticeId: n.id }));
  const tk = DB.tasks.filter(x => x.empId === ME.id && x.status === 'pending');
  if (tk.length) out.push({ lvl: 'info', text: `มีงานที่ได้รับมอบหมายรอดำเนินการ ${tk.length} งาน`, go: ['tasks', {}] });
  if (['head', 'manager', 'hr', 'exec'].includes(ME.role)) {
    const miss = scopeEmps().filter(e => e.id !== ME.id && needsEntry(e, y) && !DB.daily[dkey(e.id, y)]);
    if (miss.length) out.push({ lvl: 'warn', text: `ลูกทีมยังไม่กรอกงานวันที่ ${thDate(y)}: ${miss.length} คน`, go: ['compliance', { date: y }] });
  }
  // ประเมินผลที่รอฉันดำเนินการ
  const pend = DB.evaluations.filter(v => evalNeedsMe(v));
  if (pend.length) out.push({ lvl: 'info', text: `แบบประเมินรอคุณดำเนินการ ${pend.length} รายการ`, go: ['evaluation', {}] });
  const pp = DB.promotions.filter(p => promoNeedsMe(p));
  if (pp.length) out.push({ lvl: 'info', text: `คำขอเลื่อนตำแหน่งรอคุณลงนาม ${pp.length} รายการ`, go: ['promotion', {}] });
  // ทดลองงานครบกำหนด
  if (['head', 'hr', 'manager', 'exec'].includes(ME.role)) {
    scopeEmps().filter(e => e.status === 'active' && !e.probationPassed).forEach(e => {
      [30, 60, 90].forEach(n => {
        const due = addDays(e.startDate, n - 1);
        const diff = Math.round((parseD(due) - parseD(t)) / 864e5);
        const ev = evalFor(e.id, 'P' + n);
        if (diff <= 7 && (!ev || ev.status !== 'approved') && diff > -30)
          out.push({ lvl: diff < 0 ? 'danger' : 'warn', text: `ทดลองงาน: ${e.name} ครบ ${n} วัน ${diff < 0 ? 'เลยกำหนด ' + (-diff) + ' วัน' : diff === 0 ? 'วันนี้' : 'ในอีก ' + diff + ' วัน'} — ต้องประเมิน`, go: ['evaluation', { tab: 'probation' }] });
      });
    });
  }
  // ใบขับขี่ใกล้หมดอายุ
  DB.employees.filter(e => e.status === 'active' && e.licenseExp && (e.id === ME.id || seesAll() || (ME.role === 'head' && e.dept === ME.dept))).forEach(e => {
    const diff = Math.round((parseD(e.licenseExp) - parseD(t)) / 864e5);
    if (diff <= 30) out.push({ lvl: diff < 0 ? 'danger' : 'warn', text: `ใบขับขี่ของ ${e.name} ${diff < 0 ? 'หมดอายุแล้ว' : 'จะหมดอายุในอีก ' + diff + ' วัน'} (${thDate(e.licenseExp)})`, go: ['employees', { id: e.id }] });
  });
  return out;
}

/* ---------- Layout ---------- */
function render() {
  const root = $('app');
  if (!ME) { root.innerHTML = renderLogin(); return; }
  if (!can(S.page)) S.page = 'dashboard';
  const notes = notifications();
  const nav = NAV.map(g => {
    const items = g.items.filter(i => can(i[0]));
    if (!items.length) return '';
    return `<div class="nav-group"><div class="nav-title">${g.group}</div>${items.map(i => `<a class="nav-item${S.page === i[0] ? ' active' : ''}" onclick="A.go('${i[0]}')"><span class="ni">${i[1]}</span>${i[2]}${i[0] === 'daily' && myMissing().length ? `<span class="dot">${myMissing().length}</span>` : ''}</a>`).join('')}</div>`;
  }).join('');
  let body = '';
  try { body = PAGES[S.page](); } catch (err) { console.error(err); body = `<div class="card danger">เกิดข้อผิดพลาด: ${esc(err.message)}</div>`; }
  root.innerHTML = `
  <header class="topbar">
    <button class="icon-btn only-mobile" onclick="A.toggleNav()" aria-label="เมนู">☰</button>
    <img src="${LOGO}" class="logo-sm" alt="SSC">
    <div class="brand"><b>SSC HR & KPI</b><small>${esc(DB.settings.company)}</small></div>
    <div class="spacer"></div>
    <button class="icon-btn bell" onclick="A.toggleBell()" aria-label="แจ้งเตือน">🔔${notes.length ? `<span class="dot">${notes.length}</span>` : ''}</button>
    <div class="user-chip" onclick="A.go('payslip')" title="${esc(ROLES[ME.role])}"><b>${esc(ME.nick || ME.name)}</b><small>${esc(ROLES[ME.role])} · ${esc(deptName(ME.dept))}</small></div>
    <button class="btn ghost sm" onclick="A.logout()">ออกจากระบบ</button>
  </header>
  <div id="bell" class="bell-panel hidden">${notes.length ? notes.map((n, i) => `<div class="note ${n.lvl}" onclick="A.openNote(${i})">${esc(n.text)}</div>`).join('') : '<div class="muted p">ไม่มีการแจ้งเตือน 🎉</div>'}</div>
  <div class="layout">
    <nav id="sidenav" class="sidenav">${nav}<div class="nav-group only-mobile-block"><a class="nav-item" onclick="A.changePin()"><span class="ni">🔑</span>เปลี่ยน PIN</a><a class="nav-item" onclick="A.logout()"><span class="ni">🚪</span>ออกจากระบบ</a></div><div class="nav-foot">${MEMORY_ONLY ? '⚠️ เบราว์เซอร์นี้บันทึกข้อมูลถาวรไม่ได้ (ข้อมูลอยู่ชั่วคราว)' : 'ต้นแบบ (Prototype) · ข้อมูลเก็บในเบราว์เซอร์นี้'}</div></nav>
    <main class="main">${body}</main>
  </div>
  <div id="modal" class="modal hidden"></div><div id="toast" class="toast hidden"></div>`;
  window.__notes = notes;
  if (S.afterRender) { const f = S.afterRender; S.afterRender = null; f(); }
}

function renderLogin() {
  const d = S.loginDept;
  const demo = [['EX01', '9999', 'ผู้บริหาร (อนุมัติทุกอย่าง)'], ['MG01', '8888', 'ผู้จัดการ'], ['HR01', '1111', 'ฝ่ายบุคคล – ทำเงินเดือน/ตั้งค่า'], ['CA01', '1234', 'หัวหน้าแคชเชียร์'], ['CA02', '1234', 'แคชเชียร์ (ยังไม่กรอกงานเมื่อวาน)'], ['DR01', '1234', 'หัวหน้าพนักงานขับรถ'], ['LD01', '1234', 'พนักงานยกสินค้า (ทดลองงาน รายวัน)'], ['CS01', '1234', 'บริการลูกค้า (ทดลองงาน)']];
  return `<div class="login-wrap"><div class="login-card">
    <div class="login-head"><img src="${LOGO}" alt="SSC"><div><h1>ระบบ HR & KPI</h1><p>${esc(DB.settings.company)}</p></div></div>
    ${!d ? `<h3>1) เลือกแผนกของคุณ</h3><div class="dept-grid">${DEPTS.map(x => `<button class="dept-tile" onclick="A.pickDept('${x.id}')"><span>${x.icon}</span>${esc(x.name)}</button>`).join('')}</div>`
    : `<h3>2) เข้าสู่ระบบแผนก ${esc(deptName(d))} <a class="link" onclick="A.pickDept(null)">เปลี่ยนแผนก</a></h3>
      <label>รหัสพนักงาน<input id="lg-code" autocomplete="username" placeholder="เช่น CA02" onkeydown="if(event.key==='Enter')$('lg-pin').focus()"></label>
      <label>รหัสผ่าน (PIN)<input id="lg-pin" type="password" inputmode="numeric" autocomplete="current-password" placeholder="••••" onkeydown="if(event.key==='Enter')A.login()"></label>
      <div id="lg-err" class="err"></div>
      <button class="btn primary block" onclick="A.login()">เข้าสู่ระบบ</button>`}
    <details class="demo"><summary>บัญชีทดลอง (ข้อมูลตัวอย่าง)</summary>
      <table class="tbl sm"><tr><th>รหัส</th><th>PIN</th><th>บทบาท</th><th>แผนก</th></tr>${demo.map(r => { const e = empById(r[0]); return e ? `<tr class="clickable" onclick="A.quickLogin('${r[0]}','${r[1]}')"><td><b>${r[0]}</b></td><td>${r[1]}</td><td>${r[2]}</td><td>${esc(deptName(e.dept))}</td></tr>` : ''; }).join('')}</table>
      <p class="muted sm">แตะแถวเพื่อเข้าระบบทันที · พนักงานทุกคนมีรหัสของตัวเองแยกกัน และเข้าได้เฉพาะแผนกของตน (HR/ผู้บริหาร/ผู้จัดการ เข้าได้ทุกแผนก)</p>
    </details>
  </div></div>`;
}

/* ---------- Modal / Toast ---------- */
function openModal(title, html, actions, wide) {
  const m = $('modal');
  m.innerHTML = `<div class="modal-box${wide ? ' wide' : ''}"><div class="modal-head"><b>${title}</b><button class="icon-btn" onclick="A.closeModal()">✕</button></div><div class="modal-body">${html}</div><div class="modal-foot">${actions || '<button class="btn" onclick="A.closeModal()">ปิด</button>'}</div></div>`;
  m.classList.remove('hidden');
}
function closeModal() { const m = $('modal'); if (m) { m.classList.add('hidden'); m.innerHTML = ''; } }
function toast(msg, kind) {
  const t = $('toast'); if (!t) return;
  t.textContent = msg; t.className = 'toast ' + (kind || 'ok');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.add('hidden'), 2600);
}

/* ---------- ลายเซ็นอิเล็กทรอนิกส์ ---------- */
function signaturePad(title, onDone) {
  openModal(title, `<p class="muted sm">ลงชื่อด้วยนิ้ว/เมาส์ในกรอบ — ระบบจะบันทึกชื่อผู้ลงนาม (${esc(ME.name)}) วันเวลา และภาพลายเซ็น</p>
    <canvas id="sigpad" width="460" height="160" class="sigpad"></canvas>`,
    `<button class="btn" onclick="A.sigClear()">ล้าง</button><button class="btn" onclick="A.closeModal()">ยกเลิก</button><button class="btn primary" onclick="A.sigOk()">ยืนยันลงนาม</button>`);
  const c = $('sigpad'), ctx = c.getContext('2d');
  ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.strokeStyle = '#1b3a8a';
  let drawing = false, drew = false;
  const pos = ev => { const r = c.getBoundingClientRect(); const p = ev.touches ? ev.touches[0] : ev; return [(p.clientX - r.left) * c.width / r.width, (p.clientY - r.top) * c.height / r.height]; };
  const start = ev => { drawing = true; const [x, y] = pos(ev); ctx.beginPath(); ctx.moveTo(x, y); ev.preventDefault(); };
  const move = ev => { if (!drawing) return; const [x, y] = pos(ev); ctx.lineTo(x, y); ctx.stroke(); drew = true; ev.preventDefault(); };
  const end = () => { drawing = false; };
  c.addEventListener('mousedown', start); c.addEventListener('mousemove', move); window.addEventListener('mouseup', end);
  c.addEventListener('touchstart', start, { passive: false }); c.addEventListener('touchmove', move, { passive: false }); c.addEventListener('touchend', end);
  A.sigClear = () => { ctx.clearRect(0, 0, c.width, c.height); drew = false; };
  A.sigOk = () => {
    if (!drew) { toast('กรุณาเซ็นชื่อในกรอบก่อน', 'err'); return; }
    const sig = { name: ME.name, id: ME.id, at: nowLocal(), img: c.toDataURL('image/png') };
    closeModal(); onDone(sig);
  };
}
function sigBox(label, sig) {
  return `<div class="sigbox"><div class="sig-label">${label}</div>${sig ? `${sig.img ? `<img src="${sig.img}" alt="ลายเซ็น">` : '<div class="sig-typed">✔ ลงนามแล้ว</div>'}<div class="sm">${esc(sig.name)}</div><div class="muted sm">${thDate((sig.at || '').slice(0, 10))} ${(sig.at || '').slice(11, 16)}</div>` : '<div class="muted sm sig-empty">ยังไม่ลงนาม</div>'}</div>`;
}

/* ---------- กราฟแท่งแบบง่าย ---------- */
function barChart(points, opts) {
  // points: [{label, value|null, color?}], value 0..100
  const o = Object.assign({ h: 140, target: null }, opts || {});
  const w = Math.max(points.length * 18, 200);
  const bw = w / Math.max(points.length, 1);
  const bars = points.map((p, i) => {
    if (p.value == null) return `<rect x="${i * bw + 2}" y="${o.h - 4}" width="${bw - 4}" height="4" fill="#e3e3e3"><title>${esc(p.label)}: ไม่มีข้อมูล</title></rect>`;
    const hh = Math.max(2, p.value / 100 * (o.h - 10));
    return `<rect x="${i * bw + 2}" y="${o.h - hh}" width="${bw - 4}" height="${hh}" rx="2" fill="${p.color || '#3fa34d'}"><title>${esc(p.label)}: ${num2(p.value)}</title></rect>`;
  }).join('');
  const tl = o.target != null ? `<line x1="0" x2="${w}" y1="${o.h - o.target / 100 * (o.h - 10)}" y2="${o.h - o.target / 100 * (o.h - 10)}" stroke="#d9534f" stroke-dasharray="4 3"/>` : '';
  const labels = points.map((p, i) => (points.length <= 31 && (i % Math.ceil(points.length / 16) === 0)) ? `<text x="${i * bw + bw / 2}" y="${o.h + 12}" font-size="9" text-anchor="middle" fill="#777">${esc(p.short || '')}</text>` : '').join('');
  return `<svg class="chart" viewBox="0 0 ${w} ${o.h + 16}" preserveAspectRatio="none" role="img">${bars}${tl}${labels}</svg>`;
}

function downloadFile(name, content, type) {
  const blob = new Blob([content], { type: type || 'text/plain;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
function toCSV(rows) { return '﻿' + rows.map(r => r.map(c => { const s = String(c == null ? '' : c); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',')).join('\n'); }
