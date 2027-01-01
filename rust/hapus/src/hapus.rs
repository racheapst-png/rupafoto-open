// Seluruh hapus benda sesudah bendanya ditandai: garis bentuk sekitarnya diteruskan ke dalam lubang (garis.py ditulis ulang di sini),
// ditambal empat cara, lalu dinilai: keempatnya harus sepakat, dan hasilnya harus tetap sama waktu topengnya dilebarkan sedikit. rgb RGB 0..1, lubang = yang dihapus, orang = peta orang. nilai di bawah 30 = pantas dikerjakan di HP
use crate::isi::isi;
const T: usize = 160;
type C = [f32; 3];

fn lab(p: C) -> C { let l = |v: f32| if v > 0.04045 { ((v + 0.055) / 1.055).powf(2.4) } else { v / 12.92 }; let (r, g, b) = (l(p[0]), l(p[1]), l(p[2])); let f = |t: f32| if t > 0.008856 { t.cbrt() } else { 7.787 * t + 16.0 / 116.0 };
    let (x, y, z) = (f((0.412453 * r + 0.35758 * g + 0.180423 * b) / 0.950456), f(0.212671 * r + 0.71516 * g + 0.072169 * b), f((0.019334 * r + 0.119193 * g + 0.950227 * b) / 1.088754)); [116.0 * y - 16.0, 500.0 * (x - y), 200.0 * (y - z)] }
