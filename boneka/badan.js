// Letak badan orangnya: bahu, siku, pergelangan, jari, pinggul. Dari model kecil (MediaPipe Pose, Apache 2.0) yang jalan di perangkatnya sendiri, baru dipanggil waktu ada benda yang dipegang.
const Badan = (() => {
  const N = 256, yakin = v => 1 / (1 + Math.exp(-v));
  // Kotak persegi (piksel foto) jadi letak 33 titik: [x, y (0..1 dari foto), kelihatan]
  const baca = (v, [X, Y, L], W, H) => Array.from({ length: 35 }, (_, i) => [(X + v[i * 5] / N * L) / W, (Y + v[i * 5 + 1] / N * L) / H, Math.min(yakin(v[i * 5 + 3]), yakin(v[i * 5 + 4]))]);
  // Dilihat dua kali: jauh, lalu pas di badannya. lihat(kotak) = keluaran modelnya untuk kotak itu
  async function cari(s, W, H, lihat) {
    if (!s || s.semu) return null; const w = s.wajah, m = s.meter ? s.meter * H : (s.h - s.a) * H / 1.7;
    let L = w ? m * 2.15 : Math.max((s.h - s.a) * H, (s.r - s.l) * W) * 1.2, x = (w ? w.x : (s.l + s.r) / 2) * W, y = w ? w.y * H + m * .8 : (s.a + s.h) / 2 * H, t = null;
    for (let i = 0; i < 2; i++) {
      const kotak = [x - L / 2, y - L / 2, L], [v, p] = await lihat(kotak, N); if (p[0] < .5) break; const k = baca(v, kotak, W, H);
      if (w && (Math.abs(k[0][0] - w.x) > w.rx * 1.3 || Math.abs(k[0][1] - w.y) > w.ry * 1.3)) break; // badannya orang lain
      t = k; const [a, b] = [t[33], t[34]].map(q => [q[0] * W, q[1] * H]); x = a[0]; y = a[1]; L = Math.min(L * 1.25, Math.max(L * .6, Math.hypot(b[0] - a[0], b[1] - a[1]) * 2.5));
    }
    return t && susun(t, s, W, H);
  }
  function susun(t, s, W, H) {
    const P = i => [t[i][0] * W, t[i][1] * H], tengah = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], jarak = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), bahu = [P(11), P(12)], pinggul = [P(23), P(24)], tinggi = jarak(tengah(...bahu), tengah(...pinggul));
    // Telapaknya sekitar sepersepuluh tinggi orang: tengahnya di antara pergelangan dan pangkal jari, arahnya dari pergelangan ke jari
    const tangan = [0, 1].map(i => { const [siku, per, k, u, j] = [13, 15, 17, 19, 21].map(n => P(n + i)), ujung = tengah(k, u), arah = Math.atan2(ujung[1] - per[1], ujung[0] - per[0]), x = per[0] + (ujung[0] - per[0]) * .75, y = per[1] + (ujung[1] - per[1]) * .75;
      return { x: x / W, y: y / H, per: [per[0] / W, per[1] / H], siku: [siku[0] / W, siku[1] / H], jempol: [j[0] / W, j[1] / H], arah, r: Math.max(jarak(per, ujung) * .85, (s.meter ? s.meter * H : tinggi * 2) * .05) / H, lihat: Math.min(t[15 + i][2], t[19 + i][2]), kiri: per[0] < tengah(...bahu)[0] }; });
    return { titik: t, bahu, pinggul, tangan, tinggi, depan: bahu[0][0] > bahu[1][0] /* bahu kirinya di kanan foto = menghadap kamera */ };
  }
  return { cari };
})();
