/* =====================================================================
   SSC HR & KPI — หน้าจอทั้งหมด
   ===================================================================== */
const PAGES = {};
const A = {};
window.A = A;

/* ---------- การนำทาง ---------- */
A.go = (page, p) => { S.page = page; S.p = p || {}; document.body.classList.remove('nav-open'); render(); window.scrollTo(0, 0); };
A.set = (k, v) => { S.p[k] = v; render(); };
A.toggleNav = () => document.body.classList.toggle('nav-open');
A.toggleBell = () => $('bell').classList.toggle('hidden');
A.openNote = i => { const n = window.__notes[i]; if (!n) return; if (n.noticeId) { const x = DB.notices.find(q => q.id === n.noticeId); if (x) { x.read = true; saveDB(); } } A.go(n.go[0], n.go[1]); };
A.closeModal = closeModal;
A.pickDept = d => { S.loginDept = d; render(); setTimeout(() => { const el = $('lg-code'); if (el) el.focus(); }, 30); };
A.quickLogin = (code, pin) => { const e = empById(code); S.loginDept = e.dept; render(); $('lg-code').value = code; $('lg-pin').value = pin; A.login(); };
A.login = () => {
  const code = val('lg-code').trim().toUpperCase(), pin = val('lg-pin').trim();
  const e = DB.employees.find(x => x.id.toUpperCase() === code);
  const err = m => { $('lg-err').textContent = m; };
  if (!e || String(e.pin) !== pin) return err('รหัสพนักงานหรือ PIN ไม่ถูกต้อง');
  if (e.status !== 'active') return err('บัญชีนี้ถูกปิดการใช้งาน');
  if (e.dept !== S.loginDept && !['hr', 'exec', 'manager'].includes(e.role)) return err(`รหัสนี้ไม่ได้อยู่ในแผนก ${deptName(S.loginDept)} — กรุณาเลือกแผนกของคุณ`);
  ME = e; try { sessionStorage.setItem('ssc_me', e.id); } catch (x) { /* ignore */ }
  audit('เข้าสู่ระบบ', `${e.id} แผนก ${deptName(S.loginDept)}`); saveDB();
  S.page = 'dashboard'; S.p = {}; render();
  const mm = myMissing();
  if (mm.length) openModal('🔔 แจ้งเตือน: ยังไม่ได้กรอกงาน', `<p>คุณยังไม่ได้บันทึกงานประจำวันของวันที่:</p><ul>${mm.slice(-5).map(d => `<li>${thDate(d)}</li>`).join('')}</ul><p class="muted sm">กรอกย้อนหลังเองได้ภายใน ${DB.settings.backfillDays} วันทำงาน หากเกินกว่านั้นต้องให้หัวหน้างานกรอกแทน (ระบบจะบันทึกว่า "กรอกล่าช้า") และวันที่ไม่กรอกจะถูกหักคะแนนวินัยวันละ ${DB.settings.missDeduct} คะแนน</p>`,
    `<button class="btn" onclick="A.closeModal()">ภายหลัง</button><button class="btn primary" onclick="A.closeModal();A.go('daily',{date:'${mm[mm.length - 1]}'})">กรอกตอนนี้</button>`);
};
A.logout = () => { audit('ออกจากระบบ', ME.id); saveDB(); ME = null; S.loginDept = null; try { sessionStorage.removeItem('ssc_me'); } catch (x) { /* ignore */ } render(); };
A.changePin = () => openModal('เปลี่ยนรหัสผ่าน (PIN)', `<label>PIN เดิม<input id="cp-old" type="password" inputmode="numeric"></label><label>PIN ใหม่ (4–6 หลัก)<input id="cp-new" type="password" inputmode="numeric"></label><label>ยืนยัน PIN ใหม่<input id="cp-new2" type="password" inputmode="numeric"></label>`,
  `<button class="btn" onclick="A.closeModal()">ยกเลิก</button><button class="btn primary" onclick="A.savePin()">บันทึก</button>`);
A.savePin = () => {
  if (val('cp-old') !== String(ME.pin)) return toast('PIN เดิมไม่ถูกต้อง', 'err');
  if (!/^\d{4,6}$/.test(val('cp-new'))) return toast('PIN ต้องเป็นตัวเลข 4–6 หลัก', 'err');
  if (val('cp-new') !== val('cp-new2')) return toast('PIN ใหม่ไม่ตรงกัน', 'err');
  ME.pin = val('cp-new'); audit('เปลี่ยน PIN', ME.id); saveDB(); closeModal(); toast('เปลี่ยน PIN แล้ว');
};

function pageHead(title, sub, right) { return `<div class="page-head"><div><h2>${title}</h2>${sub ? `<p class="muted">${sub}</p>` : ''}</div><div class="ph-right">${right || ''}</div></div>`; }
function monthPicker(key, cur) { return `<input type="month" value="${cur}" onchange="A.set('${key}', this.value)">`; }
function empPicker(key, list, cur, allLabel) {
  return `<select onchange="A.set('${key}', this.value)">${allLabel ? opt('', allLabel, cur) : ''}${list.map(e => opt(e.id, `${e.id} – ${e.name}`, cur)).join('')}</select>`;
}
function deptPicker(key, cur) { return `<select onchange="A.set('${key}', this.value)">${opt('', 'ทุกแผนก', cur)}${DEPTS.map(d => opt(d.id, d.name, cur)).join('')}</select>`; }

/* =====================================================================
   1) แดชบอร์ด
   ===================================================================== */
PAGES.dashboard = () => {
  const t = todayStr(), ym = ymOf(t), y = prevWorkdayOf(t);
  let html = pageHead(`สวัสดี ${esc(ME.nick || ME.name)} 👋`, `${thDate(t)} · ${esc(ROLES[ME.role])} · แผนก${esc(deptName(ME.dept))}`);
  const notes = notifications();
  if (notes.length) html += `<div class="card"><h3>สิ่งที่ต้องทำ</h3>${notes.map((n, i) => `<div class="note ${n.lvl}" onclick="A.openNote(${i})">${esc(n.text)} →</div>`).join('')}</div>`;
  if (kpiSetOf(ME).length) {
    const k = kpiMonth(ME, ym), a = attSummary(ME, ym + '-01', t);
    const days = monthDates(ym).filter(isWorkdayOf);
    const pts = days.map(d => { const has = d <= t && DB.daily[dkey(ME.id, d)]; const r = has ? kpiRange(ME, d, d) : { total: null }; return { label: thDate(d) + (d > t ? ' (ยังไม่ถึง)' : ''), short: String(+d.slice(8)), value: r.total, color: r.total != null && r.total < 90 ? '#f0ad4e' : '#3fa34d' }; });
    html += `<div class="grid4">
      <div class="stat"><small>KPI เดือนนี้</small><b>${k.total == null ? 'N/A' : num2(k.total)}</b>${k.total != null ? `<span class="badge g-${gradeOf(k.total).g}">ระดับ ${gradeOf(k.total).g}</span>` : ''}</div>
      <div class="stat"><small>กรอกงานแล้ว</small><b>${k.filled}/${k.workdays}</b><span class="muted sm">วันทำงาน</span></div>
      <div class="stat ${k.missing ? 'bad' : ''}"><small>วันที่ยังไม่กรอก</small><b>${k.missing}</b><span class="muted sm">วัน</span></div>
      <div class="stat"><small>คะแนนวินัย (ขาด/ลา/สาย)</small><b>${a.score}</b><span class="muted sm">สาย ${a.late} · ขาด ${a.absent}</span></div>
    </div>
    <div class="card"><div class="row-between"><h3>คะแนน KPI รายวัน — ${thMonth(ym)}</h3><button class="btn primary sm" onclick="A.go('daily')">+ บันทึกงานวันนี้</button></div>${barChart(pts, { target: 90 })}<p class="muted sm">เส้นประ = 90 คะแนน (ระดับ A) · แท่งเทา = ไม่มีข้อมูล</p></div>`;
  }
  if (ME.role !== 'employee') {
    const team = scopeEmps().filter(e => e.status === 'active' && e.id !== ME.id);
    const need = team.filter(e => needsEntry(e, y));
    const done = need.filter(e => DB.daily[dkey(e.id, y)]);
    const scores = team.map(e => kpiMonth(e, ym).total).filter(v => v != null);
    const avg = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null;
    const prob = team.filter(e => !e.probationPassed).length;
    html += `<h3 class="section">${seesAll() ? 'ภาพรวมบริษัท' : 'ภาพรวมทีม ' + esc(deptName(ME.dept))}</h3><div class="grid4">
      <div class="stat"><small>พนักงาน${seesAll() ? 'ทั้งหมด' : 'ในทีม'}</small><b>${team.length}</b><span class="muted sm">ทดลองงาน ${prob} คน</span></div>
      <div class="stat ${need.length - done.length ? 'bad' : ''}"><small>กรอกงาน ${thDate(y)}</small><b>${done.length}/${need.length}</b><span class="muted sm">ยังไม่กรอก ${need.length - done.length} คน</span></div>
      <div class="stat"><small>KPI เฉลี่ยเดือนนี้</small><b>${avg == null ? 'N/A' : num2(avg)}</b></div>
      <div class="stat"><small>รอดำเนินการ (ประเมิน/เลื่อนตำแหน่ง)</small><b>${DB.evaluations.filter(evalNeedsMe).length + DB.promotions.filter(promoNeedsMe).length}</b></div>
    </div>`;
    if (seesAll()) {
      const pts = DEPTS.map(d => { const es = activeEmps().filter(e => e.dept === d.id && kpiSetOf(e).length); const v = es.map(e => kpiMonth(e, ym).total).filter(x => x != null); return { d, v: v.length ? v.reduce((a, b) => a + b, 0) / v.length : null, n: es.length }; }).filter(x => x.n);
      html += `<div class="card"><h3>KPI เฉลี่ยรายแผนก — ${thMonth(ym)}</h3>${pts.map(p => `<div class="hbar"><span class="hb-label">${esc(p.d.name)}</span><span class="hb-track"><span class="hb-fill" style="width:${p.v || 0}%"></span></span><span class="hb-val">${p.v == null ? 'N/A' : num2(p.v)}</span></div>`).join('')}</div>`;
    }
  }
  return html;
};

