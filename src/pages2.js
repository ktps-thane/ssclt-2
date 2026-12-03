/* =====================================================================
   SSC HR & KPI — ประเมินผล, เลื่อนตำแหน่ง, เงินเดือน, ตั้งค่า, คู่มือ
   ===================================================================== */

/* ---------- ขั้นตอนอนุมัติ: พนักงานประเมินตนเอง → หัวหน้าประเมิน → ผู้จัดการตรวจสอบ → ผู้บริหารอนุมัติ ---------- */
function deptHasHead(dept, exceptId) { return DB.employees.some(x => x.status === 'active' && x.dept === dept && x.role === 'head' && x.id !== exceptId); }
function canHeadStep(e) {
  if (!ME || e.id === ME.id) return false;
  if (ME.role === 'exec') return true;
  if (ME.role === 'manager') return !['manager', 'exec'].includes(e.role);
  if (ME.role === 'head') return e.dept === ME.dept && e.role === 'employee';
  return false;
}
function canManagerStep(e) { return !!ME && e.id !== ME.id && (ME.role === 'manager' || ME.role === 'exec'); }
function canExecStep(e) { return !!ME && e.id !== ME.id && ME.role === 'exec'; }
function evalNeedsMe(v) {
  const e = empById(v.empId); if (!e || !ME || v.status === 'approved') return false;
  if (v.status === 'draft') {
    if (e.id === ME.id && !v.signs.employee) return true;
    if (ME.role === 'head') return canHeadStep(e);
    if (ME.role === 'manager') return canHeadStep(e) && (e.role === 'head' || !deptHasHead(e.dept, e.id));
    if (ME.role === 'exec') return e.role === 'manager';
    return false;
  }
  if (v.status === 'headDone') return ME.role === 'manager' ? canManagerStep(e) && e.role !== 'manager' : (ME.role === 'exec' && e.role === 'manager');
  if (v.status === 'managerDone') return canExecStep(e);
  return false;
}
function evalStatusText(v) {
  return { draft: '<span class="badge warn">รอหัวหน้าประเมิน</span>', headDone: '<span class="badge info">รอผู้จัดการตรวจสอบ</span>', managerDone: '<span class="badge info">รอผู้บริหารอนุมัติ</span>', approved: '<span class="badge g-A">อนุมัติแล้ว</span>' }[v.status] || v.status;
}
function promoNeedsMe(p) {
  const e = empById(p.empId); if (!e || p.status === 'approved' || p.status === 'rejected') return false;
  if (p.status === 'submitted') return canManagerStep(e);
  if (p.status === 'reviewed') return canExecStep(e);
  return false;
}

/* =====================================================================
   9) ประเมินผลการปฏิบัติงาน
   ===================================================================== */
