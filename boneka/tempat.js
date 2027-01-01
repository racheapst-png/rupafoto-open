// Memilih tempat benda dengan melihat orang atau hewan yang sudah ada di foto: setinggi apa, berdiri di mana, sisi mana yang kosong, di depan atau di belakangnya.
// peta: 0..1 seukuran N x N dari seluruh foto (orang.js), wajah: [{ x, y, rx, ry }] 0..1 (scan.js), ufuk: tinggi cakrawala 0..1
// Lima hal yang bikin tempelan ketahuan (dari dataset OPA, github.com/bcmi): ukurannya salah, tidak ada pijakan, tempatnya tidak masuk akal, salah menutupi, dan perspektifnya beda.
// Bayangannya mencontoh bayangan yang sudah ada di foto (DESOBA, juga bcmi), dan tingginya dihitung dari cakrawala (Hoiem, Putting Objects in Perspective).
const Tempat = (() => {
  const N = 320, WAJAH = .235; // tinggi kotak wajah orang dewasa, meter
  // Kalau ada beberapa orang terpisah: yang wajahnya paling besar, atau yang badannya paling besar
  function utama(peta, wajah) {
    const tanda = new Int32Array(N * N), luas = [0], antre = new Int32Array(N * N); let n = 0; for (let i = 0; i < N * N; i++) if (peta[i] > .5 && !tanda[i]) { let a = 0, b = 1; antre[0] = i; tanda[i] = ++n; while (a < b) { const q = antre[a++], x = q % N; for (const r of [x > 0 ? q - 1 : -1, x < N - 1 ? q + 1 : -1, q - N, q + N]) if (r >= 0 && r < N * N && peta[r] > .5 && !tanda[r]) { tanda[r] = n; antre[b++] = r; } } luas.push(b); }
    let k = luas.indexOf(Math.max(...luas)); const f = (wajah ?? []).map(f => [f.ry, tanda[Math.min(N - 1, f.y * N | 0) * N + Math.min(N - 1, f.x * N | 0)]]).filter(([, q]) => q && luas[q] > luas[k] * .3).sort((a, b) => b[0] - a[0])[0]; if (f) k = f[1]; return peta.map((v, i) => tanda[i] === k ? v : 0);
  }
  // Tanah tempat dia berpijak: warnanya senada dengan yang di sekitar kakinya dan nyambung ke situ. Sekalian bayangannya sendiri, kalau ada: arahnya, panjangnya, dan segelap apa
  const K = 160;
  function tanah(px, peta, s, W, H, jenis) {
    const isi = (x, y) => peta[Math.min(N - 1, y * 2) * N + Math.min(N - 1, x * 2)] > .25, L = new Float32Array(K * K), r = new Float32Array(K * K), h = new Float32Array(K * K); for (let i = 0; i < K * K; i++) { const [a, b, c] = [px[i * 4], px[i * 4 + 1], px[i * 4 + 2]], j = a + b + c + 24; L[i] = Math.log(.3 * a + .59 * b + .11 * c + 8); r[i] = (a + 8) / j; h[i] = (b + 8) / j; }
    const kaki = Math.min(K - 4, s.kaki * K | 0), l = s.l * K, R = s.r * K, m = (s.meter ?? (s.h - s.a) / 1.7) * K, bibit = []; for (let y = Math.max(0, kaki - 2); y < Math.min(K, kaki + 6); y++) for (let x = Math.max(0, l - 10 | 0); x < Math.min(K, R + 10); x++) if (!isi(x, y)) bibit.push(y * K + x); if (s.semu || bibit.length < 12) return { T: jenis.T, bayang: null };
    const tengah = a => { const q = bibit.map(i => a[i]).sort((x, y) => x - y); return q[q.length >> 1]; }, ml = tengah(L), mr = tengah(r), mh = tengah(h), senada = i => Math.hypot(r[i] - mr, h[i] - mh) < .055, sebar = (mulai, boleh) => { const o = new Uint8Array(K * K), q = mulai.filter(boleh); q.forEach(i => o[i] = 1); while (q.length) { const i = q.pop(), x = i % K; for (const j of [x > 0 ? i - 1 : -1, x < K - 1 ? i + 1 : -1, i - K, i + K]) if (j >= 0 && j < K * K && !o[j] && boleh(j, i)) { o[j] = 1; q.push(j); } } return o; };
    const atas = Math.max(0, s.ufuk * K | 0), rata = sebar(bibit, (j, i) => (j / K | 0) > atas && senada(j) && Math.abs(L[j] - ml) < .75 && (i == null || Math.abs(L[j] - L[i]) < .3));
    // Bayangan orangnya: tanah yang sama tapi lebih gelap, menyambung ke kakinya. Tanah = dari pengenal bagian, atau yang senada dengan sekitar kaki
    let bayang = null; if ((s.utuh || s.kaki < 1.04) && !jenis.dalam) { // kakinya boleh persis di pinggir bawah fotonya, bayangannya tetap kebaca
      const cx = (l + R) / 2, kotak = []; for (let y = Math.max(0, kaki - m * .75 | 0); y < Math.min(K, kaki + m * .35); y++) for (let x = Math.max(0, l - m * 1.4 | 0); x < Math.min(K, R + m * 1.4); x++) { const i = y * K + x; if (!isi(x, y) && (rata[i] || jenis.T[i] > .3)) kotak.push(i); }
      const urut = kotak.map(i => L[i]).sort((a, b) => b - a), terang = urut[urut.length * .25 | 0], di = new Set(kotak), gelap = i => di.has(i) && L[i] < terang - .55 && L[i] > terang - 2.6, dekat = kotak.filter(i => { const x = i % K, y = i / K | 0; return Math.abs(y - kaki) < m * .14 + 1 && x > l - 4 && x < R + 4 && (isi(x - 2, y) || isi(x + 2, y) || isi(x, y - 2) || isi(x, y - 4)); }), celah = i => gelap(i) || !s.utuh && di.has(i) && [1, 2, 3].some(j => gelap(i - j) || gelap(i + j)) /* bayangan yang tipis putus-putus di dekat sepatunya */, sambung = sebar(dekat, celah), b = sambung.map((v, i) => v && gelap(i) ? 1 : 0);
      let n = 0, sx = 0, sy = 0, nt = 0, w = 0; const g = [0, 0, 0], q = [0, 0, 0], kiri = [1e9, -1e9]; for (const i of kotak) if (b[i]) { n++; sx += i % K; sy += i / K | 0; kiri[0] = Math.min(kiri[0], i % K); kiri[1] = Math.max(kiri[1], i % K); for (let c = 0; c < 3; c++) g[c] += px[i * 4 + c]; } else if (L[i] > terang - .2) { nt++; for (let c = 0; c < 3; c++) q[c] += px[i * 4 + c]; } for (const i of kotak) if (gelap(i)) w++;
      // Yang gelapnya di mana-mana itu tanahnya sendiri, bukan bayangan
      const vx = (sx / n - cx) / K * W, vy = (sy / n - kaki) / K * H, tinggi = m / K * H * 1.7; if (n > m * m * .015 && n < m * m * 1.6 && n > w * .3 && nt > n * .5 && Math.hypot(vx, vy) > tinggi * .1) bayang = { x: Math.max(-1.6, Math.min(1.6, vx * 2 / tinggi)), y: (vy < 0 ? -1 : 1) * Math.max(.14, Math.min(.7, Math.abs(vy) * 2 / tinggi)), sisa: g.map((v, c) => Math.min(.95, Math.max(.2, v / n / (q[c] / nt + 1)))) };
    }
    return { T: jenis.T, rata: rata.reduce((t, v) => t + v, 0) > K * K * .04 ? rata : null, bayang };
  }
  // Dari pengenal bagian (spots.js di webnya): seberapa mungkin tiap titik itu lantai, jalan, rumput, tanah, atau pasir. Batu dan lereng dihitung sedikit, air sendiri
  const PIJAK = [4, 7, 10, 12, 14, 29, 30, 47, 53, 55, 92, 95], LERENG = [17, 35], AIR = [22, 27, 61, 105, 110, 114, 129], MEJA = [16, 34, 46, 65, 71, 74], JALAN = [7, 12, 53, 55], ORANG = [13, 127];
  function jenis({ p, w, h, n }) {
    const T = new Float32Array(K * K), A = new Float32Array(K * K), U = new Float32Array(K * K), R = new Float32Array(K * K), M = new Float32Array(K * K), Q = new Float32Array(K * K); for (let i = 0; i < K * K; i++) { const j = (Math.min(h - 1, (i / K | 0) / K * h | 0) * w + Math.min(w - 1, i % K / K * w | 0)) * n, jumlah = a => a.reduce((t, c) => t + p[j + c], 0), bagi = Math.max(.08, 1 - jumlah(ORANG)); T[i] = Math.min(1, (jumlah(PIJAK) + .35 * jumlah(LERENG)) / bagi); A[i] = Math.min(1, jumlah(AIR) / bagi); U[i] = Math.min(1, p[j + 3] / bagi); M[i] = Math.min(1, jumlah(MEJA) / bagi); Q[i] = Math.min(1, jumlah(JALAN) / bagi); R[i] = Math.min(1, (p[j + 10] + p[j + 30] + p[j + 18] * .5) / bagi); } let d = 0, langit = 0; for (let j = 0; j < w * h; j++) { langit += p[j * n + 3]; for (const c of [1, 4, 6, 9]) d += p[j * n + c]; } const rata = a => a.reduce((t, v) => t + v, 0) / (K * K); return { T, A, U, R, M, Q, meja: rata(M), jalan: rata(Q), rumput: rata(R), langit: langit / (w * h), air: rata(A), dalam: d / (w * h) > .3 };
  }
  // Air keruh sering dikira tanah. Petak tanah yang kebanyakan dikelilingi air dan warnanya sama dengan air di pinggirnya itu air juga, kecuali yang sampai ke bawah foto: itu pantai tempat orangnya berdiri. px: fotonya 160 x 160, RGBA
  function keruh(j, px) {
    if (j.air < .12) return j; const cap = new Uint8Array(K * K), warna = i => [px[i * 4], px[i * 4 + 1], px[i * 4 + 2]], luas = j.A.reduce((t, a) => t + (a > .5), 0);
    for (let s = 0; s < K * K; s++) { if (cap[s] || j.A[s] > .5 || j.T[s] < .25) continue; const isi = [s], air = new Set(); let lain = 0; cap[s] = 1;
      for (let q = 0; q < isi.length; q++) { const i = isi[q], x = i % K; for (const n of [x ? i - 1 : -1, x < K - 1 ? i + 1 : -1, i - K, i + K]) { if (n < 0 || n >= K * K) continue; if (j.A[n] > .5) air.add(n); else if (j.T[n] >= .25) { if (!cap[n]) { cap[n] = 1; isi.push(n); } } else lain++; } }
      if (air.size < 6 || air.size < lain * .5 || isi.length > luas * .6 || isi.some(i => i >= K * (K - 2))) continue; const rata = l => { const t = [0, 0, 0]; for (const i of l) warna(i).forEach((v, c) => t[c] += v); return t.map(v => v / l.length); }, a = rata(isi), b = rata([...air]);
      if (Math.hypot(a[0] - a[1] - b[0] + b[1], a[1] - a[2] - b[1] + b[2]) < 16 && Math.abs(a[1] - b[1]) < 45) for (const i of isi) { j.A[i] = Math.max(j.A[i], .9); j.T[i] = 0; } }
    j.air = j.A.reduce((t, a) => t + a, 0) / (K * K); return j;
  }
  // Foto tanpa orang: kameranya dianggap setinggi mata orang, 1,5 meter dari tanah
  const kosong = ufuk => ({ semu: true, l: .5, r: .5, a: .9, h: .9, kaki: .9, meter: (.9 - Math.min(ufuk, .7)) / 1.5, ufuk: Math.min(ufuk, .7), wajah: null, utuh: false });
  const pijak = (s, l, r, y) => { if (!s.tanah) return 1; let n = 0, k = 0; for (let i = 0; i <= 8; i++) { const x = l + (r - l) * (.12 + .095 * i); if (x < 0 || x > 1) continue; k++; const j = Math.min(K - 1, y * K | 0) * K + Math.min(K - 1, x * K | 0); n += s.tanah.T[j] * (s.tanah.rata && !s.tanah.rata[j] ? .6 : 1); } return k ? n / k : 0; };
  function baca(peta, wajah, W, H, ufuk) {
    if (!peta) return null; peta = utama(peta, wajah); const kol = new Float32Array(N), bar = new Float32Array(N); let n = 0; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (peta[y * N + x] > .5) { kol[x]++; bar[y]++; n++; }
    if (n < N * N * .004 || n > N * N * .8) return null; const tepi = (a, t) => { let i = 0, j = N - 1; while (i < N && a[i] < t) i++; while (j > i && a[j] < t) j--; return [i / N, (j + 1) / N]; }, [l, r] = tepi(kol, 2), [a, h] = tepi(bar, 2);
    // Wajah yang utama: yang ada di dalam petanya dan paling besar
    const w = (wajah ?? []).filter(f => peta[Math.min(N - 1, f.y * N | 0) * N + Math.min(N - 1, f.x * N | 0)] > .4).sort((p, q) => q.ry - p.ry)[0] ?? null, o = { l, r, a, h, wajah: w, orang: !!w, utuh: h < .975 };
    // Sebesar apa satu meter di tempat dia berdiri, dalam tinggi foto. Badannya bisa terpotong pinggir foto, wajahnya tetap bisa jadi patokan
    if (w) { const m = w.ry / .75 / WAJAH, kaki = w.y + m * 1.58, tegak = (h - (w.y - w.ry)) / m; o.meter = m; o.kaki = o.utuh ? h : Math.max(h, kaki); o.duduk = o.utuh && tegak < 1.35; } else { o.kaki = h; const tegak = (h - a) * H / ((r - l) * W); o.meter = tegak > 1.7 && tegak < 5 ? (h - a) / 1.7 : null; }
    o.lebar = r - l;
    // Kameranya biasanya setinggi mata orang, jadi cakrawalanya kira-kira 1,5 meter di atas pijakannya. Dipakai menahan tebakan cakrawala yang jauh meleset
    if (o.meter) { const kira = o.kaki - o.meter * 1.5; ufuk = Math.min(kira + o.meter * .45, Math.max(kira - o.meter * .45, ufuk)); } o.ufuk = Math.min(ufuk, o.kaki - .12); return o;
  }
  // Diukur ulang memakai jauh-dekatnya (jarak.js): cakrawala dari bidang tanahnya, kakinya dari jarak badannya. Yang badannya utuh dan berdiri jadi penggaris 1,7 meter, yang lain dari tinggi kamera
  function ukur(s, J) {
    if (J.ufuk != null) { if (!s.utuh) s.kaki = Math.max(s.h, Math.min(2.5, J.kaki(s) ?? s.kaki)); s.ufuk = Math.min(J.ufuk, s.kaki - .1); const kamera = (s.kaki - s.ufuk) / 1.55, m = s.orang && !s.duduk ? (s.kaki - s.a) / 1.7 : kamera; s.meter = m < kamera * .72 ? kamera : m;
      // Kamera hampir selalu setinggi 1,2 sampai 2,2 meter. Jalan yang menanjak atau melengkung bikin bidangnya meleset, jadi cakrawalanya ditahan di situ
      if (s.orang && !s.duduk) s.ufuk = Math.max(s.kaki - s.meter * 2.2, Math.min(s.kaki - s.meter * 1.25, s.ufuk)); }
    s.d0 = J.tanah((s.l + s.r) / 2, s.kaki); return s;
  }
  // Satu meter di titik tanah itu, dalam tinggi foto
  const banding = (s, x, y) => { const J = s.jarak; if (J && !J.rata && s.d0 > 0 && J.layak(x, y)) return Math.max(.03, J.tanah(x, y) / s.d0); const u = s.ufuk, x0 = (s.l + s.r) / 2; return Math.max(.03, (y - u + (J?.miring ?? 0) * (x - x0)) / (s.kaki - u)) * (J ? J.seberang(x, y) : 1); }, meter = (s, x, y) => s.meter * banding(s, x, y);
  // Tempat yang disebut di ketikannya
  const SEBUT = [['meja', /\b(?:di|ke|on|atas) ?(?:the )?(?:atas )?(?:meja|mejanya|mja|table|desk)\b/], ['bahu', /\b(?:bahu|pundak|shoulder)/], ['kepala', /\b(?:kepala|kpala|head)/], ['tangan', /\b(?:tangan|tngan|hand|pegang|dipegang|megang|holding|gandeng)/], ['belakang', /\b(?:belakang|blkg|blakang|behind)/], ['depan', /\b(?:depan|dpn|front)/]];
  const sebut = t => (t = t.replace(/\b(?:meng|ng)?(?:hadap|hadep|liat|lihat|madep|noleh|facing|face)\w*\s+(?:ke\s+)?(?:serong\s+)?(?:depan|dpn|belakang|blkg|front|back)\w*|\bdari\s+(?:depan|belakang)\w*/g, ' '), SEBUT.find(([, r]) => r.test(t))?.[0] ?? null);
  // Ujung tangan yang terentang: titik paling pinggir di antara dada dan paha
  function tangan(peta, s, kiri) { let baik = null; const atas = s.wajah ? s.wajah.y + s.wajah.ry : s.a + (s.h - s.a) * .2, bawah = s.wajah ? Math.min(s.h, s.wajah.y + s.meter * .95) : s.a + (s.h - s.a) * .65; for (let y = atas * N | 0; y < bawah * N; y++) for (let i = 0; i < N; i++) { const x = kiri ? i : N - 1 - i; if (peta[y * N + x] > .5) { if (!baik || (kiri ? x < baik[0] : x > baik[0])) baik = [x, y]; break; } } return baik && [baik[0] / N, baik[1] / N]; }
  // Mahkota: melingkari kepalanya di atas alis. Tengah dan lebarnya dari pinggir kepala dan rambut orangnya, bukan dari tengah mukanya, jadi tetap pas kalau dia menoleh
  function lingkar(peta, t, w, h, W, H) {
    const q = t.map(([x, y]) => [x * W, y * H]), mata = [(q[0][0] + q[1][0]) / 2, (q[0][1] + q[1][1]) / 2], [a, b] = q[0][0] < q[1][0] ? q : [q[1], q[0]], putar = (Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.atan2(mata[0] - q[3][0], q[3][1] - mata[1])) / 2 /* garis matanya saja kemiringan kalau mukanya menoleh */, c = Math.cos(putar), s = Math.sin(putar), D = Math.max(Math.hypot(q[4][0] - q[5][0], q[4][1] - q[5][1]), 2.05 * Math.hypot(q[3][0] - mata[0], q[3][1] - mata[1]));
    const orang = (u, v) => { const x = (mata[0] + u * c + v * s) / W * N | 0, y = (mata[1] + u * s - v * c) / H * N | 0; return x >= 0 && y >= 0 && x < N && y < N && peta[y * N + x] > .5; }, kiri = [], kanan = [];
    for (let v = .3; v < .56; v += .05) for (const [z, isi] of [[-1, kiri], [1, kanan]]) { let u = 0; while (u < 1.1 && orang(z * u * D, v * D)) u += .02; if (u > .2) isi.push(u); }
    const mid = v => v.length ? v.sort((p, q) => p - q)[v.length >> 1] : .5, l = mid(kiri), r = mid(kanan), lebar = Math.min(1.24, Math.max(.96, l + r)) * 1.05, geser = Math.max(-.42, Math.min(.42, (r - l) / 2)), skala = lebar * D / w, C = c * skala, S = s * skala, [x, y] = [mata[0] + geser * D * c + .2 * D * s, mata[1] + geser * D * s - .2 * D * c]; // tengah bawah bandnya persis di atas alis
    return { skala, putar, balik: 1, meleset: 0, x0: x - C * w * .5 + S * h * .97, y0: y - S * w * .5 - C * h * .97 };
  }
  // Topi dipasang meniru pemakai aslinya: letak mata, hidung, mulut, dan telinga pemakainya (kita, 0..1 dari gambar topinya) ditumpuk ke wajah di foto. Miring, serong, dan besarnya ikut dari situ.
  // Kembali { skala, putar, balik, x0, y0, meleset }: titik gambarnya (px) dikali skala, diputar, lalu digeser. meleset: sejauh apa arah wajahnya beda, dalam lebar wajah
  const PENTING = [1, 1, .8, 1, .4, .4], TUKAR = [1, 0, 2, 3, 5, 4];
  function pakaikan(kita, dia, w, h, W, H) {
    const q = dia.map(([x, y]) => [x * W, y * H]), n = PENTING.reduce((a, b) => a + b); let baik = null;
    for (const balik of [1, -1]) {
      const p = PENTING.map((_, i) => { const [x, y] = kita[balik < 0 ? TUKAR[i] : i]; return [x * w * balik, y * h]; }), tengah = v => [0, 1].map(k => v.reduce((t, c, i) => t + c[k] * PENTING[i], 0) / n), [a, b] = [tengah(p), tengah(q)]; let c = 0, d = 0, e = 0, f = 0;
      p.forEach(([x, y], i) => { const X = x - a[0], Y = y - a[1], U = q[i][0] - b[0], V = q[i][1] - b[1], g = PENTING[i]; c += g * (X * U + Y * V); d += g * (X * V - Y * U); e += g * (X * X + Y * Y); f += g * (U * U + V * V); });
      const skala = Math.hypot(c, d) / e, putar = Math.atan2(d, c), meleset = Math.sqrt(Math.max(0, 1 - (c * c + d * d) / (e * f))), C = Math.cos(putar) * skala, S = Math.sin(putar) * skala;
      if (!baik || meleset < baik.meleset) baik = { skala, putar, balik, meleset, x0: b[0] - C * a[0] + S * a[1], y0: b[1] - S * a[0] - C * a[1] };
    }
    return baik;
  }
  // Kepala orang yang membelakangi kamera: dari puncak siluetnya turun sampai lebarnya berhenti bertambah (leher). { x, l: lebar, a: atas }
  function ubun(peta, s, W, H) {
    const garis = y => { let a = N, b = -1; for (let x = Math.max(0, s.l * N | 0); x < Math.min(N, s.r * N + 1); x++) if (peta[y * N + x] > .5) { if (b >= 0 && x - b > 3) { if (b - a > 6) break; a = N; } a = Math.min(a, x); b = x; } return b < a ? null : [a, b]; };
    const atas = Math.ceil(s.a * N), dalam = Math.max(4, Math.min(s.h - s.a, s.meter * .24) * N | 0); let l = 0, x = 0, n = 0; for (let y = atas + 1; y < Math.min(N, atas + dalam); y++) { const g = garis(y); if (!g) continue; const v = g[1] - g[0] + 1; if (l && v > l * 1.5 && y > atas + dalam * .5) break; if (y > atas + dalam * .3) { l = Math.max(l, v); x += (g[0] + g[1] + 1) / 2; n++; } }
    if (!n) return null; const lebar = Math.min(l / N, s.meter * .22 * H / W); return { x: x / n / N, l: lebar, a: s.a };
  }
  // b: { tinggi: meter, rasio: lebar / tinggi, diri, udara, pakai: 'kepala' | 'mata' | null, muka, kunci: arah yang diminta orangnya (1 apa adanya, -1 dibalik), tadi: tinggi pijakannya sebelum diputar, supaya tidak loncat jauh-dekat }, sisi -1 kiri, 1 kanan, 0 bebas. Kembali { x, y, besar, balik, dibelakang, kata }, y = kakinya
  const diPeta = (P, l, r, y) => { let n = 0; for (let i = 0; i <= 8; i++) n += P[Math.min(K - 1, Math.max(0, y * K | 0)) * K + Math.min(K - 1, Math.max(0, (l + (r - l) * (.1 + .1 * i)) * K | 0))]; return n / 9; };
  // Di atas meja: cuma di permukaannya (jauh-dekatnya berubah ke bawah foto, sisi depan meja tidak), seukuran aslinya di jarak itu, dan tidak menutup orangnya. b: tinggi, rasio, peta meja, lain
  function diMeja(peta, s, b, W, H, sisi = 0) {
    const J = s.jarak, ar = W / H, w = s.wajah, M = b.peta, m = (x, y) => x < 0 || x >= 1 || y >= 1 ? 0 : M[(y * K | 0) * K + (x * K | 0)], orang = (x, y) => x >= 0 && x < 1 && y >= 0 && y < 1 && peta[(y * N | 0) * N + (x * N | 0)] > .4; satu = w ? w.ry / .75 / WAJAH : s.meter; /* di balik meja kakinya tidak kelihatan, jadi satu meternya dari mukanya */ if (!J || !satu || s.semu) return null; let baik = null;
    const badan = s.d0 > 0 ? s.d0 : (() => { const v = []; for (let i = 0; i < 400; i++) { const x = s.l + (s.r - s.l) * ((i % 20 + .5) / 20), y = s.a + (Math.min(1, s.h) - s.a) * ((i / 20 | 0) + .5) / 20; if (orang(x, y)) v.push(J.di(x, y)); } return v.sort((a, c) => a - c)[v.length >> 1]; })(); if (!badan) return null;
    for (let j = 8; j < 79; j++) for (let i = 1; i < 48; i++) {
      const x = i / 48, y = j / 80, d = J.di(x, y); if (m(x, y) < .5 || d < badan * .7 || d > badan * 2) continue; const landai = (J.di(x, Math.min(.995, y + .02)) - J.di(x, y - .02)) / .04 / d; if (landai < .55) continue;
      const besar = b.tinggi * satu * Math.min(2.2, d / badan), lebar = besar * b.rasio / ar, l = x - lebar / 2, r = x + lebar / 2; let alas = 0, tutup = 0; if (besar < .025) continue;
      for (let q = 0; q <= 8; q++) for (const e of [.006, -.01, -.02]) alas += m(l + lebar * q / 8, y + e) > .4 && !orang(l + lebar * q / 8, y + e); alas /= 27; if (alas < .8) continue;
      let muka = 0; for (let q = 0; q < 6; q++) for (let p = 0; p < 6; p++) { const X = l + lebar * (p + .5) / 6, Y = y - besar * (q + .5) / 6; if (orang(X, Y)) tutup++; else if (X > 0 && X < 1 && Y > 0 && J.di(X, Y) > d * 1.12) tutup += 3; /* ketutup barang yang lebih dekat */ if (w && ((X - w.x) / w.rx) ** 2 + ((Y - w.y) / w.ry) ** 2 < 1.3) muka++; }
      const tumpuk = b.lain.reduce((t, [a, c, e, f]) => t + Math.max(0, Math.min(r, e) - Math.max(l, a)) * Math.max(0, Math.min(y, f) - Math.max(y - besar, c)) / (lebar * besar), 0), biaya = (1 - alas) * 8 + tutup / 36 * (d < badan * .93 ? 14 : 2.5) + muka * 2 + tumpuk * 7 + Math.abs(d / badan - 1.1) * 1.5 + Math.abs(x - (w?.x ?? (s.l + s.r) / 2)) * 1.6 + (Math.max(0, -l) + Math.max(0, r - 1) + Math.max(0, besar - y)) / lebar * 8 + Math.max(0, y - .93) * 14 + (sisi && (x - (s.l + s.r) / 2) * sisi < 0 ? 3 : 0);
      if (!baik || biaya < baik.biaya) baik = { x, y, besar, biaya, belakang: d < badan * .93 };
    }
    return baik;
  }
  function pilih(peta, s, b, W, H, sisi = 0, di = null) {
    const w = s.wajah, ar = W / H, arah = x => b.kunci ?? (b.muka && !b.tulisan && (x < (s.l + s.r) / 2 ? 1 : -1) * b.muka < 0 ? -1 : 1);
    if (b.pakai === 'kepala' && !s.semu && (!di || di === 'kepala')) { const c = w ? null : ubun(peta, s, W, H); if (c) { const lebar = c.l * (b.lebar ?? 1.9), besar = lebar * ar / b.rasio; return { x: c.x, y: c.a + besar * .72, besar, balik: 1, dibelakang: false, tempel: true, kata: 'di kepalanya' }; } }
    if (w && b.pakai === 'mata' && !di) { const lebar = w.rx * 1.7, besar = lebar * ar / b.rasio; return { x: w.x, y: w.y - w.ry * .12 + besar / 2, besar, balik: 1, dibelakang: false, tempel: true, kata: 'di wajahnya' }; }
    if (w && (di === 'bahu' || di === 'kepala' || di === 'tangan') && b.tinggi < 1) {
      const k = sisi || ((s.l + s.r) / 2 > .5 ? -1 : 1), besar = Math.min(b.tinggi, di === 'bahu' ? .34 : 1) * s.meter, t = di === 'tangan' ? tangan(peta, s, k < 0) : null;
      let x = di === 'kepala' ? w.x : t ? t[0] : w.x + k * s.meter * .27 / ar, y = di === 'kepala' ? w.y - w.ry * .92 : t ? t[1] + besar * .1 : w.y + w.ry * 1.25; if (di === 'bahu') { let j = y * N | 0; const i = Math.min(N - 1, Math.max(0, x * N | 0)); j = Math.max(0, j - (w.ry * .7 * N | 0)); const akhir = (w.y + w.ry * 2.4) * N; while (j < akhir && peta[j * N + i] < .5) j++; y = j / N + .004; }
      return { x, y, besar, balik: di === 'bahu' && b.muka ? (k * b.muka > 0 ? 1 : -1) : arah(x), putar: di === 'bahu' ? -k * .75 : 0, dibelakang: false, tempel: true, kata: `di ${di}nya` };
    }
    // Di tanah: sejajar kakinya, atau mundur sedikit kalau yang di sampingnya tidak muat. Kalau kakinya di luar foto, bendanya ditaruh di tanah yang masih kelihatan
    const calon = []; for (const dy of di === 'depan' ? [.5, .3, .15] : di === 'belakang' ? [-.12, -.2, -.3, -.42, -.55, -.68] : [.12, 0, -.12, -.25, -.4, -.5, -.58, -.66, -.73, -.79, -.84]) {
      const y = Math.min(b.udara ? 9 : .965, s.kaki + dy * (s.kaki - s.ufuk)), belakang = y < s.kaki - .004, J = s.jarak;
      for (let i = 0; i <= 24; i++) {
        const x = i / 24, besar = s.meter ? Math.max(b.tinggi < .3 ? .035 : 0 /* yang mungil: jangan sampai tidak kelihatan */, b.tinggi * meter(s, x, y)) : Math.min(.8, (s.h - s.a) * b.kira * (y - s.ufuk) / (s.kaki - s.ufuk)), lebar = besar * b.rasio / ar; if (besar < .03) continue; const l = x - lebar / 2, r = x + lebar / 2, keluar = Math.max(0, -l) + Math.max(0, r - 1) + Math.max(0, besar - y); let tutup = 0, k = 0; const dK = J && !b.udara ? J.tanah(x, y) : 0; let tabrak = 0; for (let q = .1; q < 1; q += .1) for (let p = .15; p < 1; p += .14) { const X = l + (r - l) * p, Y = y - besar * q; if (X < 0 || X > 1 || Y < 0) continue; k++; if (peta[Math.min(N - 1, Y * N | 0) * N + Math.min(N - 1, X * N | 0)] > .5) tutup++; if (dK) { if (J.isi(X, Y, dK)) tabrak++; else if (J.di(X, Y) > dK * 1.2 && peta[Math.min(N - 1, Y * N | 0) * N + Math.min(N - 1, X * N | 0)] < .1) tutup++; } }
        tutup /= k || 1; tabrak /= k || 1; const dekat = s.semu ? Math.abs(x - .5) * .5 : Math.max(0, x < s.l ? s.l - r : x > s.r ? l - s.r : 0), salah = (sisi && (x - (s.l + s.r) / 2) * sisi < 0 ? 3 : 0) + (b.jalur ? (1 - diPeta(b.jalur, l, r, y)) * 1.6 : 0); // kendaraan di jalannya, hewan di rumputnya
        const besarnya = Math.max(0, besar - .62) + Math.max(0, lebar - .62), angkat = 1 - pijak(s, l, r, y) + (J && !b.udara ? J.terjal(l, r, y) : 0), mukanya = w && Math.abs(w.x - x) < lebar / 2 + w.rx && w.y > y - besar - w.ry && w.y - w.ry < y && !belakang ? 5 : 0;
        const tumpuk = b.lain.reduce((t, [a, c, d, e]) => t + Math.max(0, Math.min(r, d) - Math.max(l, a)) * Math.max(0, Math.min(y, e) - Math.max(y - besar, c)) / (lebar * besar), 0);
        // Kepalanya yang paling dilihat orang: tidak boleh ketutup orangnya atau keluar dari foto. Kalau perlu badannya dibalik
        const hadap = arah(x), wajahnya = z => { if (!b.fokus) return 0; const X = l + (r - l) * (z > 0 ? b.fokus[0] : 1 - b.fokus[0]), Y = y - besar * (1 - b.fokus[1]), j = besar * .09; let t = 0; for (const [p, q] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [.7, .7], [-.7, -.7], [.7, -.7], [-.7, .7]]) { const A = X + p * j / ar, B = Y + q * j; if (A < .01 || A > .99 || B < .01 || B > 1 || belakang && peta[Math.min(N - 1, B * N | 0) * N + Math.min(N - 1, A * N | 0)] > .4) t++; } return t / 9 * 5; };
        const [n1, n2] = [wajahnya(hadap), b.muka && !b.kunci ? wajahnya(-hadap) + (b.tulisan ? 3 : .7) : 9], balik = n2 < n1 ? -hadap : hadap;
        // Yang tinggi di belakang jangan "tumbuh" dari kepalanya: batang atau tiangnya tidak boleh pas di balik muka
        const diKepala = w && belakang && besar > w.ry * 4 && Math.abs(w.x - x) < w.rx * 1.6 + lebar * .12 && y - besar < w.y && y > w.y ? 3 : 0;
        calon.push([diKepala + Math.min(n1, n2) + keluar / lebar * 3.6 + tumpuk * 7 + tabrak * 5 + besarnya * 3 + angkat * 6 + (angkat > .55 ? 5 : 0) + mukanya + tutup * (di === 'belakang' ? .4 : di === 'depan' ? 1 : belakang ? 1.6 : 9) + Math.max(0, tutup - .2) * (di === 'belakang' ? 0 : 8) + (b.tadi ? Math.abs(y - b.tadi) * 12 : 0) + (s.semu || di ? dekat : Math.abs(dekat - Math.min(.2, (b.jarak ?? 0) * meter(s, x, y) / ar))) * 1.1 + Math.abs(dy) * (di === 'belakang' ? -.3 : J ? .5 : .9) + Math.max(0, -.25 - dy) * (di || J ? 0 : 4.5) + Math.max(0, .15 - besar) * (J ? 9 : 0) + salah + (di === 'belakang' ? Math.abs(x - (s.l + s.r) / 2) : 0), { x, y, besar, balik, dibelakang: belakang, kata: s.semu ? 'di tanahnya, seukuran aslinya' : di === 'depan' ? 'di depannya' : di === 'belakang' ? 'di belakangnya' : `di samping ${s.orang ? 'orangnya' : 'subjeknya'}` }]);
      }
    }
    const baik = calon.sort((p, q) => p[0] - q[0])[0]; if (!baik) return null; const q = baik[1], muat = Math.min(1, .95 / (q.besar * b.rasio / ar), .95 / q.besar); // Kapal atau raksasa yang di jarak paling jauh pun tidak muat: dikecilkan sampai utuh
    return { ...q, x: muat < 1 && q.besar * b.rasio / ar > .95 ? .5 : q.x, besar: q.besar * (muat < .75 ? muat : 1), biaya: baik[0] };
  }
  // Di permukaan air: garis airnya (y) harus di air, tidak menutupi orangnya, dan ukurannya mengecil ke arah cakrawala. b.air: sebanyak apa badannya tenggelam
  function diAir(peta, s, b, W, H, sisi = 0) {
    const ar = W / H, A = b.peta, kini = s.orang ? s.meter ?? .3 : (s.kaki - s.ufuk) / 1.55 /* bukan orang: gapura atau rumah tidak bisa jadi penggaris */, mulai = Math.max(.04, s.ufuk + .012), orang = (x, y) => peta[Math.min(N - 1, y * N | 0) * N + Math.min(N - 1, x * N | 0)] > .4; let baik = null;
    for (let y = mulai; y < .96; y += .02) for (let i = 0; i <= 24; i++) {
      const x = i / 24, asli = b.tinggi * kini * Math.max(.02, (y - s.ufuk) / (s.kaki - s.ufuk)), muat = Math.min(1, .62 * ar / (asli * b.rasio), .7 / asli), besar = asli * muat, lebar = besar * b.rasio / ar, l = x - lebar / 2, r = x + lebar / 2, atas = y - besar * (1 - b.air); if (besar < .02) continue;
      let air = 0, n = 0, tutup = 0; for (let q = 0; q <= 10; q++) for (const d of [0, .02, .02 + besar * Math.min(b.air, .5) * .6]) { const X = l + lebar * (.03 + .094 * q), Y = Math.min(.99, y + d); if (X < 0 || X > 1) continue; n++; air += A[Math.min(K - 1, Y * K | 0) * K + Math.min(K - 1, X * K | 0)]; } air = n ? air / n : 0;
      for (let q = 0; q < 6; q++) for (let p = 0; p < 6; p++) { const X = l + lebar * (p + .5) / 6, Y = atas + besar * (q + .5) / 6; if (X >= 0 && X < 1 && Y >= 0 && Y < 1 && orang(X, Y)) tutup++; }
      const keluar = Math.max(0, -l) + Math.max(0, r - 1), tumpuk = b.lain.reduce((t, [a, c, d, e]) => t + Math.max(0, Math.min(r, d) - Math.max(l, a)) * Math.max(0, Math.min(y, e) - Math.max(atas, c)) / (lebar * besar), 0), dekat = s.semu ? Math.abs(x - .5) : Math.max(0, x < s.l ? s.l - r : l - s.r);
      const biaya = (1 - air) * 16 + keluar / lebar * 6 + Math.max(0, -atas) / besar * 6 + tutup / 36 * 14 + tumpuk * 7 + (1 - muat) * 1.5 + Math.max(0, .13 - besar) * 9 + Math.max(0, besar - .5) * 3 + dekat * .8 + (sisi && (x - (s.l + s.r) / 2) * sisi < 0 ? 3 : 0); if (!baik || biaya < baik.biaya) baik = { x, y, besar, biaya, air };
    }
    return baik && baik.air > .6 ? baik : null;
  }
  return { pakaikan, lingkar, baca, ukur, banding, tanah, jenis, keruh, kosong, pilih, diAir, diMeja, sebut };
})();
