// Suasana foto contoh: bukan warnanya, tapi apa yang ada di udaranya. Debu atau kabut yang kena cahaya, matahari, glow, pinggir yang gelap,
// dan apakah seluruh fotonya satu nada warna. Dibaca dari contohnya, lalu ditakar ulang untuk tiap foto: beberapa kekuatan dicoba, hasilnya dilihat, dipilih yang paling mirip suasananya.
const Suasana = (() => {
  const mean = (v, w) => { let t = 0, q = 1e-6; for (let i = 0; i < v.length; i++) { t += v[i] * w[i]; q += w[i]; } return t / q; };

  // Asap, debu, dan kabut: halus di detail kecilnya, tapi bergumpal di ukuran besarnya, tidak pekat warnanya, dan gelapnya terangkat. Langit biru tidak dihitung. o = { w, h, L, a, b }
  function smoke({ w, h, L, a, b }) {
    const u = w / 224, box = (v, r) => Spots.box(v, w, h, Math.max(1, Math.round(r * u))), m1 = Spots.box(L, w, h, 1), fine = box(L.map((v, i) => (v - m1[i]) ** 2), 3), soft = box(L, 2), wide = box(soft, 12), sq = box(soft.map(v => v * v), 12);
    return L.map((v, i) => (1 - smooth(0.008, 0.02, Math.sqrt(Math.max(0, fine[i])))) * smooth(0.012, 0.035, Math.sqrt(Math.max(0, sq[i] - wide[i] ** 2))) * (1 - smooth(0.01, 0.03, -b[i])) * (1 - smooth(0.07, 0.1, hypot(a[i], b[i]))) * smooth(0.2, 0.32, v));
  }
  // Seberapa searah warnanya: 1 = satu nada, abu-abu dihitung satu nada juga
  const oneTone = (a, b, w) => (hypot(mean(a, w), mean(b, w)) + 0.006) / (mean(a.map((v, i) => hypot(v, b[i])), w) + 0.006);

  // Seberapa beragam warnanya
  const spread = (a, b, w) => { const x = mean(a, w), y = mean(b, w); return mean(a.map((v, i) => hypot(v - x, b[i] - y)), w); };

  // src = foto contoh, area = hasil Spots.read untuk contoh itu.
  // Hasilnya kekuatan paling penuh tiap efek (0..100), nada = seberapa satu warna (0..1), lit dan shade = warna debu yang kena cahaya dan yang teduh (oklab)
  function read(src, area) {
    const c = Engine.fit(src, 224), o = Cek.lab(c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data, c.width, c.height), { w, h, L, a, b } = o;
    const all = L.map(() => 1), zone = id => { const m = area.list.find(x => x.id === id)?.mask; return L.map((_, i) => m ? m[Math.floor(((i / w | 0) + 0.5) / h * area.h) * area.w + Math.floor((i % w + 0.5) / w * area.w)] / 255 : 0); };
    const s = smoke(o), sky = zone('langit'), amount = Cek.mean(s), chroma = Cek.chroma(o), one = oneTone(a, b, all), hue = Math.atan2(mean(b, all), mean(a, all));
    // Awan di langit bukan kabut. Kabut dan debu turun sampai menutup tanahnya, atau membuat seluruh fotonya satu nada. Latar yang kabur karena lensa warnanya campur-campur, dan orangnya memenuhi foto
    const open = Cek.mean(sky) + Cek.mean(zone('tanaman')) + Cek.mean(zone('tanah')) + Cek.mean(zone('air')), land = Cek.mean(s.map((v, i) => v * (1 - sky[i]))), warm = smooth(0.35, 0.6, hue) * (1 - smooth(1.5, 1.7, hue));
    const same = smooth(0.968, 0.992, one) * (1 - smooth(0.065, 0.095, chroma)) * smooth(0.012, 0.025, chroma), dust = smooth(0.22, 0.52, amount) * (1 - smooth(0.016, 0.026, spread(a, b, s))) * (1 - smooth(0.1, 0.2, Cek.mean(zone('subjek')))) * smooth(0.03, 0.12, open) * Math.max(same * warm, smooth(0.05, 0.2, land));
    // Hutan yang serba hijau bukan satu nada, itu memang isinya
    const nada = same * Math.max(warm, dust * 0.4);
    const [lo, hi] = Cek.at(L.filter((_, i) => s[i] > 0.5 || i < 9), 0.25, 0.88), pick = f => { const k = s.map((v, i) => v * f(L[i])); return [mean(L, k), mean(a, k), mean(b, k)]; };
    // Debu bergumpal dan punya sisi teduh, kabut rata
    const m = Spots.box(L, w, h, 2), wide = Spots.box(L, w, h, Math.round(w / 28)), puff = smooth(0.012, 0.024, mean(m.map((v, i) => Math.abs(v - wide[i])), s)), lit = pick(l => smooth(hi - 0.08, hi, l)), shade = pick(l => 1 - smooth(lo, lo + 0.08, l));
    // Pinggir gelap: keempat sudutnya, bukan salah satu
    const part = (x0, y0, x1, y1) => mean(L, L.map((_, i) => { const x = i % w / w, y = (i / w | 0) / h; return x >= x0 && x < x1 && y >= y0 && y < y1 ? 1 : 0; }));
    const rim = part(0.3, 0.3, 0.7, 0.7) - Math.max(part(0, 0, 0.16, 0.16), part(0.84, 0, 1, 0.16), part(0, 0.84, 0.16, 1), part(0.84, 0.84, 1, 1));
    // Cahaya yang meluber: di sekitar bagian paling terang, terangnya turun pelan, bukan putus. Meluber ke samping saja = garis cahaya, merah di pinggirnya = film
    const core = L.map(v => v > 0.93 ? 1 : 0), size = Cek.mean(core); let glow = 0, style = 'bloom';
    if (size > 0.0005 && size < 0.05) {
      const ring = (rx, ry = rx) => { const g = core.slice(); for (let i = 0; i < g.length; i++) if (core[i]) for (const [x, y] of [[-rx, 0], [rx, 0], [0, -ry], [0, ry]]) { const u = i % w + x, v = (i / w | 0) + y; if (u >= 0 && u < w && v >= 0 && v < h) g[v * w + u] = 1; } return g.map((v, i) => v && !core[i] ? 1 : 0); };
      const near = ring(3), far = ring(14), l0 = mean(L, core), l1 = mean(L, near), l2 = mean(L, far);
      glow = smooth(0.35, 0.7, (l1 - l2) / Math.max(0.05, l0 - l2)) * smooth(0.1, 0.3, l0 - l2);
      if (mean(L, ring(14, 0)) - mean(L, ring(0, 14)) > 0.12) style = 'streak'; else if (mean(a, near) - mean(a, far) > 0.025 && mean(a, near) > 0.03) style = 'analog';
    }
    // Matahari: ada sumber cahaya yang kelihatan, dan sekelilingnya makin jauh makin gelap
    const sun = Sinar.find(area), ringed = (r0, r1) => mean(L, L.map((_, i) => { const d = hypot((i % w / w - sun.x) * w, ((i / w | 0) / h - sun.y) * h) / Math.max(w, h); return d >= r0 && d < r1 ? 1 : 0; })), ray = smooth(0.5, 0.75, sun.sure) * smooth(0.6, 0.8, ringed(0, 0.08)) * smooth(0.12, 0.3, ringed(0, 0.08) - ringed(0.25, 0.5));
    return { kabut: Math.round(dust * 70), sinar: Math.round(ray * (1 - dust) * 45), glow: Math.round(Math.max(glow * 26, dust * 20)), glowstyle: style, vignette: Math.round(smooth(0.07, 0.24, rim) * smooth(0.2, 0.4, Cek.at(L, 0.5)) * 28), nada: +nada.toFixed(2), asap: +amount.toFixed(3), gumpal: +puff.toFixed(2), lit, shade: shade.map((v, i) => lit[i] + (v - lit[i]) * (0.2 + 0.8 * puff)) };
  }
  // Mencoba beberapa kekuatan debu di foto ini. shot(kabut) = hasil kecilnya, own = suasana contoh.
  // Yang dicari: debunya terasa seperti di contoh, tapi isi fotonya masih kelihatan. Kembali angka slidernya
  async function decide(own, shot, rest = async () => {}) {
    const body = o => { const m = Spots.box(o.L, o.w, o.h, 1); let t = 0; for (let i = 0; i < m.length; i++) t += (o.L[i] - m[i]) ** 2; return Math.sqrt(t / m.length); }, plain = shot(0), keep = body(plain), had = Cek.mean(smoke(plain)), seen = [];
    for (const k of [0.6, 0.8, 1, 1.25]) {
      await rest();
      const v = Math.round(Math.min(100, own.kabut * k)), o = shot(v), got = Cek.mean(smoke(o)), left = body(o) / keep;
      seen.push({ v, cost: own.gumpal * Math.abs(Math.min(0, got - Math.max(had, own.asap * 0.8))) + 1.4 * Math.max(0, 0.6 - left) + 0.02 * Math.abs(k - 1) });
    }
    const best = seen.reduce((a, b) => b.cost < a.cost ? b : a);
    return best.v;
  }
  return { read, decide };
})();
