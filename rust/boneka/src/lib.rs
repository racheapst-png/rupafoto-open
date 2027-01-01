// Badan yang bisa ditekuk: satu gambar benda (latarnya transparan) dibagi jadi ratusan segitiga kecil, sendinya dicari sendiri dari bentuknya,
// lalu digeser sekaku mungkin (as-rigid-as-possible), jadi yang ditarik cuma bagian itu dan sisanya tidak ikut melar. Semua dihitung prosesor.
use std::{cell::UnsafeCell, slice::from_raw_parts_mut as tulis};

type V = [f32; 2];
fn beda(a: V, b: V) -> V { [a[0] - b[0], a[1] - b[1]] }
fn panjang(a: V) -> f32 { (a[0] * a[0] + a[1] * a[1]).sqrt() }

#[derive(Clone, Copy)]
struct Sendi { v: usize, induk: i32 }

#[derive(Default)]
struct Badan {
    lapis: Vec<(usize, usize, Vec<f32>)>, // gambarnya, makin ke belakang makin kecil (dipakai waktu bendanya dikecilkan)
    asal: Vec<V>, rehat: Vec<V>, kini: Vec<V>, // titik di gambar, titik sesudah dipanjangkan atau dipendekkan, titik sekarang
    segi: Vec<[u32; 3]>, tetangga: Vec<Vec<u32>>, sendi: Vec<Sendi>, milik: Vec<usize>, // milik = sendi terdekat lewat dalam badan
    tebal: Vec<f32>, dalam: Vec<f32>, tahan: Vec<(usize, V)>, keluar: Vec<f32>,
}

struct Simpan(UnsafeCell<Option<Badan>>);
unsafe impl Sync for Simpan {}
static BADAN: Simpan = Simpan(UnsafeCell::new(None));
fn badan() -> &'static mut Badan { unsafe { (*BADAN.0.get()).get_or_insert_with(Badan::default) } }

#[unsafe(no_mangle)]
pub extern "C" fn ambil(n: usize) -> *mut u8 { let mut v = vec![0u32; n.div_ceil(4)]; let p = v.as_mut_ptr(); std::mem::forget(v); p as *mut u8 }
#[unsafe(no_mangle)]
pub unsafe extern "C" fn lepas(p: *mut u8, n: usize) { unsafe { drop(Vec::from_raw_parts(p as *mut u32, 0, n.div_ceil(4))) } }

// Jarak terpendek lewat dalam badan. ongkos(ke) mengalikan panjang langkahnya
fn jalan(b: &Badan, dari: &[usize], ongkos: impl Fn(usize) -> f32) -> (Vec<f32>, Vec<i32>) {
    use std::{cmp::Reverse, collections::BinaryHeap};
    let (mut d, mut asal, mut antre) = (vec![f32::INFINITY; b.asal.len()], vec![-1i32; b.asal.len()], BinaryHeap::new());
    for &i in dari { d[i] = 0.0; antre.push(Reverse((0u32, i))); }
    while let Some(Reverse((k, i))) = antre.pop() {
        if f32::from_bits(k) > d[i] { continue; } // angka tak negatif: urutan bitnya sama dengan urutan nilainya
        for &j in &b.tetangga[i] { let j = j as usize; let n = d[i] + panjang(beda(b.asal[i], b.asal[j])) * ongkos(j); if n < d[j] { d[j] = n; asal[j] = i as i32; antre.push(Reverse((n.to_bits(), j))); } }
    }
    (d, asal)
}

