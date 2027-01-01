// Menghapus benda yang dilingkari, di perangkat ini: fotonya tidak dikirim. Bendanya dipilih Pilih benda, garis di sekitarnya diteruskan lalu ditambal
// dari foto itu sendiri (rust/hapus), dan dinilai. Yang tidak yakin dikembalikan null, supaya dikerjakan cara lain.
function HapusLokal(A) { // dari app.js: A.o = peta orang, A.f = Pilih benda, A.u = foto yang sedang dipakai
  const SISI = 700, YAKIN = 30; // di bawah ini empat cara menambalnya sepakat; diukur di 60 lubang buatan, jangan dilonggarkan tanpa mengukur lagi
  const PEKERJA = `onmessage=async({data:[m,w,h,rgb,lubang,orang]})=>{try{const x=(await WebAssembly.instantiate(m)).instance.exports,taruh=u=>{const p=x.ambil(u.length);new Uint8Array(x.memory.buffer).set(u,p);return p},r=taruh(new Uint8Array(rgb.buffer)),l=taruh(lubang),o=taruh(orang),n=x.kerjakan(r,l,o,w,h),q=new Float32Array(x.memory.buffer,r,w*h*3).slice();postMessage([n,q],[q.buffer])}catch(e){postMessage([-1,String(e)])}}`;
  let mesin;
  async function hitung(w, h, rgb, lubang, orang) {
    const m = await (mesin ??= A.berkas('hapus1.wasm', 'Penghapusnya').catch(e => { mesin = null; throw e; })), url = URL.createObjectURL(new Blob([PEKERJA], { type: 'text/javascript' })), k = new Worker(url);
    try { return await new Promise((ok, no) => { k.onmessage = e => e.data[0] < 0 ? no(new Error(e.data[1])) : ok(e.data); k.onerror = e => no(new Error(e.message || 'jalur belakang gagal')); k.postMessage([m, w, h, rgb, lubang, orang]); }); } finally { k.terminate(); URL.revokeObjectURL(url); }
  }
  const piksel = c => c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height);
  // Topeng kecil (0..1) digambar ke kotak mana saja, jadi alfa
  function lukis(m, w, h) { const c = A.kanvas(w, h), x = c.getContext('2d'), d = x.createImageData(w, h); m.forEach((v, i) => { d.data[i * 4 + 3] = v > 0.5 ? 255 : 0; }); x.putImageData(d, 0, 0); return c; }
  // Peta orang dicari sesudah bendanya ditutup: kalau tidak, benda yang menonjol (lukisan) ikut dikira orang
  async function orangnya(bmp, topeng, w, h) {
    const c = A.kanvas(w, h), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(bmp, 0, 0, w, h);
    const t = A.kanvas(w, h), y = t.getContext('2d', { willReadFrequently: true }); y.drawImage(topeng, -2, -2, w + 4, h + 4);
    const d = piksel(c), a = piksel(t).data, px = d.data, tutup = []; for (let i = 0; i < w * h; i++) if (a[i * 4 + 3] > 12) { tutup.push(i); px.fill(128, i * 4, i * 4 + 3); }
    for (let n = 0; n < 150; n++) for (const i of tutup) { const u = i % w, v = i / w | 0, l = (u ? i - 1 : i) * 4, r = (u < w - 1 ? i + 1 : i) * 4, a = (v ? i - w : i) * 4, b = (v < h - 1 ? i + w : i) * 4; for (let k = 0; k < 3; k++) px[i * 4 + k] = (px[l + k] + px[r + k] + px[a + k] + px[b + k]) / 4; }
    x.putImageData(d, 0, 0);
    try { return await A.o(c, w, h); } finally { A.lepasKanvas(c); A.lepasKanvas(t); }
  }
  // Dilebarkan r piksel, lalu yang terkurung di dalamnya (tengah huruf atau cincin) ikut jadi lubang: kalau disisakan, tambalannya menyalin di sekitar remah bendanya
  function lebarkan(m, w, h, r) {
    for (const [n, banyak, langkah, lewat] of [[w, h, 1, w], [h, w, w, 1]]) { const asal = m.slice(); for (let b = 0; b < banyak; b++) for (let i = 0, sisa = -1; i < n * 2; i++) { const j = i < n ? i : 2 * n - 1 - i, o = b * lewat + j * langkah; sisa = i === n ? -1 : sisa; if (asal[o]) sisa = r; else sisa--; if (sisa >= 0) m[o] = 1; } }
    const luar = new Uint8Array(w * h), antre = []; const coba = i => { if (!m[i] && !luar[i]) { luar[i] = 1; antre.push(i); } };
    for (let i = 0; i < w; i++) { coba(i); coba((h - 1) * w + i); } for (let i = 0; i < h; i++) { coba(i * w); coba(i * w + w - 1); }
    while (antre.length) { const i = antre.pop(), u = i % w; if (u) coba(i - 1); if (u < w - 1) coba(i + 1); if (i >= w) coba(i - w); if (i < w * h - w) coba(i + w); }
    return m.map((v, i) => luar[i] ? 0 : 1);
  }
  // tanda = { garis } 0..1 dari fotonya. Kembali { blob } atau null
  return async function (p, blob, tanda, kabar) {
    kabar('Mencari bendanya');
    const titik = tanda.garis.flat(); if (!p.area || !titik.length) return null;
    const { w: mw, h: mh } = p.area, m = await A.f(A.u(p).src, p.area, titik.map(([u, v]) => ({ x: u * mw, y: v * mh })), new Float32Array(mw * mh)); if (!m) return null; let x0 = mw, y0 = mh, x1 = 0, y1 = 0, luas = 0;
    m.forEach((v, i) => { if (v > 0.5) { const u = i % mw, t = i / mw | 0; luas++; x0 = Math.min(x0, u); x1 = Math.max(x1, u + 1); y0 = Math.min(y0, t); y1 = Math.max(y1, t + 1); } });
    if (!luas || luas > mw * mh * 0.2) return null;
    const bmp = await createImageBitmap(blob), W = bmp.width, H = bmp.height, topeng = lukis(m, mw, mh), buang = [topeng];
    try {
      const kx = W / mw, ky = H / mh, t = tanda.garis.flat(), U = t.map(a => a[0] * W), V = t.map(a => a[1] * H), px0 = Math.max(0, Math.min(x0 * kx, ...U)), px1 = Math.min(W, Math.max(x1 * kx, ...U)), py0 = Math.max(0, Math.min(y0 * ky, ...V)), py1 = Math.min(H, Math.max(y1 * ky, ...V));
      const lebar = Math.max(px1 - px0, py1 - py0) * 0.8, X0 = Math.max(0, px0 - lebar) | 0, Y0 = Math.max(0, py0 - lebar) | 0, pw = Math.min(W, px1 + lebar | 0) - X0, ph = Math.min(H, py1 + lebar | 0) - Y0;
      // Muka orang tidak pernah ditambal di sini
      for (const f of (await A.wajah(bmp)).filter(f => f[5] > 0.72)) if (m[Math.min(mh - 1, (f[1] + f[3] / 2) * mh | 0) * mw + Math.min(mw - 1, (f[0] + f[2] / 2) * mw | 0)] > 0.5) return null;
      const k = Math.min(1, SISI / Math.max(pw, ph)), w = Math.max(16, pw * k | 0), h = Math.max(16, ph * k | 0), c = A.kanvas(w, h), z = A.kanvas(w, h); buang.push(c, z);
      const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(bmp, X0, Y0, pw, ph, 0, 0, w, h);
      const y = z.getContext('2d', { willReadFrequently: true }); y.drawImage(topeng, X0 / kx, Y0 / ky, pw / kx, ph / ky, 0, 0, w, h);
      const d = piksel(x.canvas).data, a = piksel(z).data, rgb = new Float32Array(w * h * 3), benda = new Uint8Array(w * h);
      for (let i = 0; i < w * h; i++) { for (let j = 0; j < 3; j++) rgb[i * 3 + j] = d[i * 4 + j] / 255; benda[i] = a[i * 4 + 3] > 80 ? 1 : 0; }
      const lubang = lebarkan(benda, w, h, Math.max(2, Math.sqrt(luas * kx * ky) * k * 0.06 | 0)); // pinggiran bendanya ikut terbuang
      const semua = await orangnya(bmp, topeng, mw, mh), orang = new Uint8Array(w * h);
      if (semua) for (let i = 0; i < w * h; i++) orang[i] = semua[Math.min(mh - 1, (Y0 + (i / w | 0) / k) / ky | 0) * mw + Math.min(mw - 1, (X0 + i % w / k) / kx | 0)] > 0.5 ? 1 : 0;
      kabar('Menambal bekasnya di HP');
      const [nilai, q] = await hitung(w, h, rgb, lubang, orang); if (!(nilai < YAKIN)) return null;
      // Cuma lubangnya yang ditempel ke foto aslinya, pinggirnya lembut
      const tambal = x.createImageData(w, h); for (let i = 0; i < w * h; i++) { for (let j = 0; j < 3; j++) tambal.data[i * 4 + j] = q[i * 3 + j] * 255 + 0.5; tambal.data[i * 4 + 3] = lubang[i] * 255; } x.putImageData(tambal, 0, 0);
      const besar = A.kanvas(W, H), g = besar.getContext('2d'); buang.push(besar); g.drawImage(bmp, 0, 0); g.imageSmoothingQuality = 'high'; g.drawImage(c, X0, Y0, pw, ph);
      return { blob: await new Promise((ok, no) => besar.toBlob(b => b ? ok(b) : no(new Error('Memori perangkat tidak cukup untuk foto ini')), 'image/jpeg', 0.97)) };
    } finally { bmp.close(); buang.forEach(A.lepasKanvas); }
  };
}
