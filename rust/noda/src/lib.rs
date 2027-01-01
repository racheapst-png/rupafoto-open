//! Percantik: jerawat yang ditandai jaringannya (web/noda.js) diganti kulit bersih di sekitarnya.
//! Warna dan terangnya diisi dari pinggir ke tengah, jadi sisi terang dan teduh wajahnya tetap. Pori-porinya disalin dari kulit bersih terdekat, supaya tidak licin.
//! Mesin sendiri, terpisah dari rust/src: baru diunduh waktu Percantik dinyalakan, jadi halamannya tidak ikut berat.
use core::slice::{from_raw_parts as see, from_raw_parts_mut as edit};

type C = [f32; 4];
const RAPAT: (f32, f32) = (0.3, 0.42);
fn halus(a: f32, b: f32, x: f32) -> f32 { let t = ((x - a) / (b - a)).clamp(0., 1.); t * t * (3. - 2. * t) }
#[unsafe(no_mangle)]
pub extern "C" fn ambil(n: usize) -> *mut u8 { let mut v = Vec::<u64>::with_capacity(n.div_ceil(8)); let p = v.as_mut_ptr(); core::mem::forget(v); p as *mut u8 }

/// Rata-rata kotak (2r + 1) x (2r + 1) dua kali, hampir sehalus Gauss. Pinggirnya diulang
#[inline(never)]
fn rata(s: &[f32], w: usize, h: usize, r: usize) -> Vec<f32> {
    let (mut a, mut b, k) = (s.to_vec(), vec![0f32; w * h], 1. / (2 * r + 1) as f64);
    for _ in 0..2 {
        for (o, s) in b.chunks_exact_mut(w).zip(a.chunks_exact(w)) {
            let mut t = s[0] as f64 * (r + 1) as f64 + (1..=r).map(|i| s[i.min(w - 1)] as f64).sum::<f64>();
            for i in 0..w { o[i] = (t * k) as f32; t += s[(i + r + 1).min(w - 1)] as f64 - s[i.saturating_sub(r)] as f64; }
        }
        let mut t: Vec<f64> = (0..w).map(|x| b[x] as f64 * (r + 1) as f64 + (1..=r).map(|i| b[i.min(h - 1) * w + x] as f64).sum::<f64>()).collect();
        for y in 0..h {
            let (o, n, l) = (&mut a[y * w..][..w], &b[(y + r + 1).min(h - 1) * w..][..w], &b[y.saturating_sub(r) * w..][..w]);
            for x in 0..w { o[x] = (t[x] * k) as f32; t[x] += n[x] as f64 - l[x] as f64; }
        }
    }
    a
}

/// Ubah ukuran secara halus, tengah titik bertemu tengah titik
#[inline(never)]
fn ukuran(s: &[C], w: usize, h: usize, ow: usize, oh: usize) -> Vec<C> {
    let letak = |i: usize, o: usize, n: usize| { let t = ((i as f32 + 0.5) * n as f32 / o as f32 - 0.5).clamp(0., (n - 1) as f32); (t as usize, (t as usize + 1).min(n - 1), t.fract()) };
    let kol: Vec<_> = (0..ow).map(|x| letak(x, ow, w)).collect();
    let mut out = Vec::with_capacity(ow * oh);
    for y in 0..oh {
        let (a, b, v) = letak(y, oh, h);
        for &(l, r, u) in &kol { out.push(core::array::from_fn(|j| { let f = |y: usize| s[y * w + l][j] * (1. - u) + s[y * w + r][j] * u; f(a) * (1. - v) + f(b) * v })); }
    }
    out
}

/// Yang bobotnya nol diisi dari sekelilingnya: dikecilkan terus sampai lubangnya hilang, lalu dibesarkan lagi sambil diratakan
fn isi(s: &mut [C], w: usize, h: usize) {
    if w > 2 && h > 2 {
        let (a, b) = (w.div_ceil(2), h.div_ceil(2));
        let mut k = vec![[0f32; 4]; a * b];
        for (i, c) in s.iter().enumerate() { let t = &mut k[i / w / 2 * a + i % w / 2]; for j in 0..3 { t[j] += c[j] * c[3]; } t[3] += c[3]; }
        for t in &mut k { if t[3] > 0. { let n = t[3]; for v in &mut t[..3] { *v /= n; } t[3] = 1.; } }
        isi(&mut k, a, b);
        let o = ukuran(&k, a, b, w, h);
        for (c, o) in s.iter_mut().zip(&o) { if c[3] == 0. { c[..3].copy_from_slice(&o[..3]); } }
    } else {
        let n = s.iter().map(|c| c[3]).sum::<f32>().max(1.);
        let m: [f32; 3] = core::array::from_fn(|j| s.iter().map(|c| c[j] * c[3]).sum::<f32>() / n);
        for c in s.iter_mut() { if c[3] == 0. { c[..3].copy_from_slice(&m); } }
    }
    for _ in 0..6 { for i in 0..w * h {
        if s[i][3] > 0. { continue; }
        let (x, y) = (i % w, i / w);
        let at = [if x > 0 { i - 1 } else { i }, if x + 1 < w { i + 1 } else { i }, if y > 0 { i - w } else { i }, if y + 1 < h { i + w } else { i }];
        for j in 0..3 { s[i][j] = at.iter().map(|k| s[*k][j]).sum::<f32>() / 4.; }
    } }
}

