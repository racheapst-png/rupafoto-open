//! Ubah Pose (puppet warp): orang atau bendanya dipasangi jaring, ada yang dipaku, ada yang ditarik, sisanya ikut sekaku mungkin (as-rigid-as-possible), jadi muka dan badan tidak melar.
//! Jaringnya kotak-kotak berurutan, jadi hitungannya cuma pita sempit di sekitar diagonal: satu putaran di bawah 0,2 md di laptop. isi() menambal bekas badannya di latar.
#![allow(static_mut_refs)]
mod isi;

#[derive(Default)]
struct Jaring {
    asal: Vec<[f32; 2]>,
    kini: Vec<[f32; 2]>,
    putar: Vec<[f32; 2]>,
    sudut: Vec<u32>,
    bagian: Vec<i32>,
    label: Vec<u8>,
    tetangga: Vec<Vec<(usize, f32)>>,
    pita: usize,
    faktor: Vec<f32>,
    paku: Vec<Paku>,
    berat: Vec<f32>,
    jangkar: Vec<f32>,
    dalam: Vec<f32>,
    lokal: bool,
}
/// Sekelompok titik yang bergerak bersama. sudut: NaN = bebas berputar, selain itu putarannya sudah ditentukan
struct Paku { titik: Vec<(usize, [f32; 2], f32)>, ke: [f32; 2], sudut: f32 }
static mut J: Option<Jaring> = None;
fn j() -> &'static mut Jaring { unsafe { J.get_or_insert_with(Jaring::default) } }

#[unsafe(no_mangle)]
pub extern "C" fn ambil(n: usize) -> *mut u8 { let mut v = vec![0u32; n.div_ceil(4)]; let p = v.as_mut_ptr(); core::mem::forget(v); p as *mut u8 }
/// # Safety
/// p dari ambil(n)
#[unsafe(no_mangle)]
pub unsafe extern "C" fn lepas(p: *mut u8, n: usize) { unsafe { drop(Vec::from_raw_parts(p as *mut u32, 0, n.div_ceil(4))) } }

