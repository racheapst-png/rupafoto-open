// Tombol Cek update, cuma ada di aplikasi. Internet baru dipakai waktu tombolnya dipencet (aplikasi/src/baru.rs)
(() => {
  const panggil = (...a) => window.__TAURI__.core.invoke(...a), pendek = v => 'v' + v.replace(/\.0$/, '');
  document.head.append(Object.assign(document.createElement('style'), { textContent: `#baru{position:relative;overflow:hidden;background:none;box-shadow:inset 0 0 0 1px var(--line);padding:0 12px;margin-right:4px;gap:8px;white-space:nowrap}#baru:hover{background:var(--raise)}#baru svg{width:20px;height:20px}#baru .titik{display:none}#baru.ada{box-shadow:inset 0 0 0 1px #ff8a3d;font-weight:600}
#baru.ada .titik{display:block;position:absolute;top:8px;left:26px;width:8px;height:8px;border-radius:50%;background:#ff8a3d}#baru .isi{position:absolute;inset:0;background:#ff8a3d33;transform-origin:left;transform:scaleX(0);transition:transform .2s;pointer-events:none}#baru[aria-busy] svg{animation:putar 1s linear infinite}@keyframes putar{to{rotate:360deg}}@media(prefers-reduced-motion:reduce){#baru[aria-busy] svg{animation:none}}
.mixing #baru,#baru:has(~#tools:not([hidden])){display:none}@media(max-width:600px){#baru .tulisan{display:none}#baru{width:44px;padding:0;box-shadow:none}#baru.ada .titik{left:26px}}` }));
  const b = Object.assign(document.createElement('button'), { id: 'baru', title: 'Cek update' }); b.innerHTML = '<i class="isi"></i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.5-4.6M4 13a8 8 0 0 0 14.5 4.6M5 3v4h4M19 21v-4h-4"/></svg><i class="titik"></i><span class="tulisan">Cek update</span>'; b.setAttribute('aria-label', 'Cek update');
  const label = b.querySelector('.tulisan'), isi = b.querySelector('.isi'), maju = t => { isi.style.transform = `scaleX(${t})`; }; let versi = null, sibuk = false, balik = 0;
  b.setAttribute('aria-live', 'polite');
  const tulis = (t, lama) => { clearTimeout(balik); label.textContent = t; b.setAttribute('aria-label', t); b.title = b.dataset.sebab || t; if (lama) balik = setTimeout(() => { delete b.dataset.sebab; tulis(versi ? `Update ke ${pendek(versi)}` : 'Cek update'); }, lama); };
  b.onclick = async () => {
    if (sibuk) return; sibuk = true; b.setAttribute('aria-busy', true);
    try {
      if (!versi) {
        tulis('Mengecek'); versi = await panggil('cek_versi'); b.classList.toggle('ada', !!versi);
        if (versi) tulis(`Update ke ${pendek(versi)}`); else tulis('Sudah terbaru', 4000);
      } else {
        tulis('Mengunduh'); const kanal = new window.__TAURI__.core.Channel(); kanal.onmessage = t => { maju(t); tulis(t < 1 ? `Mengunduh ${Math.floor(t * 100)}%` : 'Memasang'); };
        await panggil('perbarui', { kanal }); tulis(`Update ke ${pendek(versi)}`);
      }
    } catch (e) { b.dataset.sebab = String(e); maju(0); tulis('Gagal, coba lagi', 5000); console.warn(e); }
    sibuk = false; b.removeAttribute('aria-busy');
  };
  document.getElementById('tur').before(b);
})();