/* =====================================================================
   2) บันทึกงานรายวัน
   ===================================================================== */
function allowedSelfDates() {
  const t = todayStr(); const out = [t]; let x = t;
  for (let i = 0; i < DB.settings.backfillDays; i++) { x = prevWorkdayOf(x); out.push(x); }
  return out;
}
PAGES.daily = () => {
  const t = todayStr();
  const team = ME.role === 'head' || seesAll() ? scopeEmps().filter(e => e.status === 'active' && kpiSetOf(e).length) : [ME];
  const who = empById(S.p.emp || ME.id) || ME;
  const forOther = who.id !== ME.id;
  const date = S.p.date || t;
  const set = kpiSetOf(who);
  const rec = DB.daily[dkey(who.id, date)];
  const a = attOf(who.id, date);
  let html = pageHead('📝 บันทึกงานรายวัน', 'กรอกทุกวันทำงาน: ทำงานอะไรไปจำนวนเท่าไหร่ และผิดพลาดกี่รายการ — ระบบคำนวณ KPI ให้อัตโนมัติ',
    `${team.length > 1 ? empPicker('emp', team, who.id) : ''}<input type="date" value="${date}" max="${t}" onchange="A.set('date', this.value)">`);
  if (!set.length) return html + '<div class="card">ตำแหน่งนี้ไม่มีตัวชี้วัด KPI ที่ต้องกรอก</div>';
  const selfAllowed = allowedSelfDates().includes(date);
  const canEdit = date <= t && (forOther ? (canEditEmpData(who) || seesAll()) : selfAllowed);
  let warn = '';
  if (!isWorkdayOf(date)) warn = `<div class="note info">${thDate(date)} เป็นวันหยุด — ไม่จำเป็นต้องกรอก (กรอกได้ถ้ามาทำงาน)</div>`;
  if (a && (ATT_STATUS[a.status].leave || a.status === 'absent')) warn = `<div class="note info">วันที่นี้บันทึกเวลาเป็น "${ATT_STATUS[a.status].label}" — ไม่ต้องกรอกงาน</div>`;
  if (!canEdit) warn += `<div class="note warn">วันที่นี้เลยระยะกรอกย้อนหลังด้วยตนเอง (${DB.settings.backfillDays} วันทำงาน) — กรุณาแจ้งหัวหน้างานให้กรอกแทน</div>`;
  if (rec) warn += `<div class="note ok">บันทึกแล้วเมื่อ ${thDate(rec.at.slice(0, 10))} ${rec.at.slice(11, 16)} โดย ${esc((empById(rec.by) || {}).name || rec.by)}${rec.late ? ' · <b>กรอกล่าช้า</b>' : ''} — แก้ไขได้</div>`;
  html += `<div class="card"><h3>${empLabel(who)} · ${esc(KPI_SET_NAMES[kpiSetId(who)] || '')} · ${thDate(date)}</h3>${warn}
  <div class="table-wrap"><table class="tbl kpi-entry"><thead><tr><th>ตัวชี้วัด</th><th>เป้า</th><th>ช่องที่ 1</th><th>ช่องที่ 2</th><th>ผลวันนี้</th><th>ไม่มีงาน (N/A)</th></tr></thead><tbody>
  ${set.map(k => {
    const it = (rec && rec.items[k.id]) || {};
    const l1 = k.phone ? 'จำนวนสายโทรเข้าทั้งหมด' : k.type === 'rate' ? `จำนวนที่ดำเนินการ (${esc(k.unit)})` : k.type === 'cost' ? 'งบ (บาท)' : 'เป้า (บาท)';
    const l2 = k.phone ? 'สายที่ไม่ผ่านเกณฑ์ (ไม่รับ/รับช้า/ร้องเรียน)' : k.type === 'rate' ? 'จำนวนที่ผิดพลาด/ไม่ผ่าน' : k.type === 'cost' ? 'ต้นทุนจริง (บาท)' : 'ผลจริง (บาท)';
    const dis = canEdit ? '' : ' disabled';
    return `<tr><td><b>${k.phone ? '📞 ' : ''}${esc(k.name)}</b>${k.phone ? `<div class="muted sm">เกณฑ์: ${esc(DB.settings.phoneRule)}</div>` : ''}<div class="muted sm">หลักฐาน: ${esc(k.evidence)} · น้ำหนัก ${k.weight}</div></td>
    <td>${k.type === 'cost' ? 'ไม่เกินงบ' : k.target + '%'}</td>
    <td><label class="sm-label">${l1}</label><input type="number" min="0" step="any" id="ka-${k.id}" value="${it.a ?? ''}" oninput="A.dailyPreview()"${dis}></td>
    <td><label class="sm-label">${l2}</label><input type="number" min="0" step="any" id="kb-${k.id}" value="${it.b ?? ''}" oninput="A.dailyPreview()"${dis}></td>
    <td id="kp-${k.id}" class="center">-</td>
    <td class="center"><input type="checkbox" id="kn-${k.id}" ${it.na ? 'checked' : ''} onchange="A.dailyPreview()"${dis}></td></tr>`;
  }).join('')}</tbody></table></div>
  <label>รายละเอียดงานที่ทำวันนี้ / ปัญหาที่พบ / เหตุที่ควบคุมไม่ได้ (พร้อมหลักฐาน)<textarea id="d-note" rows="3"${canEdit ? '' : ' disabled'}>${esc(rec ? rec.note : '')}</textarea></label>
  <div id="d-total" class="total-line"></div>
  ${canEdit ? `<button class="btn primary" onclick="A.saveDaily('${who.id}','${date}')">💾 บันทึกงานวันที่ ${thDate(date)}</button>` : ''}
  </div>`;
  // ประวัติ 14 วัน
  const days = datesBetween(addDays(t, -20), t).filter(isWorkdayOf).slice(-14).reverse();
  html += `<div class="card"><h3>สถานะการกรอก 14 วันทำงานล่าสุด</h3><div class="day-list">${days.map(d => {
    const r = DB.daily[dkey(who.id, d)]; const att = attOf(who.id, d);
    let cls = 'miss', txt = 'ยังไม่กรอก';
    if (r) { cls = r.late ? 'late' : 'ok'; txt = r.late ? 'กรอกล่าช้า' : 'กรอกแล้ว'; }
    else if (!needsEntry(who, d)) { cls = 'leave'; txt = att ? ATT_STATUS[att.status].label : 'ไม่ต้องกรอก'; }
    else if (d === t) { cls = 'today'; txt = 'วันนี้'; }
    return `<a class="day ${cls}" onclick="A.set('date','${d}')"><b>${TH_DOW[parseD(d).getDay()]} ${+d.slice(8)}</b><small>${txt}</small></a>`;
  }).join('')}</div></div>`;
  S.afterRender = () => A.dailyPreview();
  return html;
};
A.dailyPreview = () => {
  const who = empById(S.p.emp || ME.id) || ME; const set = kpiSetOf(who);
  const rows = set.map(k => {
    const na = $('kn-' + k.id) && $('kn-' + k.id).checked;
    const a = parseFloat(val('ka-' + k.id)), b = parseFloat(val('kb-' + k.id));
    const cell = $('kp-' + k.id);
    if (na || isNaN(a) || (k.type !== 'rate' && isNaN(b))) { if (cell) cell.innerHTML = na ? '<span class="muted">N/A</span>' : '-'; return { k, score: null }; }
    const r = kpiScoreRow(k, a, isNaN(b) ? 0 : b, 1);
    if (cell) cell.innerHTML = r.score == null ? '-' : `${r.actual == null ? '' : num2(r.actual) + '%<br>'}<span class="badge ${r.score >= 100 ? 'g-A' : r.score >= 90 ? 'g-B' : 'g-D'}">${num2(r.score)}</span>`;
    return { k, score: r.score };
  });
  const av = rows.filter(r => r.score != null); const ws = av.reduce((s, r) => s + r.k.weight, 0);
  const el = $('d-total'); if (el) el.innerHTML = ws ? `คะแนน KPI ของวันนี้ (ถ่วงน้ำหนัก): <b>${num2(av.reduce((s, r) => s + r.score * r.k.weight, 0) / ws)}</b>${ws < 100 ? ' <span class="muted sm">(ปรับน้ำหนักตามสัดส่วนเพราะมีรายการ N/A)</span>' : ''}` : '';
};
A.saveDaily = (empId, date) => {
  const e = empById(empId); const set = kpiSetOf(e); const items = {}; let errs = [];
  set.forEach(k => {
    const na = $('kn-' + k.id).checked; const sa = val('ka-' + k.id), sb = val('kb-' + k.id);
    if (na) { items[k.id] = { na: true }; return; }
    if (sa === '' && sb === '') { errs.push(`${k.name}: ยังไม่กรอก (ถ้าวันนี้ไม่มีงานนี้ให้ติ๊ก N/A)`); return; }
    const a = parseFloat(sa), b = sb === '' ? 0 : parseFloat(sb);
    if (isNaN(a) || a < 0 || isNaN(b) || b < 0) { errs.push(`${k.name}: ตัวเลขไม่ถูกต้อง`); return; }
    if (k.type === 'rate' && b > a) { errs.push(`${k.name}: จำนวนผิดพลาด (${b}) มากกว่าจำนวนที่ดำเนินการ (${a})`); return; }
    if (k.type !== 'rate' && sb === '') { errs.push(`${k.name}: กรุณากรอก${k.type === 'cost' ? 'ต้นทุนจริง' : 'ผลจริง'}`); return; }
    items[k.id] = { a, b };
  });
  if (errs.length) { openModal('กรุณาตรวจสอบข้อมูล', `<ul>${errs.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`); return; }
  const old = DB.daily[dkey(empId, date)];
  DB.daily[dkey(empId, date)] = { items, note: val('d-note'), at: nowLocal(), localAt: new Date().toString(), by: ME.id, late: old ? !!old.late : date < todayStr(), editedAt: old ? nowLocal() : undefined };
  DB.notices.filter(n => n.to === empId && n.date === date).forEach(n => n.read = true);
  audit(old ? 'แก้ไขบันทึกงาน' : 'บันทึกงานรายวัน', `${empId} วันที่ ${date}`);
  saveDB(); toast('บันทึกเรียบร้อย ✔'); render();
};

