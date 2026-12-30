// ====================================================================
// Zoom / 缩放
// ====================================================================
function fitZoom() {
  const s = $("#stage");
  const availW = s.clientWidth - 64;   // padding margin / 留白
  const availH = s.clientHeight - 64;
  const z = Math.min(availW / cw(), availH / ch());
  return clamp(z, 0.1, 1);             // never upscale past 100% / 不放大超过 100%
}
function applyZoom() {
  if (zoomFit) zoom = fitZoom();
  canvas.setAttribute("width", cw() * zoom);
  canvas.setAttribute("height", ch() * zoom);
  const zv = $("#zVal"); if (zv) zv.value = Math.round(zoom * 100);
  const zf = $("#zFit"); if (zf) zf.classList.toggle("active", zoomFit);
}
function setZoom(z) { zoomFit = false; zoom = clamp(z, 0.1, 4); applyZoom(); savePrefs(); }

$("#zOut").onclick = () => setZoom(Math.round((zoom - 0.1) * 10) / 10);
$("#zIn").onclick = () => setZoom(Math.round((zoom + 0.1) * 10) / 10);
$("#zFit").onclick = () => { zoomFit = true; applyZoom(); savePrefs(); };
$("#zVal").onchange = (e) => { const v = parseInt(e.target.value); if (v) setZoom(v / 100); };
window.addEventListener("resize", () => { if (zoomFit) applyZoom(); });