/// Peta w x h (0..255) dipasangi jaring berpetak s titik, g = garis guntingan (bukan 0 = terputus). Kembali banyaknya titik.
/// Yang terpisah celah di dalam satu petak dapat petaknya sendiri-sendiri, dan dua petak cuma tersambung kalau isinya bersentuhan. Tanpa ini tangan di sebelah pinggul ikut menarik pinggulnya
/// # Safety
/// p dan g berisi w * h
#[unsafe(no_mangle)]
pub unsafe extern "C" fn pasang(p: *const u8, g: *const u8, w: usize, h: usize, s: usize) -> usize {
    let (m, g) = unsafe { (core::slice::from_raw_parts(p, w * h), core::slice::from_raw_parts(g, w * h)) };
    let (nx, ny) = (w.div_ceil(s), h.div_ceil(s));
    let ada = |i: usize| m[i] > 100 && g[i] == 0; // pinggiran yang setengah-setengah tidak menyambungkan apa-apa: petak yang isinya cuma itu dihitung petak kosong
    // Isi tiap petak dipisah jadi gumpalan yang bersambung
    let mut label = vec![255u8; w * h];
    let mut petak: Vec<Vec<usize>> = vec![vec![]; nx * ny]; // nomor potongan tiap petak
    let mut potong: Vec<(usize, i32)> = vec![]; // petaknya, nomor gumpalan di dalamnya (-1 = cuma satu, -2 = pinggiran kosong)
    for c in 0..nx * ny {
        let (x0, y0) = (c % nx * s, c / nx * s);
        let (x1, y1) = ((x0 + s).min(w), (y0 + s).min(h));
        let mut n = 0u8;
        for y in y0..y1 { for x in x0..x1 { let i = y * w + x; if ada(i) && label[i] == 255 {
            let mut antre = vec![i]; label[i] = n; let mut k = 0;
            while k < antre.len() { let (a, b) = (antre[k] % w, antre[k] / w); k += 1;
                for (u, v) in [(a.wrapping_sub(1), b), (a + 1, b), (a, b.wrapping_sub(1)), (a, b + 1)] { if u >= x0 && u < x1 && v >= y0 && v < y1 && ada(v * w + u) && label[v * w + u] == 255 { label[v * w + u] = n; antre.push(v * w + u); } } }
            n += 1;
        } } }
        for k in 0..n { petak[c].push(potong.len()); potong.push((c, if n == 1 { -1 } else { k as i32 })); }
        // Sisanya (pinggiran halus, garis guntingan) ikut gumpalan terdekat
        if n > 1 { loop { let mut baru = vec![]; for y in y0..y1 { for x in x0..x1 { let i = y * w + x; if label[i] == 255 { for (u, v) in [(x.wrapping_sub(1), y), (x + 1, y), (x, y.wrapping_sub(1)), (x, y + 1)] { if u >= x0 && u < x1 && v >= y0 && v < y1 && label[v * w + u] != 255 { baru.push((i, label[v * w + u])); break; } } } } } if baru.is_empty() { break; } for (i, l) in baru { label[i] = l; } } }
    }
    // Pojok yang sama disatukan lewat sisi yang isinya bersentuhan. Pojok: 0 kiri atas, 1 kanan atas, 2 kiri bawah, 3 kanan bawah
    let isi = potong.len();
    let mut wakil: Vec<usize> = (0..isi * 4).collect();
    fn akar(w: &mut [usize], mut i: usize) -> usize { while w[i] != i { w[i] = w[w[i]]; i = w[i]; } i }
    let satukan = |w: &mut Vec<usize>, a: usize, b: usize| { let (a, b) = (akar(w, a), akar(w, b)); if a != b { w[a.max(b)] = a.min(b); } };
    let di = |c: usize, i: usize| petak[c].get(if petak[c].len() > 1 { label[i] as usize } else { 0 }).copied();
    for c in 0..nx * ny {
        let (cx, cy) = (c % nx, c / nx);
        if cx + 1 < nx { let x = (cx + 1) * s; for y in cy * s..((cy + 1) * s).min(h) { let (i, k) = (y * w + x - 1, y * w + x); if ada(i) && ada(k) { if let (Some(a), Some(b)) = (di(c, i), di(c + 1, k)) { satukan(&mut wakil, a * 4 + 1, b * 4); satukan(&mut wakil, a * 4 + 3, b * 4 + 2); } } } }
        if cy + 1 < ny { let y = (cy + 1) * s; for x in cx * s..((cx + 1) * s).min(w) { let (i, k) = (y * w - w + x, y * w + x); if ada(i) && ada(k) { if let (Some(a), Some(b)) = (di(c, i), di(c + nx, k)) { satukan(&mut wakil, a * 4 + 2, b * 4); satukan(&mut wakil, a * 4 + 3, b * 4 + 1); } } } }
    }
    // Satu lingkar petak kosong di luarnya, ditempelkan ke satu tetangganya saja: supaya bekas pinggirannya ikut ditambal
    for c in 0..nx * ny { if petak[c].is_empty() {
        let (cx, cy) = (c % nx, c / nx);
        for (ya, o, [a, b, e, f]) in [(cx > 0, c.wrapping_sub(1), [0, 1, 2, 3]), (cx + 1 < nx, c + 1, [1, 0, 3, 2]), (cy > 0, c.wrapping_sub(nx), [0, 2, 1, 3]), (cy + 1 < ny, c + nx, [2, 0, 3, 1])] {
            if ya { for &k in &petak[o] { let q = potong.len(); potong.push((c, -2)); wakil.extend(q * 4..q * 4 + 4); satukan(&mut wakil, q * 4 + a, k * 4 + b); satukan(&mut wakil, q * 4 + e, k * 4 + f); } }
        }
    } }
    // Titiknya diurutkan sepanjang sisi yang panjang: pitanya jadi sempit
    let letak = |i: usize| { let (c, k) = (potong[i / 4].0, i % 4); [c % nx + k % 2, c / nx + k / 2] };
    let wakil: Vec<usize> = { let mut w = wakil; (0..w.len()).map(|i| akar(&mut w, i)).collect() };
    let mut asli: Vec<usize> = (0..wakil.len()).filter(|&i| wakil[i] == i).collect();
    asli.sort_by_key(|&i| { let [x, y] = letak(i); if nx <= ny { (y, x) } else { (x, y) } });
    let mut nomor = vec![0u32; wakil.len()];
    for (n, &i) in asli.iter().enumerate() { nomor[i] = n as u32; }
    let q = j();
    *q = Jaring::default();
    q.asal = asli.iter().map(|&i| letak(i).map(|v| (v * s) as f32)).collect();
    q.sudut = wakil.iter().map(|&i| nomor[i]).collect();
    q.bagian = potong.iter().map(|&(_, k)| k).collect();
    q.label = label;
    let n = q.asal.len();
    q.tetangga = vec![vec![]; n];
    for (i, k) in q.sudut.chunks_exact(4).enumerate() {
        let [a, b, c, d] = [k[0] as usize, k[1] as usize, k[2] as usize, k[3] as usize];
        let ringan = if q.bagian[i] == -2 { 0.02 } else { 1.0 };
        for (i, o, k) in [(a, b, 0.5), (c, d, 0.5), (a, c, 0.5), (b, d, 0.5), (a, d, 0.35), (b, c, 0.35)] { for (i, o) in [(i, o), (o, i)] { let k = k * ringan; match q.tetangga[i].iter_mut().find(|t| t.0 == o) { Some(t) => t.1 += k, None => q.tetangga[i].push((o, k)) } } }
    }
    q.pita = q.tetangga.iter().enumerate().flat_map(|(i, t)| t.iter().map(move |x| x.0.abs_diff(i))).max().unwrap_or(0);
    q.kini = q.asal.clone();
    q.putar = vec![[1.0, 0.0]; n];
    q.berat = vec![0.0; n];
    q.jangkar = vec![0.0; n];
    // Seberapa di tengah badannya tiap titik: jaraknya dari pinggir jaring. Yang paling dalam itu batang badannya
    let tepi: Vec<usize> = (0..n).filter(|&i| q.tetangga[i].iter().filter(|t| t.1 > 0.1).count() < 8).collect();
    q.dalam = jauhnya(q, tepi.into_iter()).iter().map(|d| if d.0.is_finite() { d.0 } else { 0.0 }).collect();
    n
}
#[unsafe(no_mangle)]
pub extern "C" fn asal() -> *const f32 { j().asal.as_ptr() as *const f32 }
#[unsafe(no_mangle)]
pub extern "C" fn kini() -> *mut f32 { j().kini.as_mut_ptr() as *mut f32 }
/// Empat pojok tiap potongan petak
#[unsafe(no_mangle)]
pub extern "C" fn sudut() -> *const u32 { j().sudut.as_ptr() }
/// Nomor gumpalan tiap potongan: -1 cuma satu di petaknya, -2 pinggiran kosong
#[unsafe(no_mangle)]
pub extern "C" fn bagian() -> *const i32 { j().bagian.as_ptr() }
#[unsafe(no_mangle)]
pub extern "C" fn label() -> *const u8 { j().label.as_ptr() }
#[unsafe(no_mangle)]
pub extern "C" fn banyak() -> usize { j().bagian.len() }

