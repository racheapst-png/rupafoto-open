// Cahaya matahari: dicari dulu letak sumbernya, lalu cahayanya ditarik dari sana. Yang jauh diselimuti cahaya, yang dekat tetap pekat,
// jadi fotonya punya ruang. Jauh-dekatnya dari dalam.js.
const Sinar = (() => {
  const maskOf = (area, id) => area.list.find(x => x.id === id)?.mask;

  // Kembali { x, y, sure }: letak matahari (0..1 dari kiri atas, boleh sedikit di luar foto) dan seberapa jelas petunjuknya
  function find(area, wet) {
    const { w, h, ch: [L, A, B] } = area, n = w * h;
    if (wet) { // di bawah air cahayanya selalu turun dari permukaan, yang dicari cuma kiri atau kanannya
      let x = 0, k = 1e-6; const top = Float32Array.from(L).sort()[n * 0.98 | 0];
      for (let i = 0; i < n; i++) { const t = Math.exp((L[i] - top) / 0.04) * (1 - smooth(0.25, 0.6, (i / w | 0) / h)); x += t * (i % w) / w; k += t; }
      return { x: +clamp(x / k, 0, 1).toFixed(3), y: -0.06, sure: 0.8 };
    }
    const sky = maskOf(area, 'langit'), S = new Float32Array(n), R = Math.max(w, h);
    let q = 0;
    // Tanpa langit yang luas (di hutan), sumbernya celah terang di atas
    for (let i = 0; i < n; i++) q += S[i] = sky ? sky[i] / 255 : 0;
    const open = q / n > 0.04;
    if (!open) { q = 0; for (let i = 0; i < n; i++) q += S[i] = smooth(0.78, 0.95, L[i]) * (1 - smooth(0.45, 0.7, (i / w | 0) / h)); }
    if (q / n < 0.004) return { x: 0.5, y: -0.1, sure: 0 };
    // Yang dicari paling terang dan paling hangat, dirata-ratakan di sekitarnya supaya awan kecil tidak menang
    const r = Math.max(2, Math.round(R / 26)), glow = L.map((v, i) => S[i] * (v + 0.8 * Math.max(0, B[i]) + 0.4 * Math.max(0, A[i]))), g = Spots.box(Spots.box(glow, w, h, r), w, h, r), s = Spots.box(Spots.box(S, w, h, r), w, h, r);
    const v = g.map((x, i) => s[i] > 0.12 ? x / s[i] : 0);
    let sum = 0, sw = 0, top = 0;
    for (let i = 0; i < n; i++) if (v[i] && S[i] > 0.4) { sum += v[i]; sw++; top = Math.max(top, v[i]); }
    if (!sw) return { x: 0.5, y: -0.1, sure: 0 };
    let x = 0, y = 0, k = 0, bt = 0; const far = [0, 0]; // titik beratnya, dan birunya langit di situ
    for (let i = 0; i < n; i++) if (v[i] && S[i] > 0.4) { const t = Math.exp((v[i] - top) / 0.018); x += t * (i % w); y += t * (i / w | 0); k += t; bt += t * B[i]; }
    x /= k * w; y /= k * h;
    for (let i = 0; i < n; i++) if (v[i] && S[i] > 0.4) { const t = Math.exp((v[i] - top) / 0.018); far[0] += t * Math.abs(i % w / w - x); far[1] += t * Math.abs((i / w | 0) / h - y); }
    // Terangnya mengumpul di satu sisi = petunjuk jelas. Rata selebar foto = mataharinya tidak kelihatan arahnya
    const spread = far[0] / k, lift = top - sum / sw, warm = maskOf(area, 'cahaya') ? 0.35 : 0;
    const sure = clamp(smooth(0.02, 0.1, lift) * (1 - smooth(0.13, 0.27, spread)) + warm, 0, 1) * smooth(0.5, 0.75, top);
    // Langit yang masih biru di titik paling terangnya berarti mataharinya tidak ada di foto (siang, di atas atau di belakang kamera). Terang di cakrawala bukan matahari
    const seen = smooth(-0.05, -0.025, bt / k);
    if (seen < 0.3) return { x: +x.toFixed(3), y: -0.12, sure: 0 };
    // Mengumpul di tepi: mataharinya sendiri di luar foto
    if (x < 0.14) x -= 0.1; if (x > 0.86) x += 0.1; if (y < 0.12) y -= 0.08;
    return { x: +x.toFixed(3), y: +y.toFixed(3), sure: +(sure * seen).toFixed(2) };
  }

  // Peta untuk shader, tiap titik [a, b, sinar, langit]: jauh = a * terang + b (ditempelkan ke tepi benda), sinar = seberapa kena cahayanya. langit = 1 langit, 0.2 air.
  function map(area, deep, sun, wet) {
    const { w, h, L } = area, n = w * h, far = new Float32Array(n), mask = wet ? null : maskOf(area, 'langit'), sea = maskOf(area, 'air'), body = wet ? maskOf(area, 'subjek') : null, sky = new Float32Array(n), near = Float32Array.from(deep.d).sort()[Math.floor(deep.d.length * 0.97)] || 1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const u = (x + 0.5) / w * deep.w - 0.5, v = (y + 0.5) / h * deep.h - 0.5, x0 = clamp(Math.floor(u), 0, deep.w - 2), y0 = clamp(Math.floor(v), 0, deep.h - 2), a = clamp(u - x0, 0, 1), b = clamp(v - y0, 0, 1), j = y0 * deep.w + x0, i = y * w + x;
      const d = ((deep.d[j] * (1 - a) + deep.d[j + 1] * a) * (1 - b) + (deep.d[j + deep.w] * (1 - a) + deep.d[j + deep.w + 1] * a) * b) / near;
      // Gunung berkabut kadang dikira langit. Langit sungguhan jaraknya nol
      sky[i] = (mask?.[i] ?? 0) / 255 * (1 - smooth(0.012, 0.035, d));
      far[i] = Math.max(1 / (1 + (d / 0.17) ** 2), sky[i]) * (1 - (body?.[i] ?? 0) / 255); // di air yang biru semua, subjeknya dipastikan ikut yang dekat
    }
    const [a, b] = Spots.snap(Spots.guide(L, w, h, Math.max(2, Math.round(Math.max(w, h) / 130))), far), ray = new Float32Array(n), STEP = 28;
    // Celah: tempat cahaya bisa lewat. Tiap titik melihat ke arah matahari, makin banyak celah makin kena.
    const gap = Float32Array.from(L, (l, i) => Math.max(sky[i], smooth(0.8, 0.95, l) * far[i]));
    for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) {
      let s = 0;
      for (let k = 0; k < STEP; k++) { const t = (k + 0.5) / STEP, px = Math.floor(x + (sun.x * w - x) * t), py = Math.floor(y + (sun.y * h - y) * t); s += px < 0 || py < 0 || px >= w || py >= h ? 1 : gap[py * w + px]; }
      const v = s / STEP;
      for (let j = 0; j < 2 && y + j < h; j++) for (let i = 0; i < 2 && x + i < w; i++) ray[(y + j) * w + x + i] = v;
    }
    const wide = Spots.box(sky, w, h, Math.max(2, Math.round(Math.max(w, h) / 90))); // tepi langitnya dilebarkan, supaya tidak ada sisa langit di pinggir gedung
    const r = Math.round(Math.max(w, h) / 45), soft = Spots.box(Spots.box(ray, w, h, r), w, h, r), px = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { px[i * 4] = a[i]; px[i * 4 + 1] = b[i]; px[i * 4 + 2] = soft[i]; px[i * 4 + 3] = Math.max(Math.min(1, wide[i] * 5), (sea?.[i] ?? 0) / 1275); }
    return { px, w, h, x: sun.x, y: sun.y, sure: sun.sure, side: sun.side, wet, jarak: area.jarak ?? 1 };
  }

  // Kekuatan awal untuk foto ini: makin jelas mataharinya dan makin banyak yang jauh, makin kuat
  function dose(deep, sun, wet) {
    if (wet) return 25; // airnya sudah diberi gelap-terang oleh water.js, cahayanya cukup tipis
    const near = Float32Array.from(deep.d).sort()[Math.floor(deep.d.length * 0.97)] || 1;
    let far = 0; for (const d of deep.d) if (d / near < 0.17) far++;
    return sun.sure ? Math.round((30 + 25 * sun.sure * smooth(0.1, 0.3, far / deep.d.length)) / 5) * 5 : 0;
  }
  return { find, map, dose };
})();