/// Jarak ke gumpalan terdekat yang masih dipakai (lebarnya di atas 0). id diisi gumpalan yang mana
fn jarak(id: &mut [u32], lebar: &[f32], w: usize, h: usize) -> Vec<f32> {
    let n = w * h;
    let mut d: Vec<f32> = id.iter().map(|k| if lebar[*k as usize] > 0. { 0. } else { 1e9 }).collect();
    for balik in [false, true] { for i in 0..n {
        let i = if balik { n - 1 - i } else { i };
        let (x, y) = ((i % w) as isize, (i / w) as isize);
        for (u, v, s) in [(-1, 0, 1.), (0, -1, 1.), (-1, -1, 1.4142), (1, -1, 1.4142)] {
            let (a, b) = if balik { (x - u, y - v) } else { (x + u, y + v) };
            if a < 0 || b < 0 || a >= w as isize || b >= h as isize { continue; }
            let j = b as usize * w + a as usize;
            if d[j] + s < d[i] { d[i] = d[j] + s; id[i] = id[j]; }
        }
    } }
    d
}
/// Letak titik terhadap elips x, y, lebar, tinggi yang terdekat: di bawah 1 = di dalamnya
fn elips(jaga: &[f32], x: f32, y: f32) -> f32 { jaga.chunks_exact(4).fold(9., |t, j| t.min((((x - j[0]) / j[2]).powi(2) + ((y - j[1]) / j[3]).powi(2)).sqrt())) }
fn terang(c: &[f32]) -> f32 { c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11 }