/// Semua paku diganti. d berisi berderet: [banyak titiknya, x asal, y asal, x tujuan, y tujuan, sudut (NaN bebas), nomor titik...]. Yang boleh berubah tanpa hitungan ulang cuma tujuan dan sudutnya
/// # Safety
/// d berisi n angka
#[unsafe(no_mangle)]
pub unsafe extern "C" fn paku(d: *const f32, n: usize) {
    let d = unsafe { core::slice::from_raw_parts(d, n) };
    let q = j();
    q.paku.clear();
    let mut berat = vec![0.0f32; q.asal.len()];
    let mut i = 0;
    while i + 6 <= n {
        let k = d[i] as usize;
        let pusat = [d[i + 1], d[i + 2]];
        let titik: Vec<_> = d[i + 6..i + 6 + k].iter().map(|&v| {
            let v = v as usize; let o = [q.asal[v][0] - pusat[0], q.asal[v][1] - pusat[1]];
            let b = 40.0 / (k.min(6) as f32); berat[v] += b; (v, o, b)
        }).collect();
        q.paku.push(Paku { titik, ke: [d[i + 3], d[i + 4]], sudut: d[i + 5] });
        i += 6 + k;
    }
    let jangkar = jangkarnya(q);
    if berat != q.berat || jangkar != q.jangkar || q.faktor.is_empty() { q.berat = berat; q.jangkar = jangkar; faktorkan(q); }
}