/* =====================================================================
   3) KPI ของฉัน / รายบุคคล
   ===================================================================== */
PAGES.mykpi = () => {
  const ym = S.p.ym || ymOf(todayStr());
  const list = scopeEmps().filter(e => kpiSetOf(e).length);
  const who = empById(S.p.emp) && list.find(e => e.id === S.p.emp) ? empById(S.p.emp) : (kpiSetOf(ME).length ? ME : list[0]);
  let html = pageHead('📊 KPI รายบุคคล', 'คำนวณจากบันทึกงานรายวันตามหลักเกณฑ์หมวด 8', `${list.length > 1 ? empPicker('emp', list, who && who.id) : ''}${monthPicker('ym', ym)}`);
  if (!who) return html + '<div class="card">ไม่มีข้อมูล KPI</div>';
  const k = kpiMonth(who, ym);
  const g = gradeOf(k.total);
  html += `<div class="grid4">
    <div class="stat"><small>คะแนน KPI รวม</small><b>${k.total == null ? 'N/A' : num2(k.total)}</b>${g ? `<span class="badge g-${g.g}">ระดับ ${g.g}</span>` : ''}</div>
    <div class="stat"><small>วันที่กรอก / วันทำงาน</small><b>${k.filled}/${k.workdays}</b></div>
    <div class="stat ${k.missing ? 'bad' : ''}"><small>ไม่กรอก</small><b>${k.missing} วัน</b></div>
    <div class="stat"><small>ตำแหน่ง / ชุด KPI</small><b class="sm">${esc(who.position)}</b><span class="muted sm">${esc(KPI_SET_NAMES[kpiSetId(who)] || '')}</span></div></div>`;
  if (k.zeroReason) html += `<div class="note danger">${esc(k.zeroReason)}</div>`;
  if (k.reweighted) html += `<div class="note info">มีตัวชี้วัดที่ไม่มีข้อมูล (N/A) — ระบบปรับน้ำหนักตามสัดส่วนชั่วคราว ต้องให้ผู้จัดการอนุมัติก่อนสรุปผล (ห้ามให้คะแนนเต็มโดยอัตโนมัติ)</div>`;
  html += `<div class="card"><h3>${empLabel(who)} — ${thMonth(ym)}</h3><div class="table-wrap"><table class="tbl"><thead><tr><th>ตัวชี้วัด</th><th>เป้า</th><th>น้ำหนัก</th><th>ข้อมูลรวม</th><th>ผลจริง</th><th>คะแนน (0–100)</th><th>ถ่วงน้ำหนัก</th></tr></thead><tbody>
  ${k.rows.map(r => `<tr><td>${esc(r.k.name)}<div class="muted sm">${esc(r.k.evidence)}</div></td><td>${r.k.type === 'cost' ? 'ไม่เกินงบ' : r.k.target + '%'}</td><td>${r.k.weight}</td>
    <td class="sm">${r.k.type === 'rate' ? `ทำ ${money(r.a)} · ผิด ${money(r.b)}` : r.k.type === 'cost' ? `งบ ${money(r.a)} · จริง ${money(r.b)}` : `เป้า ${money(r.a)} · จริง ${money(r.b)}`}</td>
    <td>${r.actual == null ? '-' : num2(r.actual) + '%'}${r.k.type === 'cost' && r.actual != null ? '<div class="muted sm">ของงบ</div>' : ''}</td>
    <td>${r.score == null ? '<span class="badge muted">N/A</span>' : num2(r.score)}</td><td>${r.score == null ? '-' : num2(r.score * r.k.weight / 100)}</td></tr>`).join('')}
  </tbody><tfoot><tr><th colspan="5">รวม</th><th colspan="2">${scoreBadge(k.total)}</th></tr></tfoot></table></div>
  <details class="formula"><summary>สูตรคำนวณ</summary><ul>
   <li>อัตรา (%) = (จำนวนที่ดำเนินการ − จำนวนที่ผิดพลาด) ÷ จำนวนที่ดำเนินการ × 100</li>
   <li>คะแนนแบบยิ่งสูงยิ่งดี = ต่ำสุดระหว่าง 100 กับ (ผลจริง ÷ เป้าหมาย × 100)</li>
   <li>คะแนนแบบต้นทุนไม่เกินงบ = ต่ำสุดระหว่าง 100 กับ (งบ ÷ ต้นทุนจริง × 100) · ต้นทุนจริงเป็นศูนย์และงานครบ = 100</li>
   <li>คะแนน KPI รวม = ผลรวม (คะแนนตัวชี้วัด × น้ำหนัก) ÷ 100 · ไม่มีข้อมูล = N/A และปรับน้ำหนักตามสัดส่วน</li>
   <li>หัวหน้ามอบหมายงานแล้วไม่ทำ → KPI = 0</li></ul></details></div>`;
  // 6 เดือนย้อนหลัง
  const months = [5, 4, 3, 2, 1, 0].map(i => addMonths(ym, -i));
  html += `<div class="card"><h3>แนวโน้ม 6 เดือน</h3><div class="trend">${months.map(m => { const v = kpiMonth(who, m).total; return `<div class="tr-col"><div class="tr-bar"><span style="height:${v || 0}%"></span></div><b>${v == null ? 'N/A' : num2(v)}</b><small>${TH_MON[+m.slice(5) - 1]}</small></div>`; }).join('')}</div></div>`;
  return html;
};

/* =====================================================================
   4) งานที่มอบหมาย
   ===================================================================== */