PAGES.evaluation = () => {
  const tab = S.p.tab || 'annual';
  const tabs = [['annual', 'ประเมินประจำปี (มิ.ย./ธ.ค.)'], ['probation', 'ประเมินทดลองงาน (30/60/90 วัน)']];
  if (isAdmin()) tabs.push(['raise', 'ปรับเงินเดือนประจำปี (ม.ค.)']);
  let html = pageHead('✅ ประเมินผลการปฏิบัติงาน', 'ขั้นตอน: พนักงานประเมินตนเอง → หัวหน้าประเมิน → ผู้จัดการตรวจสอบ → ผู้บริหารอนุมัติ (คะแนนตนเองเป็นข้อมูลประกอบเท่านั้น)');
  html += `<div class="tabs">${tabs.map(t => `<a class="tab${tab === t[0] ? ' active' : ''}" onclick="A.go('evaluation',{tab:'${t[0]}'})">${t[1]}</a>`).join('')}</div>`;
  if (tab === 'annual') {
    const round = S.p.round || currentRound();
    const yr = +round.slice(0, 4);
    const rounds = [`${yr - 1}-H1`, `${yr - 1}-H2`, `${yr}-H1`, `${yr}-H2`, `${yr + 1}-H1`];
    const list = scopeEmps().filter(e => e.status === 'active' && e.role !== 'exec' && e.probationPassed);
    html += `<div class="card filters"><select onchange="A.go('evaluation',{tab:'annual',round:this.value})">${rounds.map(r => opt(r, roundLabel(r), round)).join('')}</select><span class="muted sm">ใช้ค่าเฉลี่ยสองรอบ (มิ.ย. + ธ.ค.) ÷ 2 ในการปรับเงินเดือนประจำปี</span></div>`;
    html += `<div class="card table-wrap"><table class="tbl"><tr><th>พนักงาน</th><th>ตำแหน่ง</th><th>แบบฟอร์ม</th><th>คะแนน</th><th>สถานะ</th><th></th></tr>
    ${list.map(e => { const v = evalFor(e.id, round); return `<tr><td>${empLabel(e)}</td><td class="sm">${esc(e.position)} ${gradeChip(e.grade)}</td><td class="sm">${isLead(e) ? 'หัวหน้า/บริหาร (G4+)' : 'ทั่วไป'}</td><td>${v ? scoreBadge(v.total) : '-'}</td><td>${v ? evalStatusText(v) + (evalNeedsMe(v) ? ' <span class="badge g-E">รอคุณ</span>' : '') : '<span class="muted">ยังไม่เริ่ม</span>'}</td>
      <td>${v ? `<button class="btn sm" onclick="A.evalOpen('${v.id}')">เปิด</button>` : (canHeadStep(e) || e.id === ME.id) ? `<button class="btn sm primary" onclick="A.evalNew('${e.id}','${round}','annual')">เริ่มประเมิน</button>` : ''}</td></tr>`; }).join('')}</table></div>`;
  } else if (tab === 'probation') {
    const list = scopeEmps().filter(e => e.status === 'active' && (!e.probationPassed || DB.evaluations.some(v => v.empId === e.id && v.type === 'probation')));
    html += `<div class="card info-card sm">ทดลองงาน ${DB.settings.probationDays} วัน ประเมินทุกเดือน (วันที่ 30, 60 และสรุปก่อนครบ 90) · พนักงานทั่วไปผ่าน ≥ ${DB.settings.probationPassGeneral} คะแนน · หัวหน้างาน/ผู้บริหาร (G4) ≥ ${DB.settings.probationPassLead} คะแนน พร้อมผ่านเกณฑ์ความซื่อสัตย์และความปลอดภัย</div>`;
    html += `<div class="card table-wrap"><table class="tbl"><tr><th>พนักงาน</th><th>เริ่มงาน</th><th>วันที่</th>${[30, 60, 90].map(n => `<th>วันที่ ${n}</th>`).join('')}<th>ผล</th></tr>
    ${list.length ? list.map(e => { const day = Math.round((parseD(todayStr()) - parseD(e.startDate)) / 864e5) + 1; const pass = isLead(e) ? DB.settings.probationPassLead : DB.settings.probationPassGeneral; const p90 = evalFor(e.id, 'P90');
      return `<tr><td>${empLabel(e)}</td><td class="sm">${thDate(e.startDate)}</td><td>${day}</td>${[30, 60, 90].map(n => { const v = evalFor(e.id, 'P' + n); const due = addDays(e.startDate, n - 1);
        return `<td class="sm">${v ? `${scoreBadge(v.total)}<br>${evalStatusText(v)} <a class="link" onclick="A.evalOpen('${v.id}')">เปิด</a>` : `<span class="muted">ครบ ${thDate(due)}</span><br>${canHeadStep(e) && day >= n - 7 ? `<button class="btn sm primary" onclick="A.evalNew('${e.id}','P${n}','probation')">ประเมิน</button>` : ''}`}</td>`; }).join('')}
      <td>${e.probationPassed ? '<span class="badge g-A">ผ่านแล้ว</span>' : p90 && p90.status === 'approved' ? (p90.total >= pass && p90.integrity === 'pass' ? `<span class="badge g-A">ผ่าน (≥${pass})</span>${isAdmin() ? `<br><button class="btn sm primary" onclick="A.passProbation('${e.id}')">ยืนยันบรรจุ</button>` : ''}` : `<span class="badge g-E">ไม่ผ่าน</span>`) : '<span class="muted">รอผล</span>'}</td></tr>`; }).join('') : '<tr><td colspan="7" class="muted">ไม่มีพนักงานทดลองงาน</td></tr>'}</table></div>`;
  } else if (tab === 'raise') html += raiseTab();
  return html;
};
A.passProbation = id => {
  const e = empById(id);
  const sp = STARTING_PAY.find(s => s.edu === e.edu) || STARTING_PAY.find(s => e.edu && s.edu.includes(e.edu));
  const sug = sp ? sp.after : (e.payType === 'daily' ? Math.round(e.dailyRate * 30) : e.salary);
  openModal(`ยืนยันผ่านทดลองงาน: ${esc(e.name)}`, `<p>ปรับเป็นพนักงานประจำ ค่าจ้าง <b>รายเดือน</b> ตามมาตรฐานหลังผ่านโปร</p><label>เงินเดือนหลังผ่านโปร<input type="number" id="pp-sal" value="${sug}"></label><p class="muted sm">${sp ? 'อ้างอิงวุฒิ ' + esc(sp.edu) + ': ' + money(sp.after) + ' บาท ' + esc(sp.afterNote) : 'ไม่พบวุฒิในตารางมาตรฐาน — กรุณาตรวจสอบ'}</p>`,
    `<button class="btn" onclick="A.closeModal()">ยกเลิก</button><button class="btn primary" onclick="A.passProbationOk('${id}')">ยืนยัน</button>`);
};
A.passProbationOk = id => {
  const e = empById(id); const sal = +val('pp-sal'); if (!(sal > 0)) return toast('กรุณาระบุเงินเดือน', 'err');
  e.probationPassed = true; e.payType = 'monthly'; e.salary = sal;
  e.history.push({ date: todayStr(), event: `ผ่านทดลองงาน ปรับเป็นรายเดือน ${money(sal)} บาท` });
  audit('ผ่านทดลองงาน', `${id} เงินเดือน ${sal}`); saveDB(); closeModal(); toast('บันทึกผ่านทดลองงานแล้ว'); render();
};
A.evalNew = (empId, round, type) => {
  const e = empById(empId);
  if (evalFor(empId, round)) return A.evalOpen(evalFor(empId, round).id);
  const [from, to] = roundRange(round, e);
  const v = { id: uid('EV'), empId, type, round, from, to, lead: isLead(e), self: {}, head: {}, total: null, integrity: '', strengths: '', improve: '', plan: '', status: 'draft', signs: {}, createdBy: ME.id, createdAt: nowLocal() };
  DB.evaluations.push(v); audit('เริ่มแบบประเมิน', `${empId} ${round}`); saveDB(); A.evalOpen(v.id);
};
A.evalOpen = id => {
  const v = DB.evaluations.find(x => x.id === id); if (!v) return;
  const e = empById(v.empId);
  const w = v.lead ? EVAL_WEIGHTS.lead : EVAL_WEIGHTS.general;
  const to = v.to > todayStr() ? todayStr() : v.to;
  const kr = kpiSetOf(e).length ? kpiRange(e, v.from, to) : null;
  const ar = attSummary(e, v.from, to);
  const isSelf = e.id === ME.id;
  const headEdit = v.status === 'draft' && canHeadStep(e);
  const selfEdit = isSelf && v.status !== 'approved' && !v.signs.employee;
  const kpiAuto = kr && kr.total != null ? Math.round(kr.total * 10) / 10 : null;
  const sc = id2 => v.head[id2] ?? '';
  const pass = v.lead ? DB.settings.probationPassLead : DB.settings.probationPassGeneral;
  const g = gradeOf(v.total);
  const body = `
  <div class="row-between"><div><b>${esc(e.name)}</b> · ${esc(e.position)} · ${esc(deptName(e.dept))} ${gradeChip(e.grade)}<div class="muted sm">${roundLabel(v.round)} · ช่วงข้อมูล ${thDate(v.from)} – ${thDate(v.to)} · แบบฟอร์ม${v.lead ? 'หัวหน้า/บริหาร (G4 ขึ้นไป)' : 'พนักงานทั่วไป'}</div></div><div>${evalStatusText(v)}</div></div>
  <div class="table-wrap"><table class="tbl eval-tbl"><tr><th>หัวข้อ</th><th>น้ำหนัก</th><th>ตนเอง (0–100)</th><th>หัวหน้า (0–100)</th><th>ถ่วงน้ำหนัก</th></tr>
  ${EVAL_SECTIONS.map((s, i) => {
    let hint = '';
    if (s.id === 'kpi') hint = kr ? `<div class="muted sm">จากระบบ KPI: <b>${kpiAuto == null ? 'N/A' : kpiAuto}</b> (กรอก ${kr.filled}/${kr.workdays} วัน)${headEdit ? ` <a class="link" onclick="$('ev-h-kpi').value='${kpiAuto ?? ''}';A.evalCalc()">ใช้ค่านี้</a>` : ''}${kr.zeroReason ? `<br><span class="err">${esc(kr.zeroReason)}</span>` : ''}</div>` : '<div class="muted sm">ไม่มีชุด KPI</div>';
    if (s.id === 'discipline') hint = `<div class="muted sm">ระบบเวลา: สาย ${ar.late} · ขาด ${ar.absent} · ไม่กรอกงาน ${ar.missing} · ลา ${ar.sick + ar.personal + ar.vacation} (ไม่หัก) → แนะนำ <b>${ar.score}</b>${headEdit ? ` <a class="link" onclick="$('ev-h-discipline').value='${ar.score}';A.evalCalc()">ใช้ค่านี้</a>` : ''}</div>`;
    return `<tr><td>${esc(s.name)}${hint}</td><td class="center">${w[i]}</td>
     <td><input type="number" min="0" max="100" id="ev-s-${s.id}" value="${v.self[s.id] ?? ''}"${selfEdit ? '' : ' disabled'}></td>
     <td><input type="number" min="0" max="100" id="ev-h-${s.id}" value="${sc(s.id)}" oninput="A.evalCalc()"${headEdit ? '' : ' disabled'}></td>
     <td id="ev-w-${s.id}" class="center">-</td></tr>`;
  }).join('')}
  <tr><th>รวม</th><th class="center">100</th><th id="ev-self-total" class="center">-</th><th colspan="2" id="ev-total" class="center">-</th></tr></table></div>
  <p class="muted sm">มาตรฐานคะแนนพฤติกรรม: ${BEHAVIOR_SCALE.map(b => `${b.v} = ${b.t}`).join(' · ')} · บันทึกเหตุการณ์และหลักฐาน ให้พนักงานชี้แจงก่อนสรุปผล</p>
  <div class="form-grid">
   <label>ความซื่อสัตย์ / ความปลอดภัย<select id="ev-int"${headEdit ? '' : ' disabled'}>${opt('', '— เลือก —', v.integrity)}${opt('pass', 'ผ่าน', v.integrity)}${opt('fail', 'ไม่ผ่าน', v.integrity)}</select></label>
   <label>หลักฐาน<input id="ev-evi" value="${esc(v.evidence || '')}"${headEdit ? '' : ' disabled'}></label>
   <label>จุดแข็ง<textarea id="ev-str" rows="2"${headEdit ? '' : ' disabled'}>${esc(v.strengths)}</textarea></label>
   <label>จุดปรับปรุง<textarea id="ev-imp" rows="2"${headEdit ? '' : ' disabled'}>${esc(v.improve)}</textarea></label>
   <label class="span2">แผนพัฒนา / กำหนดเสร็จ<textarea id="ev-plan" rows="2"${headEdit ? '' : ' disabled'}>${esc(v.plan)}</textarea></label>
   <label class="span2">คำชี้แจงของพนักงาน<textarea id="ev-explain" rows="2"${selfEdit ? '' : ' disabled'}>${esc(v.explain || '')}</textarea></label>
  </div>
  <div id="ev-result" class="total-line">${v.total != null ? `ผลประเมิน <b>${num2(v.total)}</b> คะแนน ระดับ <b>${g.g}</b>` : ''}</div>
  ${v.type === 'probation' ? `<div class="note info">เกณฑ์ผ่านทดลองงาน: ≥ ${pass} คะแนน และผ่านความซื่อสัตย์/ความปลอดภัย</div>` : ''}
  <h4>ลายเซ็น</h4><div class="sig-row">
   ${sigBox('พนักงาน', v.signs.employee)}${sigBox('หัวหน้า', v.signs.head)}${sigBox('ผู้จัดการ', v.signs.manager)}${sigBox('ผู้บริหาร', v.signs.exec)}</div>`;
  const btns = [];
  if (selfEdit) btns.push(`<button class="btn" onclick="A.evalSave('${v.id}','self')">บันทึกคะแนนตนเอง</button><button class="btn primary" onclick="A.evalSign('${v.id}','employee')">✍️ ลงนามพนักงาน</button>`);
  if (headEdit) btns.push(`<button class="btn" onclick="A.evalSave('${v.id}','head')">บันทึกร่าง</button><button class="btn primary" onclick="A.evalSign('${v.id}','head')">✍️ ลงนามหัวหน้า (ส่งต่อ)</button>`);
  if (v.status === 'headDone' && canManagerStep(e)) btns.push(`<button class="btn danger" onclick="A.evalBack('${v.id}')">ส่งกลับแก้ไข</button><button class="btn primary" onclick="A.evalSign('${v.id}','manager')">✍️ ผู้จัดการตรวจสอบ</button>`);
  if (v.status === 'managerDone' && canExecStep(e)) btns.push(`<button class="btn danger" onclick="A.evalBack('${v.id}')">ส่งกลับแก้ไข</button><button class="btn primary" onclick="A.evalSign('${v.id}','exec')">✍️ ผู้บริหารอนุมัติ</button>`);
  btns.push(`<button class="btn ghost" onclick="window.print()">🖨️ พิมพ์</button><button class="btn" onclick="A.closeModal()">ปิด</button>`);
  openModal(`แบบฟอร์มประเมินผลพนักงาน (หมวด 10)`, body, btns.join(''), true);
  window.__ev = v; A.evalCalc();
};
A.evalCalc = () => {
  const v = window.__ev; if (!v) return;
  const w = v.lead ? EVAL_WEIGHTS.lead : EVAL_WEIGHTS.general;
  const h = {}, s = {};
  EVAL_SECTIONS.forEach((sec, i) => {
    const hv = val('ev-h-' + sec.id), sv = val('ev-s-' + sec.id);
    h[sec.id] = hv === '' ? '' : +hv; s[sec.id] = sv === '' ? '' : +sv;
    const c = $('ev-w-' + sec.id); if (c) c.textContent = hv === '' ? '-' : num2(+hv * w[i] / 100);
  });
  const tot = evalTotal(h, v.lead), st = evalTotal(s, v.lead);
  if ($('ev-total')) $('ev-total').innerHTML = tot == null ? '-' : scoreBadge(tot);
  if ($('ev-self-total')) $('ev-self-total').textContent = st == null ? '-' : num2(st);
  if (tot != null && $('ev-result')) { const g = gradeOf(tot); $('ev-result').innerHTML = `ผลประเมิน <b>${num2(tot)}</b> คะแนน ระดับ <b>${g.g}</b>${v.type === 'annual' ? ` · ช่วงปรับที่เสนอ ${g.raise[0]}–${g.raise[1]}%${g.note ? ' / ' + g.note : ''}` : ''}`; }
};
function evalCollect(v, who) {
  const bad = [];
  EVAL_SECTIONS.forEach(sec => {
    const x = val(`ev-${who === 'self' ? 's' : 'h'}-${sec.id}`);
    if (x !== '' && (isNaN(+x) || +x < 0 || +x > 100)) bad.push(sec.name);
    (who === 'self' ? v.self : v.head)[sec.id] = x === '' ? '' : +x;
  });
  if (who === 'self') v.explain = val('ev-explain');
  else { v.integrity = val('ev-int'); v.evidence = val('ev-evi'); v.strengths = val('ev-str'); v.improve = val('ev-imp'); v.plan = val('ev-plan'); v.total = evalTotal(v.head, v.lead); }
  return bad;
}
A.evalSave = (id, who) => {
  const v = DB.evaluations.find(x => x.id === id);
  const bad = evalCollect(v, who); if (bad.length) return toast('คะแนนต้องอยู่ระหว่าง 0–100: ' + bad.join(', '), 'err');
  audit('บันทึกแบบประเมิน', `${v.empId} ${v.round} (${who})`); saveDB(); toast('บันทึกแล้ว'); A.evalOpen(id);
};
A.evalSign = (id, step) => {
  const v = DB.evaluations.find(x => x.id === id);
  if (step === 'employee') { const bad = evalCollect(v, 'self'); if (bad.length) return toast('คะแนนต้องอยู่ระหว่าง 0–100', 'err'); }
  if (step === 'head') {
    const bad = evalCollect(v, 'head'); if (bad.length) return toast('คะแนนต้องอยู่ระหว่าง 0–100', 'err');
    if (v.total == null) return toast('กรุณาให้คะแนนหัวหน้าให้ครบทุกหัวข้อ', 'err');
    if (!v.integrity) return toast('กรุณาระบุผลความซื่อสัตย์/ความปลอดภัย', 'err');
  }
  signaturePad('ลงนามอิเล็กทรอนิกส์', sig => {
    v.signs[step] = sig;
    if (step === 'head') v.status = 'headDone';
    if (step === 'manager') v.status = 'managerDone';
    if (step === 'exec') v.status = 'approved';
    audit('ลงนามแบบประเมิน', `${v.empId} ${v.round} ขั้น ${step}`); saveDB(); toast('ลงนามแล้ว'); render(); A.evalOpen(id);
  });
};
A.evalBack = id => {
  const v = DB.evaluations.find(x => x.id === id);
  const why = prompt('เหตุผลที่ส่งกลับแก้ไข'); if (why == null) return;
  v.status = 'draft'; delete v.signs.head; delete v.signs.manager; v.backNote = why;
  audit('ส่งกลับแบบประเมิน', `${v.empId} ${v.round}: ${why}`); saveDB(); render(); A.evalOpen(id);
};