/// 1 = yang ditarik cuma bagian yang dipegang, walaupun badannya belum dipaku
#[unsafe(no_mangle)]
pub extern "C" fn lokal(ya: u32) { j().lokal = ya != 0; }

/// Jarak tiap titik lewat jaringnya ke titik awal terdekat, dan titik awal yang mana
fn jauhnya(q: &Jaring, dari: impl Iterator<Item = usize>) -> Vec<(f32, usize)> {
    let mut d = vec![(f32::INFINITY, usize::MAX); q.asal.len()];
    let mut antre = std::collections::BinaryHeap::new();
    for i in dari { d[i] = (0.0, i); antre.push((std::cmp::Reverse(0u32), i)); }
    while let Some((std::cmp::Reverse(k), i)) = antre.pop() {
        let (di, awal) = d[i];
        if k > (di * 64.0) as u32 { continue; }
        for &(o, _) in &q.tetangga[i] {
            let (a, b) = (q.asal[i], q.asal[o]);
            let n = di + ((a[0] - b[0]).powi(2) + (a[1] - b[1]).powi(2)).sqrt();
            if n < d[o].0 - 0.02 { d[o] = (n, awal); antre.push((std::cmp::Reverse((n * 64.0) as u32), o)); }
        }
    }
    d
}
/// Yang ada di balik paku diam ditahan pelan di tempatnya: tangan ditarik, kakinya jangan ikut berayun. Antara paku diam dan yang ditarik tetap bebas melentur
fn jangkarnya(q: &Jaring) -> Vec<f32> {
    let diam = |k: &&Paku| { let s = &k.titik[0]; let o = q.asal[s.0]; (k.ke[0] - o[0] + s.1[0]).abs() + (k.ke[1] - o[1] + s.1[1]).abs() < 0.01 && (k.sudut.is_nan() || k.sudut == 0.0) };
    let ada = |k: &&Paku| !k.titik.is_empty();
    let tetap = jauhnya(q, q.paku.iter().filter(ada).filter(diam).flat_map(|k| k.titik.iter().map(|t| t.0)));
    let geser = jauhnya(q, q.paku.iter().filter(ada).filter(|k| !diam(k)).flat_map(|k| k.titik.iter().map(|t| t.0)));
    // Sejauh apa dari tiap paku yang digerakkan bagiannya boleh ikut: kira-kira sampai tempat dia nempel ke batang badan.
    // Dipegang di tangan = seluruh lengannya, dipegang di muka = kepala dan lehernya. 0 = di dalam jangkauan, 1 = harus diam
    let mut luar = vec![f32::INFINITY; q.asal.len()];
    if q.lokal {
        for k in q.paku.iter().filter(ada).filter(|k| !diam(k)) {
            let d = jauhnya(q, k.titik.iter().map(|t| t.0));
            let inti = (0..d.len()).filter(|&i| d[i].0.is_finite()).max_by(|&a, &b| q.dalam[a].total_cmp(&q.dalam[b]));
            let r = inti.map_or(24.0, |i| (d[i].0 * 0.62).max(24.0));
            for (l, d) in luar.iter_mut().zip(&d) { if d.0.is_finite() { *l = l.min(((d.0 - r) / (r * 0.35)).clamp(0.0, 1.0)); } }
        }
    }
    (0..q.asal.len()).map(|i| {
        let ((a, awal), (b, _)) = (tetap[i], geser[i]);
        let jauh = if luar[i].is_finite() { 2.0 * luar[i] * luar[i] * (3.0 - 2.0 * luar[i]) } else { 0.0 };
        if b.is_infinite() { return 0.3; }
        if a.is_infinite() { return jauh; }
        let t = (((b - a) / geser[awal].0.max(1.0) - 0.3) / 0.7).clamp(0.0, 1.0);
        jauh.max(0.3 * t * t * (3.0 - 2.0 * t))
    }).collect()
}