fn jarak(a: C, b: C) -> f32 { ((a[0] - b[0]).powi(2) + (a[1] - b[1]).powi(2) + (a[2] - b[2]).powi(2)).sqrt() }
// Dikecilkan dengan rata-rata luasan
fn kecilkan(a: &[f32], w: usize, h: usize, c: usize, p: usize, q: usize) -> Vec<f32> {
    let mut o = vec![0f32; p * q * c]; let (sx, sy) = (w as f32 / p as f32, h as f32 / q as f32);
    for y in 0..q { for x in 0..p { let (x0, x1, y0, y1) = (x as f32 * sx, (x as f32 + 1.0) * sx, y as f32 * sy, (y as f32 + 1.0) * sy); let mut luas = 0.0;
        for v in y0 as usize..(y1.ceil() as usize).min(h) { for u in x0 as usize..(x1.ceil() as usize).min(w) { let k = (x1.min(u as f32 + 1.0) - x0.max(u as f32)) * (y1.min(v as f32 + 1.0) - y0.max(v as f32)); luas += k; for j in 0..c { o[(y * p + x) * c + j] += a[(v * w + u) * c + j] * k } } }
        for j in 0..c { o[(y * p + x) * c + j] /= luas } } } o
}
// Jarak persis ke titik terdekat yang nilainya true (Felzenszwalb)
fn jauh(m: &[bool], w: usize, h: usize) -> Vec<f32> {
    let mut d: Vec<f32> = m.iter().map(|&v| if v { 0.0 } else { 1e12 }).collect();
    let mut sapu = |n: usize, banyak: usize, di: &dyn Fn(usize, usize) -> usize| { let (mut f, mut v, mut z) = (vec![0f32; n], vec![0usize; n], vec![0f32; n + 1]); for b in 0..banyak { for i in 0..n { f[i] = d[di(b, i)] } let mut k = 0; v[0] = 0; z[0] = -f32::INFINITY; z[1] = f32::INFINITY;
        for q in 1..n { let mut s; loop { let p = v[k]; s = ((f[q] + (q * q) as f32) - (f[p] + (p * p) as f32)) / (2 * q - 2 * p) as f32; if s <= z[k] && k > 0 { k -= 1 } else { break } } k += 1; v[k] = q; z[k] = s; z[k + 1] = f32::INFINITY }
        k = 0; for q in 0..n { while z[k + 1] < q as f32 { k += 1 } d[di(b, q)] = (q as f32 - v[k] as f32).powi(2) + f[v[k]] } } };
    sapu(h, w, &|b, i| i * w + b); sapu(w, h, &|b, i| b * w + i); d.iter().map(|v| v.sqrt()).collect()
}
// Warna utama di sekeliling lubang: k-means dengan benih tetap, yang mirip disatukan
fn warna(x: &[C], k: usize) -> Vec<C> {
    let mut benih = 1u64; let mut acak = || { benih = benih.wrapping_mul(6364136223846793005).wrapping_add(1442695040888963407); (benih >> 33) as f32 / (1u64 << 31) as f32 };
    let mut terbaik: (f32, Vec<C>) = (f32::MAX, vec![]);
    for _ in 0..3 { let mut c = vec![x[(acak() * x.len() as f32) as usize % x.len()]]; while c.len() < k { let d: Vec<f32> = x.iter().map(|&p| c.iter().map(|&q| jarak(p, q).powi(2)).fold(f32::MAX, f32::min)).collect(); let mut r = acak() * d.iter().sum::<f32>(); let mut i = 0; while i + 1 < x.len() && r > d[i] { r -= d[i]; i += 1 } c.push(x[i]) }
        let mut galat = 0.0; for _ in 0..30 { let (mut s, mut n) = (vec![[0f32; 3]; k], vec![0f32; k]); galat = 0.0; for &p in x { let (mut b, mut m) = (0, f32::MAX); for (i, &q) in c.iter().enumerate() { let v = jarak(p, q); if v < m { m = v; b = i } } galat += m * m; n[b] += 1.0; for j in 0..3 { s[b][j] += p[j] } }
            let mut geser = 0f32; for i in 0..k { if n[i] > 0.0 { let b = s[i].map(|v| v / n[i]); geser = geser.max(jarak(b, c[i])); c[i] = b } } if geser < 0.5 { break } }
        if galat < terbaik.0 { terbaik = (galat, c) } }
    let mut c = terbaik.1; while c.len() > 2 { let (mut d, mut a, mut b) = (f32::MAX, 0, 0); for i in 0..c.len() { for j in i + 1..c.len() { let v = jarak(c[i], c[j]); if v < d { d = v; a = i; b = j } } } if d > 11.0 { break } c[a] = [0, 1, 2].map(|j| (c[a][j] + c[b][j]) / 2.0); c.remove(b); } c
}
// Permukaan paling lentur di dalam lubang (biharmonik): garis lurus diteruskan lurus, lengkung tetap lengkung
const POLA: [(i32, i32, f32); 13] = [(0, 0, 20.0), (0, 1, -8.0), (0, -1, -8.0), (1, 0, -8.0), (-1, 0, -8.0), (1, 1, 2.0), (1, -1, 2.0), (-1, 1, 2.0), (-1, -1, 2.0), (0, 2, 1.0), (0, -2, 1.0), (2, 0, 1.0), (-2, 0, 1.0)];
struct Lentur { di: Vec<usize>, nomor: Vec<usize>, tet: Vec<[usize; 13]> }
impl Lentur {
    fn baru(mk: &[bool], w: usize, h: usize) -> Self { let di: Vec<usize> = (0..w * h).filter(|&i| mk[i]).collect(); let mut nomor = vec![usize::MAX; w * h]; for (n, &i) in di.iter().enumerate() { nomor[i] = n }
        let tet = di.iter().map(|&i| { let (x, y) = ((i % w) as i32, (i / w) as i32); std::array::from_fn(|k| { let (b, a, _) = POLA[k]; (y + b).clamp(0, h as i32 - 1) as usize * w + (x + a).clamp(0, w as i32 - 1) as usize }) }).collect(); Lentur { di, nomor, tet } }
    fn kali(&self, v: &[f32], o: &mut [f32]) { for (i, t) in self.tet.iter().enumerate() { let mut s = 1e-4 * v[i]; for k in 0..13 { let j = self.nomor[t[k]]; if j != usize::MAX { s += POLA[k].2 * v[j] } } o[i] = s } }
    // Conjugate gradient; s = nilai yang sudah diketahui di luar lubang
    fn isi(&self, s: &[f32]) -> Vec<f32> { let n = self.di.len(); let mut r: Vec<f32> = self.tet.iter().map(|t| -(0..13).filter(|&k| self.nomor[t[k]] == usize::MAX).map(|k| POLA[k].2 * s[t[k]]).sum::<f32>()).collect(); let mut x = vec![0f32; n]; let mut p = r.clone(); let mut q = vec![0f32; n]; let mut rr: f32 = r.iter().map(|v| v * v).sum(); let henti = rr * 1e-6;
        for _ in 0..600 { if rr <= henti { break } self.kali(&p, &mut q); let pq: f32 = p.iter().zip(&q).map(|(a, b)| a * b).sum(); if pq <= 0.0 { break } let a = rr / pq; for i in 0..n { x[i] += a * p[i]; r[i] -= a * q[i] } let baru: f32 = r.iter().map(|v| v * v).sum(); for i in 0..n { p[i] = r[i] + baru / rr * p[i] } rr = baru } x }
}
// Bidang warna datar seukuran foto, dan peta orang yang di dalam lubangnya sudah diteruskan (harmonik, supaya badan di sebelahnya tidak "tumbuh")
fn bentuk(w: usize, h: usize, rgb: &[f32], lubang: &[bool], orang: &[bool], k: usize) -> (Vec<f32>, Vec<f32>) {
    let f = (T as f32 / w.max(h) as f32).min(1.0); let (p, q) = (((w as f32 * f).round() as usize).max(1), ((h as f32 * f).round() as usize).max(1));
    let mf: Vec<f32> = lubang.iter().map(|&v| v as u8 as f32).collect(); let mk: Vec<bool> = kecilkan(&mf, w, h, 1, p, q).iter().map(|&v| v > 0.01).collect();
    let mut kc = kecilkan(rgb, w, h, 3, p, q); let tahu: Vec<bool> = mk.iter().map(|v| !v).collect(); for c in 0..3 { let mut s: Vec<f32> = (0..p * q).map(|i| kc[i * 3 + c]).collect(); for i in 0..p * q { if mk[i] { s[i] = 0.5 } } crate::isi::lembut(&mut s, &mk, &vec![true; p * q], p, q); for i in 0..p * q { if !tahu[i] { kc[i * 3 + c] = s[i] } } }
    // dihaluskan tanpa melewati tepi (bilateral 5x5)
    let halus: Vec<C> = (0..p * q).map(|i| { let (x, y) = ((i % p) as i32, (i / p) as i32); let a = [kc[i * 3], kc[i * 3 + 1], kc[i * 3 + 2]]; let (mut s, mut n) = ([0f32; 3], 0.0); for dy in -2..=2 { for dx in -2..=2 { if dx * dx + dy * dy > 4 { continue } let j = (y + dy).clamp(0, q as i32 - 1) as usize * p + (x + dx).clamp(0, p as i32 - 1) as usize; let b = [kc[j * 3], kc[j * 3 + 1], kc[j * 3 + 2]]; let d = ((a[0] - b[0]).abs() + (a[1] - b[1]).abs() + (a[2] - b[2]).abs()) * 255.0; let g = (-(d * d) / 1800.0 - (dx * dx + dy * dy) as f32 / 18.0).exp(); n += g; for c in 0..3 { s[c] += b[c] * g } } } lab(s.map(|v| v / n)) }).collect();
    let dalam = jauh(&tahu, p, q); let luar = jauh(&mk, p, q);
    let dekat: Vec<C> = (0..p * q).filter(|&i| dalam[i] == 0.0 && luar[i] < 0.35 * p.max(q) as f32).map(|i| halus[i]).collect();
    let pilihan = if dekat.len() >= k { warna(&dekat, k) } else { vec![[50.0, 0.0, 0.0]] };
    let dasar: Vec<u8> = halus.iter().map(|&a| (0..pilihan.len()).min_by(|&i, &j| jarak(a, pilihan[i]).total_cmp(&jarak(a, pilihan[j]))).unwrap() as u8).collect();
    let label: Vec<usize> = (0..p * q).map(|i| { let (x, y) = ((i % p) as i32, (i / p) as i32); let mut s = [0u8; 25]; let mut n = 0; for dy in -2..=2 { for dx in -2..=2 { s[n] = dasar[(y + dy).clamp(0, q as i32 - 1) as usize * p + (x + dx).clamp(0, p as i32 - 1) as usize]; n += 1 } } s.sort_unstable(); s[12] as usize }).collect();
    let sel = Lentur::baru(&mk, p, q); let mut menang = vec![(f32::MIN, 0usize); sel.di.len()];
    for c in 0..pilihan.len() { if (0..p * q).filter(|&i| !mk[i] && luar[i] <= 5.0 && label[i] == c).count() < 4 { continue }
        let a: Vec<bool> = (0..p * q).map(|i| label[i] == c && !mk[i]).collect(); let b: Vec<bool> = (0..p * q).map(|i| label[i] != c && !mk[i]).collect(); let (da, db) = (jauh(&a, p, q), jauh(&b, p, q));
        // positif di dalam warnanya, negatif di luarnya
        let s: Vec<f32> = (0..p * q).map(|i| db[i].min(40.0) - da[i].min(40.0)).collect(); for (n, v) in sel.isi(&s).into_iter().enumerate() { if v > menang[n].0 { menang[n] = (v, c) } } }
    let mut l = label.clone(); for (n, &i) in sel.di.iter().enumerate() { l[i] = menang[n].1 }
    let o: Vec<f32> = kecilkan(&orang.iter().map(|&v| v as u8 as f32).collect::<Vec<_>>(), w, h, 1, p, q).iter().map(|&v| (v > 0.5) as u8 as f32).collect();
    let mut u = o.clone(); for i in 0..p * q { if mk[i] { u[i] = 0.0 } } crate::isi::lembut(&mut u, &mk, &vec![true; p * q], p, q);
    let besar = |x: usize, y: usize| (y * q / h) * p + x * p / w;
    let flat: Vec<f32> = (0..w * h).flat_map(|i| { let c = pilihan[l[besar(i % w, i / w)]]; balik(c) }).collect();
    let oo: Vec<f32> = (0..w * h).flat_map(|i| { let v = if lubang[i] { (u[besar(i % w, i / w)] > 0.5) as u8 as f32 } else { orang[i] as u8 as f32 }; [v; 3] }).collect();
    (flat, oo)
}
fn balik(c: C) -> C { let fy = (c[0] + 16.0) / 116.0; let (fx, fz) = (fy + c[1] / 500.0, fy - c[2] / 200.0); let g = |t: f32| if t > 0.206893 { t * t * t } else { (t - 16.0 / 116.0) / 7.787 }; let (x, y, z) = (g(fx) * 0.950456, g(fy), g(fz) * 1.088754);
    let l = |v: f32| { let v = v.clamp(0.0, 1.0); if v > 0.0031308 { 1.055 * v.powf(1.0 / 2.4) - 0.055 } else { 12.92 * v } }; [l(3.240479 * x - 1.53715 * y - 0.498535 * z), l(-0.969256 * x + 1.875991 * y + 0.041556 * z), l(0.055648 * x - 0.204043 * y + 1.057311 * z)] }