/* ---------- ปรับเงินเดือนประจำปี ---------- */
function raiseTab() {
  const t = todayStr(); const year = S.p.year || (+t.slice(5, 7) <= 1 ? String(+t.slice(0, 4) - 1) : t.slice(0, 4));
  DB.raises = DB.raises || {}; const done = DB.raises[year] || {};
  const list = activeEmps().filter(e => e.role !== 'exec' && e.probationPassed);
  let html = `<div class="card info-card sm">ปรับเงินเดือนปีละครั้ง (เสนอ ม.ค.) ใช้ค่าเฉลี่ยผลประเมินรอบ มิ.ย. + ธ.ค. ÷ 2 · A 5–7% · B 3–5% · C 1–3% · D/E 0% · การปรับขึ้นอยู่กับงบ ผลประกอบการ และเพดานของระดับ ไม่เป็นสิทธิอัตโนมัติ</div>
  <div class="card filters"><label>ปีผลประเมิน <select onchange="A.go('evaluation',{tab:'raise',year:this.value})">${[+t.slice(0, 4) - 1, +t.slice(0, 4)].map(y => opt(y, y + 543, year)).join('')}</select></label><span class="muted sm">มีผล 1 ม.ค. ${+year + 544}</span></div>
  <div class="card table-wrap"><table class="tbl"><tr><th>พนักงาน</th><th>ระดับ</th><th>มิ.ย.</th><th>ธ.ค.</th><th>เฉลี่ย</th><th>เกรด</th><th>ช่วง %</th><th>% ที่เสนอ</th><th>ปัจจุบัน</th><th>ใหม่</th><th></th></tr>`;
  list.forEach(e => {
    const an = annualScore(e.id, year); const g = an ? gradeOf(an.avg) : null;
    const cur = e.payType === 'daily' ? e.dailyRate : e.salary;
    const d = done[e.id];
    const def = g ? g.raise[0] : 0;
    html += `<tr><td>${empLabel(e)}</td><td>${gradeChip(e.grade)}</td><td>${an && an.h1 != null ? num2(an.h1) : '-'}</td><td>${an && an.h2 != null ? num2(an.h2) : '-'}</td><td>${an ? `<b>${num2(an.avg)}</b>${an.rounds < 2 ? '<div class="muted sm">มีรอบเดียว พิจารณาตามระยะเวลาทำงานจริง</div>' : ''}` : '<span class="muted">ยังไม่มีผลอนุมัติ</span>'}</td>
      <td>${g ? `<span class="badge g-${g.g}">${g.g}</span>` : '-'}</td><td>${g ? `${g.raise[0]}–${g.raise[1]}%` : '-'}</td>
      <td>${d ? `${d.pct}%` : g ? `<input type="number" step="0.5" min="${g.raise[0]}" max="${g.raise[1]}" id="rs-${e.id}" value="${def}" class="w70" oninput="A.raisePreview('${e.id}')">` : '-'}</td>
      <td>${money(cur)}${e.payType === 'daily' ? '/วัน' : ''}</td><td id="rn-${e.id}">${d ? `<b>${money(d.to)}</b>` : '-'}</td>
      <td>${d ? `<span class="badge g-A">ปรับแล้ว</span>` : g ? `<button class="btn sm primary" onclick="A.raiseApply('${e.id}','${year}')">ปรับ</button>` : ''}</td></tr>`;
  });
  html += '</table></div>';
  S.afterRender = () => list.forEach(e => $('rs-' + e.id) && A.raisePreview(e.id));
  return html;
}
function raiseCalc(e, pct) {
  const cur = e.payType === 'daily' ? +e.dailyRate : +e.salary;
  let nv = Math.round(cur * (1 + pct / 100));
  let capped = false;
  if (e.payType !== 'daily') { const G = GRADES[e.grade]; if (nv > G.max) { nv = Math.max(G.max, cur); capped = true; } }
  return { cur, nv, capped };
}
A.raisePreview = id => {
  const e = empById(id); const pct = parseFloat(val('rs-' + id)) || 0; const r = raiseCalc(e, pct);
  $('rn-' + id).innerHTML = `<b>${money(r.nv)}</b>${r.capped ? '<div class="err sm">ชนเพดาน ' + e.grade + ' — เสนอผู้บริหารพิจารณาเป็นกรณี</div>' : ''}`;
};
A.raiseApply = (id, year) => {
  const e = empById(id); const an = annualScore(id, year); const g = gradeOf(an.avg);
  const pct = parseFloat(val('rs-' + id));
  if (isNaN(pct) || pct < g.raise[0] || pct > g.raise[1]) return toast(`% ต้องอยู่ในช่วง ${g.raise[0]}–${g.raise[1]}% ของระดับ ${g.g}`, 'err');
  const r = raiseCalc(e, pct);
  if (!confirm(`ปรับ${e.payType === 'daily' ? 'ค่าจ้างรายวัน' : 'เงินเดือน'} ${e.name}\n${money(r.cur)} → ${money(r.nv)} (${pct}%)${r.capped ? '\n* ชนเพดานระดับ' : ''}`)) return;
  if (e.payType === 'daily') e.dailyRate = r.nv; else e.salary = r.nv;
  DB.raises = DB.raises || {}; DB.raises[year] = DB.raises[year] || {};
  DB.raises[year][id] = { pct, from: r.cur, to: r.nv, by: ME.id, at: nowLocal() };
  e.history.push({ date: todayStr(), event: `ปรับเงินเดือนประจำปี ${+year + 543} (${g.g}, ${pct}%): ${money(r.cur)} → ${money(r.nv)}` });
  audit('ปรับเงินเดือนประจำปี', `${id} ${r.cur} → ${r.nv} (${pct}%)`); saveDB(); toast('ปรับเงินเดือนแล้ว'); render();
};

/* =====================================================================
   10) ทดสอบ & เลื่อนตำแหน่ง
   ===================================================================== */