// Gambar RGBA w x h dipasangi jaring. Kembali jumlah sendinya, 0 = gambarnya kosong
#[unsafe(no_mangle)]
pub unsafe extern "C" fn pasang(p: *mut u8, w: usize, h: usize, rapat: usize) -> usize {
    let g = unsafe { tulis(p, w * h * 4) };
    let b = badan(); *b = Badan::default();
    b.lapis.push((w, h, g.chunks_exact(4).flat_map(|c| { let a = c[3] as f32 / 255.0; [c[0] as f32 * a, c[1] as f32 * a, c[2] as f32 * a, c[3] as f32] }).collect()));
    while b.lapis.len() < 4 {
        let (lw, lh, l) = b.lapis.last().unwrap(); let (nw, nh) = (lw / 2, lh / 2); if nw < 8 || nh < 8 { break; }
        let mut n = vec![0.0; nw * nh * 4];
        for y in 0..nh { for x in 0..nw { for c in 0..4 { let i = (y * 2 * lw + x * 2) * 4 + c; n[(y * nw + x) * 4 + c] = (l[i] + l[i + 4] + l[i + lw * 4] + l[i + lw * 4 + 4]) / 4.0; } } }
        b.lapis.push((nw, nh, n));
    }
    let s = (w.max(h) as f32 / rapat as f32).max(2.0); let (kw, kh) = ((w as f32 / s).ceil() as usize, (h as f32 / s).ceil() as usize);
    let mut nomor = vec![u32::MAX; (kw + 1) * (kh + 1)]; let mut petak = vec![false; kw * kh];
    for y in 0..h { for x in 0..w { if g[(y * w + x) * 4 + 3] > 24 { petak[(y as f32 / s) as usize * kw + (x as f32 / s) as usize] = true; } } }
    // Kotak yang cuma kena sudutnya sedikit pun ikut, supaya pinggirnya tidak terpotong
    for y in 0..h { for x in 0..w { if g[(y * w + x) * 4 + 3] > 0 { let (px, py) = ((x as f32 / s) as usize, (y as f32 / s) as usize); if !petak[py * kw + px] { petak[py * kw + px] = true; } } } }
    for y in 0..kh { for x in 0..kw { if petak[y * kw + x] {
        let mut q = [0u32; 4];
        for (k, (dx, dy)) in [(0, 0), (1, 0), (1, 1), (0, 1)].into_iter().enumerate() { let i = (y + dy) * (kw + 1) + x + dx; if nomor[i] == u32::MAX { nomor[i] = b.asal.len() as u32; b.asal.push([(x + dx) as f32 * s, (y + dy) as f32 * s]); } q[k] = nomor[i]; }
        if (x + y) & 1 == 0 { b.segi.push([q[0], q[1], q[2]]); b.segi.push([q[0], q[2], q[3]]); } else { b.segi.push([q[0], q[1], q[3]]); b.segi.push([q[1], q[2], q[3]]); }
    } } }
    if b.asal.is_empty() { return 0; }
    b.tetangga = vec![vec![]; b.asal.len()];
    let mut sambung = |a: u32, c: u32| if !b.tetangga[a as usize].contains(&c) { b.tetangga[a as usize].push(c); b.tetangga[c as usize].push(a); };
    // Dua diagonalnya disambung, supaya kakunya sama ke semua arah
    for y in 0..kh { for x in 0..kw { if petak[y * kw + x] { let i = y * (kw + 1) + x; let q = [nomor[i], nomor[i + 1], nomor[i + kw + 2], nomor[i + kw + 1]]; for (m, n) in [(0, 1), (1, 2), (2, 3), (3, 0), (0, 2), (1, 3)] { sambung(q[m], q[n]); } } } }
    b.rehat = b.asal.clone(); b.kini = b.asal.clone();
    // Yang tersambung paling banyak itulah badannya; potongan lain (percikan, kumis) ikut titik terdekatnya
    tulang(b, s, g, w, h); b.sendi.len()
}