fn kabur(a: &[f32], w: usize, h: usize, s: f32) -> Vec<f32> {
    let r = (3.0 * s).ceil() as i32; let mut g: Vec<f32> = (-r..=r).map(|i| (-(i * i) as f32 / (2.0 * s * s)).exp()).collect(); let n: f32 = g.iter().sum(); g.iter_mut().for_each(|v| *v /= n);
    let satu = |a: &[f32], datar: bool| { let mut o = vec![0f32; a.len()]; for y in 0..h as i32 { for x in 0..w as i32 { for (k, &b) in g.iter().enumerate() { let d = k as i32 - r; let (u, v) = if datar { ((x + d).clamp(0, w as i32 - 1), y) } else { (x, (y + d).clamp(0, h as i32 - 1)) }; for c in 0..3 { o[(y as usize * w + x as usize) * 3 + c] += a[(v as usize * w + u as usize) * 3 + c] * b } } } } o };
    satu(&satu(a, true), false)
}
/// Hasil (cara tengah) dan nilainya: selisih terbesar antar empat cara, persentil 95 di dalam lubang, skala 0..255
pub fn hapus(w: usize, h: usize, rgb: &[f32], lubang: &[bool], orang: &[bool]) -> (Vec<f32>, f32) {
    let z: Vec<f32> = (0..w * h * 3).map(|i| if lubang[i / 3] { 0.0 } else { rgb[i] }).collect();
    let diisi = lubang.iter().filter(|&&v| v).count(); let kena = (0..w * h).filter(|&i| lubang[i] && orang[i]).count();
    let larang: Vec<bool> = (0..w * h).map(|i| kena * 50 < diisi && !lubang[i] && orang[i]).collect(); // lubang yang tidak berisi orang: orang dilarang jadi contoh
    let tambal = |pd: &[f32], oo: &[f32], kuat: f32| isi(w, h, &z, lubang, &larang, 0.0, false, pd, oo, kuat).unwrap_or_else(|| z.clone());
    let (a, ao) = bentuk(w, h, rgb, lubang, orang, 10); let (b, bo) = bentuk(w, h, rgb, lubang, orang, 5);
    let r = [tambal(&a, &ao, 0.0), tambal(&a, &ao, 0.4), tambal(&a, &ao, 3.0), tambal(&b, &bo, 3.0)];
    let s = (w.max(h) as f32 / 300.0).max(1.0);
    // dikaburkan cuma di kotak sekitar lubang
    let (mut x0, mut x1, mut y0, mut y1) = (w, 0, h, 0); for i in 0..w * h { if lubang[i] { x0 = x0.min(i % w); x1 = x1.max(i % w + 1); y0 = y0.min(i / w); y1 = y1.max(i / w + 1) } }
    let t = (9.0 * s) as usize; let (x0, x1, y0, y1) = (x0.saturating_sub(t), (x1 + t).min(w), y0.saturating_sub(t), (y1 + t).min(h)); let (bw, bh) = (x1.saturating_sub(x0), y1.saturating_sub(y0)); if diisi == 0 { return (rgb.to_vec(), 0.0) }
    // persentil 95 selisih terbesar antar kanal di dalam lubang, sesudah dikaburkan
    let selisih = |u: &[f32], v: &[f32]| { let k = |u: &[f32]| { let a: Vec<f32> = (y0..y1).flat_map(|y| u[(y * w + x0) * 3..(y * w + x1) * 3].iter().copied()).collect(); kabur(&a, bw, bh, 3.0 * s) }; let (a, b) = (k(u), k(v));
        let mut d: Vec<f32> = (0..bw * bh).filter(|&n| lubang[(n / bw + y0) * w + n % bw + x0]).map(|n| (0..3).map(|c| (a[n * 3 + c] - b[n * 3 + c]).abs()).fold(0.0, f32::max)).collect(); let n = (d.len() * 95 / 100).min(d.len() - 1); *d.select_nth_unstable_by(n, f32::total_cmp).1 * 255.0 };
    let mut nilai = 0f32; for i in 0..4 { for j in 0..i { nilai = nilai.max(selisih(&r[i], &r[j])) } }
    // Digoyang: ditambal ulang dengan lubang yang dilebarkan 3 lalu 7 piksel. Salinan yang kebetulan (gelas anggur di tembok) berubah begitu topengnya bergeser
    if nilai < 30.0 { for (lebar, batas) in [(3.0, 30.0), (7.0, 40.0)] {
        let luar = jauh(lubang, w, h); let besar: Vec<bool> = luar.iter().map(|&v| v <= lebar * s).collect(); let larang: Vec<bool> = (0..w * h).map(|i| kena * 50 < diisi && !besar[i] && orang[i]).collect();
        let (pd, oo) = bentuk(w, h, rgb, &besar, orang, 10); let z: Vec<f32> = (0..w * h * 3).map(|i| if besar[i / 3] { 0.0 } else { rgb[i] }).collect(); let u = isi(w, h, &z, &besar, &larang, 0.0, false, &pd, &oo, 0.4).unwrap_or(z);
        let beda = selisih(&r[1], &u); if beda >= batas { nilai = 100.0 + beda; break } } }
    let mut o = rgb.to_vec(); for i in 0..w * h { if lubang[i] { o[i * 3..i * 3 + 3].copy_from_slice(&r[1][i * 3..i * 3 + 3]) } } (o, nilai)
}