PAGES.promotion = () => {
  const s = DB.settings;
  const list = scopeEmps().filter(e => e.status === 'active' && e.role !== 'exec');
  let html = pageHead('⬆️ ทดสอบความสามารถ & เลื่อนตำแหน่ง', `เงื่อนไข: 1) อายุงานในตำแหน่งเดิมมากกว่า ${s.promoMonths / 12} ปี  2) ผลประเมินล่าสุด ≥ ${s.promoMinScore}  3) ผ่านทดสอบตำแหน่งใหม่ ≥ ${s.skillPass}/100  4) มีตำแหน่งว่างรองรับ  5) ผู้บริหารอนุมัติ`);
  html += `<div class="card table-wrap"><h3>ตรวจคุณสมบัติ</h3><table class="tbl"><tr><th>พนักงาน</th><th>ระดับ</th><th>อายุงานในตำแหน่ง</th><th>ผลประเมินล่าสุด</th><th>คุณสมบัติ</th><th></th></tr>
  ${list.map(e => { const el = promoEligibility(e); const ok = el.tenureOk && el.scoreOk; const open = DB.promotions.find(p => p.empId === e.id && !['approved', 'rejected'].includes(p.status));
    return `<tr><td>${empLabel(e)}<div class="muted sm">${esc(e.position)}</div></td><td>${gradeChip(e.grade)}</td><td>${tenureText(e.positionStart || e.startDate)} ${el.tenureOk ? '✅' : '❌'}</td><td>${el.lastScore == null ? '-' : num2(el.lastScore)} ${el.scoreOk ? '✅' : '❌'}</td>
    <td>${ok ? '<span class="badge g-A">มีสิทธิ์เสนอ</span>' : '<span class="badge muted">ยังไม่ครบ</span>'}</td>
    <td>${open ? `<button class="btn sm" onclick="A.promoOpen('${open.id}')">เปิดคำขอ</button>` : (['head', 'hr', 'manager', 'exec'].includes(ME.role) && e.id !== ME.id && e.grade !== 'G6') ? `<button class="btn sm ${ok ? 'primary' : ''}" onclick="A.promoNew('${e.id}')">${ok ? 'ทดสอบ/เสนอเลื่อน' : 'ทดสอบเงินเพิ่มความสามารถ'}</button>` : ''}</td></tr>`; }).join('')}</table></div>`;
  const hist = DB.promotions.filter(p => list.some(e => e.id === p.empId));
  html += `<div class="card table-wrap"><h3>คำขอ / ประวัติการทดสอบ</h3>${hist.length ? `<table class="tbl"><tr><th>วันที่</th><th>พนักงาน</th><th>ประเภท</th><th>คะแนนทดสอบ</th><th>สถานะ</th><th></th></tr>${hist.map(p => `<tr><td>${thDate(p.date)}</td><td>${empLabel(empById(p.empId))}</td><td class="sm">${p.kind === 'promote' ? `เลื่อน ${p.fromGrade} → ${p.toGrade}` : 'เงินเพิ่มความสามารถระดับหัวหน้างาน'}</td><td>${p.total ?? '-'} / 100</td><td>${promoStatusText(p)}${promoNeedsMe(p) ? ' <span class="badge g-E">รอคุณ</span>' : ''}</td><td><button class="btn sm" onclick="A.promoOpen('${p.id}')">เปิด</button></td></tr>`).join('')}</table>` : '<p class="muted">ยังไม่มี</p>'}</div>`;
  return html;
};
function promoStatusText(p) { return { draft: '<span class="badge muted">ร่าง</span>', submitted: '<span class="badge warn">รอผู้จัดการตรวจสอบ</span>', reviewed: '<span class="badge info">รอผู้บริหารอนุมัติ</span>', approved: '<span class="badge g-A">อนุมัติแล้ว</span>', rejected: '<span class="badge g-E">ไม่อนุมัติ</span>' }[p.status]; }
A.promoNew = empId => {
  const e = empById(empId); const el = promoEligibility(e);
  const p = { id: uid('PR'), empId, date: todayStr(), kind: el.tenureOk && el.scoreOk ? 'promote' : 'ability', fromGrade: e.grade, toGrade: nextGrade(e.grade), newPosition: '', scores: {}, evidence: {}, total: null, slot: false, oldSalary: e.payType === 'daily' ? Math.round(e.dailyRate * 30) : e.salary, newSalary: null, status: 'draft', signs: {}, by: ME.id };
  DB.promotions.unshift(p); saveDB(); A.promoOpen(p.id);
};
A.promoOpen = id => {
  const p = DB.promotions.find(x => x.id === id); const e = empById(p.empId); const el = promoEligibility(e);
  const edit = p.status === 'draft' && ['head', 'hr', 'manager', 'exec'].includes(ME.role) && e.id !== ME.id;
  const dis = edit ? '' : ' disabled';
  const scen = SKILL_SCENARIOS[e.dept] || 'ใช้โจทย์จริงหรือจำลองตามสายงานที่รับผิดชอบ พร้อมหลักฐาน';
  openModal('แบบประเมินทักษะและการเลื่อนตำแหน่ง (หมวด 11)', `
   <div class="row-between"><div><b>${esc(e.name)}</b> · ${esc(e.position)} · ${esc(deptName(e.dept))} ${gradeChip(e.grade)}<div class="muted sm">อายุงานในตำแหน่ง ${tenureText(e.positionStart || e.startDate)} · ผลประเมินล่าสุด ${el.lastScore ?? '-'}</div></div>${promoStatusText(p)}</div>
   <label>ประเภทคำขอ<select id="pr-kind" onchange="A.promoCalc()"${dis}>${opt('promote', 'เลื่อนตำแหน่ง/ระดับ', p.kind)}${opt('ability', 'เงินเพิ่มความสามารถระดับหัวหน้างาน 2,000 บาท (อนุมัติได้ทุกเวลา ไม่ต้องรอผ่านโปร)', p.kind)}</select></label>
   <div class="note info sm">โจทย์ทดสอบสายงาน ${esc(deptName(e.dept))}: ${esc(scen)} · ผู้ประเมินให้คะแนนตามหลักฐานของแต่ละหัวข้อ ไม่อนุมัติจากอายุงานเพียงอย่างเดียว</div>
   <div class="table-wrap"><table class="tbl"><tr><th>หัวข้อ</th><th>เต็ม</th><th>ได้</th><th>หลักฐาน</th></tr>
   ${SKILL_TEST.map(t => `<tr><td>${esc(t.name)}</td><td>${t.max}</td><td><input type="number" min="0" max="${t.max}" id="pr-s-${t.id}" value="${p.scores[t.id] ?? ''}" oninput="A.promoCalc()" class="w70"${dis}></td><td><input id="pr-e-${t.id}" value="${esc(p.evidence[t.id] || '')}"${dis}></td></tr>`).join('')}
   <tr><th>รวม</th><th>100</th><th id="pr-total">-</th><th>เกณฑ์ผ่าน ${DB.settings.skillPass}</th></tr></table></div>
   <div id="pr-promote" class="form-grid">
     <label>ระดับใหม่<select id="pr-to" onchange="A.promoCalc()"${dis}>${Object.keys(GRADES).filter(g => g > e.grade).map(g => opt(g, `${g} ${GRADES[g].name} (${money(GRADES[g].min)}–${money(GRADES[g].max)})`, p.toGrade)).join('')}</select></label>
     <label>ชื่อตำแหน่งใหม่<input id="pr-pos" value="${esc(p.newPosition || '')}" placeholder="เช่น หัวหน้าเช็คเกอร์"${dis}></label>
     <label class="chk"><input type="checkbox" id="pr-slot" ${p.slot ? 'checked' : ''} onchange="A.promoCalc()"${dis}> มีตำแหน่งว่างรองรับ</label>
     <div id="pr-sal" class="span2"></div>
   </div>
   <h4>ลายเซ็น</h4><div class="sig-row">${sigBox('ผู้ประเมิน', p.signs.evaluator)}${sigBox('ผู้ตรวจสอบ (ผู้จัดการ)', p.signs.reviewer)}${sigBox('ผู้อนุมัติ (ผู้บริหาร)', p.signs.approver)}</div>
   ${p.status === 'rejected' ? `<div class="note danger">ไม่อนุมัติ: ${esc(p.rejectNote || '')}</div>` : ''}`,
    [edit ? `<button class="btn danger" onclick="A.promoDel('${p.id}')">ลบร่าง</button><button class="btn" onclick="A.promoSave('${p.id}')">บันทึกร่าง</button><button class="btn primary" onclick="A.promoSign('${p.id}','evaluator')">✍️ ผู้ประเมินลงนาม (ส่งต่อ)</button>` : '',
     p.status === 'submitted' && canManagerStep(e) ? `<button class="btn danger" onclick="A.promoReject('${p.id}')">ไม่อนุมัติ</button><button class="btn primary" onclick="A.promoSign('${p.id}','reviewer')">✍️ ผู้จัดการตรวจสอบ</button>` : '',
     p.status === 'reviewed' && canExecStep(e) ? `<button class="btn danger" onclick="A.promoReject('${p.id}')">ไม่อนุมัติ</button><button class="btn primary" onclick="A.promoSign('${p.id}','approver')">✍️ ผู้บริหารอนุมัติ</button>` : '',
     '<button class="btn" onclick="A.closeModal()">ปิด</button>'].join(''), true);
  window.__pr = p; A.promoCalc();
};
A.promoCalc = () => {
  const p = window.__pr; const e = empById(p.empId);
  let tot = 0, full = true;
  SKILL_TEST.forEach(t => { const x = val('pr-s-' + t.id); if (x === '') full = false; else tot += Math.min(+x, t.max); });
  $('pr-total').innerHTML = full ? `<b class="${tot >= DB.settings.skillPass ? 'ok-text' : 'err'}">${tot}</b>` : (tot || '-');
  const kind = val('pr-kind');
  $('pr-promote').style.display = kind === 'promote' ? '' : 'none';
  const el = promoEligibility(e);
  if (kind === 'promote') {
    const to = val('pr-to'); if (!to) return;
    const ps = promoSalary(p.oldSalary, to);
    const checks = [[el.tenureOk, `อายุงานในตำแหน่ง ≥ ${DB.settings.promoMonths / 12} ปี`], [el.scoreOk, `ผลประเมินล่าสุด ≥ ${DB.settings.promoMinScore}`], [full && tot >= DB.settings.skillPass, `ทดสอบ ≥ ${DB.settings.skillPass}`], [$('pr-slot').checked, 'มีตำแหน่งว่างรองรับ']];
    $('pr-sal').innerHTML = `<div class="note ${ps.overCap ? 'warn' : 'info'}">เงินเดือนเดิม ${money(p.oldSalary)} → เสนอ <b>${money(ps.value)}</b> (ปรับอย่างน้อย 5% และไม่ต่ำกว่าฐานขั้นต่ำ ${to} ${money(GRADES[to].min)} แต่ไม่เกินช่วง ${money(GRADES[to].max)})${ps.overCap ? `<br>คำนวณได้ ${money(ps.raw)} เกินเพดาน — เสนอผู้บริหารพิจารณาเป็นกรณี` : ''}</div>
      <div class="checks">${checks.map(c => `<span class="${c[0] ? 'ok-text' : 'err'}">${c[0] ? '✅' : '❌'} ${c[1]}</span>`).join('')}</div>`;
  }
};
function promoCollect(p) {
  p.kind = val('pr-kind'); p.toGrade = val('pr-to'); p.newPosition = val('pr-pos'); p.slot = $('pr-slot').checked;
  let tot = 0, full = true, bad = [];
  SKILL_TEST.forEach(t => { const x = val('pr-s-' + t.id); p.evidence[t.id] = val('pr-e-' + t.id); if (x === '') { full = false; p.scores[t.id] = ''; return; } if (+x < 0 || +x > t.max) bad.push(t.name); p.scores[t.id] = +x; tot += +x; });
  p.total = full ? tot : null;
  if (p.kind === 'promote' && p.toGrade) p.newSalary = promoSalary(p.oldSalary, p.toGrade).value;
  return bad;
}
A.promoSave = id => { const p = DB.promotions.find(x => x.id === id); const bad = promoCollect(p); if (bad.length) return toast('คะแนนเกินเต็ม: ' + bad.join(', '), 'err'); saveDB(); toast('บันทึกแล้ว'); render(); A.promoOpen(id); };
A.promoDel = id => { if (!confirm('ลบร่างนี้?')) return; DB.promotions = DB.promotions.filter(x => x.id !== id); saveDB(); closeModal(); render(); };
A.promoReject = id => { const p = DB.promotions.find(x => x.id === id); const why = prompt('เหตุผลที่ไม่อนุมัติ'); if (why == null) return; p.status = 'rejected'; p.rejectNote = why; audit('ไม่อนุมัติคำขอ', `${p.empId}: ${why}`); saveDB(); closeModal(); render(); };
A.promoSign = (id, step) => {
  const p = DB.promotions.find(x => x.id === id); const e = empById(p.empId);
  if (step === 'evaluator') {
    const bad = promoCollect(p); if (bad.length) return toast('คะแนนเกินเต็ม', 'err');
    if (p.total == null) return toast('กรุณาให้คะแนนให้ครบทุกหัวข้อ', 'err');
    if (p.total < DB.settings.skillPass) return toast(`คะแนนทดสอบ ${p.total} ต่ำกว่าเกณฑ์ ${DB.settings.skillPass} — ไม่สามารถเสนอได้`, 'err');
    if (p.kind === 'promote') {
      const el = promoEligibility(e);
      if (!p.slot) return toast('ต้องมีตำแหน่งว่างรองรับก่อนเสนอเลื่อนตำแหน่ง', 'err');
      if (!(el.tenureOk && el.scoreOk) && !confirm('คุณสมบัติด้านอายุงาน/ผลประเมินยังไม่ครบ — ส่งให้ผู้บริหารพิจารณาเป็นกรณีพิเศษ?')) return;
    }
    if (p.kind === 'ability' && e.expAllowance && !confirm('พนักงานรับค่าประสบการณ์อยู่ — เมื่ออนุมัติจะเปลี่ยนเป็นเงินเพิ่มความสามารถแทน (ไม่รับทั้งสองประเภทพร้อมกัน) ดำเนินการต่อ?')) return;
  }
  signaturePad('ลงนามอิเล็กทรอนิกส์', sig => {
    p.signs[step] = sig;
    if (step === 'evaluator') p.status = 'submitted';
    if (step === 'reviewer') p.status = 'reviewed';
    if (step === 'approver') {
      p.status = 'approved';
      if (p.kind === 'promote') {
        const old = e.grade, oldSal = e.salary;
        e.grade = p.toGrade; if (p.newPosition) e.position = p.newPosition; e.positionStart = todayStr();
        e.payType = 'monthly'; e.salary = p.newSalary;
        if (['G4', 'G5'].includes(e.grade) && e.role === 'employee') e.role = 'head';
        e.history.push({ date: todayStr(), event: `เลื่อนตำแหน่ง ${old} → ${e.grade}${p.newPosition ? ' (' + p.newPosition + ')' : ''} เงินเดือน ${money(oldSal)} → ${money(e.salary)}` });
      } else {
        e.abilityAllowance = true; e.expAllowance = false;
        e.history.push({ date: todayStr(), event: `ผ่านทดสอบความสามารถระดับหัวหน้างาน (${p.total}/100) รับเงินเพิ่ม ${money(DB.settings.abilityAllowance)} บาท` });
      }
    }
    audit('ลงนามคำขอเลื่อนตำแหน่ง/ทดสอบ', `${p.empId} ขั้น ${step}`); saveDB(); toast('ลงนามแล้ว'); render(); A.promoOpen(id);
  });
};