/// Cholesky di dalam pitanya saja
fn faktorkan(q: &mut Jaring) {
    let (n, p) = (q.asal.len(), q.pita);
    let l = p + 1;
    let mut f = vec![0.0f32; n * l]; // f[i * l + p - (i - k)] = baris i kolom k
    for i in 0..n {
        f[i * l + p] = q.tetangga[i].iter().map(|t| t.1).sum::<f32>() + q.berat[i] + q.jangkar[i] + 2e-5; // yang tidak dipaku sama sekali tetap di tempatnya
        for &(o, k) in &q.tetangga[i] { if o < i { f[i * l + p - (i - o)] = -k; } }
    }
    for i in 0..n {
        let awal = i.saturating_sub(p);
        for k in awal..=i {
            let dari = awal.max(k.saturating_sub(p));
            let mut s = f[i * l + p - (i - k)];
            let m = k - dari;
            let (x, y) = (i * l + p - (i - dari), k * l + p - (k - dari));
            for c in 0..m { s -= f[x + c] * f[y + c]; }
            f[i * l + p - (i - k)] = if i == k { s.max(1e-9).sqrt() } else { s / f[k * l + p] };
        }
    }
    q.faktor = f;
}

fn satu([x, y]: [f32; 2]) -> [f32; 2] { let d = (x * x + y * y).sqrt(); if d > 1e-9 { [x / d, y / d] } else { [1.0, 0.0] } }