fn tulang(b: &mut Badan, s: f32, g: &[u8], w: usize, h: usize) {
    let n = b.asal.len();
    let penuh = |v: V| { let (x, y) = (v[0] as usize, v[1] as usize); x < w && y < h && g[(y * w + x) * 4 + 3] > 128 };
    let tepi: Vec<usize> = (0..n).filter(|&i| !penuh(b.asal[i]) || b.tetangga[i].len() < 8).collect();
    let (dalam, _) = jalan(b, &tepi, |_| 1.0); // seberapa jauh dari pinggir
    let dalam: Vec<f32> = dalam.iter().map(|&d| if d.is_finite() { d } else { 0.0 }).collect();
    let tengah = (0..n).max_by(|&i, &j| dalam[i].total_cmp(&dalam[j])).unwrap();
    let ongkos = |j: usize| 1.0 / (0.15 + dalam[j] / s).powi(2); // jalannya dibuat lewat tengah-tengah badan
    let (_, balik) = jalan(b, &[tengah], ongkos);
    let ukuran = b.asal.iter().fold([f32::MAX, f32::MAX, 0.0f32, 0.0f32], |k, v| [k[0].min(v[0]), k[1].min(v[1]), k[2].max(v[0]), k[3].max(v[1])]);
    let besar = panjang([ukuran[2] - ukuran[0], ukuran[3] - ukuran[1]]);
    let mut pakai = vec![-1i32; n]; b.sendi.push(Sendi { v: tengah, induk: -1 }); pakai[tengah] = 0;
    // Ujungnya dicari satu per satu: yang paling jauh dari semua tulang yang sudah ada (kepala, ekor, kaki)
    let mut ada = vec![tengah];
    while b.sendi.len() < 40 {
        let (d, _) = jalan(b, &ada, |_| 1.0);
        let Some(u) = (0..n).filter(|&i| d[i].is_finite()).max_by(|&i, &j| (d[i] - dalam[i]).total_cmp(&(d[j] - dalam[j]))) else { break };
        // Yang menonjol cuma sedikit bukan anggota badan
        let mut lebar = u; for _ in 0..200 { if ada.contains(&lebar) { break; } let k = balik[lebar]; if k < 0 { break; } lebar = k as usize; }
        if d[u] < (besar * 0.11).max(dalam[lebar] * 1.45) { break; }
        let mut jejak = vec![u]; let mut i = u;
        while pakai[i] < 0 && balik[i] >= 0 && !ada.contains(&i) { i = balik[i] as usize; jejak.push(i); }
        if pakai[i] < 0 && !ada.contains(&i) { break; }
        // Dari badan ke ujung: sendi tiap jarak tertentu, paling sedikit satu di tengah dan satu di ujung
        let mulai = if pakai[i] >= 0 { pakai[i] as usize } else { let t = b.asal[i]; (0..b.sendi.len()).min_by(|&x, &y| panjang(beda(b.asal[b.sendi[x].v], t)).total_cmp(&panjang(beda(b.asal[b.sendi[y].v], t)))).unwrap() };
        jejak.reverse(); let total: f32 = jejak.windows(2).map(|p| panjang(beda(b.asal[p[0]], b.asal[p[1]]))).sum();
        let ruas = (total / (besar * 0.13)).round().clamp(1.0, 5.0); let (mut maju, mut ke, mut induk) = (0.0, 1.0, mulai);
        for p in jejak.windows(2) {
            maju += panjang(beda(b.asal[p[0]], b.asal[p[1]])); ada.push(p[1]);
            if maju >= total * ke / ruas - s * 0.6 && ke < ruas && pakai[p[1]] < 0 || p[1] == u { b.sendi.push(Sendi { v: p[1], induk: induk as i32 }); induk = b.sendi.len() - 1; pakai[p[1]] = induk as i32; ke += 1.0; }
        }
        ada.push(u);
    }
    b.dalam = dalam; bagi(b);
}

// Tiap titik jaring ikut sendi terdekatnya, diukur lewat dalam badan
fn bagi(b: &mut Badan) {
    let n = b.asal.len(); b.tebal = b.sendi.iter().map(|s| b.dalam[s.v]).collect();
    b.milik = vec![0; n]; let mut dekat = vec![f32::INFINITY; n];
    for k in 0..b.sendi.len() { let (d, _) = jalan(b, &[b.sendi[k].v], |_| 1.0); for i in 0..n { if d[i] < dekat[i] { dekat[i] = d[i]; b.milik[i] = k; } } }
    for i in 0..n { if dekat[i].is_infinite() { b.milik[i] = (0..b.sendi.len()).min_by(|&x, &y| panjang(beda(b.asal[b.sendi[x].v], b.asal[i])).total_cmp(&panjang(beda(b.asal[b.sendi[y].v], b.asal[i])))).unwrap(); } }
}