/* =====================================================================
   11) เงินเดือน
   ===================================================================== */
PAGES.payroll = () => {
  const ym = S.p.ym || ymOf(todayStr()); const locked = !!DB.payrollLock[ym];
  const dept = S.p.dept || '';
  const list = activeEmps().filter(e => !dept || e.dept === dept);
  const rows = list.map(e => payrollCalc(e, ym));
  const sum = k => rows.reduce((s, r) => s + r[k], 0);
  const inp = (r, f, v) => locked ? money(v) : `<input type="number" class="w80" value="${v || ''}" placeholder="0" onchange="A.payAdj('${ym}','${r.e.id}','${f}',this.value)">`;
  let html = pageHead('💵 ทำเงินเดือน (Payroll)', `งวด ${thMonth(ym)} · ${locked ? '🔒 ปิดงวดแล้ว' : 'แก้ไขได้'}`,
    `${deptPicker('dept', dept)}${monthPicker('ym', ym)}<button class="btn" onclick="A.payCSV('${ym}')">⬇️ CSV</button><button class="btn" onclick="A.paySSO('${ym}')">⬇️ ข้อมูลประกันสังคม</button><button class="btn ${locked ? '' : 'primary'}" onclick="A.payLock('${ym}')">${locked ? '🔓 เปิดงวด' : '🔒 ปิดงวด/อนุมัติจ่าย'}</button>`);
  html += `<div class="grid4"><div class="stat"><small>รายได้รวม</small><b>${money(sum('gross'))}</b></div><div class="stat"><small>ประกันสังคม (ลูกจ้าง)</small><b>${money(sum('sso'))}</b><span class="muted sm">นายจ้างสมทบเท่ากัน</span></div><div class="stat"><small>รายการหักรวม</small><b>${money(sum('totalDed'))}</b></div><div class="stat"><small>จ่ายสุทธิ</small><b>${money(sum('net'))}</b></div></div>`;
  html += `<div class="card table-wrap"><table class="tbl pay-tbl"><thead><tr><th class="sticky">พนักงาน</th><th>ค่าจ้าง</th><th>วันจ่าย</th><th>ฐาน</th><th>หักขาด/สาย</th><th>เงินเพิ่ม</th><th>เที่ยว</th><th>OT</th><th>รายได้อื่น</th><th>รวมรายได้</th><th>ประกันสังคม</th><th>กยศ.</th><th>ประกันกลุ่ม</th><th>ภาษี</th><th>เบิกล่วงหน้า</th><th>หักอื่น</th><th>สุทธิ</th><th></th></tr></thead><tbody>
  ${rows.map(r => `<tr><td class="sticky">${empLabel(r.e)}<div class="muted sm">${esc(deptName(r.e.dept))}</div></td><td class="sm">${r.e.payType === 'daily' ? `รายวัน ${money(r.e.dailyRate)}` : 'รายเดือน'}</td><td>${r.e.payType === 'daily' ? r.paidDays : '-'}</td><td>${money(r.base)}</td>
   <td>${r.absentDed + r.lateDed ? `<span class="err">-${money(r.absentDed + r.lateDed)}</span>` : '-'}</td><td>${money(r.expAllow + r.abilityAllow)}</td>
   <td>${r.e.tripRate ? inp(r, 'trips', r.trips) + `<div class="muted sm">×${money(r.e.tripRate)} = ${money(r.tripPay)}</div>` : '-'}</td><td>${inp(r, 'ot', r.ot)}</td><td>${inp(r, 'otherIncome', r.otherInc)}</td>
   <td><b>${money(r.gross)}</b></td><td>${money(r.sso)}</td><td>${money(r.loan)}</td><td>${money(r.ins)}</td>
   <td>${locked ? money(r.tax) : `<input type="number" class="w80" value="${r.taxManual ? r.tax : ''}" placeholder="${r.tax}" title="เว้นว่าง = ประมาณการอัตโนมัติ" onchange="A.payAdj('${ym}','${r.e.id}','tax',this.value)">`}</td>
   <td>${inp(r, 'advance', r.advance)}</td><td>${inp(r, 'otherDeduct', r.otherDed)}</td><td><b>${money(r.net)}</b></td><td><button class="btn sm ghost" onclick="A.go('payslip',{ym:'${ym}',emp:'${r.e.id}'})">สลิป</button></td></tr>`).join('')}
  </tbody><tfoot><tr><th class="sticky">รวม ${rows.length} คน</th><th></th><th></th><th>${money(sum('base'))}</th><th>${money(sum('absentDed') + sum('lateDed'))}</th><th>${money(sum('expAllow') + sum('abilityAllow'))}</th><th>${money(sum('tripPay'))}</th><th>${money(sum('ot'))}</th><th>${money(sum('otherInc'))}</th><th>${money(sum('gross'))}</th><th>${money(sum('sso'))}</th><th>${money(sum('loan'))}</th><th>${money(sum('ins'))}</th><th>${money(sum('tax'))}</th><th>${money(sum('advance'))}</th><th>${money(sum('otherDed'))}</th><th>${money(sum('net'))}</th><th></th></tr></tfoot></table></div>
  <div class="card info-card sm"><b>หลักการคำนวณ</b><ul>
   <li>รายเดือน: ฐานเงินเดือน − ขาดงาน (เงินเดือน ÷ 30 × วันขาด) · รายวัน: ค่าจ้าง × วันที่ได้รับค่าจ้าง (มา/สาย/ลาที่ได้รับค่าจ้าง)</li>
   <li>เงินเพิ่ม: ค่าประสบการณ์ตรงสาย ${money(DB.settings.expPerYear)}/ปี สูงสุด ${DB.settings.expMaxYears} ปี หรือ เงินเพิ่มความสามารถระดับหัวหน้างาน ${money(DB.settings.abilityAllowance)} (ไม่รับทั้งสองพร้อมกัน)</li>
   <li>ประกันสังคม ${DB.settings.ssoRate}% ของค่าจ้าง ฐานต่ำสุด ${money(DB.settings.ssoMin)} สูงสุด ${money(DB.settings.ssoMax)} บาท (หักสูงสุด ${money(DB.settings.ssoMax * DB.settings.ssoRate / 100)}) — ตั้งค่าได้</li>
   <li>ภาษีหัก ณ ที่จ่าย: ประมาณการแบบง่าย (หักค่าใช้จ่าย 50% ไม่เกิน 100,000 + ลดหย่อนส่วนตัว 60,000 + ประกันสังคม) — ใส่ตัวเลขจริงทับได้ ควรให้ฝ่ายบัญชีตรวจสอบ</li>
   <li>หักมาสายจากค่าจ้าง: ${DB.settings.deductLateWage ? 'เปิด (ตามสัดส่วนนาที)' : 'ปิด (ใช้เป็นคะแนนวินัยเท่านั้น)'} · กยศ./ประกันกลุ่ม ตั้งค่ารายคนในประวัติพนักงาน</li></ul></div>`;
  return html;
};
A.payAdj = (ym, id, f, v) => {
  if (DB.payrollLock[ym]) return toast('งวดนี้ปิดแล้ว', 'err');
  DB.payroll[ym] = DB.payroll[ym] || {}; DB.payroll[ym][id] = DB.payroll[ym][id] || {};
  if (v === '') delete DB.payroll[ym][id][f]; else { if (isNaN(+v) || +v < 0) return toast('ตัวเลขไม่ถูกต้อง', 'err'); DB.payroll[ym][id][f] = +v; }
  audit('แก้ไขเงินเดือน', `${ym} ${id} ${f}=${v}`); saveDB(); render();
};
A.payLock = ym => {
  if (DB.payrollLock[ym]) { if (ME.role !== 'exec' && !confirm('เปิดงวดเพื่อแก้ไข?')) return; delete DB.payrollLock[ym]; audit('เปิดงวดเงินเดือน', ym); }
  else { if (!confirm(`ปิดงวด ${thMonth(ym)}? พนักงานจะเห็นสลิปเงินเดือนของตนเอง`)) return; DB.payrollLock[ym] = { by: ME.id, at: nowLocal() }; audit('ปิดงวดเงินเดือน', ym); }
  saveDB(); render();
};
A.payCSV = ym => {
  const rows = [['รหัส', 'ชื่อ', 'แผนก', 'ธนาคาร', 'เลขบัญชี', 'ฐาน', 'หักขาด/สาย', 'เงินเพิ่ม', 'ค่าเที่ยว', 'OT', 'รายได้อื่น', 'รวมรายได้', 'ประกันสังคม', 'กยศ.', 'ประกันกลุ่ม', 'ภาษี', 'เบิกล่วงหน้า', 'หักอื่น', 'สุทธิ']];
  activeEmps().forEach(e => { const r = payrollCalc(e, ym); rows.push([e.id, e.name, deptName(e.dept), e.bank, e.bankAcc, r.base, r.absentDed + r.lateDed, r.expAllow + r.abilityAllow, r.tripPay, r.ot, r.otherInc, r.gross, r.sso, r.loan, r.ins, r.tax, r.advance, r.otherDed, r.net]); });
  downloadFile(`payroll_${ym}.csv`, toCSV(rows), 'text/csv;charset=utf-8');
};
A.paySSO = ym => {
  const rows = [['รหัส', 'ชื่อ', 'ค่าจ้างที่ใช้คำนวณ', 'เงินสมทบลูกจ้าง', 'เงินสมทบนายจ้าง']];
  activeEmps().filter(e => e.sso !== false).forEach(e => { const r = payrollCalc(e, ym); rows.push([e.id, e.name, Math.min(Math.max(r.gross, DB.settings.ssoMin), DB.settings.ssoMax), r.sso, r.sso]); });
  downloadFile(`sso_${ym}.csv`, toCSV(rows), 'text/csv;charset=utf-8');
};

