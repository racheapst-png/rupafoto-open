// Foto yang isinya diubah AI: yang diambil cuma bagian yang memang berubah, sisanya tetap foto aslinya, piksel demi piksel.
// AI selalu menggambar ulang seluruh foto, jadi warna dan teksturnya ikut bergeser sedikit di mana-mana. Itu disamakan dulu, baru yang bedanya nyata dipilih.
use alloc::{vec, vec::Vec};
type T3 = [f32; 3];
fn lapor(_a: f32, _b: f32, _c: f32) { #[cfg(feature = "std")] std::eprintln!("  luas {_a:.3} garis {_b:.2} geser {_c:.3}") }

fn akar(v: f32) -> f32 { // cukup teliti untuk ambang
    if v <= 0.0 { return 0.0 }
    let mut x = f32::from_bits((v.to_bits() >> 1) + 0x1fbd_1df5); x = 0.5 * (x + v / x); 0.5 * (x + v / x)
}
fn mutlak(v: f32) -> f32 { if v < 0.0 { -v } else { v } }

// Rata-rata kotak berjari-jari r, n angka per titik. Yang lewat dari pinggir tidak dihitung
fn kotak(v: &[f32], n: usize, w: usize, h: usize, r: usize) -> Vec<f32> {
    let mut t = vec![0f32; v.len()]; let mut o = vec![0f32; v.len()]; let mut s = vec![0f32; n.max(w * n)];
    for y in 0..h {
        let b = &v[y * w * n..(y + 1) * w * n]; let k = &mut t[y * w * n..(y + 1) * w * n]; s[..n].fill(0.0);
        for x in 0..r.min(w) { for c in 0..n { s[c] += b[x * n + c] } }
        for x in 0..w {
            if x + r < w { for c in 0..n { s[c] += b[(x + r) * n + c] } }
            if x > r { for c in 0..n { s[c] -= b[(x - r - 1) * n + c] } }
            let q = 1.0 / ((x + r).min(w - 1) - x.saturating_sub(r) + 1) as f32; for c in 0..n { k[x * n + c] = s[c] * q }
        }
    }
    let m = w * n; s.fill(0.0);
    for y in 0..r.min(h) { for i in 0..m { s[i] += t[y * m + i] } }
    for y in 0..h {
        if y + r < h { for i in 0..m { s[i] += t[(y + r) * m + i] } }
        if y > r { for i in 0..m { s[i] -= t[(y - r - 1) * m + i] } }
        let q = 1.0 / ((y + r).min(h - 1) - y.saturating_sub(r) + 1) as f32; for i in 0..m { o[y * m + i] = s[i] * q }
    }
    o
}
fn lembut(v: &[f32], n: usize, w: usize, h: usize, r: usize) -> Vec<f32> { kotak(&kotak(v, n, w, h, r), n, w, h, r) }
fn melar(m: &[bool], w: usize, h: usize, r: usize, susut: bool) -> Vec<bool> {
    let v: Vec<f32> = m.iter().map(|&x| (x != susut) as u8 as f32).collect(); kotak(&v, 1, w, h, r).iter().map(|&x| (x > 1e-4) != susut).collect()
}
fn separuh(v: &[u8], w: usize, h: usize) -> Vec<f32> {
    let (a, b) = (w / 2, h / 2); let mut o = vec![0f32; a * b * 3];
    for y in 0..b { for x in 0..a { let i = (y * w + x) * 8; let j = i - y * w * 8 + y * 2 * w * 4; for c in 0..3 { o[(y * a + x) * 3 + c] = (v[j + c] as u32 + v[j + 4 + c] as u32 + v[j + w * 4 + c] as u32 + v[j + w * 4 + 4 + c] as u32) as f32 / 1020.0 } } }
    o
}
// Kelompok titik yang bersambung. pilih(banyaknya, jumlah nilainya, yang kuat, menyentuh pinggir)
fn kelompok(m: &[bool], w: usize, h: usize, mut titik: impl FnMut(&[usize], bool)) {
    let mut lihat = vec![false; w * h]; let mut antre: Vec<usize> = vec![];
    for i in 0..w * h { if m[i] && !lihat[i] {
        antre.clear(); antre.push(i); lihat[i] = true; let (mut k, mut pinggir) = (0, false);
        while k < antre.len() {
            let p = antre[k]; k += 1; let (x, y) = (p % w, p / w); if x == 0 || y == 0 || x == w - 1 || y == h - 1 { pinggir = true }
            for (ya, q) in [(x > 0, p.wrapping_sub(1)), (x + 1 < w, p + 1), (y > 0, p.wrapping_sub(w)), (y + 1 < h, p + w)] { if ya && m[q] && !lihat[q] { lihat[q] = true; antre.push(q) } }
        }
        titik(&antre, pinggir);
    } }
}

// a = foto asli, b = buatan AI, RGBA w x h (genap). b diganti jadi tempelannya: warnanya disamakan, tembus di bagian yang tidak berubah.
// Kembali: berapa per seribu foto yang berubah. 0 = tidak ada, 1000 = seluruhnya
pub fn ubah(w: usize, h: usize, a: &[u8], b: &mut [u8], peka: f32) -> u32 {
    let (p, q) = (w / 2, h / 2); let n = p * q; let sisi = p.max(q); let sa = separuh(a, w, h); let sb = separuh(b, w, h);
    let la = kotak(&sa, 3, p, q, 2); let lb = kotak(&sb, 3, p, q, 2);
    // Terang dan warnanya, tiap kanal satu garis lurus, dihitung ulang tanpa bagian yang berubah
    let (mut g, mut o): (T3, T3) = ([1.0; 3], [0.0; 3]); let mut yakin = vec![1f32; n];
    let mut ember = vec![0u32; 512]; let di = |i: usize| -> usize { let t: [usize; 3] = core::array::from_fn(|c| ((lb[i * 3 + c] * 8.0) as usize).min(7)); t[0] * 64 + t[1] * 8 + t[2] }; for i in (0..n).step_by(5) { ember[di(i)] += 1 }
    let langka: Vec<f32> = (0..n).map(|i| 1.0 / akar(ember[di(i)] as f32 + n as f32 * 2e-5)).collect();
    for _ in 0..6 {
        for c in 0..3 {
            let (mut s, mut x, mut y, mut xx, mut xy) = (0f32, 0f32, 0f32, 0f32, 0f32);
            for i in (0..n).step_by(5) { let k = yakin[i] * langka[i]; let (u, v) = (lb[i * 3 + c], la[i * 3 + c]); s += k; x += k * u; y += k * v; xx += k * u * u; xy += k * u * v }
            let v = xx * s - x * x; let m = if v > s * s * 1e-5 { ((xy * s - x * y) / v).clamp(0.7, 1.4) } else { 1.0 }; g[c] = m; o[c] = (y - m * x) / s.max(1e-6);
        }
        for i in 0..n { let mut e = 0f32; for c in 0..3 { e = e.max(mutlak(la[i * 3 + c] - lb[i * 3 + c] * g[c] - o[c])) } let k = 1.0 / (1.0 + (e / 0.035) * (e / 0.035)); yakin[i] = k * k }
    }
    let mut lc: Vec<f32> = (0..n * 3).map(|i| lb[i] * g[i % 3] + o[i % 3]).collect();
    // Geseran warna yang beda-beda tiap daerah
    let mut geser = vec![0f32; n * 3];
    for _ in 0..2 {
        let mut d = vec![0f32; n * 4]; for i in 0..n { let k = yakin[i]; d[i * 4 + 3] = k + 1e-4; for c in 0..3 { d[i * 4 + c] = (la[i * 3 + c] - lc[i * 3 + c]) * k } }
        let d = lembut(&d, 4, p, q, sisi / 16); 
        for i in 0..n { let mut e = 0f32; for c in 0..3 { let v = (d[i * 4 + c] / (d[i * 4 + 3] + 0.02)).clamp(-0.05, 0.05); geser[i * 3 + c] += v; lc[i * 3 + c] += v; e = e.max(mutlak(la[i * 3 + c] - lc[i * 3 + c])) } let k = 1.0 / (1.0 + (e / 0.03) * (e / 0.03)); yakin[i] = k * k }
    }
    // Seberapa beda, dicari yang terkecil di sekitarnya: tepi benda yang bergeser sedikit bukan perubahan
    // Dicari dari dua sisi. Dari sisi foto asli saja, benda baru yang kecil (burung di langit) selalu cocok dengan langit di sebelahnya, jadi tidak kelihatan sama sekali
    let cari = |x: &[f32], z: &[f32]| -> Vec<f32> {
        let mut beda = vec![9f32; n];
        for dy in -2i32..=2 { for dx in -2i32..=2 {
            let tambah = 0.005 * akar((dx * dx + dy * dy) as f32);
            for y in 0..q { let v = (y as i32 + dy).clamp(0, q as i32 - 1) as usize; for c in 0..p { let u = (c as i32 + dx).clamp(0, p as i32 - 1) as usize; let (i, j) = ((y * p + c) * 3, (v * p + u) * 3); let e = mutlak(x[i] - z[j]).max(mutlak(x[i + 1] - z[j + 1])).max(mutlak(x[i + 2] - z[j + 2])) + tambah; let t = &mut beda[y * p + c]; if e < *t { *t = e } } }
        } }
        beda
    };
    // Sisi keduanya cuma dipakai di bidang yang polos di foto aslinya: di rumput dan daun hasilnya jadi penuh helai yang cuma digambar ulang
    let bedakan = |lc: &[f32], polos: &[f32]| -> Vec<f32> { let mut a = cari(&la, lc); for ((a, b), k) in a.iter_mut().zip(cari(lc, &la)).zip(polos) { if b > *a { *a += (b - *a) * ((0.06 - k) / 0.03).clamp(0.0, 1.0) } } a };
    // Rumput dan daun selalu digambar ulang dengan helai yang lain. Ambangnya mengikuti ramainya tekstur di situ, dari yang lebih sepi di antara keduanya
    let ramai = |v: &[f32]| -> Vec<f32> { let mut t = vec![0f32; n * 2]; for i in 0..n { let l = v[i * 3] * 0.3 + v[i * 3 + 1] * 0.59 + v[i * 3 + 2] * 0.11; t[i * 2] = l; t[i * 2 + 1] = l * l } let t = kotak(&t, 2, p, q, sisi / 60); (0..n).map(|i| akar(t[i * 2 + 1] - t[i * 2] * t[i * 2])).collect() };
    let menilai = |lc: &[f32]| -> Vec<f32> { let (ra, rb) = (ramai(&la), ramai(lc)); let beda = bedakan(lc, &ra); let v: Vec<f32> = (0..n).map(|i| beda[i] / (0.012 + 0.024 * (la[i * 3 + 1].max(lc[i * 3 + 1]) * 2.2).clamp(0.0, 1.0) + 0.75 * ra[i].min(rb[i])) * peka).collect(); kotak(&v, 1, p, q, 1) };
    let mut nilai = menilai(&lc); let mut batas = vec![false; n];
    // Daerah luas (langit, tembok) yang warnanya bergeser merata sedikit tanpa ada garis baru: AI-nya yang meleset, bukan bendanya yang berubah (yang berubah bedanya di atas 0,2). Disamakan sendiri-sendiri per daerah, lalu dinilai lagi
    {
        let garis = |v: &[f32]| -> Vec<f32> { let t: Vec<f32> = (0..n).map(|i| v[i * 3] * 0.3 + v[i * 3 + 1] * 0.59 + v[i * 3 + 2] * 0.11).collect(); let k = kotak(&t, 1, p, q, (sisi / 90).max(3)); t.iter().zip(&k).map(|(a, b)| a - b).collect() };
        let (ga, gb) = (garis(&la), garis(&lc)); let lemah: Vec<bool> = nilai.iter().map(|&v| v > 0.9).collect(); let mut meleset: Vec<Vec<usize>> = vec![];
        kelompok(&lemah, p, q, |t, _| {
            if t.len() * 80 < n { return }
            let (mut s, mut e) = (0f32, 0f32); for &i in t { s += mutlak(ga[i] - gb[i]); let mut m = 0f32; for c in 0..3 { m = m.max(mutlak(la[i * 3 + c] - lc[i * 3 + c])) } e += m }
            let k = t.len() as f32; lapor(k / n as f32, s / k, e / k);
            if e < 0.15 * k && s < 0.012 * k { meleset.push(t.to_vec()) }
        });
        if !meleset.is_empty() {
            for t in &meleset {
                let mut d = vec![0f32; n * 4]; for &i in t { let g = (ga[i] - gb[i]) / 0.012; let k = 1.0 / (1.0 + g * g); let k = k * k; d[i * 4 + 3] = k; for c in 0..3 { d[i * 4 + c] = (la[i * 3 + c] - lc[i * 3 + c]) * k } }
                let d = lembut(&d, 4, p, q, sisi / 12); for &i in t { for c in 0..3 { let v = (d[i * 4 + c] / (d[i * 4 + 3] + 1e-4)).clamp(-0.16, 0.16); geser[i * 3 + c] += v; lc[i * 3 + c] += v } }
            }
            // Garis batasnya (langit ketemu bukit) tercampur warna yang meleset tadi, jadi di dekatnya baru dianggap berubah kalau bedanya jauh
            let baru = menilai(&lc); let mut d = vec![false; n]; for t in &meleset { for &i in t { d[i] = true } } let lebar = melar(&d, p, q, sisi / 50, false); let dalam = melar(&d, p, q, sisi / 50, true);
            for i in 0..n { nilai[i] = nilai[i].min(baru[i]); if lebar[i] && !d[i] { nilai[i] *= 0.4 } batas[i] = lebar[i] && !dalam[i] }
        }
    }
    let lemah: Vec<bool> = nilai.iter().map(|&v| v > 1.15).collect(); let mut daftar: Vec<(Vec<usize>, f32)> = vec![]; let mut besar = 0f32;
    kelompok(&lemah, p, q, |t, _| { let kuat = t.iter().filter(|&&i| nilai[i] > 2.1).count(); let s: f32 = t.iter().map(|&i| nilai[i] - 0.9).sum(); lapor(t.len() as f32 / n as f32, t.iter().filter(|&&i| batas[i]).count() as f32 / t.len() as f32, s / t.len() as f32); if t.iter().filter(|&&i| batas[i]).count() * 10 > t.len() * 7 && s < 2.0 * t.len() as f32 { return } if kuat * 9 > t.len() && kuat * 9000 > n { besar = besar.max(s); daftar.push((t.to_vec(), s)) } });
    let mut m = vec![false; n]; for (t, s) in &daftar { if *s > besar * 0.035 { for &i in t { m[i] = true } } }
    // Dirambatkan ke sekitarnya dengan ambang yang lebih rendah: benda gelap di depan yang gelap juga, bagian yang mirip latarnya sering ketinggalan
    let mut tepi: Vec<usize> = (0..n).filter(|&i| m[i]).collect();
    for _ in 0..sisi / 7 { let mut lagi: Vec<usize> = vec![]; for &i in &tepi { let (x, y) = (i % p, i / p); for (ya, j) in [(x > 0, i.wrapping_sub(1)), (x + 1 < p, i + 1), (y > 0, i.wrapping_sub(p)), (y + 1 < q, i + p)] { if ya && !m[j] && nilai[j] > 0.72 { m[j] = true; lagi.push(j) } } } tepi = lagi }
    // Lekukannya ditutup selebar bendanya: kaca mobil di depan pagar yang ramai gampang tertinggal, dan kelebihan sedikit tidak kelihatan karena warnanya sudah disamakan
    let mut utuh = m.clone(); kelompok(&m, p, q, |t, _| if t.len() * 100 > n { let r = (akar(t.len() as f32) / 6.0) as usize; let mut s = vec![false; n]; for &i in t { s[i] = true } let s = melar(&melar(&s, p, q, r, false), p, q, r, true); for i in 0..n { utuh[i] |= s[i] } });
    let r = (sisi / 80).max(2); let mut m = melar(&melar(&utuh, p, q, r, false), p, q, r, true);
    let kosong: Vec<bool> = m.iter().map(|x| !x).collect(); kelompok(&kosong, p, q, |t, pinggir| if !pinggir && t.len() * 60 < n { for &i in t { m[i] = true } });
    let banyak = m.iter().filter(|&&x| x).count(); if banyak == 0 { return 0 }
    let m = melar(&m, p, q, (sisi / 90).max(3), false);
    if banyak * 100 > n * 62 { for i in 0..w * h { b[i * 4 + 3] = 255 } return 1000 }
    let v: Vec<f32> = m.iter().map(|&x| x as u8 as f32).collect(); let tutup = lembut(&v, 1, p, q, 2);
    // Sisa beda di pinggirnya diratakan ke dalam, dari yang rapat ke yang jarang
    let luar = melar(&m, p, q, 4, false); let mut lapis: Vec<(Vec<f32>, usize, usize)> = vec![({ let mut d = vec![0f32; n * 4]; for i in 0..n { if luar[i] && !m[i] { let k = yakin[i] + 0.02; d[i * 4 + 3] = k; for c in 0..3 { d[i * 4 + c] = (la[i * 3 + c] - lc[i * 3 + c]).clamp(-0.08, 0.08) * k } } } d }, p, q)];
    while lapis[lapis.len() - 1].1.min(lapis[lapis.len() - 1].2) > 2 {
        let (d, x, y) = &lapis[lapis.len() - 1]; let (u, v) = (x.div_ceil(2), y.div_ceil(2)); let mut e = vec![0f32; u * v * 4]; for j in 0..*y { for i in 0..*x { for c in 0..4 { e[(j / 2 * u + i / 2) * 4 + c] += d[(j * x + i) * 4 + c] } } } lapis.push((e, u, v));
    }
    let (mut kini, mut u, mut v) = lapis.pop().unwrap(); for t in kini.chunks_mut(4) { let k = 1.0 / t[3].max(1e-6); for c in 0..3 { t[c] *= k } t[3] = 1.0 }
    while let Some((d, x, y)) = lapis.pop() {
        let mut e = vec![0f32; x * y * 4]; for j in 0..y { for i in 0..x { let s = ambil4(&kini, u, v, (i as f32 + 0.5) * 0.5 - 0.5, (j as f32 + 0.5) * 0.5 - 0.5); let t = &d[(j * x + i) * 4..(j * x + i) * 4 + 4]; let k = t[3].min(1.0); for c in 0..3 { e[(j * x + i) * 4 + c] = s[c] * (1.0 - k) + if t[3] > 0.0 { t[c] / t[3] * k } else { 0.0 } } } }
        kini = kotak(&e, 4, x, y, 1); u = x; v = y;
    }
    for i in 0..n { for c in 0..3 { kini[i * 4 + c] += geser[i * 3 + c] } kini[i * 4 + 3] = tutup[i] }
    for y in 0..h { for x in 0..w {
        let s = ambil4(&kini, p, q, (x as f32 + 0.5) * 0.5 - 0.5, (y as f32 + 0.5) * 0.5 - 0.5); let t = &mut b[(y * w + x) * 4..(y * w + x) * 4 + 4];
        for c in 0..3 { let v = t[c] as f32 / 255.0; let j = (2.0 * v - 1.0) * (2.0 * v - 1.0); t[c] = ((v + (v * (g[c] - 1.0) + o[c] + s[c]) * (1.0 - j * j)) * 255.0 + 0.5).clamp(0.0, 255.0) as u8 } t[3] = (s[3] * 255.0 + 0.5).clamp(0.0, 255.0) as u8;
    } }
    (banyak * 1000 / n).clamp(1, 999) as u32
}
fn ambil4(v: &[f32], w: usize, h: usize, x: f32, y: f32) -> [f32; 4] {
    let (x, y) = (x.clamp(0.0, (w - 1) as f32), y.clamp(0.0, (h - 1) as f32)); let (i, j) = (x as usize, y as usize); let (a, b) = (x - i as f32, y - j as f32); let (k, l) = ((i + 1).min(w - 1), (j + 1).min(h - 1));
    let f = |p: usize, q: usize, c: usize| v[(q * w + p) * 4 + c]; core::array::from_fn(|c| (f(i, j, c) * (1.0 - a) + f(k, j, c) * a) * (1.0 - b) + (f(i, l, c) * (1.0 - a) + f(k, l, c) * a) * b)
}