PAGES.tasks = () => {
  const assigner = ['head', 'manager', 'hr'].includes(ME.role);
  const team = scopeEmps().filter(e => e.id !== ME.id && e.status === 'active');
  let html = pageHead('📌 งานที่หัวหน้ามอบหมาย', 'ตามบันทึกในเอกสาร: งานที่หัวหน้าสั่งแล้วไม่ทำ → KPI เดือนนั้น = 0');
  if (assigner && team.length) html += `<div class="card"><h3>มอบหมายงานใหม่</h3><div class="form-grid">
    <label>พนักงาน<select id="tk-emp">${team.map(e => opt(e.id, `${e.id} – ${e.name}`)).join('')}</select></label>
    <label>กำหนดเสร็จ<input type="date" id="tk-due" value="${addDays(todayStr(), 2)}"></label>
    <label class="span2">รายละเอียดงาน<input id="tk-title" placeholder="เช่น ตรวจนับสต็อกคลัง B ให้เสร็จ"></label></div>
    <button class="btn primary" onclick="A.addTask()">มอบหมาย</button></div>`;
  const mine = DB.tasks.filter(t => t.empId === ME.id);
  const given = DB.tasks.filter(t => t.by === ME.id || (seesAll() && t.empId !== ME.id));
  const row = (t, mode) => {
    const e = empById(t.empId), by = empById(t.by);
    const st = { pending: '<span class="badge warn">รอดำเนินการ</span>', done: '<span class="badge g-A">ทำแล้ว</span>', notdone: '<span class="badge g-E">ไม่ทำ (KPI=0)</span>' }[t.status];
    let act = '';
    if (mode === 'mine' && t.status === 'pending') act = `<button class="btn sm primary" onclick="A.taskSet('${t.id}','done')">แจ้งว่าทำเสร็จ</button>`;
    if (mode === 'given' && (t.by === ME.id || isAdmin())) act = `<select onchange="A.taskSet('${t.id}', this.value)">${opt('pending', 'รอดำเนินการ', t.status)}${opt('done', 'ทำแล้ว', t.status)}${opt('notdone', 'ไม่ทำ → KPI = 0', t.status)}</select>`;
    return `<tr><td>${esc(t.title)}</td><td>${mode === 'mine' ? esc(by ? by.name : t.by) : empLabel(e)}</td><td>${thDate(t.date)}</td><td>${thDate(t.due)}${t.status === 'pending' && t.due < todayStr() ? ' <span class="badge g-E">เลยกำหนด</span>' : ''}</td><td>${st}</td><td>${act}</td></tr>`;
  };
  html += `<div class="card"><h3>งานของฉัน</h3>${mine.length ? `<div class="table-wrap"><table class="tbl"><tr><th>งาน</th><th>มอบหมายโดย</th><th>วันที่สั่ง</th><th>กำหนด</th><th>สถานะ</th><th></th></tr>${mine.map(t => row(t, 'mine')).join('')}</table></div>` : '<p class="muted">ไม่มีงานที่ได้รับมอบหมาย</p>'}</div>`;
  if (assigner) html += `<div class="card"><h3>งานที่มอบหมายให้ทีม</h3>${given.length ? `<div class="table-wrap"><table class="tbl"><tr><th>งาน</th><th>ผู้รับงาน</th><th>วันที่สั่ง</th><th>กำหนด</th><th>สถานะ</th><th>ปรับสถานะ</th></tr>${given.map(t => row(t, 'given')).join('')}</table></div>` : '<p class="muted">ยังไม่มี</p>'}</div>`;
  return html;
};
A.addTask = () => {
  const title = val('tk-title').trim(); if (!title) return toast('กรุณากรอกรายละเอียดงาน', 'err');
  const tk = { id: uid('T'), empId: val('tk-emp'), by: ME.id, date: todayStr(), due: val('tk-due') || todayStr(), title, status: 'pending', note: '' };
  DB.tasks.unshift(tk);
  DB.notices.push({ id: uid('N'), to: tk.empId, from: ME.id, date: todayStr(), text: `ได้รับมอบหมายงาน: ${title}`, at: nowLocal(), read: false });
  audit('มอบหมายงาน', `${tk.empId}: ${title}`); saveDB(); toast('มอบหมายงานแล้ว'); render();
};
A.taskSet = (id, st) => {
  const t = DB.tasks.find(x => x.id === id); if (!t) return;
  if (st === 'notdone' && !confirm('ยืนยัน: งานนี้ไม่ได้ทำ — KPI ของพนักงานในเดือนที่ครบกำหนดจะเป็น 0')) { render(); return; }
  t.status = st; t.updatedBy = ME.id; t.updatedAt = nowLocal();
  audit('ปรับสถานะงาน', `${t.empId}: ${t.title} → ${st}`); saveDB(); render();
};

/* =====================================================================
   5) ติดตามการกรอกงาน (แจ้งเตือนวันถัดไป)
   ===================================================================== */
PAGES.compliance = () => {
  const t = todayStr(); const date = S.p.date || prevWorkdayOf(t); const ym = ymOf(date);
  const dept = S.p.dept || '';
  const list = scopeEmps().filter(e => e.status === 'active' && kpiSetOf(e).length && (!dept || e.dept === dept));
  const rows = list.map(e => { const r = DB.daily[dkey(e.id, date)]; const a = attOf(e.id, date); const need = needsEntry(e, date); return { e, r, a, need }; });
  const missing = rows.filter(x => x.need && !x.r);
  let html = pageHead('🔔 ติดตามการกรอกงาน', 'ระบบแจ้งเตือนอัตโนมัติ: ใครไม่กรอกงานของวันทำงาน จะถูกแจ้งเตือนเมื่อเข้าระบบวันถัดไป และหัวหน้าเห็นรายชื่อที่นี่',
    `${seesAll() ? deptPicker('dept', dept) : ''}<input type="date" value="${date}" max="${t}" onchange="A.set('date', this.value)">`);
  html += `<div class="grid4"><div class="stat"><small>ต้องกรอก</small><b>${rows.filter(x => x.need).length}</b></div><div class="stat"><small>กรอกแล้ว</small><b>${rows.filter(x => x.r).length}</b></div><div class="stat ${missing.length ? 'bad' : ''}"><small>ยังไม่กรอก</small><b>${missing.length}</b></div><div class="stat"><small>ลา/ขาด/หยุด</small><b>${rows.filter(x => !x.need).length}</b></div></div>`;
  html += `<div class="card"><div class="row-between"><h3>สถานะวันที่ ${thDate(date)}</h3>${missing.length ? `<button class="btn primary sm" onclick="A.remindAll('${date}')">📣 แจ้งเตือนทุกคนที่ยังไม่กรอก (${missing.length})</button>` : ''}</div>
  <div class="table-wrap"><table class="tbl"><tr><th>พนักงาน</th><th>แผนก</th><th>สถานะเวลา</th><th>การกรอกงาน</th><th></th></tr>
  ${rows.map(x => `<tr><td>${empLabel(x.e)}</td><td>${esc(deptName(x.e.dept))}</td><td>${x.a ? ATT_STATUS[x.a.status].label + (x.a.lateMin ? ` ${x.a.lateMin} นาที` : '') : '<span class="muted">ยังไม่บันทึก</span>'}</td>
   <td>${x.r ? `<span class="badge g-A">กรอกแล้ว</span> <span class="muted sm">${x.r.at.slice(11, 16)}${x.r.late ? ' · ล่าช้า' : ''}</span>` : x.need ? '<span class="badge g-E">ยังไม่กรอก</span>' : '<span class="badge muted">ไม่ต้องกรอก</span>'}</td>
   <td>${x.need && !x.r ? `<button class="btn sm" onclick="A.remind('${x.e.id}','${date}')">แจ้งเตือน</button> ${canEditEmpData(x.e) ? `<button class="btn sm ghost" onclick="A.go('daily',{emp:'${x.e.id}',date:'${date}'})">กรอกแทน</button>` : ''}` : ''}</td></tr>`).join('')}</table></div></div>`;
  // ตารางทั้งเดือน
  const days = monthDates(ym).filter(d => d <= t && isWorkdayOf(d));
  html += `<div class="card"><h3>ตารางการกรอกทั้งเดือน ${thMonth(ym)}</h3><div class="table-wrap"><table class="tbl grid-tbl"><tr><th class="sticky">พนักงาน</th>${days.map(d => `<th>${+d.slice(8)}</th>`).join('')}<th>ไม่กรอก</th></tr>
  ${list.map(e => { let miss = 0; return `<tr><td class="sticky">${esc(e.nick || e.name)}</td>${days.map(d => { const r = DB.daily[dkey(e.id, d)]; const need = needsEntry(e, d); if (r) return `<td class="c-ok" title="กรอกแล้ว">${r.late ? '◐' : '●'}</td>`; if (!need) return '<td class="c-off" title="ไม่ต้องกรอก">–</td>'; if (d === t) return '<td class="c-today">·</td>'; miss++; return '<td class="c-miss" title="ไม่กรอก">✕</td>'; }).join('')}<td><b>${miss}</b></td></tr>`; }).join('')}
  </table></div><p class="muted sm">● กรอกแล้ว ◐ กรอกล่าช้า ✕ ไม่กรอก – ไม่ต้องกรอก (ลา/ขาด/ก่อนเริ่มงาน)</p></div>`;
  html += `<div class="card info-card"><h3>กติกาการแจ้งเตือน (ที่ระบบใช้)</h3><ol>
    <li>ทุกวันทำงานพนักงานต้องกรอกงานภายในวันนั้น</li>
    <li>ถ้าไม่กรอก: เช้าวันถัดไปเมื่อเข้าระบบจะเด้งหน้าต่างเตือน + จุดแดงที่เมนู และหัวหน้าเห็นรายชื่อในหน้านี้/แดชบอร์ด</li>
    <li>กรอกย้อนหลังเองได้ ${DB.settings.backfillDays} วันทำงาน · เกินนั้นหัวหน้ากรอกแทน และระบบบันทึกว่า "กรอกล่าช้า"</li>
    <li>วันที่ไม่กรอกเลยถูกหักคะแนนวินัยวันละ ${DB.settings.missDeduct} คะแนน (ตั้งค่าได้)</li>
    <li>ระบบจริงแนะนำส่งข้อความเตือนทาง LINE Official Account เวลา 08:00 และสรุปให้หัวหน้า 09:00</li></ol></div>`;
  return html;
};
A.remind = (id, date, silent) => {
  DB.notices.push({ id: uid('N'), to: id, from: ME.id, date, text: `กรุณากรอกงานของวันที่ ${thDate(date)}`, at: nowLocal(), read: false });
  audit('แจ้งเตือนให้กรอกงาน', `${id} วันที่ ${date}`);
  if (!silent) { saveDB(); toast('ส่งแจ้งเตือนแล้ว (พนักงานจะเห็นเมื่อเข้าระบบ)'); render(); }
};
A.remindAll = date => {
  const list = scopeEmps().filter(e => e.status === 'active' && needsEntry(e, date) && !DB.daily[dkey(e.id, date)]);
  list.forEach(e => A.remind(e.id, date, true)); saveDB(); toast(`ส่งแจ้งเตือน ${list.length} คน`); render();
};

