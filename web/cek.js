// Memeriksa hasil edit: ada cacatnya atau tidak. Dipakai web ini sendiri dan alat uji di uji/uji.js.
const Cek = (() => {
  const mean = a => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i]; return s / a.length; }; // putaran biasa: reduce dan map membuat jutaan objek buangan
  // Nilai pada urutan ke-p (0 sampai 1), dihitung dari sepertiga pikselnya supaya cepat
  const at = (a, ...p) => { const v = Mesin.rank(a, 3, ...p); return p.length > 1 ? v : v[0]; };
  // Piksel RGBA jadi { w, h, L, a, b }
  function lab(d, w, h) {
    const { L, A, B } = Mesin.lab(d);
    return { w, h, L, a: A, b: B };
  }
  // Hitungan dari satu gambar saja cukup sekali. Foto aslinya dipakai lagi di tiap percobaan
  // area ikut jadi kunci untuk yang memakai peta bagian
  const ingat = new WeakMap(), sekali = (o, n, f, area) => { let m = ingat.get(o); if (!m) ingat.set(o, m = {}); if (!m[n] || m[n].area !== area) m[n] = { area, isi: f() }; return m[n].isi; };
  // Sesudah dinilai cuma skornya yang dipakai: pikselnya dilepas, kalau tidak bisa nyangkut puluhan MB sesudah banyak filter. o tidak boleh dibaca lagi
  const lepas = o => { const m = ingat.get(o); buang(o.L, o.a, o.b, ...m?.halus?.isi ?? [], ...m?.rata?.isi ?? []); };
  // Garis di pinggir objek: terang-gelapnya berbalik arah dari foto asli. Pengaturan warna biasa tidak pernah membalik arah.
  const halo = (o, r) => Mesin.count('garis', ...[o, r].map(p => sekali(p, 'halus', () => [Mesin.box(p.L, p.w, p.h, 1)])), o.w, o.h) / o.L.length;
  // Bercak dan cahaya di sekitar benda: warnanya berubah di tempat yang di foto asli rata
  const patch = (o, r) => Mesin.count('bercak', ...[o, r].map(p => sekali(p, 'rata', () => [p.L, p.a, p.b].map(c => Mesin.box(c, p.w, p.h, 3)))), o.w, o.h) / o.L.length;
  // Ketajaman: tenaga detail halus dibanding kontras keseluruhan
  const fine = o => { const [m] = sekali(o, 'halus', () => [Mesin.box(o.L, o.w, o.h, 1)]), all = mean(o.L); let t = 0, v = 0; for (let i = 0; i < m.length; i++) { t += (o.L[i] - m[i]) ** 2; v += (o.L[i] - all) ** 2; } return Math.sqrt(t / Math.max(1e-6, v)); };
  const chroma = o => { let t = 0; for (let i = 0; i < o.L.length; i++) t += hypot(o.a[i], o.b[i]); return t / o.L.length; };

  // Langit siang yang dipaksa jadi malam, toska pekat, atau abu-abu keruh. Batasnya dari 391 langit di foto bagus: yang sudutnya di bawah 222 derajat cuma langit yang terang dan pucat
  const naik = (x, a, b) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  function janggal(o, r) {
    if (!o || o[0] < 0.55 || o[3] < 0.03) return 0;
    const [l0, l] = [o[0], r[0]], c0 = hypot(o[1], o[2]), c = hypot(r[1], r[2]), h = (Math.atan2(r[2], r[1]) * 180 / Math.PI + 360) % 360, biru = naik(-o[2], 0.02, 0.045);
    return naik(l0, 0.55, 0.68) * Math.max((l0 - l) / 0.2, h > 150 && h < 222 ? (222 - h) / 9 * naik(c, 0.035, 0.065) * (1 - naik(l, 0.68, 0.84)) : 0, biru * (1 - naik(c, 0.4 * c0, 0.6 * c0)) * (l0 - l) / 0.12);
  }
  // Kulit yang jadi abu-abu, hijau, atau tenggelam
  function pucat(o, r, redup) {
    if (!o) return 0;
    const c0 = hypot(o[1], o[2]), c = hypot(r[1], r[2]), h = Math.atan2(r[2], r[1]) * 180 / Math.PI;
    return Math.max((o[0] - r[0]) / (0.13 + 0.12 * redup * naik(r[0], 0.2, 0.35)), 0.5 * c0 / Math.max(c, 0.005), c > 0.02 ? Math.max(12 - h, h - 88) / 12 : 0);
  }

  // A = foto asli, B = hasil, area untuk mengukur terang orangnya.
  // Kembali angka-angkanya dan bad = { tanda: seberapa parah, 1 = tepat di batas }
  // redup = seberapa jauh hasilnya memang boleh lebih gelap (filter gelap), 0 sampai 1. Batasnya dilonggarkan selama isinya masih kebaca
  function nilai(A, B, area, redup = 0) {
    const mask = id => area?.list.find(m => m.id === id)?.mask, sub = mask('subjek'), sky = mask('langit'), sun = mask('cahaya');
    // Titik peta bagian untuk tiap piksel gambar kecil
    const letak = o => sekali(area, `${o.w}x${o.h}`, () => { const at = new Int32Array(o.w * o.h); for (let y = 0, i = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) at[i++] = Math.floor((y + 0.5) / o.h * area.h) * area.w + Math.floor((x + 0.5) / o.w * area.w); return at; });
    const each = (o, f) => { const at = letak(o); for (let i = 0; i < at.length; i++) f(i, at[i]); };
    const who = o => {
      if (!sub) return null;
      let s = 0, l = 0;
      const at = letak(o); for (let i = 0; i < at.length; i++) { const k = sub[at[i]]; s += k; l += k * o.L[i]; }
      return s / 255 / o.L.length > 0.02 ? l / s : null;
    };
    // Silau: putih menyilaukan di luar langit, dan kulit yang gosong jadi kuning terang
    const glare = o => {
      let land = 0, white = 0, skin = 0, burnt = 0;
      if (area) each(o, (i, k) => {
        if (Math.max(sky?.[k] ?? 0, sun?.[k] ?? 0) < 100) { land++; if (o.L[i] > 0.955) white++; }
        if (!((sub?.[k] ?? 0) > 150)) return;
        const c = hypot(o.a[i], o.b[i]), t = Math.atan2(o.b[i], o.a[i]);
        if (t > 0.39 && t < 1.85 && c > 0.021 && c < 0.145) { skin++; if (o.L[i] > 0.76 && t > 1.2 && c > 0.07) burnt++; }
      });
      return [white / Math.max(land, 0.15 * o.L.length), skin > 0.01 * o.L.length ? burnt / skin : 0];
    };
    // Langit siang dan kulit yang dipaksa: [terang, a, b] rata-ratanya. Kulit dicari di foto aslinya, lalu titik yang sama dilihat lagi di hasilnya
    const titik = area ? sekali(A, 'titik', () => {
      const langit = [], kulit = [];
      each(A, (i, k) => {
        if (sky?.[k] > 200) langit.push(i);
        if (!(sub?.[k] > 150)) return;
        const c = hypot(A.a[i], A.b[i]), t = Math.atan2(A.b[i], A.a[i]);
        if (t > 0.35 && t < 1.3 && c > 0.03 && c < 0.15 && A.L[i] > 0.35) kulit.push(i);
      });
      return { langit, kulit };
    }, area) : { langit: [], kulit: [] };
    const rata = (o, at) => { if (at.length <= 0.008 * A.L.length) return null; let l = 0, a = 0, b = 0; for (const i of at) { l += o.L[i]; a += o.a[i]; b += o.b[i]; } const q = at.length; return [l / q, a / q, b / q, q / A.L.length]; };
    const part = ({ L }, atas, bawah) => { let n = 0; for (let i = 0; i < L.length; i++) if (L[i] > atas || L[i] < bawah) n++; return n / L.length; }, satu = o => ({ silau: glare(o), hangus: part(o, 0.985, -9), hitam: part(o, 9, 0.12), terang: at(o.L, 0.5), tajam: fine(o), orang: who(o), jenuh: chroma(o) });
    const asli = sekali(A, 'satu', () => satu(A), area), jadi = satu(B), [white0, burnt0] = asli.silau, [white, burnt] = jadi.silau;
    const n = {
      garis: halo(A, B), bercak: patch(A, B), hangus: jadi.hangus - asli.hangus, hitam: jadi.hitam - asli.hitam, terang: jadi.terang, terangAsli: asli.terang, tajam: jadi.tajam / asli.tajam,
      orang: jadi.orang, orangAsli: asli.orang, putih: white, putihAsli: white0, gosong: burnt, gosongAsli: burnt0, jenuh: jadi.jenuh, jenuhAsli: asli.jenuh };
    n.langit = janggal(rata(A, titik.langit), rata(B, titik.langit)); n.kulit = pucat(rata(A, titik.kulit), rata(B, titik.kulit), redup);
    const sah = l => redup * Math.min(1, Math.max(0, (l - 0.2) / 0.1)), bad = {}, put = (k, v) => { if (v > 1) bad[k] = Math.max(bad[k] ?? 0, v); };
    put('GARIS', n.garis / 0.012);
    put('BERCAK', n.bercak / 0.012);
    put('KETERANGAN', n.hangus / 0.02);
    if (n.terang > 0.85) put('KETERANGAN', (n.terang - n.terangAsli) / 0.03);
    if (white0 > 0.04) { put('SILAU', burnt / 0.12); if (white > 0.6 * white0) put('SILAU', white / 0.2); }
    put('KEGELAPAN', n.hitam / (0.05 + 0.1 * redup));
    if (n.terang < 0.5) put('KEGELAPAN', (n.terangAsli - n.terang) / (0.1 + 0.35 * sah(n.terang)));
    if (n.orang !== null && n.orang < 0.55) put('KEGELAPAN', (n.orangAsli - n.orang) / (0.06 + 0.3 * sah(n.orang)));
    put('LANGIT', n.langit); put('KULIT', n.kulit);
    put('BUREM', 0.75 / n.tajam);
    put('NORAK', n.jenuh / Math.max(0.13, n.jenuhAsli * 1.8));
    return { ...n, bad };
  }
  return { lab, nilai, at, mean, chroma, lepas };
})();