PAGES.payslip = () => {
  const ym = S.p.ym || ymOf(todayStr());
  const list = isAdmin() ? activeEmps() : [ME];
  const e = (isAdmin() && empById(S.p.emp)) || ME;
  let html = pageHead('🧾 สลิปเงินเดือน', '', `${list.length > 1 ? empPicker('emp', list, e.id) : ''}${monthPicker('ym', ym)}<button class="btn" onclick="window.print()">🖨️ พิมพ์</button><button class="btn ghost" onclick="A.changePin()">🔑 เปลี่ยน PIN</button>`);
  if (!isAdmin() && !DB.payrollLock[ym]) return html + `<div class="card">งวด ${thMonth(ym)} ยังไม่ปิดงวด — สลิปจะแสดงเมื่อฝ่ายบุคคลปิดงวดและอนุมัติจ่ายแล้ว</div>`;
  const r = payrollCalc(e, ym);
  const line = (l, v, neg) => v ? `<tr><td>${l}</td><td class="num">${neg ? '-' : ''}${money(v)}</td></tr>` : '';
  html += `<div class="card slip"><div class="slip-head"><img src="${LOGO}" alt="SSC"><div><b>${esc(DB.settings.company)}</b><div>ใบแจ้งเงินเดือน (Pay Slip) งวด ${thMonth(ym)}</div></div>${!DB.payrollLock[ym] ? '<span class="badge warn">ฉบับร่าง</span>' : ''}</div>
   <div class="grid3 sm"><div>รหัส: <b>${esc(e.id)}</b></div><div>ชื่อ: <b>${esc(e.name)}</b></div><div>ตำแหน่ง: ${esc(e.position)} (${esc(e.grade)})</div><div>แผนก: ${esc(deptName(e.dept))}</div><div>บัญชี: ${esc(e.bank || '-')} ${esc(e.bankAcc || '')}</div><div>${e.payType === 'daily' ? `รายวัน ${money(e.dailyRate)} × ${r.paidDays} วัน` : 'รายเดือน'}</div></div>
   <div class="grid2"><table class="tbl"><tr><th colspan="2">รายได้</th></tr>${line(e.payType === 'daily' ? 'ค่าจ้างรายวัน' : 'เงินเดือน', r.base)}${line('หักขาดงาน', r.absentDed, true)}${line('หักมาสาย', r.lateDed, true)}${line('ค่าประสบการณ์ตรงสาย', r.expAllow)}${line('เงินเพิ่มความสามารถระดับหัวหน้างาน', r.abilityAllow)}${line(`ค่าเที่ยว (${r.trips} เที่ยว)`, r.tripPay)}${line('ค่าล่วงเวลา (OT)', r.ot)}${line('รายได้อื่น', r.otherInc)}<tr><th>รวมรายได้</th><th class="num">${money(r.gross)}</th></tr></table>
   <table class="tbl"><tr><th colspan="2">รายการหัก</th></tr>${line('ประกันสังคม', r.sso)}${line('กยศ.', r.loan)}${line('ประกันกลุ่ม', r.ins)}${line('ภาษีหัก ณ ที่จ่าย', r.tax)}${line('เบิกล่วงหน้า', r.advance)}${line('หักอื่นๆ', r.otherDed)}<tr><th>รวมรายการหัก</th><th class="num">${money(r.totalDed)}</th></tr></table></div>
   <div class="net">เงินได้สุทธิ <b>${money(r.net)}</b> บาท</div>
   <p class="muted sm">สถิติเวลาทำงานเดือนนี้: มา ${r.c.present} · สาย ${r.c.late} ครั้ง (${r.c.lateMin} นาที) · ขาด ${r.c.absent} · ลาป่วย ${r.c.sick} · ลากิจ ${r.c.personal} · พักร้อน ${r.c.vacation}</p></div>`;
  return html;
};

/* =====================================================================
   12) ตั้งค่า KPI
   ===================================================================== */
PAGES.kpisettings = () => {
  const setId = S.p.set || 'cashier';
  S.kpiDraft = S.kpiDraft || {};
  if (!S.kpiDraft[setId]) S.kpiDraft[setId] = JSON.parse(JSON.stringify(DB.kpiSets[setId] || []));
  const set = S.kpiDraft[setId];
  const dirty = JSON.stringify(set) !== JSON.stringify(DB.kpiSets[setId] || []);
  const ws = set.reduce((s, k) => s + (+k.weight || 0), 0);
  let html = pageHead('🎯 ตั้งค่า KPI รายตำแหน่ง', 'เป้าหมายทั้งหมดเป็นข้อเสนอ — แนะนำทดลองเก็บข้อมูล 3 เดือนก่อนใช้จริง ทุกตัวชี้วัดคิดรายเดือน หัวหน้ารวบรวม ผู้จัดการตรวจสอบ',
    `<select onchange="A.set('set', this.value)">${Object.keys(DB.kpiSets).map(s => opt(s, KPI_SET_NAMES[s] || s, setId)).join('')}</select>`);
  html += `<div class="card table-wrap"><table class="tbl"><tr><th>ตัวชี้วัด</th><th>ประเภท</th><th>เป้า (%)</th><th>น้ำหนัก</th><th>หน่วยที่กรอก</th><th>หลักฐาน</th><th></th></tr>
  ${set.map((k, i) => `<tr><td><input id="ks-n-${i}" value="${esc(k.name)}"></td><td><select id="ks-t-${i}">${opt('rate', 'อัตราถูกต้อง (ทำ/ผิด)', k.type)}${opt('cost', 'ต้นทุนไม่เกินงบ', k.type)}${opt('value', 'ผลจริงเทียบเป้า (บาท)', k.type)}</select></td>
   <td><input type="number" step="0.1" class="w70" id="ks-g-${i}" value="${k.target}"></td><td><input type="number" class="w70" id="ks-w-${i}" value="${k.weight}"></td><td><input id="ks-u-${i}" value="${esc(k.unit || '')}"></td><td><input id="ks-e-${i}" value="${esc(k.evidence)}"></td>
   <td><button class="btn sm danger" onclick="A.kpiDel('${setId}',${i})">ลบ</button></td></tr>`).join('')}
  <tr><th colspan="3">รวมน้ำหนัก</th><th class="${ws === 100 ? 'ok-text' : 'err'}">${ws}</th><th colspan="3">${ws === 100 ? '' : 'ต้องรวมได้ 100'}${dirty ? ' <span class="badge warn">มีการแก้ไขที่ยังไม่บันทึก</span>' : ''}</th></tr></table>
  <div class="row-gap"><button class="btn" onclick="A.kpiAdd('${setId}')">+ เพิ่มตัวชี้วัด</button><button class="btn primary" onclick="A.kpiSave('${setId}')">💾 บันทึก</button><button class="btn ghost" onclick="A.kpiReset('${setId}')">คืนค่าตามเอกสาร</button></div>
  <p class="muted sm">หมายเหตุ: การแก้ไขชื่อ/เป้า/น้ำหนักมีผลกับการคำนวณย้อนหลังทั้งหมด (ข้อมูลที่กรอกไว้ยังอยู่) · ลบตัวชี้วัดแล้วข้อมูลเดิมของตัวชี้วัดนั้นจะไม่ถูกนำมาคำนวณ</p></div>`;
  const users = DB.employees.filter(e => kpiSetId(e) === setId);
  html += `<div class="card"><h3>พนักงานที่ใช้ชุดนี้ (${users.length})</h3><p>${users.map(e => esc(e.name)).join(', ') || '-'}</p></div>`;
  return html;
};
function kpiCollect(setId) {
  const set = S.kpiDraft[setId];
  set.forEach((k, i) => { k.name = val('ks-n-' + i).trim(); k.type = val('ks-t-' + i); k.target = +val('ks-g-' + i); k.weight = +val('ks-w-' + i); k.unit = val('ks-u-' + i); k.evidence = val('ks-e-' + i); });
}
A.kpiAdd = setId => { kpiCollect(setId); S.kpiDraft[setId].push({ id: uid('k'), name: 'ตัวชี้วัดใหม่', target: 95, weight: 0, type: 'rate', evidence: '', unit: 'รายการ' }); render(); };
A.kpiDel = (setId, i) => { kpiCollect(setId); if (!confirm('ลบตัวชี้วัดนี้?')) return; S.kpiDraft[setId].splice(i, 1); render(); };
A.kpiSave = setId => {
  kpiCollect(setId); const set = S.kpiDraft[setId];
  const ws = set.reduce((s, k) => s + k.weight, 0);
  if (set.some(k => !k.name)) return toast('ชื่อตัวชี้วัดห้ามว่าง', 'err');
  if (set.some(k => !(k.target > 0 && k.target <= 100))) return toast('เป้าต้องอยู่ระหว่าง 0–100', 'err');
  if (ws !== 100) return toast(`น้ำหนักรวม ${ws} — ต้องเท่ากับ 100`, 'err');
  DB.kpiSets[setId] = JSON.parse(JSON.stringify(set)); delete S.kpiDraft[setId];
  audit('แก้ไขชุด KPI', setId); saveDB(); toast('บันทึกแล้ว'); render();
};
A.kpiReset = setId => { if (!KPI_TEMPLATES[setId] || !confirm('คืนค่าตามเอกสารฉบับร่าง?')) return; DB.kpiSets[setId] = JSON.parse(JSON.stringify(KPI_TEMPLATES[setId])); if (S.kpiDraft) delete S.kpiDraft[setId]; audit('คืนค่าชุด KPI', setId); saveDB(); render(); };