/* =====================================================================
   6) KPI รายแผนก
   ===================================================================== */
PAGES.deptkpi = () => {
  const ym = S.p.ym || ymOf(todayStr());
  const dept = seesAll() ? (S.p.dept || '') : ME.dept;
  const list = scopeEmps().filter(e => e.status === 'active' && kpiSetOf(e).length && (!dept || e.dept === dept));
  const rows = list.map(e => ({ e, k: kpiMonth(e, ym), a: attSummary(e, ym + '-01', monthEnd(ym)) })).sort((x, y) => (y.k.total || -1) - (x.k.total || -1));
  let html = pageHead('🏆 KPI รายแผนก', 'สรุปคะแนน KPI การกรอกงาน และวินัย ของแต่ละคน', `${seesAll() ? deptPicker('dept', dept) : ''}${monthPicker('ym', ym)}`);
  const band = {}; GRADE_BANDS.forEach(b => band[b.g] = 0); let na = 0;
  rows.forEach(r => { const g = gradeOf(r.k.total); if (g) band[g.g]++; else na++; });
  html += `<div class="grid5">${GRADE_BANDS.map(b => `<div class="stat"><small>ระดับ ${b.g} (${b.min}+)</small><b>${band[b.g]}</b></div>`).join('')}</div>`;
  html += `<div class="card"><div class="row-between"><h3>${dept ? esc(deptName(dept)) : 'ทุกแผนก'} — ${thMonth(ym)}</h3><button class="btn sm" onclick="A.exportDeptKpi('${ym}','${dept}')">⬇️ ส่งออก CSV</button></div><div class="table-wrap"><table class="tbl"><tr><th>#</th><th>พนักงาน</th><th>แผนก/ตำแหน่ง</th><th>KPI</th><th>กรอก/วันทำงาน</th><th>ไม่กรอก</th><th>สาย</th><th>ขาด</th><th>ลา</th><th>คะแนนวินัย</th><th></th></tr>
  ${rows.map((r, i) => `<tr><td>${i + 1}</td><td>${empLabel(r.e)}</td><td class="sm">${esc(deptName(r.e.dept))}<br><span class="muted">${esc(r.e.position)}</span></td><td>${scoreBadge(r.k.total)}${r.k.zeroReason ? '<div class="sm err">งานสั่งไม่ทำ</div>' : ''}</td><td>${r.k.filled}/${r.k.workdays}</td><td>${r.k.missing ? `<b class="err">${r.k.missing}</b>` : 0}</td><td>${r.a.late}</td><td>${r.a.absent}</td><td>${r.a.sick + r.a.personal + r.a.vacation}</td><td>${r.a.score}</td><td><button class="btn sm ghost" onclick="A.go('mykpi',{emp:'${r.e.id}',ym:'${ym}'})">ดู</button></td></tr>`).join('')}
  </table></div></div>`;
  return html;
};
A.exportDeptKpi = (ym, dept) => {
  const list = scopeEmps().filter(e => e.status === 'active' && kpiSetOf(e).length && (!dept || e.dept === dept));
  const rows = [['รหัส', 'ชื่อ', 'แผนก', 'ตำแหน่ง', 'KPI', 'ระดับ', 'วันที่กรอก', 'วันทำงาน', 'ไม่กรอก', 'สาย', 'ขาด', 'คะแนนวินัย']];
  list.forEach(e => { const k = kpiMonth(e, ym), a = attSummary(e, ym + '-01', monthEnd(ym)); rows.push([e.id, e.name, deptName(e.dept), e.position, k.total == null ? 'N/A' : k.total, k.total == null ? '' : gradeOf(k.total).g, k.filled, k.workdays, k.missing, a.late, a.absent, a.score]); });
  downloadFile(`KPI_${dept || 'all'}_${ym}.csv`, toCSV(rows), 'text/csv;charset=utf-8');
};

/* =====================================================================
   รับโทรศัพท์ (ตัวชี้วัดที่ติ๊ก 📞 ในตั้งค่า KPI — กรอกในหน้าบันทึกงานรายวัน)
   ===================================================================== */
function phoneKpis(e) { return kpiSetOf(e).filter(k => k.phone); }
function phoneStats(e, from, to) {
  const ks = phoneKpis(e); const days = [];
  let total = 0, fail = 0;
  datesBetween(from, to).forEach(d => {
    const r = DB.daily[dkey(e.id, d)]; if (!r) return;
    let t = 0, f = 0, has = false;
    ks.forEach(k => { const it = r.items[k.id]; if (!it || it.na) return; has = true; t += +it.a || 0; f += +it.b || 0; });
    if (has) { days.push({ d, t, f }); total += t; fail += f; }
  });
  const target = ks.length ? Math.min(...ks.map(k => k.target)) : 90;
  const rate = total > 0 ? (total - fail) / total * 100 : null;
  return { days, total, fail, rate, target, score: rate == null ? null : Math.min(100, rate / target * 100) };
}
PAGES.phone = () => {
  const ym = S.p.ym || ymOf(todayStr());
  const dept = seesAll() ? (S.p.dept || '') : '';
  const list = scopeEmps().filter(e => e.status === 'active' && phoneKpis(e).length && (!dept || e.dept === dept));
  const from = ym + '-01', to = monthEnd(ym);
  let html = pageHead('📞 สรุปการรับโทรศัพท์', `เกณฑ์ผ่าน: ${esc(DB.settings.phoneRule)} · กรอกทุกวันในหน้า "บันทึกงานรายวัน" (จำนวนสายเข้า / สายที่ไม่ผ่านเกณฑ์)`,
    `${seesAll() ? deptPicker('dept', dept) : ''}${monthPicker('ym', ym)}`);
  if (!list.length) return html + `<div class="card">ไม่มีพนักงานที่มีตัวชี้วัดการรับโทรศัพท์ — กำหนดได้ที่ "ตั้งค่า KPI" โดยติ๊กช่อง 📞 ในตัวชี้วัดที่ต้องการ</div>`;
  const rows = list.map(e => ({ e, s: phoneStats(e, from, to) }));
  const T = rows.reduce((a, r) => a + r.s.total, 0), F = rows.reduce((a, r) => a + r.s.fail, 0);
  html += `<div class="grid4"><div class="stat"><small>สายเข้าทั้งหมด</small><b>${money(T)}</b></div><div class="stat ${F ? 'bad' : ''}"><small>ไม่ผ่านเกณฑ์</small><b>${money(F)}</b></div><div class="stat"><small>อัตราผ่านเกณฑ์</small><b>${T ? num2((T - F) / T * 100) + '%' : 'N/A'}</b></div><div class="stat"><small>จำนวนพนักงาน</small><b>${list.length}</b></div></div>`;
  html += `<div class="card table-wrap"><h3>${thMonth(ym)}</h3><table class="tbl"><tr><th>พนักงาน</th><th>ตำแหน่ง</th><th>วันที่กรอก</th><th>สายเข้า</th><th>ไม่ผ่านเกณฑ์</th><th>อัตราผ่าน</th><th>เป้า</th><th>คะแนน</th><th></th></tr>
  ${rows.map(r => `<tr><td>${empLabel(r.e)}</td><td class="sm">${esc(r.e.position)}</td><td>${r.s.days.length}</td><td>${money(r.s.total)}</td><td>${r.s.fail ? `<b class="err">${r.s.fail}</b>` : 0}</td><td>${r.s.rate == null ? 'N/A' : num2(r.s.rate) + '%'}</td><td>${r.s.target}%</td><td>${scoreBadge(r.s.score)}</td><td><button class="btn sm ghost" onclick="A.set('emp','${r.e.id}')">รายวัน</button></td></tr>`).join('')}</table></div>`;
  const sel = rows.find(r => r.e.id === S.p.emp) || (rows.length === 1 ? rows[0] : null);
  if (sel) {
    const pts = monthDates(ym).filter(isWorkdayOf).map(d => { const x = sel.s.days.find(y => y.d === d); return { label: thDate(d) + (x ? ` สายเข้า ${x.t} ไม่ผ่าน ${x.f}` : ''), short: String(+d.slice(8)), value: x && x.t ? (x.t - x.f) / x.t * 100 : null, color: x && x.t && (x.t - x.f) / x.t * 100 < sel.s.target ? '#f0ad4e' : '#3fa34d' }; });
    html += `<div class="card"><h3>รายวัน: ${empLabel(sel.e)}</h3>${barChart(pts, { target: sel.s.target })}<p class="muted sm">แท่ง = % รับสายผ่านเกณฑ์ต่อวัน · เส้นประ = เป้า ${sel.s.target}% · สีส้ม = ต่ำกว่าเป้า</p>
    <div class="table-wrap"><table class="tbl sm"><tr><th>วันที่</th><th>สายเข้า</th><th>ไม่ผ่านเกณฑ์</th><th>% ผ่าน</th></tr>${sel.s.days.slice().reverse().map(x => `<tr><td>${thDate(x.d)}</td><td>${x.t}</td><td>${x.f}</td><td>${x.t ? num2((x.t - x.f) / x.t * 100) + '%' : '-'}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">ยังไม่มีข้อมูล</td></tr>'}</table></div></div>`;
  }
  html += `<div class="card info-card sm">การรับโทรศัพท์เป็นตัวชี้วัดหนึ่งใน KPI ของตำแหน่ง (แคชเชียร์: น้ำหนัก 10) — คะแนนในหน้านี้ถูกนำไปรวมในคะแนน KPI และแบบประเมินโดยอัตโนมัติ</div>`;
  return html;
};