/// px = piksel RGBA w x h. p = peluang tiap titik pw x ph: [kulit, jerawat, tahi lalat, bukan kulit]. lalat = 1: tahi lalatnya ikut dihapus.
/// jaga = elips mata, hidung, dan mulut sebanyak nj: bentuknya tidak boleh berubah, jadi di situ cuma bintik kecil yang bulat yang dihapus.
/// tambah, kurang = yang harus ditambahkan dan dikurangkan ke fotonya, RGBA. Kembali berapa yang dihapus
#[unsafe(no_mangle)]
pub unsafe extern "C" fn tambal(px: *const u8, w: usize, h: usize, p: *const f32, pw: usize, ph: usize, lalat: u32, z: f32, jaga: *const f32, nj: usize, tambah: *mut u8, kurang: *mut u8) -> u32 {
    let n = w * h;
    let muka = unsafe { see(jaga, nj * 4) };
    let (px, tambah, kurang) = unsafe { (see(px, n * 4), edit(tambah, n * 4), edit(kurang, n * 4)) };
    for o in [&mut *tambah, &mut *kurang] { for c in o.chunks_exact_mut(4) { c.copy_from_slice(&[0, 0, 0, 255]); } }
    let q = ukuran(unsafe { see(p as *const C, pw * ph) }, pw, ph, w, h);
    let nilai = |i: usize| q[i][1] + if lalat > 0 { q[i][2] } else { 0. };
    // Gumpalannya: mulai dari yang yakin, melebar ke yang setengah yakin
    let (mut id, mut lebar, mut pusat, mut kecil, mut titik, mut antre) = (vec![0u32; n], vec![0f32], vec![[0f32; 2]], vec![false], vec![false], vec![]);
    for i in 0..n {
        if id[i] > 0 || nilai(i) < 0.55 { continue; }
        let k = lebar.len() as u32;
        let (mut luas, mut tengah, mut pencar, mut tahi) = (0, [0f32; 2], [0f32; 3], 0f32);
        id[i] = k; antre.push(i);
        while let Some(i) = antre.pop() {
            luas += 1;
            tahi += q[i][2] - q[i][1];
            let (x, y) = (i % w, i / w);
            tengah[0] += x as f32; tengah[1] += y as f32;
            for (p, v) in pencar.iter_mut().zip([x * x, y * y, x * y]) { *p += v as f32; }
            for (ya, j) in [(x > 0, i.wrapping_sub(1)), (x + 1 < w, i + 1), (y > 0, i.wrapping_sub(w)), (y + 1 < h, i + w)] { if ya && id[j] == 0 && nilai(j) > 0.3 { id[j] = k; antre.push(j); } }
        }
        let r = (luas as f32 / core::f32::consts::PI).sqrt();
        let (l, [cx, cy]) = (luas as f32, tengah.map(|t| t / luas as f32));
        let (a, b, c) = (pencar[0] / l - cx * cx, pencar[1] / l - cy * cy, pencar[2] / l - cx * cy);
        let (m, s) = ((a + b) * 0.5, ((a - b) * (a - b) * 0.25 + c * c).sqrt());
        titik.push(tahi > 0.);
        kecil.push(r < if tahi > 0. { 10. } else { 6. } * z && m + s < (m - s + 0.3) * 5.); // bulat, tidak memanjang seperti lipatan
        pusat.push([cx, cy]);
        lebar.push(if r < 1.2 * z { 0. } else { 2.2 * z + r.min(24. * z) * 0.3 }); // yang lebih kecil dari itu cuma bintik kamera
    }
    let gumpal = id.clone();
    let mut d = jarak(&mut id, &lebar, w, h);
    // Di sekelilingnya harus kulit, dan terangnya harus rata. Kalau tidak, itu garis rahang, cuping hidung, atau baju
    let mut inti = vec![[0f32; 4]; lebar.len()]; // warna tengah gumpalannya dan sekelilingnya: jumlah dan hijaunya
    let mut cincin = vec![[[0f32; 2]; 9]; lebar.len()]; // delapan arah: jumlah dan terangnya. Yang kesembilan: semua titiknya, dan yang kulit
    for i in 0..n {
        let k = id[i] as usize;
        if gumpal[i] > 0 && nilai(i) > 0.7 { let s = &mut inti[k]; s[0] += 1.; s[1] += px[i * 4 + 1] as f32; }
        if d[i] <= lebar[k] || d[i] > lebar[k] + 5. * z { continue; }
        let kulit = q[i][3] < 0.5;
        cincin[k][8][0] += 1.; cincin[k][8][1] += kulit as u32 as f32;
        if !kulit { continue; }
        let a = ((i / w) as f32 - pusat[k][1]).atan2((i % w) as f32 - pusat[k][0]) / core::f32::consts::TAU + 0.5;
        let s = &mut cincin[k][(a * 8.) as usize & 7];
        let c = &mut inti[k];
        c[2] += 1.; c[3] += px[i * 4 + 1] as f32;
        s[0] += 1.; s[1] += px[i * 4] as f32 * 0.3 + px[i * 4 + 1] as f32 * 0.59 + px[i * 4 + 2] as f32 * 0.11;
    }
    for (k, (l, c)) in lebar.iter_mut().zip(&cincin).enumerate() {
        let (a, b) = c[..8].iter().filter(|s| s[0] > 3.).map(|s| s[1] / s[0]).fold((255f32, 0f32), |(a, b), v| (a.min(v), b.max(v)));
        if c[8][1] < c[8][0] * 0.82 || b - a > b * if elips(muka, pusat[k][0], pusat[k][1]) > 1.1 { 0.36 + 0.64 * halus(4., 7.5, *l / z) } else if kecil[k] { if titik[k] { 0.45 } else { 0.24 } } else { 0. } { *l = 0.; } // gumpalan lebar wajar terangnya beda kiri dan kanan
    }
    // Bindi, tindik, dan riasan: hijaunya tinggal kurang dari 0,45 kulitnya. Jerawat, bekasnya, dan lukanya tidak sepekat itu
    let hias: Vec<bool> = inti.iter().map(|s| s[0] > 0. && s[2] > 0. && s[1] / s[0] < s[3] / s[2] * 0.45).collect();
    for (l, k) in lebar.iter_mut().zip(&hias) { if *k { *l = 0.; } }
    let hias: Vec<bool> = gumpal.iter().map(|k| hias[*k as usize]).collect();
    id = gumpal;
    d = jarak(&mut id, &lebar, w, h);
    // Yang dijaga: tahi lalat, dan yang bukan kulit (bibir, mata, rambut)
    let jaga = rata(&(0..n).map(|i| if lalat == 0 && q[i][2] > 0.35 || hias[i] { 1. } else { 0. }).collect::<Vec<_>>(), w, h, (1.5 * z) as usize + 1);
    let utuh: Vec<f32> = (0..n).map(|i| halus(0.9, 1.3, elips(muka, (i % w) as f32, (i / w) as f32))).collect();
    let boleh: Vec<f32> = (0..n).map(|i| (1. - halus(0.02, 0.2, jaga[i])) * (1. - halus(0.5, 0.85, q[i][3])) * if kecil[id[i] as usize] { 1. } else { utuh[i] }).collect();
    // Dihaluskan supaya pertemuan dua tambalan yang lebarnya beda tidak patah
    let mut kuat = rata(&(0..n).map(|i| { let g = lebar[id[i] as usize]; if d[i] > g { 0. } else { 1. - halus(g * 0.5, g, d[i]) } }).collect::<Vec<_>>(), w, h, z.round().max(1.) as usize);
    for i in 0..n { kuat[i] = if kuat[i] < 0.004 { 0. } else { kuat[i] * boleh[i] }; }
    // Leher yang teduh atau tembok di belakangnya bukan contoh buat dagu yang terang: tambalannya jadi abu-abu
    let l: Vec<f32> = px.chunks_exact(4).map(|c| terang(&[c[0] as f32, c[1] as f32, c[2] as f32])).collect();
    let sakit: Vec<f32> = kuat.iter().map(|k| if *k > 0.3 { 1. } else { 0. }).collect();
    let (a, b, l) = (rata(&l.iter().zip(&sakit).map(|(l, s)| l * s).collect::<Vec<_>>(), w, h, (20. * z) as usize + 1), rata(&sakit, w, h, (20. * z) as usize + 1), rata(&l, w, h, (3. * z) as usize + 1));
    let umum = a.iter().sum::<f32>() / b.iter().sum::<f32>().max(1e-3); // yang jauh dari jerawat mana pun dibandingkan dengan rata-ratanya
    let setara = |i: usize| { let v = l[i] / if b[i] < 0.004 { umum } else { a[i] / b[i] }.max(1.); v > 0.76 && v < 1.32 };
    let bersih: Vec<f32> = (0..n).map(|i| if q[i][0] > 0.6 && setara(i) && (d[i] > lebar[id[i] as usize] || lebar[id[i] as usize] == 0.) && jaga[i] == 0. { 1. } else { 0. }).collect();
    if bersih.iter().sum::<f32>() < 200. { return 0; }
    // Warna halus kulit bersihnya, lalu lubangnya diisi
    let r = (3. * z) as usize + 1;
    let bobot = rata(&bersih, w, h, r);
    let mut dasar = vec![[0f32; 4]; n];
    for j in 0..3 {
        let v = rata(&(0..n).map(|i| px[i * 4 + j] as f32 * bersih[i]).collect::<Vec<_>>(), w, h, r);
        for i in 0..n { if bersih[i] > 0. { dasar[i][j] = v[i] / bobot[i].max(1e-4); dasar[i][3] = 1.; } }
    }
    // Yang merahnya beda dari kebanyakan kulitnya bukan contoh: bibir (garis-garisnya kelihatan sebagai goresan), sisa kemerahan, dan pinggir rahang yang abu-abu
    let merah = |c: &C| (c[0] - c[1]) / terang(c).max(8.);
    let (t, m) = dasar.iter().filter(|c| c[3] > 0.).fold((0f32, 0f32), |(t, m), c| (t + 1., m + merah(c)));
    let m = m / t;
    let s = (dasar.iter().filter(|c| c[3] > 0.).map(|c| (merah(c) - m).powi(2)).sum::<f32>() / t).sqrt() * 1.2 + 0.015;
    // Dibandingkan dengan sekitarnya juga: pipi yang merona memang lebih merah dari dahinya, dan tambalannya harus ikut merona
    let wajar: Vec<f32> = {
        let (a, b) = (rata(&dasar.iter().map(|c| merah(c) * c[3]).collect::<Vec<_>>(), w, h, (25. * z) as usize + 1), rata(&dasar.iter().map(|c| c[3]).collect::<Vec<_>>(), w, h, (25. * z) as usize + 1));
        dasar.iter().enumerate().map(|(i, c)| if c[3] > 0. && (merah(c) - if b[i] > 0.02 { a[i] / b[i] } else { m }).abs() < s { 1. } else { 0. }).collect()
    };
    for (c, k) in dasar.iter_mut().zip(&wajar) { c[3] = *k; }
    isi(&mut dasar, w, h);
    // Contoh butirannya cuma dari kulit yang agak jauh dari jerawat: di dekatnya masih benjol-benjol
    let luar = |i: usize| { let g = lebar[id[i] as usize]; ((d[i] - g) / (5. * z + g * 0.5)).max(0.) }; // 0 di tambalan, 1 di ujung pudarnya
    let mut sumber: Vec<f32> = (0..n).map(|i| if luar(i) > 0.5 { bersih[i] } else { 0. }).collect();
    for i in 0..n { if wajar[i] == 0. || elips(muka, (i % w) as f32, (i / w) as f32) < 1.25 { sumber[i] = 0.; } }
    if sumber.iter().sum::<f32>() < n as f32 * 0.02 { sumber.copy_from_slice(&bersih); }
    let lebih = (8. * z) as usize + 1;
    let ragam = |v: &[f32], ada: &[f32]| {
        let (a, b) = (rata(&v.iter().zip(ada).map(|(v, k)| v * v * k).collect::<Vec<_>>(), w, h, lebih), rata(ada, w, h, lebih));
        let mut o: Vec<C> = (0..n).map(|i| [a[i] / b[i].max(1e-4), 0., 0., if ada[i] > 0. { 1. } else { 0. }]).collect();
        isi(&mut o, w, h);
        o.iter().map(|o| o[0]).collect::<Vec<f32>>()
    };
    let mau = ragam(&(0..n).map(|i| terang(&[0, 1, 2].map(|j| px[i * 4 + j] as f32 - dasar[i][j]))).collect::<Vec<_>>(), &sumber);
    // Pori-pori: tiap petak menyalin petak kulit bersih yang paling mirip. Petak sebelahnya didahulukan supaya sambungannya tidak kelihatan
    let s = (12. * z) as usize + 2;
    // Garis bibir, lipatan, atau helai rambut di contohnya bakal kelihatan sebagai goresan
    let tonjol = { let v = rata(&(0..n).map(|i| (terang(&[0, 1, 2].map(|j| px[i * 4 + j] as f32 - dasar[i][j]))).powi(2) * wajar[i]).collect::<Vec<_>>(), w, h, z.round().max(1.) as usize); (0..n).map(|i| if v[i] > mau[i].max(1.) * 2.4 { 1. } else { 0. }).collect::<Vec<f32>>() };
    // Yang butirannya searah itu rambut halus, janggut, atau kerutan. Pori-pori tidak punya arah. 0 = tidak searah, 1 = searah semua
    let searah: Vec<f32> = {
        let l: Vec<f32> = px.chunks_exact(4).map(|c| terang(&[c[0] as f32, c[1] as f32, c[2] as f32])).collect();
        let beda = |i: usize| { let (x, y) = (i % w, i / w); if x == 0 || y == 0 || x + 1 == w || y + 1 == h { (0., 0.) } else { (l[i + 1] - l[i - 1], l[i + w] - l[i - w]) } };
        let [a, b, c] = [0, 1, 2].map(|k| rata(&(0..n).map(|i| { let (x, y) = beda(i); match k { 0 => x * x, 1 => y * y, _ => x * y } }).collect::<Vec<_>>(), w, h, s));
        (0..n).map(|i| halus(0.22, 0.5, ((a[i] - b[i]).powi(2) + 4. * c[i] * c[i]).sqrt() / (a[i] + b[i] + 1.))).collect()
    };
    let mut jumlah = vec![0f64; (w + 1) * (h + 1)];
    for y in 0..h { let mut t = 0.; for x in 0..w { t += (sumber[y * w + x] - tonjol[y * w + x] * 1.5) as f64; jumlah[(y + 1) * (w + 1) + x + 1] = jumlah[y * (w + 1) + x + 1] + t; } }
    let (gw, gh) = (w / s + 2, h / s + 2);
    let (mut geser, mut serat, mut pakai) = (vec![None::<(isize, isize)>; gw * gh], vec![[0f32; 2]; n], vec![0f32; gw * gh]);
    for g in 0..gw * gh {
        let (cx, cy) = ((g % gw * s) as isize, (g / gw * s) as isize);
        let (x0, y0, x1, y1) = ((cx - s as isize).max(0) as usize, (cy - s as isize).max(0) as usize, ((cx + s as isize).max(0) as usize).min(w), ((cy + s as isize).max(0) as usize).min(h));
        if x0 >= x1 || y0 >= y1 || !(y0..y1).any(|y| kuat[y * w + x0..y * w + x1].iter().any(|k| *k > 0.)) { continue; }
        let pusat = (cy as usize).min(h - 1) * w + (cx as usize).min(w - 1);
        let tengah = dasar[pusat];
        let mut bagus = (f32::INFINITY, (0, 0));
        let mut coba = |u: isize, v: isize, mut rugi: f32| {
            let (a, b, c, e) = (x0 as isize + u, y0 as isize + v, x1 as isize + u, y1 as isize + v);
            if a < 0 || b < 0 || c > w as isize || e > h as isize { return; }
            let (a, b, c, e) = (a as usize, b as usize, c as usize, e as usize);
            let penuh = (jumlah[e * (w + 1) + c] - jumlah[b * (w + 1) + c] - jumlah[e * (w + 1) + a] + jumlah[b * (w + 1) + a]) as f32 / ((c - a) * (e - b)) as f32;
            let (t, o) = (dasar[(b + e) / 2 * w + (a + c) / 2], (b + e) / 2 * w + (a + c) / 2);
            // Yang butirannya setara didahulukan, dan yang sudah dipakai dihindari supaya tidak kelihatan berulang
            rugi += (mau[o].max(0.1) / mau[pusat].max(0.1)).ln().abs() * 7. + if rugi < 0. { 0. } else { pakai[(b + e) / 2 / s * gw + (a + c) / 2 / s] * 5. };
            rugi += (1. - penuh) * 90. + searah[o] * 30. + (0..3).map(|j| (t[j] - tengah[j]).abs()).sum::<f32>() * 0.2;
            if rugi < bagus.0 { bagus = (rugi, (u, v)); }
        };
        for k in [1, gw, gw - 1] { if g >= k && let Some((u, v)) = geser[g - k] { coba(u, v, -3.); } }
        for (k, m) in [2.2f32, 3., 4., 5.5, 7.5, 10., 14.].iter().enumerate() { for t in 0..14 {
            let a = (t as f32 + (g * 7 + k * 3) as f32 * 0.31) * core::f32::consts::TAU / 14.;
            coba((a.cos() * m * s as f32) as isize, (a.sin() * m * s as f32) as isize, *m * 0.5);
        } }
        if bagus.0 == f32::INFINITY { continue; }
        let (u, v) = bagus.1;
        geser[g] = Some((u, v));
        pakai[(((cy + v).max(0) as usize / s).min(gh - 1)) * gw + ((cx + u).max(0) as usize / s).min(gw - 1)] += 1.;
        let tepi = |p: isize| 1. - halus(0.28, 0.72, (p as f32 + 0.5).abs() / s as f32);
        for y in y0..y1 { for x in x0..x1 {
            let (i, j) = (y * w + x, ((y as isize + v) * w as isize + x as isize + u) as usize);
            if kuat[i] == 0. || bersih[j] == 0. { continue; }
            let k = tepi(x as isize - cx) * tepi(y as isize - cy);
            serat[i][0] += (terang(&[0, 1, 2].map(|c| px[j * 4 + c] as f32)) - terang(&dasar[j])) * k; // terangnya saja, supaya warna kain atau bibir tidak ikut tersalin
            serat[i][1] += k;
        } }
    }
    // Butirannya disamakan dengan kulit di sekitarnya: tidak lebih licin, tidak lebih kasar
    let ada: Vec<f32> = serat.iter().map(|s| if s[1] > 0.2 { 1. } else { 0. }).collect();
    let punya = ragam(&serat.iter().map(|s| s[0] / s[1].max(0.2)).collect::<Vec<_>>(), &ada);
    let mut baru: Vec<[f32; 3]> = (0..n).map(|i| {
        let k = (mau[i] / punya[i].max(0.05)).sqrt().clamp(0.6, 1.9) / serat[i][1].max(0.2);
        let k = k * (3.5 * mau[i].sqrt() / (serat[i][0] * k).abs().max(1e-3)).min(1.); // setitik gelap dari sudut bibir jangan sampai ikut tersalin
        let l = terang(&dasar[i]).max(8.);
        core::array::from_fn(|j| { let a = px[i * 4 + j] as f32; a + (dasar[i][j] + serat[i][0] * k * dasar[i][j] / l - a) * kuat[i] })
    }).collect();
    drop((serat, punya, mau, ada, jumlah));
    // Kemerahan tipis di sekelilingnya ikut diratakan ke warna kulit yang lebih jauh, memudar pelan. Yang diubah cuma warna halusnya, jadi tidak ada batas yang kelihatan
    let jauh: Vec<f32> = (0..n).map(|i| wajar[i] * halus(0.1, 1., luar(i)).powi(2)).collect(); // yang jauh didahulukan, tapi kalau cuma ada yang dekat, itu yang dipakai
    if jauh.iter().sum::<f32>() > n as f32 * 0.02 {
        let lebih = (5. * z) as usize + 1;
        let kulit: Vec<f32> = (0..n).map(|i| if q[i][3] < 0.4 && jaga[i] == 0. { 1. } else { 0. }).collect();
        let (a, b) = (rata(&jauh, w, h, lebih), rata(&kulit, w, h, lebih));
        let (mut mau, mut kini) = (vec![[0f32; 4]; n], vec![[0f32; 3]; n]);
        for j in 0..3 {
            let (u, v) = (rata(&(0..n).map(|i| px[i * 4 + j] as f32 * jauh[i]).collect::<Vec<_>>(), w, h, lebih), rata(&(0..n).map(|i| baru[i][j] * kulit[i]).collect::<Vec<_>>(), w, h, lebih));
            for i in 0..n { mau[i][j] = u[i] / a[i].max(1e-4); mau[i][3] = if jauh[i] > 0.01 { 1. } else { 0. }; kini[i][j] = v[i] / b[i].max(1e-4); }
        }
        isi(&mut mau, w, h);
        let pudar = rata(&(0..n).map(|i| (1. - halus(0., 1., luar(i))) * kulit[i]).collect::<Vec<_>>(), w, h, (2. * z) as usize + 1);
        for i in 0..n {
            if pudar[i] < 0.004 || b[i] < 0.05 { continue; }
            let u: [f32; 3] = core::array::from_fn(|j| (mau[i][j] - kini[i][j]).clamp(-40., 40.));
            let l = terang(&u); // warnanya hampir penuh, terangnya setengah: lekuk wajahnya tetap
            for j in 0..3 { baru[i][j] += ((u[j] - l) * 0.9 + l * 0.5) * pudar[i] * boleh[i] * utuh[i]; }
        }
    }
    // Penjaga terakhir: tambalan yang lebar tidak boleh lebih abu-abu dari kulit orangnya dan tidak boleh lebih gelap dari aslinya. Kalau iya, warnanya ketarik bagian yang teduh
    let nada = |c: &[f32]| { let l = terang(c).max(8.); [c[0] / l, c[2] / l] };
    let normal = { let (t, c) = (0..n).filter(|i| wajar[*i] > 0.).fold((0f32, [0f32; 2]), |(t, c), i| { let v = nada(&dasar[i]); (t + 1., [c[0] + v[0], c[1] + v[1]]) }); c.map(|c| c / t.max(1.)) };
    let pekat = |c: &[f32; 2]| ((c[0] - 1.) * (normal[0] - 1.) + (c[1] - 1.) * (normal[1] - 1.)) / ((normal[0] - 1.).powi(2) + (normal[1] - 1.).powi(2)).max(1e-4); // 1 = sepekat kulitnya, 0 = abu-abu
    let ubah: Vec<f32> = (0..n).map(|i| if kuat[i] > 0.1 || (0..3).any(|j| (baru[i][j] - px[i * 4 + j] as f32).abs() > 1.) { 1. } else { 0. }).collect();
    let r = (5. * z) as usize + 1;
    let bobot = rata(&ubah, w, h, r);
    let lebar_ = |f: &dyn Fn(usize) -> f32| rata(&(0..n).map(|i| f(i) * ubah[i]).collect::<Vec<_>>(), w, h, r);
    let (kini, asli) = ([0, 1, 2].map(|j| lebar_(&|i| baru[i][j])), [0, 1, 2].map(|j| lebar_(&|i| px[i * 4 + j] as f32)));
    let kali: Vec<[f32; 3]> = (0..n).map(|i| {
        if bobot[i] < 0.02 { return [1.; 3]; }
        let (a, b) = ([0, 1, 2].map(|j| kini[j][i] / bobot[i]), [0, 1, 2].map(|j| asli[j][i] / bobot[i]));
        let (u, v) = (nada(&a), nada(&b));
        // Jerawat lebih gelap dari kulitnya, jadi tambalan yang masih lebih gelap lagi = ketarik bagian yang teduh. Yang lebih terang cuma kulit yang kena cahaya, dan itu memang lebih pucat
        let k = 1. + ((pekat(&v).min(0.95) / pekat(&u).max(0.2)).clamp(1., 2.) - 1.) * halus(0.96, 1.06, terang(&b) / terang(&a).max(8.));
        [(1. + (u[0] - 1.) * k) / u[0].max(0.05), (1. + (u[1] - 1.) * k) / u[1].max(0.05), (terang(&b) * 0.98 / terang(&a).max(8.)).clamp(1., 1.4)]
    }).collect();
    let kali = [0, 1, 2].map(|j| rata(&kali.iter().map(|k| k[j]).collect::<Vec<_>>(), w, h, (2. * z) as usize + 1));
    for i in 0..n {
        let k = bobot[i].min(1.) * boleh[i];
        let (c, f) = (baru[i], [0, 1, 2].map(|j| 1. + (kali[j][i] - 1.) * k));
        let (r, b) = (c[0] * f[0], c[2] * f[1]);
        baru[i] = [r, c[1] + (0.3 * (c[0] - r) + 0.11 * (c[2] - b)) / 0.59, b].map(|v| v * f[2]);
    }
    let mut hapus = vec![false; lebar.len()];
    for i in 0..n {
        if d[i] == 0. && kuat[i] > 0.5 { hapus[id[i] as usize] = true; }
        for j in 0..3 {
            let v = baru[i][j] - px[i * 4 + j] as f32;
            if v > 0. { tambah[i * 4 + j] = (v + 0.5) as u8; } else { kurang[i * 4 + j] = (0.5 - v) as u8; }
        }
    }
    hapus.iter().filter(|x| **x).count() as u32
}

