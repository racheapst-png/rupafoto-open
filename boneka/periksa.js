// Pemeriksa: sesudah bendanya dipasang, hasilnya diukur dulu, dibetulkan sendiri, baru ditampilkan. Yang masih kurang dikatakan apa adanya.
const Periksa = (() => {
  // Topi, diukur di garis kepalanya: titik nol di alis, u ke samping, v ke ubun-ubun, satuannya selebar kepala.
  // f: { alis, putar, D, orang(X, Y), topi(X, Y), mata: [[X, Y], ..], terbuka: atasnya bolong (mahkota) }
  function topi({ alis, putar, D, orang, topi, mata, terbuka }) {
    const c = Math.cos(putar), s = Math.sin(putar), di = (u, v) => [alis[0] + (u * c + v * s) * D, alis[1] + (u * s - v * c) * D], T = (u, v) => topi(...di(u, v)), O = (u, v) => orang(...di(u, v)), atas = 1.9, z = .05;
    // Pinggir kepalanya tepat di atas alis
    const tepi = (ada, v, a) => { const o = [0, 0]; for (const [i, k] of [[0, -1], [1, 1]]) { let u = 0; while (u < a && ada(k * (u + .02), v)) u += .02; o[i] = k * u; } return o; }, [l, r] = [.1, .2, .3].map(v => tepi(O, v, .8)).reduce((a, b) => [Math.min(a[0], b[0]), Math.max(a[1], b[1])]);
    let kepala = 0, nongol = 0, celah = 0, kolom = 0, dahi = 0;
    for (let u = l + z / 2; u < r; u += z) {
      let bawah = null; for (let v = atas; v > -.6; v -= z) if (T(u, v)) bawah = v; else if (bawah != null && v < .1) break; // pinggiran bawah topinya di kolom ini
      kolom++; if (bawah == null) { celah += .5; } else { let v = bawah - z, jauh = 0; while (v > -.5 && !O(u, v) && !T(u, v)) { v -= z; jauh += z; } celah += Math.min(.5, jauh); if (Math.abs(u - (l + r) / 2) < (r - l) * .2) dahi = Math.max(dahi, bawah); }
      // Rambut atau kepala yang masih kelihatan di atas topinya
      let tutup = false; for (let v = atas; v > .12; v -= z) { if (T(u, v)) tutup = true; else if (O(u, v)) { kepala++; if (!tutup) nongol++; } else if (tutup && !terbuka && v < .75) celah += z * .5; }
      if (tutup) for (let v = .12; v < atas; v += z) if (T(u, v)) kepala++;
    }
    let ketutup = 0; for (const [X, Y] of mata) for (const [a, b] of [[0, 0], [.07, 0], [-.07, 0], [0, .05], [0, -.05]]) if (topi(X + a * D, Y + b * D)) ketutup++;
    // Lingkarnya: selebar kepala dan di tengahnya
    const v = terbuka ? .28 : .42, [L, R] = tepi(T, v, 1.6), [a, b] = tepi(O, v, .8), lebar = (R - L) / Math.max(.5, b - a || r - l), miring = Math.abs((L + R) - ((b - a ? a + b : l + r))) / 2, longgar = terbuka ? Math.abs(lebar - 1.05) : Math.max(0, lebar - 1.45) + (R - L > .2 ? Math.max(0, .98 - lebar) : 0);
    const h = { nongol: terbuka ? 0 : nongol / (kepala || 1), celah: celah / (kolom || 1), mata: ketutup / (mata.length * 5 || 1), longgar, miring: terbuka ? miring : 0, dahi: Math.max(0, dahi - (terbuka ? .42 : .5)) };
    return { ...h, nilai: h.nongol * 2.2 + h.celah * 3 + h.mata * 4 + longgar * .8 + h.miring * 2 + h.dahi * 1.2 };
  }
  // Geser dan besarkan sedikit demi sedikit ke arah yang nilainya turun. ukur({ u, v, f }) = nilai; makin jauh dari pasangan awalnya makin mahal, supaya tidak ngelantur
  function pas(ukur) {
    let p = { u: 0, v: 0, f: 1 }; const harga = p => ukur(p) + (Math.abs(p.u) + Math.abs(p.v)) * .25 + Math.abs(p.f - 1) * .3; let baik = harga(p); const mulai = baik;
    for (const h of [.08, .04, .02]) for (let i = 0; i < 6; i++) { let maju = false; for (const [k, d] of [['f', h], ['f', -h], ['v', -h], ['v', h], ['u', h], ['u', -h]]) { const q = { ...p, [k]: p[k] + d }; if (Math.abs(q.u) > .35 || Math.abs(q.v) > .35 || q.f < .8 || q.f > 1.35) continue; const n = harga(q); if (n < baik - 1e-4) { baik = n; p = q; maju = true; } } if (!maju) break; }
    return { ...p, dari: mulai, ke: baik };
  }
  // Yang masih kurang, dalam bahasa orang
  const kata = h => h.mata > .15 ? 'matanya masih ketutup sedikit' : h.celah > .06 ? 'lingkarnya masih ada celah' : h.nongol > .08 ? 'rambutnya masih nongol sedikit' : h.longgar > .3 ? 'masih agak longgar' : '';
  return { topi, pas, kata };
})();
