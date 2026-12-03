/* =====================================================================
   SSC HR & KPI — เริ่มระบบ
   ===================================================================== */
(function boot() {
  loadDB();
  try { const id = sessionStorage.getItem('ssc_me'); if (id) { const e = empById(id); if (e && e.status === 'active') ME = e; } } catch (x) { /* ignore */ }
  document.addEventListener('click', ev => {
    const bell = $('bell');
    if (bell && !bell.classList.contains('hidden') && !ev.target.closest('.bell-panel') && !ev.target.closest('.bell')) bell.classList.add('hidden');
    if (document.body.classList.contains('nav-open') && !ev.target.closest('.sidenav') && !ev.target.closest('.only-mobile')) document.body.classList.remove('nav-open');
  });
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape') closeModal(); });
  render();
})();