// Rangka yang sudah ditandai (n sendi: x, y, induk; yang pertama pusatnya, induk selalu sebelum anaknya) menggantikan yang ditemukan sendiri
#[unsafe(no_mangle)]
pub unsafe extern "C" fn rangka(p: *mut f32, n: usize) {
    let t = unsafe { tulis(p, n * 3) }; let b = badan(); let sendi = t.chunks_exact(3).map(|t| Sendi { v: dekat(b, [t[0], t[1]]), induk: t[2] as i32 }).collect(); b.sendi = sendi; bagi(b);
}
fn dekat(b: &Badan, t: V) -> usize { (0..b.asal.len()).min_by(|&i, &j| panjang(beda(b.asal[i], t)).total_cmp(&panjang(beda(b.asal[j], t)))).unwrap() }

// Sendi ke-i: 0 x, 1 y (letaknya sekarang), 2 induknya, 3 x asal, 4 y asal, 5 tebal badannya di situ
#[unsafe(no_mangle)]
pub extern "C" fn sendi(i: usize, apa: usize) -> f32 { let b = badan(); let s = b.sendi[i]; match apa { 0 => b.kini[s.v][0], 1 => b.kini[s.v][1], 2 => s.induk as f32, 3 => b.asal[s.v][0], 4 => b.asal[s.v][1], _ => b.tebal[i] } }

fn turunan(b: &Badan, i: usize) -> Vec<bool> { let mut t = vec![false; b.sendi.len()]; t[i] = true; for k in i + 1..t.len() { let p = b.sendi[k].induk; t[k] = p >= 0 && t[p as usize]; } t }

// Ruas dari induknya ke sendi i dipanjangkan atau dipendekkan kali f. Yang sesudahnya ikut pindah, ukurannya tetap
#[unsafe(no_mangle)]
pub extern "C" fn ukur(i: usize, f: f32) {
    let b = badan(); if b.sendi[i].induk < 0 { return; }
    let (a, c) = (b.rehat[b.sendi[b.sendi[i].induk as usize].v], b.rehat[b.sendi[i].v]); let arah = beda(c, a); let p2 = arah[0] * arah[0] + arah[1] * arah[1]; if p2 < 1.0 { return; }
    let ikut = turunan(b, i); let induk = b.sendi[i].induk as usize;
    let mut bobot: Vec<f32> = (0..b.asal.len()).map(|v| { let q = beda(b.rehat[v], a); let t = ((q[0] * arah[0] + q[1] * arah[1]) / p2).clamp(0.0, 1.0); if ikut[b.milik[v]] { if b.milik[v] == i { t } else { 1.0 } } else if b.milik[v] == induk { t.min(0.5) } else { 0.0 } }).collect();
    // Peralihannya diratakan, supaya pangkalnya tidak patah
    for _ in 0..3 { bobot = (0..bobot.len()).map(|v| { let t = &b.tetangga[v]; (bobot[v] + t.iter().map(|&j| bobot[j as usize]).sum::<f32>()) / (1 + t.len()) as f32 }).collect(); }
    for v in 0..bobot.len() { for k in 0..2 { let g = arah[k] * (f - 1.0) * bobot[v]; b.rehat[v][k] += g; b.kini[v][k] += g; } }
}

