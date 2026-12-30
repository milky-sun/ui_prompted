// ====================================================================
// Misc / 杂项
// ====================================================================
function escapeHtml(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;" }[c]));
}
let toastTimer = null;
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg; t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), Math.max(1800, msg.length * 60));   // long enough to read / 按长度留出阅读时间
}

// ====================================================================
// Boot / 启动
// ====================================================================
buildCanvasPresets();
boot();
loadPrefs();
// apply restored UI prefs / 应用恢复的界面偏好
$("#snapBtn").classList.toggle("active", snapGrid);
$("#toggleMemo").classList.toggle("active", !memoVisible);
if (document.body.classList.contains("tb-collapsed")) { $("#tbToggle").textContent = "▼"; $("#tbToggle").title = "Expand toolbar"; }
document.querySelector('[data-mode="visual"]').classList.add("active");
render();
