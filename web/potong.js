// Hitungan bingkai potong. Bingkai = { r: rasio, x, y, w, h }, letak dan ukurannya 0..1 dari foto. null = foto penuh.
// Fotonya sendiri tidak pernah dipotong: bingkainya cuma dipakai waktu menampilkan dan menyimpan, jadi selalu bisa dibalikin.
const Potong = (() => {
  const RASIO = ['1:1', '4:5', '3:4', '2:3', '9:16', '4:3', '3:2', '16:9'], BEBAS = 'bebas';
  const lebar = r => { const [a, b] = r.split(':').map(Number); return b ? a / b : 0; }; // lebar dibagi tinggi, 0 = bebas
  const jepit = (v, lo, hi) => Math.min(Math.max(v, lo), Math.max(lo, hi));
  // Bingkai terbesar yang muat, sedekat mungkin ke yang dituju
  function muat(r, { w: W, h: H }, tuju, k = lebar(r)) {
    const w = Math.min(1, H * k / W), h = Math.min(1, W / k / H);
    return { r, x: jepit(tuju.x - w / 2, 0, 1 - w), y: jepit(tuju.y(h) - h / 2, 0, 1 - h), w, h };
  }
  // Digeser: hx dan hy = sisi yang dipegang (-1, 0, 1), dua-duanya 0 = seluruh bingkainya. dx, dy, dan min dalam piksel foto
  function geser(f, hx, hy, dx, dy, { w: W, h: H }, min) {
    let L = f.x * W, T = f.y * H, w = f.w * W, h = f.h * H; const R = L + w, B = T + h, k = lebar(f.r);
    if (!hx && !hy) { L = jepit(L + dx, 0, W - w); T = jepit(T + dy, 0, H - h); }
    else if (!k) {
      const mw = Math.min(min, w), mh = Math.min(min, h);
      if (hx) { const e = hx < 0 ? jepit(L + dx, 0, R - mw) : jepit(R + dx, L + mw, W); w = hx < 0 ? R - e : e - L; if (hx < 0) L = e; }
      if (hy) { const e = hy < 0 ? jepit(T + dy, 0, B - mh) : jepit(B + dy, T + mh, H); h = hy < 0 ? B - e : e - T; if (hy < 0) T = e; }
    } else {
      // Rasionya dikunci. Sudut di seberangnya diam. Kalau yang dipegang sisinya, tengahnya yang diam
      const cx = L + w / 2, cy = T + h / 2, luas = (s, a, b, c, n) => s > 0 ? n - a : s < 0 ? b : 2 * Math.min(c, n - c);
      const mau = hx && hy ? (w + hx * dx + (h + hy * dy) * k) / 2 : hx ? w + hx * dx : (h + hy * dy) * k;
      const paling = Math.min(luas(hx, L, R, cx, W), luas(hy, T, B, cy, H) * k), kecil = Math.min(min * Math.max(1, k), w);
      w = jepit(mau, kecil, paling); h = w / k;
      L = hx > 0 ? L : hx < 0 ? R - w : cx - w / 2; T = hy > 0 ? T : hy < 0 ? B - h : cy - h / 2;
    }
    return { r: f.r, x: L / W, y: T / H, w: w / W, h: h / H };
  }
  // Kotaknya dalam piksel utuh, tidak pernah lewat dari pinggir foto. Rasio yang dikunci dihitung dari lebarnya, jadi 1:1 benar-benar sama sisi
  function piksel(f, W, H) {
    if (!f) return { x: 0, y: 0, w: W, h: H };
    const k = lebar(f.r); let w = jepit(Math.round(f.w * W), 1, W), h = jepit(Math.round(k ? w / k : f.h * H), 1, H);
    if (k && h === H) w = jepit(Math.round(h * k), 1, W);
    return { x: jepit(Math.round(f.x * W), 0, W - w), y: jepit(Math.round(f.y * H), 0, H - h), w, h };
  }
  const penuh = f => !f || f.w > 0.9995 && f.h > 0.9995;
  // Letak wajah dilihat dari potongannya. Yang di luar tetap ikut: badannya bisa masih kelihatan, dan terangnya mengikuti wajahnya
  const wajah = (f, list) => list.map(m => ({ ...m, x: (m.x - f.x) / f.w, y: (m.y - f.y) / f.h, rx: m.rx / f.w, ry: m.ry / f.h }));
  const cahaya = (f, l) => l.face?.list ? { ...l, face: { ...l.face, list: wajah(f, l.face.list).filter(m => Math.abs(m.x - 0.5) < 0.5 && Math.abs(m.y - 0.5) < 0.5) } } : l; // di sini cuma yang kelihatan
  return { RASIO, BEBAS, lebar, muat, geser, piksel, penuh, wajah, cahaya };
})();