/* =====================================================================
   7) รายชื่อพนักงาน & ประวัติ
   ===================================================================== */
PAGES.employees = () => {
  const q = (S.p.q || '').toLowerCase(); const dept = S.p.dept || ''; const st = S.p.st || 'active';
  const list = scopeEmps().filter(e => (!dept || e.dept === dept) && (st === 'all' || e.status === st) && (!q || (e.id + e.name + e.nick + e.position).toLowerCase().includes(q)));
  let html = pageHead('👥 รายชื่อพนักงาน & ประวัติ / อายุงาน', `ทั้งหมด ${list.length} คน`, `${isAdmin() ? '<button class="btn primary" onclick="A.empForm()">+ เพิ่มพนักงาน</button>' : ''}`);
  html += `<div class="card filters"><input placeholder="ค้นหา ชื่อ/รหัส/ตำแหน่ง" value="${esc(S.p.q || '')}" onchange="A.set('q', this.value)">${seesAll() ? deptPicker('dept', dept) : ''}
    <select onchange="A.set('st', this.value)">${opt('active', 'ทำงานอยู่', st)}${opt('resigned', 'ลาออกแล้ว', st)}${opt('all', 'ทั้งหมด', st)}</select>
    ${isAdmin() ? `<button class="btn sm" onclick="A.exportEmps()">⬇️ CSV</button>` : ''}</div>`;
  html += `<div class="table-wrap card"><table class="tbl"><tr><th>รหัส</th><th>ชื่อ-สกุล</th><th>แผนก / ตำแหน่ง</th><th>ระดับ</th><th>เริ่มงาน</th><th>อายุงาน</th><th>ในตำแหน่ง</th><th>สถานะ</th><th></th></tr>
  ${list.map(e => `<tr class="clickable" onclick="A.empView('${e.id}')"><td><b>${esc(e.id)}</b></td><td>${esc(e.name)}<div class="muted sm">${esc(e.nick)}</div></td><td class="sm">${esc(deptName(e.dept))}<br><span class="muted">${esc(e.position)}</span></td><td>${gradeChip(e.grade)}</td><td class="sm">${thDate(e.startDate)}</td><td>${tenureText(e.startDate)}</td><td class="sm">${tenureText(e.positionStart || e.startDate)}</td>
   <td>${e.status !== 'active' ? '<span class="badge muted">ลาออก</span>' : !e.probationPassed ? `<span class="badge warn">ทดลองงาน วันที่ ${Math.round((parseD(todayStr()) - parseD(e.startDate)) / 864e5) + 1}</span>` : '<span class="badge g-A">บรรจุ</span>'}</td><td>›</td></tr>`).join('')}</table></div>`;
  if (S.p.id) S.afterRender = () => { const id = S.p.id; S.p.id = null; A.empView(id); };
  return html;
};
A.empView = id => {
  const e = empById(id); if (!e) return;
  const t = todayStr(); const ym = ymOf(t);
  const k = kpiSetOf(e).length ? kpiMonth(e, ym) : null;
  const yearStart = t.slice(0, 4) + '-01-01';
  const a = attSummary(e, yearStart, t);
  const evs = DB.evaluations.filter(v => v.empId === id).sort((x, y) => x.round < y.round ? 1 : -1);
  const G = GRADES[e.grade];
  const sal = e.payType === 'daily' ? `รายวัน ${money(e.dailyRate)} บาท/วัน` : `รายเดือน ${money(e.salary)} บาท`;
  const outRange = e.payType !== 'daily' && G && (e.salary < G.min || e.salary > G.max);
  const showPay = isAdmin() || ME.id === e.id;
  openModal(`ประวัติพนักงาน · ${esc(e.id)}`, `
  <div class="profile"><div class="avatar">${esc((e.nick || e.name).slice(0, 2))}</div><div><h3>${esc(e.name)} <span class="muted">(${esc(e.nick)})</span></h3><p>${esc(e.position)} · ${esc(deptName(e.dept))} · ${gradeChip(e.grade)} ${esc(G ? G.name : '')}</p><p class="muted sm">บทบาทในระบบ: ${esc(ROLES[e.role])} · ชุด KPI: ${esc(KPI_SET_NAMES[kpiSetId(e)] || 'ไม่มี')}</p></div></div>
  <div class="grid3">
    <div class="kv"><small>วันเริ่มงาน</small><b>${thDate(e.startDate)}</b><span>อายุงาน ${tenureText(e.startDate)}</span></div>
    <div class="kv"><small>อยู่ในตำแหน่งปัจจุบัน</small><b>${thDate(e.positionStart || e.startDate)}</b><span>${tenureText(e.positionStart || e.startDate)}</span></div>
    <div class="kv"><small>สถานะ</small><b>${e.status !== 'active' ? 'ลาออก' : e.probationPassed ? 'บรรจุแล้ว' : 'ทดลองงาน'}</b><span>วุฒิ ${esc(e.edu || '-')}</span></div>
  </div>
  ${showPay ? `<h4>ค่าตอบแทน</h4><div class="grid3">
    <div class="kv"><small>ฐานเงินเดือน</small><b>${sal}</b><span>ช่วง ${e.grade}: ${money(G.min)}–${money(G.max)}${outRange ? ' <b class="err">นอกช่วง!</b>' : ''}</span></div>
    <div class="kv"><small>เงินเพิ่ม</small><b>${e.abilityAllowance ? 'ความสามารถระดับหัวหน้างาน ' + money(DB.settings.abilityAllowance) : e.expAllowance ? 'ประสบการณ์ตรงสาย ' + money(Math.min(e.expYears, DB.settings.expMaxYears) * DB.settings.expPerYear) : '-'}</b><span>ไม่รับสองประเภทพร้อมกัน</span></div>
    <div class="kv"><small>ปรับเงินเดือนล่าสุด</small><b>${(() => { const h = e.history.filter(x => /ปรับเงินเดือน|เลื่อนตำแหน่ง|ผ่านทดลองงาน/.test(x.event)).sort((x, y) => x.date < y.date ? 1 : -1)[0]; return h ? thDate(h.date) : '-'; })()}</b></div></div>` : ''}
  <h4>ผลงาน & วินัย (ปีนี้)</h4><div class="grid4">
    <div class="kv"><small>KPI เดือนนี้</small><b>${k ? scoreBadge(k.total) : '-'}</b></div>
    <div class="kv"><small>มาสาย</small><b>${a.late} ครั้ง</b><span>${a.lateMin} นาที</span></div>
    <div class="kv"><small>ขาดงาน</small><b>${a.absent} วัน</b></div>
    <div class="kv"><small>ลา ป่วย/กิจ/พักร้อน</small><b>${a.sick}/${a.personal}/${a.vacation}</b><span>วินัย ${a.score} คะแนน</span></div></div>
  <h4>ผลประเมิน</h4>${evs.length ? `<table class="tbl sm"><tr><th>รอบ</th><th>คะแนน</th><th>สถานะ</th></tr>${evs.map(v => `<tr><td>${roundLabel(v.round)}</td><td>${scoreBadge(v.total)}</td><td>${evalStatusText(v)}</td></tr>`).join('')}</table>` : '<p class="muted">ยังไม่มี</p>'}
  <h4>ประวัติการทำงาน (Timeline)</h4><ul class="timeline">${e.history.slice().sort((x, y) => x.date < y.date ? 1 : -1).map(h => `<li><b>${thDate(h.date)}</b> ${esc(h.event)}</li>`).join('')}</ul>
  ${e.note ? `<p class="muted">หมายเหตุ: ${esc(e.note)}</p>` : ''}`,
    `${isAdmin() ? `<button class="btn" onclick="A.empForm('${e.id}')">✏️ แก้ไขข้อมูล</button>` : ''}<button class="btn primary" onclick="A.closeModal()">ปิด</button>`, true);
};
const EMP_FIELDS = [
  ['id', 'รหัสพนักงาน (ใช้เข้าระบบ)', 'text'], ['name', 'ชื่อ-สกุล', 'text'], ['nick', 'ชื่อเล่น', 'text'],
  ['dept', 'แผนก', 'dept'], ['position', 'ตำแหน่ง', 'text'], ['grade', 'ระดับ (Job Grade)', 'grade'],
  ['role', 'บทบาทในระบบ', 'role'], ['kpiSet', 'ชุด KPI', 'kpiset'], ['edu', 'วุฒิการศึกษา', 'text'],
  ['startDate', 'วันเริ่มงาน', 'date'], ['positionStart', 'วันเริ่มตำแหน่งปัจจุบัน', 'date'],
  ['probationPassed', 'ผ่านทดลองงานแล้ว', 'bool'], ['payType', 'รูปแบบค่าจ้าง', 'paytype'],
  ['salary', 'เงินเดือน (บาท)', 'number'], ['dailyRate', 'ค่าจ้างรายวัน (บาท/วัน)', 'number'],
  ['expAllowance', 'รับค่าประสบการณ์ตรงสาย', 'bool'], ['expYears', 'ปีประสบการณ์ตรงสาย (มีหลักฐาน)', 'number'],
  ['abilityAllowance', 'รับเงินเพิ่มความสามารถระดับหัวหน้างาน', 'bool'], ['phone', 'โทรศัพท์', 'text'],
  ['status', 'สถานะ', 'status'], ['note', 'หมายเหตุ', 'text']
];
A.empForm = id => {
  const e = id ? empById(id) : { id: '', name: '', nick: '', dept: DEPTS[0].id, position: '', grade: 'G1', role: 'employee', kpiSet: '', edu: '', startDate: todayStr(), positionStart: todayStr(), probationPassed: false, payType: 'daily', salary: 12000, dailyRate: 400, expAllowance: false, expYears: 0, abilityAllowance: false, status: 'active', history: [] };
  const field = ([k, label, type]) => {
    const v = e[k];
    let input;
    if (type === 'bool') input = `<input type="checkbox" id="ef-${k}" ${v ? 'checked' : ''}>`;
    else if (type === 'dept') input = `<select id="ef-${k}">${DEPTS.map(d => opt(d.id, d.name, v)).join('')}</select>`;
    else if (type === 'grade') input = `<select id="ef-${k}">${Object.keys(GRADES).map(g => opt(g, `${g} ${GRADES[g].name} (${money(GRADES[g].min)}–${money(GRADES[g].max)})`, v)).join('')}</select>`;
    else if (type === 'role') input = `<select id="ef-${k}">${Object.keys(ROLES).map(r => opt(r, ROLES[r], v)).join('')}</select>`;
    else if (type === 'kpiset') input = `<select id="ef-${k}">${opt('', 'ตามแผนก', v)}${Object.keys(DB.kpiSets).map(s => opt(s, KPI_SET_NAMES[s] || s, v)).join('')}${opt('none', 'ไม่มี KPI (ผู้บริหาร)', v)}</select>`;
    else if (type === 'paytype') input = `<select id="ef-${k}">${opt('daily', 'รายวัน', v)}${opt('monthly', 'รายเดือน', v)}</select>`;
    else if (type === 'status') input = `<select id="ef-${k}">${opt('active', 'ทำงานอยู่', v)}${opt('resigned', 'ลาออก', v)}</select>`;
    else input = `<input type="${type}" id="ef-${k}" value="${esc(v ?? '')}"${k === 'id' && id ? ' disabled' : ''}>`;
    return `<label class="${type === 'bool' ? 'chk' : ''}">${type === 'bool' ? input + ' ' + label : label + input}</label>`;
  };
  openModal(id ? `แก้ไขข้อมูล ${esc(e.name)}` : 'เพิ่มพนักงานใหม่', `
   <div class="note info">ตัวช่วยเงินเดือนแรกเข้า (หมวด 2): <select id="ef-start" onchange="A.applyStartPay()">${opt('', '— เลือกวุฒิ/ตำแหน่ง —', '')}${STARTING_PAY.map((s, i) => opt(i, `${s.edu}: ก่อนผ่านโปร ${s.before} → หลังผ่านโปร ${money(s.after)}`, '')).join('')}</select></div>
   <div class="form-grid">${EMP_FIELDS.map(field).join('')}${id ? '' : '<label>PIN เริ่มต้น<input id="ef-pin" value="1234"></label>'}</div>`,
    `<button class="btn" onclick="A.closeModal()">ยกเลิก</button><button class="btn primary" onclick="A.empSave('${id || ''}')">บันทึก</button>`, true);
};
A.applyStartPay = () => {
  const s = STARTING_PAY[val('ef-start')]; if (!s) return;
  const probation = !$('ef-probationPassed').checked;
  $('ef-payType').value = probation ? s.payType : 'monthly';
  if (s.payType === 'daily') $('ef-dailyRate').value = s.rate;
  $('ef-salary').value = probation && s.payType === 'monthly' ? s.rate : s.after;
  $('ef-edu').value = s.edu;
  toast('ใส่ค่าตามมาตรฐานแรกเข้าแล้ว — ตรวจสอบค่าจ้างขั้นต่ำพื้นที่ก่อนใช้จริง');
};
A.empSave = id => {
  const e = id ? empById(id) : { history: [], pin: val('ef-pin') || '1234' };
  const before = JSON.stringify(e);
  const nv = {};
  EMP_FIELDS.forEach(([k, , type]) => {
    if (k === 'id' && id) return;
    const el = $('ef-' + k); if (!el) return;
    nv[k] = type === 'bool' ? el.checked : type === 'number' ? (el.value === '' ? 0 : +el.value) : el.value.trim();
  });
  if (!id) {
    nv.id = (nv.id || '').toUpperCase();
    if (!/^[A-Z0-9]{2,10}$/.test(nv.id)) return toast('รหัสพนักงานใช้ A–Z/0–9 2–10 ตัว', 'err');
    if (empById(nv.id)) return toast('รหัสนี้มีอยู่แล้ว', 'err');
  }
  if (!nv.name) return toast('กรุณากรอกชื่อ', 'err');
  if (!nv.startDate) return toast('กรุณากรอกวันเริ่มงาน', 'err');
  if (nv.expAllowance && nv.abilityAllowance) return toast('ไม่รับเงินเพิ่มทั้งสองประเภทพร้อมกัน — เลือกอย่างใดอย่างหนึ่ง', 'err');
  if (nv.expYears > DB.settings.expMaxYears) toast(`ค่าประสบการณ์คิดสูงสุด ${DB.settings.expMaxYears} ปี`, 'warn');
  const G = GRADES[nv.grade];
  if (nv.payType === 'monthly' && (nv.salary < G.min || nv.salary > G.max) && !confirm(`เงินเดือน ${money(nv.salary)} อยู่นอกช่วงของ ${nv.grade} (${money(G.min)}–${money(G.max)}) — ต้องเสนอผู้บริหารพิจารณาเป็นกรณี ยืนยันบันทึก?`)) return;
  if (id) {
    const changes = [];
    ['position', 'grade', 'dept', 'salary', 'dailyRate', 'payType', 'status'].forEach(k => { if (String(e[k]) !== String(nv[k])) changes.push(`${k}: ${e[k]} → ${nv[k]}`); });
    if (changes.length) e.history.push({ date: todayStr(), event: 'แก้ไขข้อมูล: ' + changes.join(', ') });
    if (e.probationPassed !== nv.probationPassed && nv.probationPassed) e.history.push({ date: todayStr(), event: 'ผ่านทดลองงาน' });
  } else e.history.push({ date: nv.startDate, event: `เริ่มงาน ตำแหน่ง${nv.position} (${nv.grade})` });
  Object.assign(e, nv);
  if (!id) DB.employees.push(e);
  audit(id ? 'แก้ไขข้อมูลพนักงาน' : 'เพิ่มพนักงาน', `${e.id} ${before.length > 2 ? '' : ''}`);
  saveDB(); closeModal(); toast('บันทึกแล้ว'); render();
};
A.exportEmps = () => {
  const rows = [['รหัส', 'ชื่อ', 'ชื่อเล่น', 'แผนก', 'ตำแหน่ง', 'ระดับ', 'วันเริ่มงาน', 'อายุงาน', 'วันเริ่มตำแหน่ง', 'สถานะ', 'รูปแบบค่าจ้าง', 'เงินเดือน', 'ค่าจ้างรายวัน']];
  DB.employees.forEach(e => rows.push([e.id, e.name, e.nick, deptName(e.dept), e.position, e.grade, e.startDate, tenureText(e.startDate), e.positionStart, e.status, e.payType, e.salary, e.dailyRate]));
  downloadFile('employees.csv', toCSV(rows), 'text/csv;charset=utf-8');
};

