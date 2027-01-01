// Penambal bekas lengan: tiap titik di lubang menyalin titik lain yang digeser sejauh sekian. Geserannya dipilih bersama,
// supaya garis lurus (kusen, tembok) menyambung utuh dan sambungannya jatuh di tempat yang warnanya sama. Tidak ada yang dirata-rata, jadi tidak buram.
const KUNCI: f32 = 0.02;
type G = (i32, i32);
const K: usize = 36; // geseran yang bersaing

fn kecil(w: usize, h: usize, rgb: &[f32], m: &[bool], lubang: &[bool], s: usize) -> (usize, usize, Vec<f32>, Vec<bool>, Vec<bool>) {
    if s == 1 { return (w, h, rgb.to_vec(), m.to_vec(), lubang.to_vec()) }
    let (p, q) = (w / s, h / s); let mut o = vec![0f32; p * q * 3]; let (mut l, mut z) = (vec![false; p * q], vec![false; p * q]);
    for y in 0..q { for x in 0..p { let i = y * p + x; let mut n = 0f32; for b in 0..s { for a in 0..s { let j = (y * s + b) * w + x * s + a; z[i] |= lubang[j]; if m[j] { l[i] = true } else { for c in 0..3 { o[i * 3 + c] += rgb[j * 3 + c] } n += 1.0 } } } if n > 0.0 { for c in 0..3 { o[i * 3 + c] /= n } } } }
    (p, q, o, l, z)
}
#[inline] fn orang(or: &[f32], w: i32, x: i32, y: i32, u: i32, v: i32) -> f32 { let (i, j) = (((y * w + x) * 3) as usize, ((v * w + u) * 3) as usize); if (or[i] - or[j]).abs() > 0.5 { 6.0 } else { 0.0 } }
#[inline] fn pandu(pd: &[f32], w: i32, x: i32, y: i32, u: i32, v: i32) -> f32 { let (i, j) = (((y * w + x) * 3) as usize, ((v * w + u) * 3) as usize); (beda([pd[i], pd[i + 1], pd[i + 2]], [pd[j], pd[j + 1], pd[j + 2]]) / 0.12).min(1.5) }
struct Peta<'a> { w: i32, h: i32, rgb: &'a [f32], m: &'a [bool] }
impl Peta<'_> {
    #[inline] fn sah(&self, x: i32, y: i32) -> bool { x >= 0 && y >= 0 && x < self.w && y < self.h && !self.m[(y * self.w + x) as usize] }
    #[inline] fn warna(&self, x: i32, y: i32) -> [f32; 3] { let i = ((y * self.w + x) * 3) as usize; [self.rgb[i], self.rgb[i + 1], self.rgb[i + 2]] }
}
#[inline] fn beda(a: [f32; 3], b: [f32; 3]) -> f32 { ((a[0] - b[0]).powi(2) + (a[1] - b[1]).powi(2) + (a[2] - b[2]).powi(2)).sqrt() }

// Harga satu sambungan: garis yang terpotong jauh lebih mahal daripada butiran yang bertemu butiran, jadi kusen dan tepi tembok diteruskan
#[inline] fn harga(a: [f32; 3], b: [f32; 3]) -> f32 { let v = beda(a, b); v * (v / 0.08).min(3.0) }

