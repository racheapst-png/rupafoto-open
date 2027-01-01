// Menekuk siku orang di foto: lengan bawahnya dipotong, bekasnya ditambal, lalu diputar utuh di sikunya.
// Dipakai RupaMind waktu ada benda yang dipegang. Yang tidak yakin ditolak, fotonya tidak disentuh.
mod isi;
use std::{cmp::Reverse, collections::BinaryHeap};

type V = [f32; 2];
#[unsafe(no_mangle)]
pub extern "C" fn ambil(n: usize) -> *mut u8 { let mut v = vec![0u32; n.div_ceil(4)]; let p = v.as_mut_ptr(); std::mem::forget(v); p as *mut u8 }
/// # Safety
/// p dan n harus dari ambil
#[unsafe(no_mangle)]
pub unsafe extern "C" fn lepas(p: *mut u8, n: usize) { unsafe { drop(Vec::from_raw_parts(p as *mut u32, 0, n.div_ceil(4))) } }

fn garis(x: f32, y: f32, a: V, b: V) -> f32 { let d = [b[0] - a[0], b[1] - a[1]]; let t = (((x - a[0]) * d[0] + (y - a[1]) * d[1]) / (d[0] * d[0] + d[1] * d[1] + 1e-6)).clamp(0.0, 1.0); (x - a[0] - t * d[0]).hypot(y - a[1] - t * d[1]) }
fn halus(a: f32, b: f32, x: f32) -> f32 { let t = ((x - a) / (b - a)).clamp(0.0, 1.0); t * t * (3.0 - 2.0 * t) }
// Rata-rata kotak, dua kali = lembut
fn kabur(a: &mut Vec<f32>, w: usize, h: usize, r: usize) {
    for _ in 0..2 { let mut o = vec![0f32; w * h]; for y in 0..h { for x in 0..w { let (l, k) = (x.saturating_sub(r), (x + r).min(w - 1)); let mut s = 0.0; for i in l..=k { s += a[y * w + i] } o[y * w + x] = s / (k - l + 1) as f32 } }
        for x in 0..w { for y in 0..h { let (l, k) = (y.saturating_sub(r), (y + r).min(h - 1)); let mut s = 0.0; for i in l..=k { s += o[i * w + x] } a[y * w + x] = s / (k - l + 1) as f32 } } }
}
// Dilebarkan (naik) atau disusutkan (turun) sejauh r, bulat
fn lebarkan(m: &[bool], w: usize, h: usize, r: f32) -> Vec<bool> {
    let n = r.ceil() as i32; let mut o = m.to_vec(); for y in 0..h as i32 { for x in 0..w as i32 { let i = (y * w as i32 + x) as usize; if !m[i] || (x > 0 && y > 0 && x + 1 < w as i32 && y + 1 < h as i32 && m[i - 1] && m[i + 1] && m[i - w] && m[i + w]) { continue }
        for dy in -n..=n { for dx in -n..=n { if (dx * dx + dy * dy) as f32 <= r * r { let (u, v) = (x + dx, y + dy); if u >= 0 && v >= 0 && u < w as i32 && v < h as i32 { o[(v * w as i32 + u) as usize] = true } } } } } }
    o
}
// Warna yang jaraknya mirip penglihatan: terang dan dua arah warna, 0..255
fn lab(p: &[u8]) -> [f32; 3] { let f = |v: u8| { let v = v as f32 / 255.0; if v > 0.04045 { ((v + 0.055) / 1.055).powf(2.4) } else { v / 12.92 } }; let (r, g, b) = (f(p[0]), f(p[1]), f(p[2])); let t = |v: f32| if v > 0.008856 { v.cbrt() } else { 7.787 * v + 0.13793 };
    let (x, y, z) = (t((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047), t(0.2126 * r + 0.7152 * g + 0.0722 * b), t((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883)); [(116.0 * y - 16.0) * 2.55, 500.0 * (x - y), 200.0 * (y - z)] }

pub struct Lengan { pub siku: V, pub per: V, pub jari: V, pub r: f32 }
// Potongan lengan bawah dan tangannya. Batas dengan badan dicari dari jalan termurah: menyeberangi tepi warna itu mahal
fn potong(foto: &[u8], orang: &[u8], w: usize, h: usize, g: &Lengan) -> Option<Vec<bool>> {
    let (e, p, u, r) = (g.siku, g.per, g.jari, g.r); let d = [p[0] - e[0], p[1] - e[1]]; let l = d[0].hypot(d[1]); let ax = [d[0] / l, d[1] / l]; let t = [u[0] - p[0], u[1] - p[1]]; let ujung = [p[0] + t[0] * 2.1, p[1] + t[1] * 2.1];
    let mut c: Vec<[f32; 3]> = (0..w * h).map(|i| lab(&foto[i * 4..i * 4 + 3])).collect(); { // butirannya diratakan sedikit
        let a = c.clone(); for y in 1..h - 1 { for x in 1..w - 1 { let i = y * w + x; for k in 0..3 { c[i][k] = (a[i][k] * 4.0 + (a[i - 1][k] + a[i + 1][k] + a[i - w][k] + a[i + w][k]) * 2.0 + a[i - w - 1][k] + a[i - w + 1][k] + a[i + w - 1][k] + a[i + w + 1][k]) / 16.0 } } } }
    // Warna kulitnya dari punggung tangannya sendiri
    let warnanya = |a: V, b: V| { let mut s: [Vec<f32>; 3] = Default::default(); for y in 0..h { for x in 0..w { let i = y * w + x; if orang[i] > 128 && garis(x as f32, y as f32, a, b) < r * 0.35 { for k in 0..3 { s[k].push(c[i][k]) } } } }
        if s[0].len() > 12 { Some(s.map(|mut v| { let n = v.len() / 2; *v.select_nth_unstable_by(n, f32::total_cmp).1 })) } else { None } };
    // Mansetnya bisa sampai ke punggung tangan, jadi warna ujung lengannya juga dikenali
    let kain = warnanya([e[0] + d[0] * 0.6, e[1] + d[1] * 0.6], p); let di = |k: f32| [p[0] + t[0] * k, p[1] + t[1] * k]; let mut kulit = warnanya(di(0.4), u);
    // Mansetnya menutup sampai pangkal jari: kulitnya baru ada lebih jauh lagi
    if let (Some(a), Some(b)) = (kulit, kain) { if a[1] < 6.0 && (a[1] - b[1]).hypot(a[2] - b[2]) < 10.0 { if let Some(c) = [1.4, 1.8, 2.2].iter().filter_map(|&k| warnanya(di(k), di(k + 0.4))).find(|c| c[1] > 8.0 && c[2] > 4.0) { kulit = Some(c) } } }
    let tapak = [p[0] + t[0] * 1.1, p[1] + t[1] * 1.1]; let mut tanda = vec![0u8; w * h]; let mut jr = vec![f32::MAX; w * h]; let mut q = BinaryHeap::new();
    for y in 0..h { for x in 0..w { let i = y * w + x; let (fx, fy) = (x as f32, y as f32); let maju = (fx - e[0]) * ax[0] + (fy - e[1]) * ax[1]; let (d1, d2) = (garis(fx, fy, e, p) / r, garis(fx, fy, p, ujung) / (r * 1.25)); let dk = d1.min(d2);
        let di = (fx - tapak[0]).hypot(fy - tapak[1]) < r * 2.1 && (fx - p[0]) * t[0] + (fy - p[1]) * t[1] > -r * r; let sewarna = kulit.is_some_and(|k| (c[i][1] - k[1]).hypot(c[i][2] - k[2]) < 14.0 && (c[i][0] - k[0]).abs() < 85.0);
        let manset = d2 < 1.15 && kain.is_some_and(|k| (c[i][1] - k[1]).hypot(c[i][2] - k[2]) < 14.0 && (c[i][0] - k[0]).abs() < 60.0); let poros = d1.min(garis(fx, fy, p, u) / r) < 0.35; let v = if poros && orang[i] > 40 { 2 } else if orang[i] < 40 || maju < -r * 0.9 || (dk > 1.75 && !di) || (di && !sewarna && !manset && ((fx - p[0]) * t[0] + (fy - p[1]) * t[1] > t[0].hypot(t[1]) * r * 0.5 || d2 > 1.3 && d1 > 1.3)) { 1 } else if di && sewarna && orang[i] > 60 { 2 } else { 0 };
        if v > 0 { tanda[i] = v; jr[i] = 0.0; q.push((Reverse(0u32), i)) } } }
    while let Some((Reverse(b), i)) = q.pop() { let b = b as f32 / 256.0; if b > jr[i] + 0.01 { continue } let (x, y) = (i % w, i / w); let mut satu = |j: usize| { let e = (c[i][0] - c[j][0]).abs() + ((c[i][1] - c[j][1]).powi(2) + (c[i][2] - c[j][2]).powi(2)).sqrt() * 1.6; let n = b + 1.0 + e * e * 0.12; if n < jr[j] - 0.01 { jr[j] = n; tanda[j] = tanda[i]; q.push((Reverse((n * 256.0) as u32), j)) } };
        if x > 0 { satu(i - 1) } if x + 1 < w { satu(i + 1) } if y > 0 { satu(i - w) } if y + 1 < h { satu(i + w) } }
    // Cuma gumpalan yang memuat lengannya
    let mulai = ((e[1] + p[1]) / 2.0) as usize * w + ((e[0] + p[0]) / 2.0) as usize; if tanda.get(mulai) != Some(&2) { return None } let mut m = vec![false; w * h]; let mut a = vec![mulai]; m[mulai] = true; while let Some(i) = a.pop() { let x = i % w; for j in [if x > 0 { i - 1 } else { i }, if x + 1 < w { i + 1 } else { i }, i.saturating_sub(w), (i + w).min(w * h - 1)] { if tanda[j] == 2 && !m[j] { m[j] = true; a.push(j) } } }
    // Lebar lengannya harus masuk akal di sepanjang siku ke pergelangan, dan satu sisinya harus lepas dari badan: yang menempel di depan badan tidak bisa ditambal
    let n = [-ax[1], ax[0]]; let isi = |x: f32, y: f32| x >= 0.0 && y >= 0.0 && x < w as f32 && y < h as f32; let (mut lebar, mut bebas) = (vec![], 0); for k in 0..12 { let f = 0.15 + 0.8 * k as f32 / 11.0; let mut v = 0; for j in 0..49 { let s = r * 2.4 * (j as f32 / 24.0 - 1.0); let (x, y) = (e[0] + d[0] * f + n[0] * s, e[1] + d[1] * f + n[1] * s); if isi(x, y) && m[y as usize * w + x as usize] { v += 1 } } lebar.push(v as f32 / 49.0 * 4.8);
        if [-1.0, 1.0].iter().any(|s| { let (x, y) = (e[0] + d[0] * f + n[0] * s * r * 2.3, e[1] + d[1] * f + n[1] * s * r * 2.3); !isi(x, y) || orang[y as usize * w + x as usize] < 40 }) { bebas += 1 } }
    let rata = lebar.iter().sum::<f32>() / 12.0; let sebar = (lebar.iter().map(|v| (v - rata).powi(2)).sum::<f32>() / 12.0).sqrt(); if lebar.iter().any(|&v| !(0.55..=3.4).contains(&v)) || sebar > rata * 0.4 || bebas < 9 { return None }
    Some(m)
}
// Lengannya telanjang: baju atau celana di sebelah tangannya kadang ikut terpotong. Yang warnanya bukan kulit dan tidak di porosnya jangan ikut diputar
fn cuma_kulit(rgb: &[f32], m: &[bool], w: usize, h: usize, g: &Lengan, kain: Option<f32>) -> Vec<bool> {
    let (e, r) = (g.siku, g.r); let l = (g.per[0] - e[0]).hypot(g.per[1] - e[1]); let ax = [(g.per[0] - e[0]) / l, (g.per[1] - e[1]) / l]; let di = |i: usize| { let (x, y) = ((i % w) as f32 - e[0], (i / w) as f32 - e[1]); (x * ax[0] + y * ax[1], (y * ax[0] - x * ax[1]).abs()) }; let warna = |i: usize| lab(&[0, 1, 2].map(|k| (rgb[i * 3 + k] * 255.0) as u8));
    let tengah = |a: f32, b: f32| { let mut s: [Vec<f32>; 3] = Default::default(); for i in 0..w * h { let (u, v) = di(i); if m[i] && u >= a && u < b && v < r * 0.4 { let c = warna(i); for k in 0..3 { s[k].push(c[k]) } } } if s[0].len() < 6 { return None } Some(s.map(|mut v| { let n = v.len() / 2; *v.select_nth_unstable_by(n, f32::total_cmp).1 })) };
    let (Some(a), Some(b)) = (tengah(l * 0.4, l * 0.9), tengah(l + r * 0.5, l + r * 1.8)) else { return m.to_vec() };
    // Berlengan panjang: kulit di sampingnya itu pinggang atau perut yang terbuka
    if let Some(c) = kain { return (0..w * h).map(|i| m[i] && { let (u, v) = di(i); let d = warna(i); let (x, y) = ((d[1] - a[1]).hypot(d[2] - a[2]), (d[1] - b[1]).hypot(d[2] - b[2])); u > c - 2.0 || v < r * 0.5 || y > 12.0 || x < y }).collect() }
    if (a[1] - b[1]).hypot(a[2] - b[2]) > 16.0 || a[1] < 4.0 { return m.to_vec() }
    // Kain abu kecokelatan di sebelah pergelangannya: pudar dan gelap, bukan kulit. Pinggirnya yang setengah kulit ikut dibuang
    let kusam = lebarkan(&(0..w * h).map(|i| m[i] && { let c = warna(i); let (u, v) = di(i); u > l * 0.4 && v > r * 0.35 && c[1].hypot(c[2]) < b[1].hypot(b[2]) * 0.55 && c[0] < b[0] - 25.0 }).collect::<Vec<bool>>(), w, h, (r * 0.12).max(1.5));
    (0..w * h).map(|i| m[i] && !kusam[i] && { let (u, v) = di(i); let c = warna(i); u < l * 0.4 || v < r * 0.35 && u < l * 0.85 || (c[1] - a[1]).hypot(c[2] - a[2]).min((c[1] - b[1]).hypot(c[2] - b[2])) < 19.0 }).collect()
}
// Sela di antara lengan dan badannya: kalau isinya lebih mirip bajunya daripada latar di sebelah sana, itu saku atau ujung baju yang luput dari peta orangnya
fn sela(foto: &[u8], orang: &mut [u8], w: usize, h: usize, g: &Lengan) {
    let r = g.r; let warna = |i: usize| lab(&foto[i * 4..i * 4 + 3]); let mut sudah: Vec<bool> = orang.iter().map(|&v| v > 200).collect(); let tepi = |i: usize| i % w == 0 || i % w == w - 1 || i < w || i >= w * (h - 1);
    let mut isi = vec![]; for i in 0..w * h { if sudah[i] { continue } let mut a = vec![i]; sudah[i] = true; let mut n = 0; let mut luar = false; while n < a.len() { let j = a[n]; n += 1; if tepi(j) { luar = true; continue } for t in [j - 1, j + 1, j - w, j + w] { if !sudah[t] { sudah[t] = true; a.push(t) } } } if !luar && a.len() as f32 > r * r * 0.15 && (a.len() as f32) < r * r * 12.0 && garis((a[0] % w) as f32, (a[0] / w) as f32, g.siku, [g.jari[0] * 2.0 - g.per[0], g.jari[1] * 2.0 - g.per[1]]) < r * 4.0 { a.sort_unstable(); isi.push(a) } }
    let (e, p) = (g.siku, g.jari); for a in isi { let n = a.len() as f32; let (x, y) = (a.iter().map(|i| (i % w) as f32).sum::<f32>() / n, a.iter().map(|i| (i / w) as f32).sum::<f32>() / n); let (mut baju, mut latar) = (vec![], vec![]); let k = (n.sqrt() + r * 3.5) as i32;
        for dy in (-k..=k).step_by(2) { for dx in (-k..=k).step_by(2) { let (u, v) = (x as i32 + dx, y as i32 + dy); if u < 0 || v < 0 || u >= w as i32 || v >= h as i32 { continue } let i = v as usize * w + u as usize; if a.binary_search(&i).is_ok() { continue } if orang[i] > 220 { if garis(u as f32, v as f32, e, p) > r * 1.6 { baju.push(warna(i)) } } else if orang[i] < 24 && (dy.abs() as f32) < n.sqrt() * 0.8 { latar.push(warna(i)) } } }
        if baju.len() < 20 || latar.len() < 20 { continue } let dekat = |c: [f32; 3], s: &[[f32; 3]]| { let mut v: Vec<f32> = s.iter().map(|q| ((c[0] - q[0]) * 0.5).hypot((c[1] - q[1]).hypot(c[2] - q[2]))).collect(); let n = v.len() / 20; *v.select_nth_unstable_by(n, f32::total_cmp).1 };
        let (mut b, mut l) = (0.0, 0.0); for &i in a.iter().step_by(a.len().div_ceil(200)) { let c = warna(i); b += dekat(c, &baju); l += dekat(c, &latar) } if b < l * 1.2 { for i in a { orang[i] = 255 } } }
}
// Sejauh mana kainnya dari siku. Kosong = lengannya telanjang sampai pergelangan
fn ujung_kain(rgb: &[f32], m: &[bool], w: usize, h: usize, g: &Lengan) -> Option<f32> {
    let (e, r) = (g.siku, g.r); let l = (g.per[0] - e[0]).hypot(g.per[1] - e[1]); let ax = [(g.per[0] - e[0]) / l, (g.per[1] - e[1]) / l]; let ambil = |a: f32, b: f32| { let mut s = [0f32; 3]; let mut n = 0.0; for i in 0..w * h { let (x, y) = ((i % w) as f32 - e[0], (i / w) as f32 - e[1]); let v = x * ax[0] + y * ax[1]; if m[i] && v >= a && v < b && (x * ax[1] - y * ax[0]).abs() < r * 0.7 { let c = lab(&[0, 1, 2].map(|k| (rgb[i * 3 + k] * 255.0) as u8)); for k in 0..3 { s[k] += c[k] } n += 1.0 } } if n > 3.0 { Some(s.map(|v| v / n)) } else { None } };
    let jauh = |a: [f32; 3], b: [f32; 3]| ((a[0] - b[0]) * 0.35).hypot((a[1] - b[1]).hypot(a[2] - b[2])); let (kain, kulit) = (ambil(l * 0.55, l * 0.8)?, ambil(l + r * 1.2, l + r * 2.2)?); if jauh(kain, kulit) < 16.0 || kain[1] > 9.0 && kain[2] > kain[1] && (kain[2].atan2(kain[1]) - kulit[2].atan2(kulit[1])).abs() < 0.16 && (kain[0] - kulit[0]).abs() < 45.0 /* sama-sama kulit, cuma beda terang atau kecampur bajunya */ { return None }
    let mut c = l - r * 1.5; while c < l + r * 1.6 { let v = ambil(c, c + 2.0)?; if jauh(v, kulit) < jauh(v, kain) { return if c > l - r * 1.4 { Some(c) } else { None } } c += 1.0 } None
}
// Sikunya dirapikan: pinggirnya dibulatkan, dan rona lengan atas berpindah pelan ke lengan bawahnya tanpa bercak
#[allow(clippy::too_many_arguments)]
fn siku(foto: &mut [u8], sisa: &mut [f32], baru: &[f32], latar: &[f32], kosong: &[bool], w: usize, h: usize, g: &Lengan, polos: bool) {
    let (e, r) = (g.siku, g.r); let l = (g.per[0] - e[0]).hypot(g.per[1] - e[1]); let atas = [e[0] - (g.per[0] - e[0]) / l * r * 4.0, e[1] - (g.per[1] - e[1]) / l * r * 4.0]; let jarak = |i: usize| ((i % w) as f32 - e[0]).hypot((i / w) as f32 - e[1]);
    let lengan: Vec<bool> = (0..w * h).map(|i| baru[i] > 0.9 || sisa[i] > 0.9 && garis((i % w) as f32, (i / w) as f32, e, atas) < r * 1.15).collect(); let rata = |v: &dyn Fn(usize) -> f32, q: usize| { let mut a: Vec<f32> = (0..w * h).map(|i| if lengan[i] { v(i) } else { 0.0 }).collect(); kabur(&mut a, w, h, q); a };
    let (q, q2) = ((r * 0.22).max(1.0) as usize, (r * 0.3).max(1.0) as usize); let (berat, berat2) = (rata(&|_| 1.0, q), rata(&|_| 1.0, q2)); let tengah: Vec<bool> = (0..w * h).map(|i| lengan[i] && jarak(i) < r * 1.4).collect();
    // Lengan kaosnya berhenti di sekitar siku: batas kain dan kulitnya dibiarkan, tidak dilunturkan
    let ax = [(g.per[0] - e[0]) / l, (g.per[1] - e[1]) / l]; let mut dua = [[0f32; 4]; 2]; for i in 0..w * h { let j = jarak(i); if !lengan[i] || !(r * 0.6..r * 2.2).contains(&j) { continue } let n = if baru[i] > 0.9 && j > r * 1.2 { 1 } else if baru[i] < 0.1 && ((i % w) as f32 - e[0]) * ax[0] + ((i / w) as f32 - e[1]) * ax[1] < 0.0 { 0 } else { continue }; let c = lab(&foto[i * 4..i * 4 + 3]); for k in 0..3 { dua[n][k] += c[k] } dua[n][3] += 1.0 }
    let rona = |n: usize, k: usize| dua[n][k] / dua[n][3].max(1.0); let kuat = 1.0 - halus(12.0, 26.0, (rona(0, 1) - rona(1, 1)).hypot(rona(0, 2) - rona(1, 2)));
    // Pinggir lengan membulat jadi lebih gelap: seberapa gelap dibaca dari lengannya sendiri, lalu dipakai di sikunya yang diisi rata
    let tebal = rata(&|_| 1.0, (r * 0.4).max(1.0) as usize); let garisnya = |k: usize| { let (mut n, mut a, mut b, mut aa, mut ab) = (0f32, 0f32, 0f32, 0f32, 0f32); for i in 0..w * h { let j = jarak(i); if lengan[i] && !tengah[i] && j < r * 3.0 && berat[i] > 0.6 { let (u, v) = (tebal[i], foto[i * 4 + k] as f32); n += 1.0; a += u; b += v; aa += u * u; ab += u * v } } if n < 40.0 { 0.0 } else { ((n * ab - a * b) / (n * aa - a * a).max(1e-3)).clamp(0.0, 110.0) } }; let bulatnya = [garisnya(0), garisnya(1), garisnya(2)];
    let mut bentuk = sisa.to_vec(); kabur(&mut bentuk, w, h, (r * 0.22).max(1.0) as usize);
    let mut warna: [Vec<f32>; 3] = Default::default(); for k in 0..3 { let a = rata(&|i| foto[i * 4 + k] as f32, q); let dasar: Vec<f32> = (0..w * h).map(|i| if lengan[i] { a[i] / berat[i].max(1e-4) } else { 0.0 }).collect(); let mut x = dasar.clone(); isi::lembut(&mut x, &tengah, &lengan, w, h);
        let halusnya = |i: usize| foto[i * 4 + k] as f32 - dasar[i]; let (mut s, mut n) = (0.0, 1.0); for i in 0..w * h { if lengan[i] && !tengah[i] && berat[i] > 0.95 && jarak(i) < r * 3.0 { s += halusnya(i).abs(); n += 1.0 } } let paling = if polos { (s / n + 0.5).min(2.0) } else { s / n * 2.5 + 1.0 }; // lipatan dari pose lamanya tidak boleh lebih tajam dari kulit atau kain di sebelahnya
        for i in 0..w * h { if tengah[i] { let e = (1.0 - halus(r * 1.1, r * 1.4, jarak(i))) * kuat; let v = foto[i * 4 + k] as f32; let t = x[i] + (v - dasar[i]).clamp(-paling, paling) + if polos { bulatnya[k] * (tebal[i] - 0.95).min(0.0) * (1.0 - halus(r * 0.7, r * 1.4, jarak(i))) } else { 0.0 }; foto[i * 4 + k] = (v + (t - v) * e).clamp(0.0, 255.0) as u8 } } warna[k] = rata(&|i| foto[i * 4 + k] as f32, q2) }
    for i in 0..w * h { let d = 1.0 - halus(r * 1.2, r * 1.8, jarak(i)); if d <= 0.0 || berat2[i] < 0.02 { continue } let t = sisa[i] + (halus(0.36, 0.64, bentuk[i]) - sisa[i]) * d; if (t - sisa[i]).abs() < 0.004 && sisa[i] > 0.99 { continue }
        for k in 0..3 { let v = foto[i * 4 + k] as f32; let a = if lengan[i] { v } else { warna[k][i] / berat2[i] }; let b = if kosong[i] { latar[i * 3 + k] * 255.0 } else { v }; foto[i * 4 + k] = (v + (b + (a - b) * t - v) * d) as u8 } sisa[i] = t }
}
// Seberapa dalam (piksel) tiap titik lubang di dalam badannya, minus = di luar. Dilihat per irisan melintang lengannya: pinggir badan yang masih kelihatan di sebelah lengan,
// disambung mulus ke pinggir badan di bawah tangannya
fn garis_badan(orang: &[u8], lubang: &[bool], kosong: &[bool], w: usize, h: usize, g: &Lengan) -> Vec<f32> {
    let (e, r) = (g.siku, g.r); let l = (g.per[0] - e[0]).hypot(g.per[1] - e[1]); let ax = [(g.per[0] - e[0]) / l, (g.per[1] - e[1]) / l]; let nb = (l + r * 7.0) as usize; let tampak = |i: usize| orang[i] > 128 && !kosong[i];
    let di = |i: usize| { let (x, y) = ((i % w) as f32 - e[0], (i / w) as f32 - e[1]); (x * ax[0] + y * ax[1] + r, y * ax[0] - x * ax[1]) }; // (sepanjang lengan dari sedikit di atas siku, melintang)
    let mut sisi = 0f32; for i in 0..w * h { if tampak(i) { let (s, t) = di(i); if s > r && s < nb as f32 && t.abs() < r * 4.0 { sisi += t.signum() } } } let k = if sisi > 0.0 { -1.0 } else { 1.0 }; // badannya selalu di sisi minus
    let kosongnya = vec![f32::NAN; nb]; let (mut dalam, mut luar, mut tepi) = (kosongnya.clone(), kosongnya.clone(), kosongnya); let baris = |s: f32| if s >= 0.0 && (s as usize) < nb { Some(s as usize) } else { None };
    for i in 0..w * h { if lubang[i] { let (s, t) = di(i); if let Some(b) = baris(s) { dalam[b] = dalam[b].min(t * k); luar[b] = luar[b].max(t * k) } } }
    let (Some(awal), Some(akhir)) = (luar.iter().position(|v| !v.is_nan()), luar.iter().rposition(|v| !v.is_nan())) else { return vec![-1e3; w * h] }; let terluar = luar.iter().fold(f32::MIN, |a, &b| a.max(b));
    // Di sebelah siku contohnya memang dikosongkan, tapi badannya tetap ada di situ
    for i in 0..w * h { let (s, t) = di(i); if tampak(i) || orang[i] > 128 && !lubang[i] && s > r && t * k < -r * 0.95 { if let Some(b) = baris(s) { let t = t * k; if t < if luar[b].is_nan() { terluar } else { luar[b] + r * 0.6 } { tepi[b] = tepi[b].max(t) } } } }
    let nempel: Vec<bool> = (0..nb).map(|b| (b.saturating_sub(2)..(b + 3).min(nb)).any(|b| dalam[b] - tepi[b] < 2.5)).collect(); let mut mulai = akhir; while mulai > awal && nempel[mulai - 1] { mulai -= 1 }
    // Yang sempit di antara dua yang lebar itu bekas tangannya, bukan pinggang: garisnya boleh melebar dan menyempit, tapi pelan
    let mulus: Vec<f32> = (0..nb).map(|b| { if tepi[b].is_nan() { return f32::NAN } let mut v = tepi[b]; for (c, t) in tepi.iter().enumerate().skip(b.saturating_sub((r * 3.0) as usize)).take((r * 10.0) as usize) { let d = c as f32 - b as f32; if !t.is_nan() { v = v.max(t - if d > 0.0 { d * 0.3 } else { -d * 0.8 }) } } v }).collect();
    for b in mulai..=akhir { if !mulus[b].is_nan() && !luar[b].is_nan() { tepi[b] = mulus[b].min(luar[b].max(tepi[b])) } }
    let q = r * 0.5; let rata: Vec<f32> = (0..nb).map(|b| { if tepi[b].is_nan() { return f32::NAN } let (mut s, mut n) = (0.0, 0.0); for (c, v) in tepi.iter().enumerate().skip(b.saturating_sub((q * 2.5) as usize)).take((q * 5.0) as usize + 1) { if v.is_nan() || (v - tepi[b]).abs() > r * 1.5 { continue } let z = (-((c as f32 - b as f32) / q).powi(2) / 2.0).exp(); s += v * z; n += z } s / n }).collect();
    (0..w * h).map(|i| { let (s, t) = di(i); let b = baris(s); if !kosong[i] { let dekat = b.is_some_and(|b| nempel[b] && b + 3 < akhir && !dalam[b].is_nan() && t * k > dalam[b] - r * 0.5 && t * k < luar[b] + r * 0.5 && t * k > rata[b] + 0.8); return if orang[i] > 128 && !dekat { 1e3 } else { -1e3 } } match b { Some(b) if nempel[b] && !rata[b].is_nan() => { let u = rata[(b + 1).min(nb - 1)]; let v = if u.is_nan() { rata[b] } else { rata[b] + (u - rata[b]) * s.fract() }; v - t * k } _ => -1e3 } }).collect()
}
/// foto RGBA dan orang (0..255) diganti di tempat, dan A-nya jadi bentuk lengan barunya. sudut dalam radian. 0 = ditolak, 1 = jadi, 1000 + 16 x jarak = jadi dan ujung mansetnya sejauh itu dari siku
// Lengannya sudah menekuk di depan badan: telapaknya saja yang dibuang dan bajunya ditambal, lengannya tidak digerakkan. Alfa fotonya = lengan bawahnya. 0 = jangan disentuh
fn telapak(foto: &mut [u8], orang: &[u8], w: usize, h: usize, g: &Lengan) -> i32 {
    let (e, p, u, r) = (g.siku, g.per, g.jari, g.r); let l = (p[0] - e[0]).hypot(p[1] - e[1]); let ax = [(p[0] - e[0]) / l, (p[1] - e[1]) / l]; let maju = |i: usize| ((i % w) as f32 - e[0]) * ax[0] + ((i / w) as f32 - e[1]) * ax[1]; let di = |i: usize, a: V, b: V| garis((i % w) as f32, (i / w) as f32, a, b);
    let c: Vec<[f32; 3]> = (0..w * h).map(|i| lab(&foto[i * 4..i * 4 + 3])).collect(); let rgb: Vec<f32> = (0..w * h).flat_map(|i| [0, 1, 2].map(|k| foto[i * 4 + k] as f32 / 255.0)).collect();
    let warnanya = |a: V, b: V| { let mut s: [Vec<f32>; 3] = Default::default(); for i in 0..w * h { if orang[i] > 128 && di(i, a, b) < r * 0.4 { for k in 0..3 { s[k].push(c[i][k]) } } } if s[0].len() < 12 { return None } Some(s.map(|mut v| { let n = v.len() / 2; *v.select_nth_unstable_by(n, f32::total_cmp).1 })) };
    let Some(k) = warnanya([p[0] + (u[0] - p[0]) * 0.4, p[1] + (u[1] - p[1]) * 0.4], u) else { return 0 }; let Some(b) = warnanya([e[0] + (p[0] - e[0]) * 0.5, e[1] + (p[1] - e[1]) * 0.5], [e[0] + (p[0] - e[0]) * 0.8, e[1] + (p[1] - e[1]) * 0.8]) else { return 0 };
    let mirip = |i: usize, k: [f32; 3], a: f32, t: f32| (c[i][1] - k[1]).hypot(c[i][2] - k[2]) < a && (c[i][0] - k[0]).abs() < t; let kulit: Vec<bool> = (0..w * h).map(|i| orang[i] > 100 && mirip(i, k, 13.0, 95.0)).collect();
    let lengan: Vec<bool> = (0..w * h).map(|i| orang[i] > 100 && maju(i) > 0.0 && (di(i, e, p) < r * 1.3 || di(i, p, u) < r * 1.3) && (kulit[i] || mirip(i, b, 14.0, 60.0))).collect(); let manset = ujung_kain(&rgb, &lengan, w, h, g); let awal = manset.unwrap_or(l + r * 0.2);
    // Telapaknya: yang sewarna kulit dan menyambung dari punggung tangannya. Menjalar terlalu jauh = tangan satunya, dada, atau bajunya sewarna kulit
    let tapak = [p[0] + (u[0] - p[0]) * 1.1, p[1] + (u[1] - p[1]) * 1.1]; let mut m = vec![false; w * h]; let mut a: Vec<usize> = (0..w * h).filter(|&i| kulit[i] && di(i, p, u) < r * 0.5 && maju(i) > awal).collect(); if (a.len() as f32) < r * r * 0.4 { return 0 } for &i in &a { m[i] = true } let mut jauh = 0;
    while let Some(i) = a.pop() { let x = i % w; if ((i % w) as f32 - tapak[0]).hypot((i / w) as f32 - tapak[1]) > r * 3.0 { jauh += 1; continue } for j in [if x > 0 { i - 1 } else { i }, if x + 1 < w { i + 1 } else { i }, i.saturating_sub(w), (i + w).min(w * h - 1)] { if kulit[j] && !m[j] && maju(j) > awal { m[j] = true; a.push(j) } } } if jauh as f32 > r * 0.25 { return 0 }
    let luas = m.iter().filter(|&&v| v).count() as f32; if luas < r * r * 2.0 || luas > r * r * 13.0 { return 0 }
    let balik = |v: Vec<bool>| v.into_iter().map(|a| !a).collect::<Vec<bool>>(); let lubang: Vec<bool> = balik(lebarkan(&balik(lebarkan(&m, w, h, (r * 0.75).max(5.0))), w, h, (r * 0.4).max(2.0))).into_iter().enumerate().map(|(i, v)| v && maju(i) > awal - 1.0).collect();
    // Di sekelilingnya harus badan semua: kalau tidak, latarnya juga harus dikarang
    let (mut n, mut luar) = (0.0, 0.0); for (i, v) in lebarkan(&lubang, w, h, r * 0.5).into_iter().enumerate() { if v && !lubang[i] { n += 1.0; if orang[i] < 200 { luar += 1.0 } } } if luar > n * 0.04 { return 0 }
    let larang: Vec<bool> = (0..w * h).map(|i| !lubang[i] && (orang[i] < 220 || kulit[i] || lengan[i])).collect(); let Some(baru) = isi::isi(w, h, &rgb, &lubang, &larang, 0.02 / r, true) else { return 0 };
    for i in 0..w * h { if lubang[i] { for k in 0..3 { foto[i * 4 + k] = (baru[i * 3 + k] * 255.0 + 0.5) as u8 } } foto[i * 4 + 3] = if lengan[i] && !lubang[i] && maju(i) < awal { 255 } else { 0 } }
    manset.map_or(1, |c| 1000 + (c * 16.0) as i32)
}
pub fn tekuk(foto: &mut [u8], orang: &mut [u8], w: usize, h: usize, g: &Lengan, sudut: f32, buang: f32) -> i32 {
    let hapus = buang > 2.5; // 3 = lengan bawahnya dihapus saja, lengan utuh dari foto lain dipasang di sikunya
    if buang > 1.5 && !hapus { return telapak(foto, orang, w, h, g) }
    let asli = orang.to_vec(); sela(foto, orang, w, h, g); let Some(m) = potong(foto, orang, w, h, g) else { orang.copy_from_slice(&asli); return 0 }; let (e, r) = (g.siku, g.r); let l = (g.per[0] - e[0]).hypot(g.per[1] - e[1]); let ax = [(g.per[0] - e[0]) / l, (g.per[1] - e[1]) / l]; let maju = |x: f32, y: f32| (x - e[0]) * ax[0] + (y - e[1]) * ax[1];
    // Bekasnya: potongannya dilebarkan sedikit, ditambah sisa pinggir yang setengah tembus. Di atas siku lengannya tetap ada, ujungnya bulat
    let besar = lebarkan(&m, w, h, (r * 0.32).max(3.0)); let dekat = lebarkan(&m, w, h, r * 0.7); let lega = lebarkan(&m, w, h, (r * 0.55).max(4.0)); /* di latar, bayangan pinggir lengannya ikut dibuang */ let lubang: Vec<bool> = (0..w * h).map(|i| { let (x, y) = ((i % w) as f32, (i / w) as f32); let a = maju(x, y); a > 0.0 && (!m[i] || (x - e[0]).hypot(y - e[1]) > r * 0.95) && (besar[i] || (dekat[i] && orang[i] > 8 && orang[i] < 200)) }).collect();
    let rgb: Vec<f32> = (0..w * h).flat_map(|i| [0, 1, 2].map(|k| foto[i * 4 + k] as f32 / 255.0)).collect(); // Contoh tambalannya jangan dari lengannya sendiri: lengan atas dan pinggirnya yang kena rona kulit ikut dikosongkan, isinya tidak dipakai
    let tepi = lebarkan(&(0..w * h).map(|i| orang[i] > 40 && ((i % w) as f32 - e[0]).hypot((i / w) as f32 - e[1]) < r * 3.2 && maju((i % w) as f32, (i / w) as f32) < r).collect::<Vec<_>>(), w, h, (r * 0.32).max(3.0));
    let lubang: Vec<bool> = (0..w * h).map(|i| lubang[i] || !m[i] && orang[i] < 40 && lega[i] && maju((i % w) as f32, (i / w) as f32) > -r * 0.6).collect(); let mut lubang = lubang; let mut utuh: Vec<bool> = (0..w * h).map(|i| orang[i] > 40 && !lubang[i] && !(m[i] && maju((i % w) as f32, (i / w) as f32) > r * 0.95)).collect(); // Remah lengan yang ikut tertinggal dan terlepas dari badannya juga dikosongkan
    for i in 0..w * h { if !utuh[i] { continue } let mut a = vec![i]; let mut n = 0; utuh[i] = false; while n < a.len() { let j = a[n]; n += 1; let x = j % w; for t in [if x > 0 { j - 1 } else { j }, if x + 1 < w { j + 1 } else { j }, j.saturating_sub(w), (j + w).min(w * h - 1)] { if utuh[t] { utuh[t] = false; a.push(t) } } } if (a.len() as f32) < r * r * 6.0 && a.iter().any(|&j| dekat[j]) { let mut s = vec![false; w * h]; for &j in &a { s[j] = true } for (j, v) in lebarkan(&s, w, h, 3.0).into_iter().enumerate() { if v && !m[j] { lubang[j] = true } } } }
    // Pinggir kain lengannya yang tertinggal di kanan kirinya: di baliknya sudah latar lagi, jadi itu bukan badannya. Yang tertinggal terlalu lebar = potongannya salah, jangan diteruskan
    { let n = [-ax[1], ax[0]]; let ada = |x: f32, y: f32| x >= 0.0 && y >= 0.0 && x < w as f32 && y < h as f32; let di = |x: f32, y: f32| y as usize * w + x as usize; let (mut lebar, mut baris) = (0.0, 0.0); let mut s = r * 0.8; while s < l + r { baris += 1.0; for k in [-1.0f32, 1.0] { let titik = |t: f32| (e[0] + ax[0] * s + n[0] * t * k, e[1] + ax[1] * s + n[1] * t * k); let mut t = 0.0; let mut akhir = 0.0; while t < r * 3.5 { let (x, y) = titik(t); if ada(x, y) && lubang[di(x, y)] { akhir = t } t += 0.5 } let mut t = akhir + 0.5; let mut sisa = vec![]; let mut latar = 0; while t < akhir + r * 1.3 && latar < 4 { let (x, y) = titik(t); if !ada(x, y) { break } if orang[di(x, y)] > 40 { sisa.push(di(x, y)); latar = 0 } else { latar += 1 } t += 0.5 }
        if latar >= 4 && !sisa.is_empty() { lebar += sisa.len() as f32 * 0.5; for i in sisa { for j in [i, i + 1, i.saturating_sub(1), i + w, i.saturating_sub(w)] { if j < w * h { lubang[j] = true } } } } } s += 0.5 } if lebar > baris * r * 0.35 { return 0 }
        // Di sisi luarnya tidak boleh ada yang tersisa: lengan bajunya lebih lebar dari potongannya
        let sisi = |i: usize| { let (x, y) = ((i % w) as f32 - e[0], (i / w) as f32 - e[1]); (x * ax[0] + y * ax[1], x * n[0] + y * n[1]) }; let mut badan = 0f32; for i in 0..w * h { if orang[i] > 128 { let (s, t) = sisi(i); if s > 0.0 && s < l && t.abs() > r * 2.0 && t.abs() < r * 4.0 { badan += t.signum() } } }
        let sisa = (0..w * h).filter(|&i| orang[i] > 128 && !lubang[i] && !m[i] && { let (s, t) = sisi(i); s > r * 1.2 && s < l && t * badan < 0.0 && t.abs() < r * 3.0 }).count(); if sisa as f32 > r * r * 0.3 { return 0 } }
    // Sisa pinggir lengan yang tipis dan masih menempel juga dikosongkan
    { let tampak: Vec<bool> = (0..w * h).map(|i| orang[i] > 40 && !lubang[i] && !m[i]).collect(); let balik = |v: Vec<bool>| v.into_iter().map(|a| !a).collect::<Vec<bool>>(); let q = (r * 0.22).max(2.0); let tebal = lebarkan(&balik(lebarkan(&balik(tampak.clone()), w, h, q)), w, h, q + 1.0); for i in 0..w * h { if tampak[i] && !tebal[i] && dekat[i] && maju((i % w) as f32, (i / w) as f32) > r * 0.8 { lubang[i] = true } } }
    let mut kosong: Vec<bool> = (0..w * h).map(|i| lubang[i] || tepi[i] || besar[i]).collect(); // Garis badannya di balik lengan ditebak dulu, lalu baju ditambal cuma dari baju dan latar cuma dari latar: pinggirnya tetap tegas
    let mut halusi = vec![false; w * h]; let badan = garis_badan(orang, &lubang, &kosong, w, h, g); for i in 0..w * h { if !kosong[i] && orang[i] > 128 && badan[i] < 0.0 { kosong[i] = true; lubang[i] = true } } let kena = |a: &dyn Fn(f32) -> bool| (0..w * h).map(|i| kosong[i] && a(badan[i])).collect::<Vec<bool>>(); 
    let tepian = lebarkan(&lubang, w, h, 2.5); let (dl, mut lr) = (kena(&|v| v > -3.0), kena(&|v| v < 3.0)); for i in 0..w * h { lr[i] |= tepian[i] && !kosong[i] && orang[i] > 24 } let luar = isi::isi(w, h, &rgb, &lr, &(0..w * h).map(|i| if lr[i] { false } else if kosong[i] { true } else { orang[i] > 24 }).collect::<Vec<bool>>(), 0.02 / r, false); let isinya = isi::isi(w, h, &rgb, &dl, &(0..w * h).map(|i| if kosong[i] { !dl[i] } else { orang[i] < 220 }).collect::<Vec<bool>>(), 0.1 / r, true);
    // Pinggir barunya selembut pinggir foto biasa, tidak bergerigi: bentuk badannya dihaluskan dulu, lalu baju dan latarnya dicampur menurut itu
    let (latar, badan) = match (luar, isinya) { (Some(a), Some(b)) => { let mut t: Vec<f32> = (0..w * h).map(|i| if kosong[i] { (badan[i] / 1.4 + 0.5).clamp(0.0, 1.0) } else { orang[i] as f32 / 255.0 }).collect(); kabur(&mut t, w, h, 1);
        for i in 0..w * h { if tepian[i] && !lubang[i] && !m[i] && !kosong[i] && t[i] < 0.97 && orang[i] > 200 { halusi[i] = true } } ((0..w * h * 3).map(|i| if kosong[i / 3] || halusi[i / 3] { a[i] + (b[i] - a[i]) * t[i / 3] } else { a[i] }).collect::<Vec<f32>>(), t) } _ => (isi::isi(w, h, &rgb, &kosong, &vec![false; w * h], 0.02 / r, false).unwrap_or_else(|| rgb.clone()), vec![0.0; w * h]) };
    // Yang tinggal: orangnya tanpa lengan bawahnya. Lubang yang tetangganya badan ikut jadi badan (celana di balik lengannya)
    let mut sisa: Vec<f32> = (0..w * h).map(|i| if lubang[i] || m[i] && maju((i % w) as f32, (i / w) as f32) > r * 0.95 { 0.0 } else { orang[i] as f32 / 255.0 }).collect(); let awal = sisa.clone();
    // Warna pinggirnya diambil dari dalam lengannya, supaya latar lama tidak ikut terbawa
    let manset = if buang > 0.5 { ujung_kain(&rgb, &m, w, h, g) } else { None }; let m = cuma_kulit(&rgb, &m, w, h, g, manset);
    let dalam: Vec<bool> = { let luar: Vec<bool> = m.iter().map(|v| !v).collect(); lebarkan(&luar, w, h, 1.6).iter().map(|v| !v).collect() }; let mut berat: Vec<f32> = dalam.iter().map(|&v| v as u8 as f32).collect(); let mut warna: [Vec<f32>; 3] = [0, 1, 2].map(|k| (0..w * h).map(|i| if dalam[i] { rgb[i * 3 + k] } else { 0.0 }).collect()); kabur(&mut berat, w, h, 2); for v in warna.iter_mut() { kabur(v, w, h, 2) }
    let mut alfa: Vec<f32> = dalam.iter().zip(&m).map(|(&a, &b)| if a { 1.0 } else if b { 0.75 } else { 0.0 }).collect(); kabur(&mut alfa, w, h, 1); let sumber = |i: usize, k: usize| if dalam[i] || berat[i] < 1e-3 { rgb[i * 3 + k] } else { warna[k][i] / berat[i] };
    // Ujung mansetnya: dilihat per irisan, di situ kain berganti kulit. Kainnya dipotong tegas, tangan barunya nanti keluar dari baliknya
    let (co, si) = (sudut.cos(), sudut.sin()); let mut baru = vec![0f32; w * h]; let mut isinya = vec![0f32; w * h * 3];
    if !hapus { for y in 0..h { for x in 0..w { let (dx, dy) = (x as f32 - e[0], y as f32 - e[1]); let (u, v) = (e[0] + dx * co + dy * si, e[1] - dx * si + dy * co); if u < 0.0 || v < 0.0 || u >= w as f32 - 1.0 || v >= h as f32 - 1.0 { continue } let (a, b) = (u as usize, v as usize); let (fu, fv) = (u - a as f32, v - b as f32); let q = [(b * w + a, (1.0 - fu) * (1.0 - fv)), (b * w + a + 1, fu * (1.0 - fv)), (b * w + w + a, (1.0 - fu) * fv), (b * w + w + a + 1, fu * fv)];
        let t: f32 = q.iter().map(|(i, k)| alfa[*i] * k).sum(); if t < 0.004 { continue } let i = y * w + x; let s = maju(u, v);
        // Di siku: ujung lengan bawahnya bulat, dan memudar ke lengan atasnya yang masih ada
        let bulat = if s < 0.0 { 1.0 - halus(r * 0.8, r * 1.1, dx.hypot(dy)) } else { 1.0 }; let pudar = 1.0 + (halus(-r * 0.85, r * 0.35, s) - 1.0) * awal[i]; // Telapaknya dibuang kalau mau diganti tangan yang sudah menggenggam: berhenti di pergelangan
        let lepas = if let Some(c) = manset { 1.0 - halus(c - 1.0, c + 1.0, s) } else if buang > 0.5 { 1.0 - halus(l - r * 0.15, l + r * 0.45, s) } else { 1.0 }; baru[i] = t * bulat * pudar * lepas; for k in 0..3 { isinya[i * 3 + k] = q.iter().map(|(j, z)| sumber(*j, k) * z).sum() } } } }
    // Bayangan tipis lengannya di badan
    let mut teduh = baru.clone(); kabur(&mut teduh, w, h, (r * 0.22).max(1.0) as usize); let turun = (r * 0.3) as usize; let mut tambal: Vec<f32> = lubang.iter().map(|&v| v as u8 as f32).collect(); kabur(&mut tambal, w, h, 1);
    for y in 0..h { for x in 0..w { let i = y * w + x; let t = if y >= turun { teduh[i - turun * w] * 0.3 * sisa[i] } else { 0.0 }; for k in 0..3 { let b = (rgb[i * 3 + k] + (latar[i * 3 + k] - rgb[i * 3 + k]) * if lubang[i] || halusi[i] { 1.0 } else if tepian[i] && orang[i] > 24 { 0.0 } else { tambal[i] }) * (1.0 - t); foto[i * 4 + k] = ((b + (isinya[i * 3 + k] - b) * baru[i]) * 255.0 + 0.5) as u8 } foto[i * 4 + 3] = (baru[i] * 255.0 + 0.5) as u8; sisa[i] = sisa[i].max(baru[i]) } }
    if !hapus { siku(foto, &mut sisa, &baru, &latar, &kosong, w, h, g, manset.is_none()) } for i in 0..w * h { if lubang[i] { sisa[i] = sisa[i].max(badan[i]) } else if halusi[i] { sisa[i] = badan[i].max(foto[i * 4 + 3] as f32 / 255.0) } orang[i] = (sisa[i] * 255.0 + 0.5) as u8 }
    manset.map_or(1, |c| 1000 + (c * 16.0) as i32)
}
/// # Safety
/// foto: w x h RGBA, orang: w x h, angka: siku, pergelangan, pangkal jari, r, sudut, buang telapak (0 tidak, 1 buang, 2 buang tanpa menekuk, 3 lengan bawahnya dihapus; 9 angka), semuanya dari ambil
#[unsafe(no_mangle)]
pub unsafe extern "C" fn kerjakan(foto: *mut u8, orang: *mut u8, w: usize, h: usize, angka: *const f32) -> i32 { unsafe {
    let a = std::slice::from_raw_parts(angka, 9); tekuk(std::slice::from_raw_parts_mut(foto, w * h * 4), std::slice::from_raw_parts_mut(orang, w * h), w, h, &Lengan { siku: [a[0], a[1]], per: [a[2], a[3]], jari: [a[4], a[5]], r: a[6] }, a[7], a[8]) } }
/// Cuma menambal: lubang diisi dari latar di sekitarnya, larang = yang tidak boleh dicontoh (badan orangnya). Dipakai boneka/pose.js
/// # Safety
/// foto w*h*4, lubang dan larang w*h, semuanya dari ambil()
#[unsafe(no_mangle)]
pub unsafe extern "C" fn tambal(foto: *mut u8, lubang: *const u8, larang: *const u8, w: usize, h: usize) -> i32 { unsafe {
    let n = w * h; let f = std::slice::from_raw_parts_mut(foto, n * 4); let ya = |p: *const u8| std::slice::from_raw_parts(p, n).iter().map(|v| *v > 0).collect::<Vec<_>>(); let (l, t) = (ya(lubang), ya(larang));
    let rgb: Vec<f32> = f.chunks_exact(4).flat_map(|c| [c[0] as f32 / 255.0, c[1] as f32 / 255.0, c[2] as f32 / 255.0]).collect(); let Some(o) = isi::isi(w, h, &rgb, &l, &t, 0.0005, false) else { return 0 };
    for i in 0..n { if l[i] { for k in 0..3 { f[i * 4 + k] = (o[i * 3 + k] * 255.0 + 0.5) as u8 } } } 1 } }