/// Samarkan keriput: garis gelap yang tipis dan memanjang di kulit diterangkan mendekati kulit di kiri-kanannya. Pori-porinya tidak disentuh, dan lekuk wajah yang lebar tetap ada.
/// jaga = elips yang tidak boleh diubah (lipatan mata, cuping hidung): x, y, lebar, tinggi sebanyak nj. Kembali seberapa luas kerutannya, perseribu kulitnya
#[unsafe(no_mangle)]
pub unsafe extern "C" fn kerut(px: *const u8, w: usize, h: usize, p: *const f32, pw: usize, ph: usize, z: f32, jaga: *const f32, nj: usize, tambah: *mut u8) -> u32 {
    let n = w * h;
    let (px, tambah, jaga) = unsafe { (see(px, n * 4), edit(tambah, n * 4), see(jaga, nj * 4)) };
    for c in tambah.chunks_exact_mut(4) { c.copy_from_slice(&[0, 0, 0, 255]); }
    let kulit: Vec<f32> = { let q = ukuran(unsafe { see(p as *const C, pw * ph) }, pw, ph, w, h); q.iter().map(|q| 1. - halus(0.35, 0.6, q[3] + q[2])).collect() }; // tahi lalat dan bindi juga dijaga
    let dalam = rata(&kulit, w, h, (3. * z) as usize + 1); // makin dekat ke rambut, mata, dan bibir makin dikurangi
    let l: Vec<f32> = px.chunks_exact(4).map(|c| c[0] as f32 * 0.3 + c[1] as f32 * 0.59 + c[2] as f32 * 0.11).collect();
    let (mut kuat, mut ramai) = (vec![0f32; n], vec![0f32; n]);
    for (k, s) in [1.3f32, 2.4, 4.].iter().enumerate() {
        let s = (s * z).max(1.);
        let (g, d, t) = (rata(&l, w, h, (s * 0.5) as usize), s.round() as usize, (7. * z.max(0.5)) as isize);
        // Lembahnya: melengkung ke satu arah saja. Pori-pori dan bintik melengkung ke segala arah, jadi tidak ikut
        let mut lembah = vec![[0f32; 3]; n];
        for y in d..h.saturating_sub(d) { for x in d..w.saturating_sub(d) {
            let i = y * w + x;
            if dalam[i] < 0.6 { continue; }
            let (a, b) = (g[i - d] + g[i + d] - 2. * g[i], g[i - d * w] + g[i + d * w] - 2. * g[i]);
            let c = (g[i - d - d * w] + g[i + d + d * w] - g[i + d - d * w] - g[i - d + d * w]) * 0.25;
            let (m, r) = ((a + b) * 0.5, ((a - b) * (a - b) * 0.25 + c * c).sqrt());
            let v = (m + r - (m - r).abs() * 1.3) * 0.5;
            if v > 0. { let u = 0.5 * (2. * c).atan2(a - b); lembah[i] = [v, -u.sin(), u.cos()]; } // arah garisnya tegak lurus lengkungannya
        } }
        if k == 0 { ramai = rata(&lembah.iter().map(|v| halus(0.6, 1.4, v[0])).collect::<Vec<_>>(), w, h, (9. * z) as usize + 1); }
        // Harus menyambung: rata-rata di sepanjang garisnya, dan arahnya sama
        for y in 0..h { for x in 0..w {
            let i = y * w + x;
            let [v, u, e] = lembah[i];
            if v < 0.35 { continue; }
            let sisi = |tanda: f32| (1..=4).map(|j| {
                let q = tanda * j as f32 * t as f32 / 4.;
                let (a, b) = ((x as f32 + u * q).round(), (y as f32 + e * q).round());
                if a < 0. || b < 0. || a >= w as f32 || b >= h as f32 { return 0.; }
                let o = lembah[b as usize * w + a as usize];
                o[0].min(v * 1.5) * (o[1] * u + o[2] * e).abs().powi(2)
            }).sum::<f32>() / 4.;
            let (a, b) = (sisi(1.), sisi(-1.));
            let c = (v + a + b) / 3. * if a.max(b) > v * 0.45 { 1. } else { 0. };
            kuat[i] = kuat[i].max(halus(0.7, 2.6, c));
        } }
    }
    // Janggut dan rambut halus garisnya rapat sekali, kerutan tidak
    let mut m: Vec<f32> = (0..n).map(|i| {
        let (x, y) = ((i % w) as f32, (i / w) as f32);
        let aman = halus(0.8, 1.25, elips(jaga, x, y));
        kuat[i] * aman * halus(0.75, 0.97, dalam[i]) * (1. - halus(RAPAT.0, RAPAT.1, ramai[i]))
    }).collect();
    m = rata(&m, w, h, (0.8 * z).round().max(1.) as usize);
    let sisa: Vec<f32> = m.iter().zip(&dalam).map(|(m, d)| (1. - m * 1.6).max(0.) * if *d > 0.7 { 1. } else { 0.02 }).collect();
    let (r, kecil) = ((5. * z) as usize + 2, (0.7 * z).round() as usize);
    let bobot = rata(&sisa, w, h, r);
    for j in 0..3 {
        let v: Vec<f32> = (0..n).map(|i| px[i * 4 + j] as f32).collect();
        let (datar, asli) = (rata(&(0..n).map(|i| v[i] * sisa[i]).collect::<Vec<_>>(), w, h, r), rata(&v, w, h, kecil));
        for i in 0..n { if m[i] > 0.01 { tambah[i * 4 + j] = ((datar[i] / bobot[i].max(1e-3) - asli[i]) * (m[i] * 1.5).min(1.) * 0.75).clamp(0., 70.) as u8; } }
    }
    (m.iter().filter(|m| **m > 0.3).count() * 1000 / kulit.iter().filter(|k| **k > 0.5).count().max(1)) as u32
}