#[unsafe(no_mangle)]
pub extern "C" fn bebaskan() { badan().tahan.clear(); }
#[unsafe(no_mangle)]
pub extern "C" fn tahan(i: usize, x: f32, y: f32) { let b = badan(); let v = b.sendi[i].v; b.tahan.push((v, [x, y])); }
// Titik mana pun di gambarnya dipegang, bukan cuma sendinya
#[unsafe(no_mangle)]
pub extern "C" fn pegang(ax: f32, ay: f32, x: f32, y: f32) { let b = badan(); let v = dekat(b, [ax, ay]); let g = beda(b.asal[v], [ax, ay]); b.tahan.push((v, [x + g[0], y + g[1]])); }
// Seberapa melar jaringnya sekarang: 0 = tidak sama sekali. Diambil dari satu persen yang paling parah
#[unsafe(no_mangle)]
pub extern "C" fn regang() -> f32 {
    let b = badan(); let mut r = vec![]; for i in 0..b.asal.len() { for &j in &b.tetangga[i] { let j = j as usize; if j > i { r.push((panjang(beda(b.kini[i], b.kini[j])) / panjang(beda(b.rehat[i], b.rehat[j])).max(1e-3) - 1.0).abs()); } } }
    if r.is_empty() { return 0.0; } r.sort_by(f32::total_cmp); r[r.len() * 99 / 100]
}
#[unsafe(no_mangle)]
pub extern "C" fn semula() { let b = badan(); b.rehat = b.asal.clone(); b.kini = b.asal.clone(); b.tahan.clear(); }

// Sendi yang ditahan ditaruh di tempatnya, sisanya ikut sekaku mungkin
#[unsafe(no_mangle)]
pub extern "C" fn tekuk(kali: usize) {
    let b = badan(); let n = b.asal.len(); if b.tahan.is_empty() { return; }
    const KUAT: f32 = 60.0; let mut berat = vec![0.0f32; n]; for &(v, _) in &b.tahan { berat[v] += KUAT; }
    let mut putar = vec![[1.0f32, 0.0]; n];
    for _ in 0..kali {
        for i in 0..n { // putaran terbaik di tiap titik
            let (mut c, mut s) = (0.0, 0.0);
            for &j in &b.tetangga[i] { let (p, q) = (beda(b.rehat[i], b.rehat[j as usize]), beda(b.kini[i], b.kini[j as usize])); c += p[0] * q[0] + p[1] * q[1]; s += p[0] * q[1] - p[1] * q[0]; }
            let m = (c * c + s * s).sqrt(); putar[i] = if m > 1e-9 { [c / m, s / m] } else { [1.0, 0.0] };
        }
        let mut kanan = vec![[0.0f32; 2]; n];
        for i in 0..n { for &j in &b.tetangga[i] { let j = j as usize; let p = beda(b.rehat[i], b.rehat[j]); let (c, s) = (putar[i][0] + putar[j][0], putar[i][1] + putar[j][1]); kanan[i][0] += (c * p[0] - s * p[1]) / 2.0; kanan[i][1] += (s * p[0] + c * p[1]) / 2.0; } }
        for &(v, t) in &b.tahan { kanan[v][0] += KUAT * t[0]; kanan[v][1] += KUAT * t[1]; }
        // Letak barunya: gradien sekawan, mulai dari letak sekarang
        let kali_a = |x: &[V]| -> Vec<V> { (0..n).map(|i| { let mut o = [(b.tetangga[i].len() as f32 + berat[i]) * x[i][0], (b.tetangga[i].len() as f32 + berat[i]) * x[i][1]]; for &j in &b.tetangga[i] { o[0] -= x[j as usize][0]; o[1] -= x[j as usize][1]; } o }).collect() };
        let dalam = |x: &[V], y: &[V]| x.iter().zip(y).fold(0.0f64, |s, (a, c)| s + (a[0] * c[0] + a[1] * c[1]) as f64);
        let ax = kali_a(&b.kini); let mut r: Vec<V> = (0..n).map(|i| beda(kanan[i], ax[i])).collect(); let pra = |r: &[V]| -> Vec<V> { r.iter().enumerate().map(|(i, v)| { let d = b.tetangga[i].len() as f32 + berat[i]; [v[0] / d, v[1] / d] }).collect() };
        let mut z = pra(&r); let mut p = z.clone(); let mut rz = dalam(&r, &z);
        for _ in 0..40 {
            if rz < n as f64 * 1e-6 { break; }
            let ap = kali_a(&p); let a = (rz / dalam(&p, &ap)) as f32;
            for i in 0..n { for k in 0..2 { b.kini[i][k] += a * p[i][k]; r[i][k] -= a * ap[i][k]; } }
            z = pra(&r); let baru = dalam(&r, &z); let bt = (baru / rz) as f32; rz = baru; for i in 0..n { for k in 0..2 { p[i][k] = z[i][k] + bt * p[i][k]; } }
        }
    }
}