/* =====================================================================
   8) ขาด ลา มาสาย
   ===================================================================== */
PAGES.attendance = () => {
  const ym = S.p.ym || ymOf(todayStr()); const t = todayStr();
  const dept = seesAll() ? (S.p.dept || '') : '';
  const list = scopeEmps().filter(e => e.status === 'active' && (!dept || e.dept === dept));
  const days = monthDates(ym);
  let html = pageHead('⏰ ขาด ลา มาสาย (ระเบียบวินัย)', 'ไม่นับเป็น KPI งาน แต่ใช้เป็นคะแนน "วินัยและความรับผิดชอบ" ในการประเมิน · ไม่หักคะแนนจากการใช้สิทธิลาตามกฎหมาย',
    `${seesAll() ? deptPicker('dept', dept) : ''}${monthPicker('ym', ym)}`);
  html += `<div class="card info-card sm">สูตรคะแนนวินัย = 100 − (มาสาย × ${DB.settings.lateDeduct}) − (ขาดงาน × ${DB.settings.absentDeduct}) − (ไม่กรอกงาน × ${DB.settings.missDeduct}) · ลาป่วย/ลากิจ/พักร้อน ตามสิทธิ์ ไม่หักคะแนน · เวลาเข้างาน ${DB.settings.workStart} น.</div>`;
  if (isAdmin() || ME.role === 'head') html += `<div class="card"><div class="row-between"><h3>บันทึกด่วน</h3><div>
    <input type="date" id="at-date" value="${t}" max="${t}"> <button class="btn sm" onclick="A.attAllPresent()">ทุกคนที่ยังไม่บันทึก = มาทำงาน</button>
    ${isAdmin() ? '<button class="btn sm" onclick="A.attImport()">📥 นำเข้าจากเครื่องสแกนนิ้ว (CSV)</button>' : ''}</div></div><p class="muted sm">แตะช่องในตารางเพื่อแก้ไขสถานะรายวัน</p></div>`;
  html += `<div class="card"><div class="table-wrap"><table class="tbl grid-tbl att"><tr><th class="sticky">พนักงาน</th>${days.map(d => `<th class="${isWorkdayOf(d) ? '' : 'wkend'}">${TH_DOW[parseD(d).getDay()]}<br>${+d.slice(8)}</th>`).join('')}<th>สาย</th><th>นาที</th><th>ขาด</th><th>ป/ก/พ</th><th>วินัย</th></tr>
  ${list.map(e => { const s = attSummary(e, ym + '-01', monthEnd(ym)); const editable = canEditEmpData(e); return `<tr><td class="sticky">${esc(e.nick || e.name)}<div class="muted sm">${esc(e.id)}</div></td>${days.map(d => {
    const a = attOf(e.id, d);
    if (d < e.startDate || d > t) return `<td class="c-off"></td>`;
    const cls = a ? ATT_STATUS[a.status].cls : (isWorkdayOf(d) ? (d < t ? 'st-none' : '') : 'wkend');
    const txt = a ? ATT_STATUS[a.status].short : (isWorkdayOf(d) && d < t ? '?' : '');
    return `<td class="${cls}${editable ? ' clickable' : ''}" ${editable ? `onclick="A.attEdit('${e.id}','${d}')"` : ''} title="${a ? ATT_STATUS[a.status].label + (a.lateMin ? ' ' + a.lateMin + ' นาที' : '') + (a.note ? ' – ' + esc(a.note) : '') : ''}">${txt}</td>`;
  }).join('')}<td>${s.late}</td><td>${s.lateMin}</td><td>${s.absent}</td><td>${s.sick}/${s.personal}/${s.vacation}</td><td><b>${s.score}</b></td></tr>`; }).join('')}
  </table></div><p class="muted sm">✓ มา · ส สาย · ข ขาด · ป ลาป่วย · ก ลากิจ · พ ลาพักร้อน · ห วันหยุด · ? ยังไม่บันทึก</p></div>`;
  return html;
};
A.attEdit = (id, d) => {
  const e = empById(id); const a = attOf(id, d) || { status: 'present', lateMin: 0, note: '', timeIn: '' };
  openModal(`บันทึกเวลา: ${esc(e.name)} · ${thDate(d)}`, `<div class="form-grid">
    <label>สถานะ<select id="ae-st">${Object.keys(ATT_STATUS).map(k => opt(k, ATT_STATUS[k].label, a.status)).join('')}</select></label>
    <label>เวลาเข้างาน<input type="time" id="ae-time" value="${esc(a.timeIn || '')}" onchange="A.attCalcLate()"></label>
    <label>สาย (นาที)<input type="number" id="ae-late" min="0" value="${a.lateMin || 0}"></label>
    <label class="span2">หมายเหตุ / หลักฐาน (เช่น ใบรับรองแพทย์)<input id="ae-note" value="${esc(a.note || '')}"></label></div>`,
    `${attOf(id, d) ? `<button class="btn danger" onclick="A.attDel('${id}','${d}')">ลบ</button>` : ''}<button class="btn" onclick="A.closeModal()">ยกเลิก</button><button class="btn primary" onclick="A.attSave('${id}','${d}')">บันทึก</button>`);
};
A.attCalcLate = () => {
  const tm = val('ae-time'); if (!tm) return;
  const [h, m] = tm.split(':').map(Number), [sh, sm] = DB.settings.workStart.split(':').map(Number);
  const late = Math.max(0, h * 60 + m - (sh * 60 + sm));
  $('ae-late').value = late; if (late > 0) $('ae-st').value = 'late'; else if ($('ae-st').value === 'late') $('ae-st').value = 'present';
};
A.attSave = (id, d) => {
  let st = val('ae-st'), late = +val('ae-late') || 0;
  if (st === 'late' && late <= 0) return toast('มาสายต้องระบุจำนวนนาที', 'err');
  if (st !== 'late') late = 0;
  DB.attendance[dkey(id, d)] = { status: st, lateMin: late, timeIn: val('ae-time'), note: val('ae-note'), by: ME.id };
  audit('บันทึกเวลาทำงาน', `${id} ${d} ${ATT_STATUS[st].label}${late ? ' ' + late + ' นาที' : ''}`);
  saveDB(); closeModal(); render();
};
A.attDel = (id, d) => { delete DB.attendance[dkey(id, d)]; audit('ลบบันทึกเวลา', `${id} ${d}`); saveDB(); closeModal(); render(); };
A.attAllPresent = () => {
  const d = val('at-date'); if (!d) return;
  let n = 0;
  scopeEmps().filter(e => e.status === 'active' && d >= e.startDate && (isAdmin() || canEditEmpData(e))).forEach(e => { if (!attOf(e.id, d)) { DB.attendance[dkey(e.id, d)] = { status: 'present', lateMin: 0, timeIn: '', note: '', by: ME.id }; n++; } });
  audit('บันทึกเวลาด่วน', `${d}: ${n} คน = มาทำงาน`); saveDB(); toast(`บันทึก ${n} คน`); render();
};
A.attImport = () => openModal('นำเข้าข้อมูลเวลาเข้างาน (CSV)', `<p class="sm">วางข้อมูลจากเครื่องสแกนนิ้ว/แอปลงเวลา รูปแบบต่อบรรทัด: <code>รหัสพนักงาน,วันที่(YYYY-MM-DD),เวลาเข้า(HH:MM)</code><br>ระบบจะคำนวณมาสายจากเวลาเข้างาน ${DB.settings.workStart} น. ให้อัตโนมัติ</p><textarea id="imp-csv" rows="8" placeholder="CA02,${todayStr()},08:12\nCH01,${todayStr()},07:55"></textarea>`,
  `<button class="btn" onclick="A.closeModal()">ยกเลิก</button><button class="btn primary" onclick="A.attImportRun()">นำเข้า</button>`);