/* =====================================================================
   13) ผู้ใช้ & รหัส
   ===================================================================== */
PAGES.users = () => {
  let html = pageHead('🔑 ผู้ใช้ & รหัสเข้าระบบ', 'พนักงานทุกคนมีรหัสของตนเองแยกกัน · เข้าได้เฉพาะแผนกของตน · สิทธิ์ตามบทบาท');
  html += `<div class="card table-wrap"><table class="tbl"><tr><th>รหัส</th><th>ชื่อ</th><th>แผนก</th><th>บทบาท</th><th>สถานะ</th><th></th></tr>
  ${DB.employees.map(e => `<tr><td><b>${esc(e.id)}</b></td><td>${esc(e.name)}</td><td>${esc(deptName(e.dept))}</td>
   <td><select onchange="A.userRole('${e.id}', this.value)"${e.id === ME.id ? ' disabled' : ''}>${Object.keys(ROLES).filter(r => r !== 'exec' || ME.role === 'exec' || e.role === 'exec').map(r => opt(r, ROLES[r], e.role)).join('')}</select></td>
   <td>${e.status === 'active' ? '<span class="badge g-A">ใช้งาน</span>' : '<span class="badge muted">ปิด</span>'}</td>
   <td><button class="btn sm" onclick="A.userPin('${e.id}')">รีเซ็ต PIN</button></td></tr>`).join('')}</table></div>
  <div class="card info-card sm"><b>สิทธิ์ตามบทบาท</b><ul>
   <li><b>พนักงาน</b>: กรอกงานรายวัน ดู KPI/เวลา/สลิปของตนเอง ประเมินตนเอง</li>
   <li><b>หัวหน้างาน</b>: + ดู/ติดตามทีมในแผนกตนเอง มอบหมายงาน กรอกแทน บันทึกเวลา ประเมินลูกทีม</li>
   <li><b>ผู้จัดการ</b>: ดูทุกแผนก ตรวจสอบแบบประเมิน/คำขอเลื่อนตำแหน่ง</li>
   <li><b>ฝ่ายบุคคล</b>: จัดการพนักงาน เวลา เงินเดือน ตั้งค่า KPI/ระบบ</li>
   <li><b>ผู้บริหาร</b>: ทุกอย่าง + อนุมัติขั้นสุดท้าย</li></ul></div>`;
  return html;
};
A.userRole = (id, r) => { const e = empById(id); if (r === 'exec' && ME.role !== 'exec') return toast('เฉพาะผู้บริหารกำหนดบทบาทผู้บริหารได้', 'err'); audit('เปลี่ยนบทบาท', `${id}: ${e.role} → ${r}`); e.role = r; saveDB(); toast('เปลี่ยนบทบาทแล้ว'); render(); };
A.userPin = id => {
  const e = empById(id);
  if (e.role === 'exec' && ME.role !== 'exec') return toast('ไม่มีสิทธิ์รีเซ็ต PIN ผู้บริหาร', 'err');
  const p = String(Math.floor(1000 + Math.random() * 9000));
  if (!confirm(`รีเซ็ต PIN ของ ${e.name}?`)) return;
  e.pin = p; audit('รีเซ็ต PIN', id); saveDB();
  openModal('PIN ใหม่', `<p>PIN ใหม่ของ <b>${esc(e.name)}</b> คือ</p><p class="big center">${p}</p><p class="muted sm">แจ้งพนักงานโดยตรง และให้เปลี่ยน PIN เมื่อเข้าระบบครั้งแรก</p>`);
};

/* =====================================================================
   14) ตั้งค่าทั่วไป & สำรองข้อมูล
   ===================================================================== */
const SETTING_FIELDS = [
  ['company', 'ชื่อบริษัท', 'text'], ['systemStart', 'วันที่เริ่มใช้ระบบ (ก่อนนี้ไม่นับว่าไม่กรอกงาน)', 'date'], ['workStart', 'เวลาเข้างาน', 'time'], ['backfillDays', 'กรอกงานย้อนหลังเองได้ (วันทำงาน)', 'number'],
  ['lateDeduct', 'หักคะแนนวินัย/มาสาย 1 ครั้ง', 'number'], ['absentDeduct', 'หักคะแนนวินัย/ขาดงาน 1 วัน', 'number'], ['missDeduct', 'หักคะแนนวินัย/ไม่กรอกงาน 1 วัน', 'number'],
  ['ssoRate', 'ประกันสังคม (%)', 'number'], ['ssoMin', 'ฐานค่าจ้างประกันสังคมต่ำสุด', 'number'], ['ssoMax', 'ฐานค่าจ้างประกันสังคมสูงสุด', 'number'],
  ['expPerYear', 'ค่าประสบการณ์/ปี', 'number'], ['expMaxYears', 'ค่าประสบการณ์สูงสุด (ปี)', 'number'], ['abilityAllowance', 'เงินเพิ่มความสามารถระดับหัวหน้างาน', 'number'],
  ['deductLateWage', 'หักค่าจ้างตามนาทีที่มาสาย', 'bool'], ['promoMonths', 'อายุงานในตำแหน่งก่อนเลื่อน (เดือน)', 'number'], ['promoMinScore', 'ผลประเมินขั้นต่ำเพื่อเลื่อนตำแหน่ง', 'number'],
  ['skillPass', 'เกณฑ์ผ่านทดสอบทักษะ', 'number'], ['probationDays', 'ทดลองงาน (วัน)', 'number'], ['probationPassGeneral', 'ผ่านโปร พนักงานทั่วไป ≥', 'number'], ['probationPassLead', 'ผ่านโปร หัวหน้างาน (G4) ≥', 'number']
];
PAGES.settings = () => {
  const s = DB.settings;
  let html = pageHead('⚙️ ตั้งค่าทั่วไป & สำรองข้อมูล');
  html += `<div class="card"><div class="form-grid">${SETTING_FIELDS.map(([k, l, t]) => t === 'bool' ? `<label class="chk"><input type="checkbox" id="st-${k}" ${s[k] ? 'checked' : ''}> ${l}</label>` : `<label>${l}<input type="${t}" id="st-${k}" value="${esc(s[k])}"></label>`).join('')}
   <label>วันทำงาน<div class="dow">${TH_DOW.map((d, i) => `<label class="chk"><input type="checkbox" id="st-wd-${i}" ${s.workDays.includes(i) ? 'checked' : ''}>${d}</label>`).join('')}</div></label>
   <label class="span2">วันหยุดบริษัท (YYYY-MM-DD บรรทัดละวัน)<textarea id="st-hol" rows="4">${esc((s.holidays || []).join('\n'))}</textarea></label></div>
   <button class="btn primary" onclick="A.saveSettings()">💾 บันทึกการตั้งค่า</button></div>
  <div class="card"><h3>สำรอง / กู้คืนข้อมูล</h3><p class="muted sm">ต้นแบบนี้เก็บข้อมูลในเบราว์เซอร์เครื่องนี้ (localStorage) — ควรสำรองเป็นไฟล์สม่ำเสมอ ระบบจริงควรใช้ฐานข้อมูลกลางบนเซิร์ฟเวอร์</p>
   <div class="row-gap"><button class="btn" onclick="A.backup()">⬇️ สำรองข้อมูล (JSON)</button><label class="btn">⬆️ กู้คืนจากไฟล์<input type="file" accept=".json" class="hidden" onchange="A.restore(this)"></label><button class="btn danger" onclick="A.resetDemo()">♻️ ล้างและสร้างข้อมูลตัวอย่างใหม่</button></div></div>`;
  return html;
};
A.saveSettings = () => {
  const s = DB.settings;
  for (const [k, , t] of SETTING_FIELDS) {
    const el = $('st-' + k);
    if (t === 'bool') s[k] = el.checked;
    else if (t === 'number') { const v = +el.value; if (isNaN(v) || v < 0) return toast('ค่าไม่ถูกต้อง: ' + k, 'err'); s[k] = v; }
    else s[k] = el.value;
  }
  s.workDays = TH_DOW.map((d, i) => $('st-wd-' + i).checked ? i : -1).filter(i => i >= 0);
  if (!s.workDays.length) return toast('ต้องมีวันทำงานอย่างน้อย 1 วัน', 'err');
  const hol = val('st-hol').split(/\s+/).filter(Boolean);
  const badH = hol.filter(h => !/^\d{4}-\d{2}-\d{2}$/.test(h));
  if (badH.length) return toast('รูปแบบวันหยุดไม่ถูกต้อง: ' + badH.join(', '), 'err');
  s.holidays = hol;
  audit('แก้ไขการตั้งค่า', ''); saveDB(); toast('บันทึกแล้ว'); render();
};
A.backup = () => downloadFile(`ssc-hr-backup-${todayStr()}.json`, JSON.stringify(DB, null, 1), 'application/json');
A.restore = input => {
  const f = input.files[0]; if (!f) return;
  const rd = new FileReader();
  rd.onload = () => {
    try {
      const d = JSON.parse(rd.result);
      if (d.version !== DATA_VERSION || !Array.isArray(d.employees)) throw new Error('ไฟล์ไม่ใช่ข้อมูลของระบบนี้');
      if (!confirm('แทนที่ข้อมูลทั้งหมดด้วยไฟล์นี้?')) return;
      DB = d; audit('กู้คืนข้อมูล', f.name); saveDB(); ME = empById(ME.id) || null; toast('กู้คืนแล้ว'); render();
    } catch (err) { toast('กู้คืนไม่สำเร็จ: ' + err.message, 'err'); }
  };
  rd.readAsText(f);
};
A.resetDemo = () => { if (!confirm('ล้างข้อมูลทั้งหมดและสร้างข้อมูลตัวอย่างใหม่?')) return; DB = seedDB(); saveDB(); ME = empById(ME.id); toast('สร้างข้อมูลตัวอย่างใหม่แล้ว'); render(); };

/* =====================================================================
   15) Audit log
   ===================================================================== */