// Dilengkungkan mulus sepanjang garis a ke c: sebelum a diam, di antaranya jadi busur, sesudah c lurus mengikuti ujung busurnya
#[unsafe(no_mangle)]
pub extern "C" fn lengkung(ax: f32, ay: f32, cx: f32, cy: f32, sudut: f32) {
    let l = panjang([cx - ax, cy - ay]); if l < 1.0 || sudut.abs() < 1e-4 { return; } let u = [(cx - ax) / l, (cy - ay) / l];
    // Belokannya mulai dari nol lalu makin tajam, jadi tidak ada patahan di pangkalnya: sudut(t) = sudut * t * t * (3 - 2t)
    let langkah = 64; let mut jejak = vec![[0.0f32; 3]; langkah + 1];
    for i in 1..=langkah { let t = (i as f32 - 0.5) / langkah as f32; let q = sudut * t * t * (3.0 - 2.0 * t); let d = l / langkah as f32; let j = jejak[i - 1]; let t = i as f32 / langkah as f32; jejak[i] = [j[0] + q.cos() * d, j[1] + q.sin() * d, sudut * t * t * (3.0 - 2.0 * t)]; }
    for v in badan().kini.iter_mut() {
        let p = [v[0] - ax, v[1] - ay]; let (s, n) = (p[0] * u[0] + p[1] * u[1], p[1] * u[0] - p[0] * u[1]); if s <= 0.0 { continue; }
        let t = (s / l).min(1.0) * langkah as f32; let i = (t as usize).min(langkah - 1); let f = t - i as f32; let (a, b) = (jejak[i], jejak[i + 1]); let mut q = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; let r = a[2] + (b[2] - a[2]) * f;
        let lebih = (s - l).max(0.0); q[0] += r.cos() * lebih - r.sin() * n; q[1] += r.sin() * lebih + r.cos() * n;
        *v = [ax + q[0] * u[0] - q[1] * u[1], ay + q[0] * u[1] + q[1] * u[0]];
    }
}

// Letak semua titiknya, untuk disimpan dan dikembalikan: 0 sekarang, 1 sesudah dipanjangkan
#[unsafe(no_mangle)]
pub extern "C" fn titik(apa: usize) -> *mut f32 { let b = badan(); (if apa == 0 { b.kini.as_mut_ptr() } else { b.rehat.as_mut_ptr() }) as *mut f32 }
#[unsafe(no_mangle)]
pub extern "C" fn banyak() -> usize { badan().kini.len() }

// Batas bendanya sekarang: 0 kiri, 1 atas, 2 kanan, 3 bawah
#[unsafe(no_mangle)]
pub extern "C" fn batas(k: usize) -> f32 { let b = badan(); b.kini.iter().fold(if k < 2 { f32::MAX } else { f32::MIN }, |m, v| if k < 2 { m.min(v[k]) } else { m.max(v[k - 2]) }) }