A.attImportRun = () => {
  const [sh, sm] = DB.settings.workStart.split(':').map(Number);
  let ok = 0; const bad = [];
  val('imp-csv').split(/\r?\n/).map(l => l.trim()).filter(Boolean).forEach((l, i) => {
    const [code, d, tm] = l.split(/[,\t;]/).map(x => (x || '').trim());
    const e = empById((code || '').toUpperCase());
    if (!e || !/^\d{4}-\d{2}-\d{2}$/.test(d || '') || !/^\d{1,2}:\d{2}$/.test(tm || '')) { bad.push(`บรรทัด ${i + 1}: ${l}`); return; }
    const [h, m] = tm.split(':').map(Number); const late = Math.max(0, h * 60 + m - (sh * 60 + sm));
    DB.attendance[dkey(e.id, d)] = { status: late > 0 ? 'late' : 'present', lateMin: late, timeIn: tm.padStart(5, '0'), note: 'นำเข้า', by: ME.id }; ok++;
  });
  audit('นำเข้าเวลาทำงาน', `${ok} รายการ`); saveDB(); closeModal(); render();
  if (bad.length) openModal('นำเข้าบางส่วนไม่สำเร็จ', `<p>สำเร็จ ${ok} รายการ · ผิดรูปแบบ ${bad.length} รายการ</p><ul class="sm">${bad.map(b => `<li>${esc(b)}</li>`).join('')}</ul>`); else toast(`นำเข้า ${ok} รายการ`);
};