// Geseran yang layak: yang membuat pinggir lubangnya cocok dengan pinggir tujuannya. Dipilih bergiliran, tiap yang baru harus menjelaskan bagian pinggir yang belum cocok
fn calon(p: &Peta, isi: &[G], baju: bool) -> Vec<G> {
    let mut pinggir = vec![]; let mut sudah = vec![false; (p.w * p.h) as usize];
    for &(x, y) in isi { for dy in -3..=3 { for dx in -3..=3 { let (u, v) = (x + dx, y + dy); if p.sah(u, v) { let i = (v * p.w + u) as usize; if !sudah[i] { sudah[i] = true; pinggir.push((u, v)) } } } } }
    if pinggir.is_empty() { return vec![] } let langkah = pinggir.len().div_ceil(500); let pinggir: Vec<G> = pinggir.into_iter().step_by(langkah).collect(); let contoh: Vec<G> = isi.iter().step_by(isi.len().div_ceil(300)).copied().collect();
    // Pinggir yang ada garisnya (kusen, tepi tembok) lebih penting dicocokkan daripada yang polos
    let penting: Vec<f32> = pinggir.iter().map(|&(x, y)| { let mut v = 0f32; for (a, b) in [(2, 0), (-2, 0), (0, 2), (0, -2)] { if p.sah(x + a, y + b) { v = v.max(beda(p.warna(x, y), p.warna(x + a, y + b))) } } 0.3 + (v / 0.05).min(4.0) }).collect(); let total: f32 = penting.iter().sum();
    let mut semua: Vec<(G, Vec<f32>)> = vec![]; let mut samping: Vec<(f32, G)> = vec![]; let mut cadangan: Vec<(G, f32)> = vec![];
    for dy in -p.h * 3 / 4..=p.h * 3 / 4 { for dx in -p.w * 3 / 4..=p.w * 3 / 4 { if dx * dx + dy * dy < 9 { continue }
        let muat = contoh.iter().filter(|g| p.sah(g.0 + dx, g.1 + dy)).count(); if muat * 25 < contoh.len() { continue }
        let mut n = 0f32; let cocok: Vec<f32> = pinggir.iter().zip(&penting).map(|(&(x, y), g)| { if !p.sah(x + dx, y + dy) { return 0.0 } let e = beda(p.warna(x, y), p.warna(x + dx, y + dy)); let v = (1.0 - e / 0.09).max(0.0) * g; n += v; v }).collect();
        cadangan.push(((dx, dy), n / total)); if baju && dy.abs() * 8 <= dx.abs() { samping.push((muat as f32 / contoh.len() as f32 + n / total, (dx, dy))) } if n > total * 0.04 { semua.push(((dx, dy), cocok)) } } }
    // Yang paling menjanjikan saja yang ikut dipilih bergiliran
    semua.sort_by(|a, b| b.1.iter().sum::<f32>().total_cmp(&a.1.iter().sum::<f32>())); semua.truncate(2500);
    // Tiap bagian lubang juga harus kebagian contoh: yang tidak kebagian cuma bisa dirata-rata, jadinya lumuran
    let mut kebagian = vec![false; contoh.len()];
    let mut punya = vec![0f32; pinggir.len()]; let mut hasil: Vec<G> = vec![];
    while hasil.len() < K && !semua.is_empty() { let (mut b, mut n) = (0, -1.0); for (i, (g, c)) in semua.iter().enumerate() { if hasil.iter().any(|o| (o.0 - g.0).abs().max((o.1 - g.1).abs()) < 2) { continue } let v: f32 = c.iter().zip(&punya).map(|(a, b)| (a - b).max(0.0) + a * 0.05).sum(); if v > n { n = v; b = i } } if n < 0.0 { break }
        let (g, c) = semua.swap_remove(b); for (a, b) in kebagian.iter_mut().zip(&contoh) { *a |= p.sah(b.0 + g.0, b.1 + g.1) } for (a, b) in punya.iter_mut().zip(&c) { *a = a.max(*b) * 0.97 } hasil.push(g) }
    // Baju: yang digeser ke samping selalu ikut bersaing, supaya ujung baju dan ikat pinggangnya bisa menyambung
    samping.sort_by(|a, b| b.0.total_cmp(&a.0)); let awal = hasil.len(); for (_, g) in samping { if hasil.len() >= awal + 12 { break } if !hasil.iter().any(|o| (o.0 - g.0).abs().max((o.1 - g.1).abs()) < 3) { hasil.push(g) } }
    for _ in 0..14 { let kurang: Vec<G> = contoh.iter().zip(&kebagian).filter(|v| !v.1).map(|v| *v.0).collect(); if kurang.is_empty() { break } let nilai = |d: &(G, f32)| kurang.iter().filter(|c| p.sah(c.0 + d.0.0, c.1 + d.0.1)).count() as f32 / kurang.len() as f32 * (0.15 + d.1); let Some(d) = cadangan.iter().map(|d| (nilai(d), d.0)).max_by(|a, b| a.0.total_cmp(&b.0)) else { break }; if d.0 <= 0.0 { break } hasil.push(d.1); for (a, b) in kebagian.iter_mut().zip(&contoh) { *a |= p.sah(b.0 + d.1.0, b.1 + d.1.1) } }
    hasil
}
// Tiap titik memilih satu geseran, ditawar dengan tetangganya sampai sambungannya paling tidak kelihatan
fn pilih(p: &Peta, isi: &[G], g: &[G], datar: f32, pd: &[f32], or: &[f32], kuat: f32) -> Vec<usize> {
    let k = g.len(); let mut nomor = vec![usize::MAX; (p.w * p.h) as usize]; for (n, q) in isi.iter().enumerate() { nomor[(q.1 * p.w + q.0) as usize] = n }
    let n = isi.len(); let mut w = vec![[0f32; 3]; n * k]; let mut dasar = vec![0f32; n * k]; let arah: [G; 4] = [(1, 0), (-1, 0), (0, 1), (0, -1)];
    let mut tet = vec![[usize::MAX; 4]; n];
    for (i, &(x, y)) in isi.iter().enumerate() {
        for (j, s) in g.iter().enumerate() { let (u, v) = (x + s.0, y + s.1); if p.sah(u, v) { w[i * k + j] = p.warna(u, v); dasar[i * k + j] = (s.1.abs() as f32 * datar).min(1.0) + pandu(pd, p.w, x, y, u, v) * kuat + orang(or, p.w, x, y, u, v) } else { dasar[i * k + j] = 50.0 }
            for a in arah { let (c, d) = (x + a.0, y + a.1); if p.sah(c, d) { dasar[i * k + j] += if p.sah(c + s.0, d + s.1) { harga(p.warna(c, d), p.warna(c + s.0, d + s.1)) * 2.0 } else { 0.4 } } } }
        for (t, a) in arah.iter().enumerate() { let (c, d) = (x + a.0, y + a.1); if c >= 0 && d >= 0 && c < p.w && d < p.h { tet[i][t] = nomor[(d * p.w + c) as usize] } } }
    let mut pesan = vec![0f32; n * 4 * k]; let mut h = vec![0f32; k]; let mut urut: Vec<usize> = (0..n).collect();
    for putar in 0..10 { let balik = putar % 2 == 1; for &i in &urut { for t in 0..4 { let j = tet[i][t]; if j == usize::MAX || (j > i) == balik { continue } // pesan dikirim searah sapuan
            let lawan = t ^ 1; for a in 0..k { h[a] = dasar[i * k + a]; for b in 0..4 { if b != t { h[a] += pesan[(i * 4 + b) * k + a] } } }
            let (wi, wj) = (&w[i * k..i * k + k], &w[j * k..j * k + k]); let mut kc = f32::MAX; let o = (j * 4 + lawan) * k;
            for b in 0..k { let mut m = f32::MAX; for a in 0..k { if h[a] >= m { continue } let v = h[a] + if a == b { 0.0 } else { harga(wi[a], wi[b]) + harga(wj[a], wj[b]) + 0.004 }; if v < m { m = v } } pesan[o + b] = m; kc = kc.min(m) } for b in 0..k { pesan[o + b] -= kc } } }
        urut.reverse() }
    (0..n).map(|i| { let (mut b, mut m) = (0, f32::MAX); for a in 0..k { let v = dasar[i * k + a] + (0..4).map(|t| pesan[(i * 4 + t) * k + a]).sum::<f32>(); if v < m { m = v; b = a } } b }).collect()
}
/// datar = mahalnya menyalin dari tempat yang lebih tinggi atau lebih rendah (per piksel): ujung baju, ikat pinggang, dan cakrawala itu mendatar.
/// rgb 0..1, lubang = yang harus diisi, larang = yang tidak boleh dicontoh dan tidak dianggap tetangga (badan waktu menambal latar, latar waktu menambal badan). None = tidak ada contohnya
pub fn isi(w: usize, h: usize, rgb: &[f32], lubang: &[bool], larang: &[bool], datar: f32, baju: bool, pd: &[f32], or: &[f32], kuat: f32) -> Option<Vec<f32>> {
    let m: &[bool] = &lubang.iter().zip(larang).map(|(a, b)| *a || *b).collect::<Vec<_>>(); let luas = lubang.iter().filter(|&&v| v).count(); if luas == 0 { return Some(rgb.to_vec()) } let mut s = 1; while luas / (s * s) > 2600 { s += 1 }
    let (p, q, kc, km, kz) = kecil(w, h, rgb, m, lubang, s); let peta = Peta { w: p as i32, h: q as i32, rgb: &kc, m: &km }; let isinya: Vec<G> = (0..p * q).filter(|&i| kz[i]).map(|i| ((i % p) as i32, (i / p) as i32)).collect();
    let g = calon(&peta, &isinya, baju); if g.is_empty() { return None } let label = pilih(&peta, &isinya, &g, datar * s as f32, &kecil(w, h, pd, &vec![false; w * h], lubang, s).2, &kecil(w, h, or, &vec![false; w * h], lubang, s).2, kuat); let mut kl = vec![usize::MAX; p * q]; for (n, x) in isinya.iter().enumerate() { kl[(x.1 * p as i32 + x.0) as usize] = label[n] }
    // Di ukuran penuh geserannya dipaskan lagi satu-satu, sampai pinggirnya bertemu tepat
    let besar = Peta { w: w as i32, h: h as i32, rgb, m }; let di = |x: usize, y: usize| kl[(y / s).min(q - 1) * p + (x / s).min(p - 1)]; let si = s as i32;
    let mut pinggir: Vec<Vec<G>> = vec![vec![]; g.len()]; for y in 0..h as i32 { for x in 0..w as i32 { if !lubang[(y * w as i32 + x) as usize] { continue } for (a, b) in [(1, 0), (-1, 0), (0, 1), (0, -1)] { for j in 1..=3 { let (u, v) = (x + a * j, y + b * j); if besar.sah(u, v) { let l = di(x as usize, y as usize); if l != usize::MAX { pinggir[l].push((u, v)) } } } } } }
    let tepat: Vec<G> = g.iter().enumerate().map(|(l, d)| { let c = (d.0 * si, d.1 * si); if s == 1 || pinggir[l].len() < 6 { return c } let (mut b, mut e) = (c, f32::MAX); for dy in -si..=si { for dx in -si..=si { let t = (c.0 + dx, c.1 + dy); let mut v = 0.0002 * (dx * dx + dy * dy) as f32 * pinggir[l].len() as f32; for &(x, y) in &pinggir[l] { v += if besar.sah(x + t.0, y + t.1) { beda(besar.warna(x, y), besar.warna(x + t.0, y + t.1)).min(0.4) } else { 0.4 } } if v < e { e = v; b = t } } } b }).collect();
    // Tiap titik boleh pindah ke geseran tetangganya kalau sambungannya jadi lebih rapat
    let mut l = vec![usize::MAX; w * h]; for y in 0..h { for x in 0..w { if lubang[y * w + x] { l[y * w + x] = di(x, y) } } } // sel kecil yang tidak berlubang tidak mungkin memuat titik berlubang
    for i in 0..w * h { if lubang[i] && l[i] == usize::MAX { l[i] = 0 } }
    let nilai = |l: &[usize], x: i32, y: i32, a: usize| -> f32 { let d = tepat[a]; if !besar.sah(x + d.0, y + d.1) { return 50.0 } let c = besar.warna(x + d.0, y + d.1); let mut v = (d.1.abs() as f32 * datar).min(1.0) + pandu(pd, w as i32, x, y, x + d.0, y + d.1) * kuat + orang(or, w as i32, x, y, x + d.0, y + d.1); for (p, q) in [(1, 0), (-1, 0), (0, 1), (0, -1)] { let (u, t) = (x + p, y + q); if u < 0 || t < 0 || u >= w as i32 || t >= h as i32 { continue } let j = (t * w as i32 + u) as usize; if larang[j] { continue } if !m[j] { v += if besar.sah(u + d.0, t + d.1) { harga(besar.warna(u, t), besar.warna(u + d.0, t + d.1)) * 2.0 } else { 0.4 } } else if l[j] != a { let e = tepat[l[j]]; v += 0.004 + if besar.sah(x + e.0, y + e.1) { harga(c, besar.warna(x + e.0, y + e.1)) } else { 0.4 } + if besar.sah(u + d.0, t + d.1) && besar.sah(u + e.0, t + e.1) { harga(besar.warna(u + d.0, t + d.1), besar.warna(u + e.0, t + e.1)) } else { 0.4 } } } v };
    for _ in 0..2 * s { for y in 0..h as i32 { for x in 0..w as i32 { let i = (y * w as i32 + x) as usize; if !lubang[i] { continue } let mut b = l[i]; let mut e = nilai(&l, x, y, b); for (p, q) in [(1, 0), (-1, 0), (0, 1), (0, -1)] { let (u, t) = (x + p, y + q); if u < 0 || t < 0 || u >= w as i32 || t >= h as i32 { continue } let a = l[(t * w as i32 + u) as usize]; if a == usize::MAX || a == b { continue } let v = nilai(&l, x, y, a); if v < e { e = v; b = a } } l[i] = b } } }
    Some(sambung(w, h, rgb, m, lubang, larang, &l, &tepat))
}
// Yang disalin arah terangnya, bukan warnanya, lalu warnanya dicari supaya pas dengan pinggir lubang (Poisson, banyak lapis). Tetap ditahan dekat warna salinannya (KUNCI), kalau tidak satu sambungan yang meleset melumuri seluruh tambalannya
#[allow(clippy::too_many_arguments)]
fn sambung(w: usize, h: usize, rgb: &[f32], m: &[bool], lubang: &[bool], larang: &[bool], l: &[usize], g: &[G]) -> Vec<f32> {
    let p = Peta { w: w as i32, h: h as i32, rgb, m }; let ambil = |x: usize, y: usize, a: usize| { let (u, v) = (x as i32 + g[a].0, y as i32 + g[a].1); if p.sah(u, v) { Some(p.warna(u, v)) } else { None } };
    let mut o = rgb.to_vec(); let mut ada: Vec<bool> = m.iter().map(|v| !v).collect(); let (mut gx, mut gy) = (vec![0f32; w * h * 3], vec![0f32; w * h * 3]);
    for y in 0..h { for x in 0..w { let i = y * w + x; if lubang[i] { if let Some(v) = ambil(x, y, l[i]) { o[i * 3..i * 3 + 3].copy_from_slice(&v); ada[i] = true } }
        for (muat, j, x2, y2, d) in [(x + 1 < w, i + 1, x + 1, y, 0), (y + 1 < h, i + w, x, y + 1, 1)] { if !muat || larang[i] || larang[j] || !(m[i] || m[j]) { continue } let mut s = [0f32; 3]; let mut n = 0.0; for a in [l[i], l[j]] { if a == usize::MAX { continue } if let (Some(b), Some(c)) = (ambil(x, y, a), ambil(x2, y2, a)) { for k in 0..3 { s[k] += c[k] - b[k] } n += 1.0 } } if n > 0.0 { let t = if d == 0 { &mut gx } else { &mut gy }; for k in 0..3 { t[i * 3 + k] = s[k] / n } } } } }
    for balik in [false, true] { for n in 0..w * h { let i = if balik { w * h - 1 - n } else { n }; if ada[i] || larang[i] { continue } let x = i % w; for j in [if x > 0 { i - 1 } else { i }, if x + 1 < w { i + 1 } else { i }, i.saturating_sub(w), (i + w).min(w * h - 1)] { if ada[j] { for k in 0..3 { o[i * 3 + k] = o[j * 3 + k] } ada[i] = true; break } } } } // yang tidak dapat salinan ikut tetangganya
    for c in 0..3 { let mut b = vec![0f32; w * h]; let mut x: Vec<f32> = (0..w * h).map(|i| o[i * 3 + c]).collect();
        for y in 0..h { for u in 0..w { let i = y * w + u; if !lubang[i] { continue } let mut s = KUNCI * x[i]; if u + 1 < w && !larang[i + 1] { s -= gx[i * 3 + c] } if u > 0 && !larang[i - 1] { s += gx[(i - 1) * 3 + c] } if y + 1 < h && !larang[i + w] { s -= gy[i * 3 + c] } if y > 0 && !larang[i - w] { s += gy[(i - w) * 3 + c] } b[i] = s } }
        for _ in 0..80 { for warna in 0..2 { for y in 0..h { let mut u = (y + warna) % 2; while u < w { let i = y * w + u; if lubang[i] { let (mut n, mut s) = (KUNCI, b[i]); if u + 1 < w && !larang[i + 1] { n += 1.0; s += x[i + 1] } if u > 0 && !larang[i - 1] { n += 1.0; s += x[i - 1] } if y + 1 < h && !larang[i + w] { n += 1.0; s += x[i + w] } if y > 0 && !larang[i - w] { n += 1.0; s += x[i - w] } x[i] += (s / n - x[i]) * 1.6 } u += 2 } } } }
        for i in 0..w * h { if lubang[i] { o[i * 3 + c] = x[i].clamp(0.0, 1.0) } } }
    o
}
/// Dari pinggir ke dalam selembut mungkin: x di titik m dicari supaya sama dengan rata-rata tetangganya. Tetangga di luar batas tidak dihitung
pub fn lembut(x: &mut [f32], m: &[bool], batas: &[bool], w: usize, h: usize) { for k in 0..400 { for y in 0..h { let mut u = (y + k) % 2; while u < w { let i = y * w + u; if m[i] { let (mut s, mut n) = (0.0, 0.0); if u + 1 < w && batas[i + 1] { s += x[i + 1]; n += 1.0 } if u > 0 && batas[i - 1] { s += x[i - 1]; n += 1.0 } if y + 1 < h && batas[i + w] { s += x[i + w]; n += 1.0 } if y > 0 && batas[i - w] { s += x[i - w]; n += 1.0 } if n > 0.0 { x[i] += (s / n - x[i]) * 1.8 } } u += 2 } } } }