/// Diputar kali putaran. Kembali geseran terjauh di putaran terakhir, dalam titik peta
#[unsafe(no_mangle)]
pub extern "C" fn tarik(kali: usize) -> f32 {
    let q = j();
    let n = q.asal.len();
    if n == 0 || q.faktor.is_empty() { return 0.0; }
    let (p, l) = (q.pita, q.pita + 1);
    let mut b = vec![[0.0f32; 2]; n];
    let mut geser = 0.0;
    for _ in 0..kali {
        // Putaran tiap titik yang paling cocok dengan letak tetangganya sekarang, sebagai bilangan kompleks
        let kasar: Vec<[f32; 2]> = (0..n).map(|i| {
            let (mut c, mut s) = (1e-6, 0.0);
            for &(o, k) in &q.tetangga[i] {
                let (a, d) = ([q.asal[o][0] - q.asal[i][0], q.asal[o][1] - q.asal[i][1]], [q.kini[o][0] - q.kini[i][0], q.kini[o][1] - q.kini[i][1]]);
                c += k * (a[0] * d[0] + a[1] * d[1]); s += k * (a[0] * d[1] - a[1] * d[0]);
            }
            satu([c, s])
        }).collect();
        // Dirata-rata dengan tetangganya, supaya lenturnya melengkung mulus dan tidak menumpuk di satu titik
        for i in 0..n { let mut r = kasar[i]; let t = &q.tetangga[i]; let k = 0.6 / t.len().max(1) as f32; for &(o, _) in t { r[0] += kasar[o][0] * k; r[1] += kasar[o][1] * k; } q.putar[i] = satu(r); }
        for i in 0..n {
            let w = q.jangkar[i] + 2e-5; let mut r = [q.asal[i][0] * w, q.asal[i][1] * w];
            for &(o, k) in &q.tetangga[i] {
                let a = [q.asal[i][0] - q.asal[o][0], q.asal[i][1] - q.asal[o][1]];
                let (c, s) = ((q.putar[i][0] + q.putar[o][0]) * 0.5 * k, (q.putar[i][1] + q.putar[o][1]) * 0.5 * k);
                r[0] += c * a[0] - s * a[1]; r[1] += s * a[0] + c * a[1];
            }
            b[i] = r;
        }
        for k in &q.paku {
            let [c, s] = if k.sudut.is_nan() {
                let (mut c, mut s, mut t) = (1e-6, 0.0, [0.0f32; 2]);
                let m = k.titik.len() as f32;
                let mut o0 = [0.0f32; 2];
                for (v, o, _) in &k.titik { t[0] += q.kini[*v][0] / m; t[1] += q.kini[*v][1] / m; o0[0] += o[0] / m; o0[1] += o[1] / m; }
                for (v, o, _) in &k.titik { let (a, d) = ([o[0] - o0[0], o[1] - o0[1]], [q.kini[*v][0] - t[0], q.kini[*v][1] - t[1]]); c += a[0] * d[0] + a[1] * d[1]; s += a[0] * d[1] - a[1] * d[0]; }
                satu([c, s])
            } else { [k.sudut.cos(), k.sudut.sin()] };
            for (v, o, w) in &k.titik { b[*v][0] += w * (k.ke[0] + c * o[0] - s * o[1]); b[*v][1] += w * (k.ke[1] + s * o[0] + c * o[1]); }
        }
        let f = &q.faktor;
        for i in 0..n {
            let a = i.saturating_sub(p); let g = i * l + p - (i - a); let mut r = b[i];
            for (k, w) in f[g..g + i - a].iter().enumerate() { r[0] -= w * b[a + k][0]; r[1] -= w * b[a + k][1]; }
            let d = f[i * l + p]; b[i] = [r[0] / d, r[1] / d];
        }
        for i in (0..n).rev() {
            let d = f[i * l + p]; let r = [b[i][0] / d, b[i][1] / d]; b[i] = r;
            let a = i.saturating_sub(p); let g = i * l + p - (i - a);
            for (k, w) in f[g..g + i - a].iter().enumerate() { b[a + k][0] -= w * r[0]; b[a + k][1] -= w * r[1]; }
        }
        geser = q.kini.iter().zip(&b).fold(0.0f32, |m, (a, b)| m.max((a[0] - b[0]).abs()).max((a[1] - b[1]).abs()));
        q.kini.copy_from_slice(&b);
    }
    geser
}
/// Balik ke letak asalnya
#[unsafe(no_mangle)]
pub extern "C" fn semula() { let q = j(); q.kini.copy_from_slice(&q.asal); q.putar.fill([1.0, 0.0]); }
/// Seberapa melar: beda panjang garis jaring yang paling parah satu persennya
#[unsafe(no_mangle)]
pub extern "C" fn melar() -> f32 {
    let q = j();
    let d = |a: [f32; 2], b: [f32; 2]| ((a[0] - b[0]).powi(2) + (a[1] - b[1]).powi(2)).sqrt();
    let mut v: Vec<f32> = (0..q.asal.len()).flat_map(|i| q.tetangga[i].iter().filter(move |t| t.0 > i).map(move |t| (i, t.0))).map(|(a, b)| (d(q.kini[a], q.kini[b]) / d(q.asal[a], q.asal[b]) - 1.0).abs()).collect();
    if v.is_empty() { return 0.0; }
    v.sort_by(|a, b| b.total_cmp(a)); v[v.len() / 100]
}