PAGES.audit = () => {
  const q = (S.p.q || '').toLowerCase();
  const rows = DB.audit.filter(a => !q || (a.action + a.detail + a.by).toLowerCase().includes(q)).slice(0, 300);
  return pageHead('🕵️ ประวัติการแก้ไข (Audit log)', 'ทุกการบันทึก/แก้ไข/อนุมัติ ถูกเก็บว่าใครทำ เมื่อไหร่', `<input placeholder="ค้นหา" value="${esc(S.p.q || '')}" onchange="A.set('q', this.value)">`) +
    `<div class="card table-wrap"><table class="tbl sm"><tr><th>เวลา</th><th>ผู้ทำ</th><th>การกระทำ</th><th>รายละเอียด</th></tr>${rows.map(a => `<tr><td>${thDate(a.at.slice(0, 10))} ${a.at.slice(11, 16)}</td><td>${esc((empById(a.by) || {}).name || a.by)}</td><td>${esc(a.action)}</td><td>${esc(a.detail)}</td></tr>`).join('')}</table></div>`;
};

/* =====================================================================
   16) หลักเกณฑ์ & ข้อเสนอเพิ่มเติม
   ===================================================================== */
PAGES.guide = () => {
  return pageHead('📘 หลักเกณฑ์ & ข้อเสนอเพิ่มเติม', 'สรุปจากคู่มือมาตรฐานค่าตอบแทนและการประเมินผลการปฏิบัติงาน (ฉบับร่างเสนอผู้บริหารอนุมัติ) + บันทึกลายมือ') + `
  <div class="card"><h3>2. มาตรฐานเงินเดือนแรกเข้า</h3><div class="table-wrap"><table class="tbl"><tr><th>วุฒิ / ตำแหน่ง</th><th>ก่อนผ่านโปร</th><th>หลังผ่านโปร</th></tr>${STARTING_PAY.map(s => `<tr><td>${esc(s.edu)}</td><td>${esc(s.before)}</td><td>${money(s.after)} ${esc(s.afterNote)}</td></tr>`).join('')}</table></div><p class="muted sm">ตรวจสอบค่าจ้างขั้นต่ำพื้นที่ (ภูเก็ต) และกฎหมายก่อนใช้จริง</p></div>
  <div class="card"><h3>3. เงินเพิ่ม</h3><ul><li>ประสบการณ์ตรงสายเฉพาะตำแหน่งที่ใช้ทักษะ: ปีละ 500 บาท สูงสุด 2 ปี (ไม่เกิน 1,000) ต้องมีหลักฐานและทดสอบได้</li><li>เงินเพิ่มความสามารถระดับหัวหน้างาน 2,000 บาท เมื่อผ่านการประเมิน อนุมัติได้ทุกเวลา ไม่ต้องรอผ่านโปร (ฐาน 15,000 + 2,000 = 17,000)</li><li>ไม่รับเงินเพิ่มทั้งสองประเภทพร้อมกัน</li></ul></div>
  <div class="card"><h3>4. ระดับตำแหน่ง</h3><div class="table-wrap"><table class="tbl"><tr><th>ระดับ</th><th>ลักษณะงาน</th><th>ช่วงเงินเดือน</th></tr>${Object.keys(GRADES).map(g => `<tr><td>${g}</td><td>${esc(GRADES[g].name)}${g === 'G4' ? ' (หัวหน้างาน)' : ''}</td><td>${money(GRADES[g].min)}–${money(GRADES[g].max)}</td></tr>`).join('')}</table></div>
   <p class="sm">G3 ฐาน 15,000–17,000 = ผู้มีทักษะระดับหัวหน้างานก่อนแต่งตั้งจริง (ผู้บริหารเป็นคนกำหนด) · G4 ใช้เมื่อได้รับแต่งตั้งและรับผิดชอบทีมเต็มรูปแบบ</p>
   <p class="sm"><b>การเลื่อนตำแหน่ง</b>: อายุงานในตำแหน่งเดิม 3 ปี · ผลประเมินล่าสุด ≥ 85 · ผ่านทดสอบตำแหน่งใหม่ · มีความพร้อมและตำแหน่งรองรับ · ผู้บริหารอนุมัติ · ปรับอย่างน้อย 5% และไม่ต่ำกว่าฐานขั้นต่ำระดับใหม่ แต่ไม่เกินช่วงเงินเดือน หากเกินเพดานเสนอผู้บริหารพิจารณาเป็นกรณี</p></div>
  <div class="card"><h3>5–6. รอบประเมิน & คะแนน</h3><ul><li>ทดลองงาน 90 วัน ประเมินทุกเดือน (30/60/สรุปก่อนครบ) · ทั่วไป ≥ 70 · หัวหน้า/บริหาร (G4) ≥ 80 พร้อมผ่านเกณฑ์ความซื่อสัตย์และความปลอดภัย</li><li>ประเมินปีละ 2 ครั้ง (มิ.ย./ธ.ค.) ปรับเงินเดือนปีละครั้ง (ม.ค.) ติดตาม KPI รายเดือน · ค่าเฉลี่ย = (มิ.ย. + ธ.ค.) ÷ 2</li></ul>
   <div class="table-wrap"><table class="tbl"><tr><th>หัวข้อ</th><th>ทั่วไป</th><th>หัวหน้า/บริหาร G4+</th></tr>${EVAL_SECTIONS.map((s, i) => `<tr><td>${esc(s.name)}</td><td>${EVAL_WEIGHTS.general[i]}</td><td>${EVAL_WEIGHTS.lead[i]}</td></tr>`).join('')}</table></div>
   <div class="table-wrap"><table class="tbl"><tr><th>ระดับ</th><th>คะแนน</th><th>ช่วงปรับที่เสนอ</th></tr>${GRADE_BANDS.map((b, i) => `<tr><td>${b.g}</td><td>${i === 0 ? '90–100' : i === GRADE_BANDS.length - 1 ? 'ต่ำกว่า 60' : `${b.min} ถึงต่ำกว่า ${GRADE_BANDS[i - 1].min}`}</td><td>${b.raise[1] ? `${b.raise[0]}–${b.raise[1]}%` : '0%'} ${b.note ? '/ ' + b.note : ''}</td></tr>`).join('')}</table></div>
   <p class="sm">ตัวอย่างทั่วไป: 90, 80, 80, 90, 70 → 45 + 16 + 12 + 9 + 3.5 = <b>85.5</b> (ระดับ B)</p></div>
  <div class="card"><h3>ข้อเสนอเพิ่มเติมสำหรับระบบ (ยังไม่อยู่ในเอกสาร)</h3><ol>
   <li><b>แจ้งเตือนผ่าน LINE OA</b> — เตือนพนักงานที่ยังไม่กรอกงาน 08:00 วันถัดไป และสรุปให้หัวหน้า 09:00 (ในต้นแบบเป็นการแจ้งเตือนในระบบ)</li>
   <li><b>เชื่อมเครื่องสแกนนิ้ว/แอปลงเวลา</b> — นำเข้าเวลาเข้างานอัตโนมัติ (ในต้นแบบมีนำเข้า CSV แล้ว)</li>
   <li><b>ระบบใบลาออนไลน์</b> — ขออนุมัติลา หัวหน้าอนุมัติ ตัดสิทธิ์วันลาคงเหลือ (ลาป่วย 30 วัน/ปี ลากิจ ลาพักร้อนตามอายุงาน)</li>
   <li><b>ทะเบียนใบขับขี่/เอกสารรถ</b> — แจ้งเตือนก่อนหมดอายุ (ในต้นแบบมีของใบขับขี่แล้ว) และเพิ่ม พ.ร.บ./ภาษีรถ/ประกันรถ</li>
   <li><b>บันทึกอุบัติเหตุ/ความเสียหาย</b> — ผูกกับคะแนนความปลอดภัยและ KPI ของคนขับ/ยกสินค้า</li>
   <li><b>ค่าเที่ยวคนขับอัตโนมัติ</b> — ดึงจำนวนเที่ยวจากระบบจัดรถ/GPS แทนการกรอกมือ</li>
   <li><b>OT และการอนุมัติ OT</b> — คำนวณอัตรา 1.5/3 เท่าตามกฎหมาย</li>
   <li><b>รายงานภาษี/ประกันสังคม</b> — ภ.ง.ด.1, สปส.1-10, หนังสือรับรอง 50 ทวิ ประจำปี</li>
   <li><b>การฝึกอบรม & แผนพัฒนา</b> — ติดตามแผนพัฒนาที่ได้จากผลประเมิน D</li>
   <li><b>ทรัพย์สินที่มอบให้พนักงาน</b> — ชุดยูนิฟอร์ม อุปกรณ์ เครื่องมือ (คืนเมื่อลาออก)</li>
   <li><b>ให้ Claude (AI) ช่วยเก็บ/สรุป KPI</b> — อ่านรูปถ่ายใบงาน/ใบส่งของ แล้วกรอกตัวเลขให้อัตโนมัติ และสรุปผลรายเดือนให้ผู้บริหาร (ตามบันทึกในหน้า 6)</li>
   <li><b>ระบบจริงบนเซิร์ฟเวอร์</b> — ฐานข้อมูลกลาง เข้ารหัส PIN แบ็กอัปอัตโนมัติ ใช้ได้ทุกเครื่องพร้อมกัน</li></ol></div>
  <div class="card"><h3>ประเด็นที่ต้องยืนยันก่อนใช้จริง</h3><ol>
   <li>ปวส./แคชเชียร์ ปวส.–ป.ตรี ก่อนผ่านโปรเป็นรายวัน อัตราเท่าไหร่ (ต้นแบบใช้ 435 บาท/วัน ≈ 13,000 ÷ 30)</li>
   <li>G4/G5 ต้องมีอายุงานขั้นต่ำกี่ปี (ลายมือเขียนข้าง G4/G5 อ่านได้ว่า "อายุงาน 5 ปี")</li>
   <li>พนักงานขับรถ: ใช้ "โบนัสเที่ยว/โบนัสพิเศษ" แทนฐานเงินเดือนหรือไม่ อัตราต่อเที่ยวเท่าไหร่</li>
   <li>หักคะแนนวินัย: มาสาย/ขาด/ไม่กรอกงาน ครั้งละกี่คะแนน (ต้นแบบ 2/10/2)</li>
   <li>วันทำงานของบริษัท (ต้นแบบ จ.–ส.) และเวลาเข้างาน (08:00)</li>
   <li>ภาษีหัก ณ ที่จ่ายจะคำนวณในระบบ หรือให้บัญชีกรอก</li>
   <li>ข้อ 12 ของเอกสาร: Job Grade, เป้าหมาย KPI, สัดส่วนคะแนน, เกณฑ์ทักษะ 80, อัตราเลื่อน 5%, การจัดพนักงานเดิม และงบประมาณ</li></ol></div>`;
};