// Digambar ke RGBA lw x lh. m = [a, b, c, d, e, f] seperti matriks kanvas
#[unsafe(no_mangle)]
pub unsafe extern "C" fn lukis(p: *mut u8, lw: usize, lh: usize, m: *mut f32) {
    let (o, m) = unsafe { (tulis(p, lw * lh * 4), tulis(m, 6)) };
    let b = badan(); b.keluar.clear(); b.keluar.resize(lw * lh * 4, 0.0);
    let kecil = (m[0] * m[3] - m[1] * m[2]).abs().sqrt(); let mut l = 0; while l + 1 < b.lapis.len() && kecil * (1 << l) as f32 <= 0.5 { l += 1; }
    let (gw, gh, g) = &b.lapis[l]; let bagi = 1.0 / (1 << l) as f32;
    let t: Vec<V> = b.kini.iter().map(|v| [m[0] * v[0] + m[2] * v[1] + m[4], m[1] * v[0] + m[3] * v[1] + m[5]]).collect();
    for s in &b.segi {
        let mut q = [s[0] as usize, s[1] as usize, s[2] as usize]; let mut luas = silang(t[q[0]], t[q[1]], t[q[2]]); if luas.abs() < 1e-6 { continue; }
        if luas < 0.0 { q.swap(1, 2); luas = -luas; }
        let (a, c, d) = (t[q[0]], t[q[1]], t[q[2]]);
        let (x0, x1) = (a[0].min(c[0]).min(d[0]).floor().max(0.0) as usize, a[0].max(c[0]).max(d[0]).ceil().clamp(0.0, lw as f32) as usize); let (y0, y1) = (a[1].min(c[1]).min(d[1]).floor().max(0.0) as usize, a[1].max(c[1]).max(d[1]).ceil().clamp(0.0, lh as f32) as usize);
        // Titik yang persis di garis cuma milik satu segitiga, jadi tidak ada garis dobel di sambungannya
        let punya = |u: V, v: V| { let e = beda(v, u); e[1] < 0.0 || e[1] == 0.0 && e[0] > 0.0 };
        let (pa, pc, pd) = (punya(c, d), punya(d, a), punya(a, c)); let (ua, uc, ud) = (b.asal[q[0]], b.asal[q[1]], b.asal[q[2]]);
        for y in y0..y1 { for x in x0..x1 {
            let i = [x as f32 + 0.5, y as f32 + 0.5]; let (wa, wc, wd) = (silang(c, d, i), silang(d, a, i), silang(a, c, i));
            if !((wa > 0.0 || wa == 0.0 && pa) && (wc > 0.0 || wc == 0.0 && pc) && (wd > 0.0 || wd == 0.0 && pd)) { continue; }
            let (u, v) = (((ua[0] * wa + uc[0] * wc + ud[0] * wd) / luas * bagi - 0.5).max(0.0), ((ua[1] * wa + uc[1] * wc + ud[1] * wd) / luas * bagi - 0.5).max(0.0));
            let (ix, iy) = ((u as usize).min(gw - 1), (v as usize).min(gh - 1)); let (jx, jy) = ((ix + 1).min(gw - 1), (iy + 1).min(gh - 1)); let (fx, fy) = ((u - ix as f32).min(1.0), (v - iy as f32).min(1.0));
            let k = [(iy * gw + ix) * 4, (iy * gw + jx) * 4, (jy * gw + ix) * 4, (jy * gw + jx) * 4]; let f = [(1.0 - fx) * (1.0 - fy), fx * (1.0 - fy), (1.0 - fx) * fy, fx * fy];
            let ambil = |c: usize| g[k[0] + c] * f[0] + g[k[1] + c] * f[1] + g[k[2] + c] * f[2] + g[k[3] + c] * f[3];
            let al = ambil(3); if al < 0.5 { continue; }
            let o = &mut b.keluar[(y * lw + x) * 4..][..4]; let sisa = 1.0 - al / 255.0; for c in 0..4 { o[c] = ambil(c) + o[c] * sisa; }
        } }
    }
    for (o, k) in o.chunks_exact_mut(4).zip(b.keluar.chunks_exact(4)) { let a = k[3]; if a < 0.5 { o.fill(0); continue; } for c in 0..3 { o[c] = (k[c] / a * 255.0 + 0.5).min(255.0) as u8; } o[3] = (a + 0.5).min(255.0) as u8; }
}
fn silang(a: V, b: V, c: V) -> f32 { (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) }
