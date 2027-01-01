//! Menambal latar di bekas badannya: tiap titik yang kosong menunjuk ke titik lain di foto itu yang sekelilingnya paling mirip (PatchMatch), dari ukuran kecil ke besar.
//! Yang dikembalikan penunjuknya, bukan warnanya, jadi di ukuran penuh yang tersalin tekstur aslinya dan tidak burem.
const R: isize = 3;
type C = [f32; 3];
struct Acak(u32);
impl Acak { fn n(&mut self, n: usize) -> usize { self.0 ^= self.0 << 13; self.0 ^= self.0 >> 17; self.0 ^= self.0 << 5; ((self.0 as u64 * n as u64) >> 32) as usize } }
struct Lapis { w: usize, h: usize, c: Vec<C>, lubang: Vec<bool> }

fn kecilkan(a: &Lapis) -> Lapis {
    let (w, h) = (a.w.div_ceil(2), a.h.div_ceil(2));
    let mut o = Lapis { w, h, c: vec![[0.0; 3]; w * h], lubang: vec![false; w * h] };
    for y in 0..h { for x in 0..w {
        let (mut s, mut n) = ([0.0; 3], 0.0);
        for (u, v) in [(0, 0), (1, 0), (0, 1), (1, 1)] { let (p, q) = (x * 2 + u, y * 2 + v); if p < a.w && q < a.h { let i = q * a.w + p; if a.lubang[i] { o.lubang[y * w + x] = true; } else { for k in 0..3 { s[k] += a.c[i][k]; } n += 1.0; } } }
        if n > 0.0 { o.c[y * w + x] = s.map(|v| v / n); }
    } }
    o
}
/// Isian awal: warna dari pinggir lubangnya diratakan ke dalam
fn ratakan(a: &mut Lapis) {
    let mut ada: Vec<bool> = a.lubang.iter().map(|l| !l).collect();
    if !ada.contains(&true) { return; }
    while ada.contains(&false) {
        let mut baru = vec![];
        for y in 0..a.h as isize { for x in 0..a.w as isize { let i = y as usize * a.w + x as usize; if !ada[i] {
            let (mut s, mut n) = ([0.0; 3], 0.0);
            for v in -1..=1 { for u in -1..=1 { let (p, q) = (x + u, y + v); if p >= 0 && q >= 0 && p < a.w as isize && q < a.h as isize { let k = q as usize * a.w + p as usize; if ada[k] { for c in 0..3 { s[c] += a.c[k][c]; } n += 1.0; } } } }
            if n > 0.0 { baru.push((i, s.map(|v| v / n))); }
        } } }
        for (i, c) in baru { a.c[i] = c; ada[i] = true; }
    }
}
/// Beda dua petak 7 x 7, berhenti begitu sudah lebih dari batas
fn beda(c: &[C], w: usize, p: (usize, usize), q: (usize, usize), h: usize, batas: f32) -> f32 {
    let mut s = 0.0;
    for v in -R..=R {
        let (py, qy) = (p.1 as isize + v, (q.1 as isize + v) as usize * w);
        if py < 0 || py >= h as isize { continue; }
        for u in -R..=R { let px = p.0 as isize + u; if px < 0 || px >= w as isize { continue; }
            let (a, b) = (c[py as usize * w + px as usize], c[qy + (q.0 as isize + u) as usize]);
            s += (a[0] - b[0]).powi(2) + (a[1] - b[1]).powi(2) + (a[2] - b[2]).powi(2); }
        if s >= batas { return s; }
    }
    s
}

/// p = RGBA w x h, m = yang ditambal. Hasilnya ditulis: p jadi warna tambalannya, o = [geser x, geser y] tiap titik. Kembali 0 kalau tidak ada yang bisa dijadikan contoh
/// # Safety
/// p berisi w * h * 4, m w * h, o w * h * 2 angka
#[unsafe(no_mangle)]
pub unsafe extern "C" fn isi(p: *mut u8, m: *const u8, w: usize, h: usize, o: *mut i32) -> u32 {
    let (px, mk, out) = unsafe { (core::slice::from_raw_parts_mut(p, w * h * 4), core::slice::from_raw_parts(m, w * h), core::slice::from_raw_parts_mut(o, w * h * 2)) };
    let mut l = vec![Lapis { w, h, c: px.chunks_exact(4).map(|c| [c[0] as f32, c[1] as f32, c[2] as f32]).collect(), lubang: mk.iter().map(|&v| v > 0).collect() }];
    while l.len() < 6 && l.last().unwrap().w.min(l.last().unwrap().h) > 36 { let k = kecilkan(l.last().unwrap()); l.push(k); }
    let mut acak = Acak(0x9e3779b9);
    let mut lalu: Option<(usize, usize, Vec<(usize, usize)>)> = None;
    let mut jadi = false;
    for t in (0..l.len()).rev() {
        let (w, h) = (l[t].w, l[t].h);
        // Yang boleh dicontoh: petaknya utuh di dalam foto dan tidak kena lubang
        let mut jumlah = vec![0u32; (w + 1) * (h + 1)];
        for y in 0..h { for x in 0..w { jumlah[(y + 1) * (w + 1) + x + 1] = l[t].lubang[y * w + x] as u32 + jumlah[y * (w + 1) + x + 1] + jumlah[(y + 1) * (w + 1) + x] - jumlah[y * (w + 1) + x]; } }
        let r = R as usize;
        let boleh = |x: usize, y: usize| x >= r && y >= r && x + r < w && y + r < h && { let k = |a: usize, b: usize| jumlah[b * (w + 1) + a]; k(x + r + 1, y + r + 1) + k(x - r, y - r) == k(x - r, y + r + 1) + k(x + r + 1, y - r) };
        let contoh: Vec<(usize, usize)> = (0..w * h).map(|i| (i % w, i / w)).filter(|&(x, y)| boleh(x, y)).collect();
        if contoh.is_empty() { continue; }
        let kosong: Vec<usize> = (0..w * h).filter(|&i| l[t].lubang[i]).collect();
        // Titik di sekitar lubang ikut dicari pasangannya, supaya sambungannya mulus
        let mut kena = vec![false; w * h];
        for &i in &kosong { let (x, y) = ((i % w) as isize, (i / w) as isize); for v in -R..=R { for u in -R..=R { let (a, b) = (x + u, y + v); if a >= 0 && b >= 0 && a < w as isize && b < h as isize { kena[b as usize * w + a as usize] = true; } } } }
        let cari: Vec<usize> = (0..w * h).filter(|&i| kena[i]).collect();
        let mut tunjuk = vec![(0usize, 0usize); w * h];
        match &lalu {
            Some((lw, lh, f)) => {
                for &i in &cari { let (x, y) = (i % w, i / w); let a = f[(y / 2).min(lh - 1) * lw + (x / 2).min(lw - 1)]; let q = (a.0 * 2 + x % 2, a.1 * 2 + y % 2); tunjuk[i] = if a != (0, 0) && boleh(q.0, q.1) { q } else { contoh[acak.n(contoh.len())] }; }
                let asal: Vec<(usize, C)> = kosong.iter().map(|&i| { let q = tunjuk[i]; (i, l[t].c[q.1 * w + q.0]) }).collect();
                for (i, c) in asal { l[t].c[i] = c; }
            }
            None => { ratakan(&mut l[t]); for &i in &cari { tunjuk[i] = contoh[acak.n(contoh.len())]; } }
        }
        let ulang = if t == 0 { 2 } else if t == 1 { 4 } else { 8 };
        for _ in 0..ulang {
            let c = l[t].c.clone();
            let mut nilai: Vec<f32> = vec![0.0; w * h];
            for &i in &cari { nilai[i] = beda(&c, w, (i % w, i / w), tunjuk[i], h, f32::MAX); }
            for lewat in 0..3 {
                let maju = lewat % 2 == 0;
                for k in 0..cari.len() {
                    let i = if maju { cari[k] } else { cari[cari.len() - 1 - k] };
                    let (x, y) = (i % w, i / w);
                    let coba = |q: (usize, usize), tunjuk: &mut Vec<(usize, usize)>, nilai: &mut Vec<f32>| { if boleh(q.0, q.1) { let d = beda(&c, w, (x, y), q, h, nilai[i]); if d < nilai[i] { nilai[i] = d; tunjuk[i] = q; } } };
                    if maju {
                        if x > 0 && kena[i - 1] { let q = tunjuk[i - 1]; coba((q.0 + 1, q.1), &mut tunjuk, &mut nilai); }
                        if y > 0 && kena[i - w] { let q = tunjuk[i - w]; coba((q.0, q.1 + 1), &mut tunjuk, &mut nilai); }
                    } else {
                        if x + 1 < w && kena[i + 1] { let q = tunjuk[i + 1]; if q.0 > 0 { coba((q.0 - 1, q.1), &mut tunjuk, &mut nilai); } }
                        if y + 1 < h && kena[i + w] { let q = tunjuk[i + w]; if q.1 > 0 { coba((q.0, q.1 - 1), &mut tunjuk, &mut nilai); } }
                    }
                    let mut jauh = w.max(h);
                    while jauh >= 1 { let a = tunjuk[i]; let q = ((a.0 + acak.n(2 * jauh + 1)).saturating_sub(jauh), (a.1 + acak.n(2 * jauh + 1)).saturating_sub(jauh)); coba(q, &mut tunjuk, &mut nilai); jauh /= 2; }
                }
            }
            // Tiap titik kosong diisi rata-rata usulan semua petak yang menutupinya, yang cocok lebih didengar
            let mut diurut: Vec<f32> = cari.iter().map(|&i| nilai[i]).collect(); let tengah = diurut.len() * 3 / 4; let (_, s, _) = diurut.select_nth_unstable_by(tengah, |a, b| a.total_cmp(b)); let s = s.max(50.0);
            for &i in &kosong {
                let (x, y) = ((i % w) as isize, (i / w) as isize);
                let (mut a, mut n) = ([0.0f32; 3], 0.0f32);
                for v in -R..=R { for u in -R..=R { let (p, q) = (x + u, y + v); if p >= 0 && q >= 0 && p < w as isize && q < h as isize { let k = q as usize * w + p as usize; let g = tunjuk[k]; let e = c[(g.1 as isize - v) as usize * w + (g.0 as isize - u) as usize]; let b = (-nilai[k] / (2.0 * s)).exp() + 1e-6; for z in 0..3 { a[z] += e[z] * b; } n += b; } } }
                l[t].c[i] = a.map(|v| v / n);
            }
        }
        jadi = t == 0;
        lalu = Some((w, h, tunjuk));
    }
    if !jadi { ratakan(&mut l[0]); }
    for i in 0..w * h { for k in 0..3 { px[i * 4 + k] = (l[0].c[i][k] + 0.5).clamp(0.0, 255.0) as u8; } px[i * 4 + 3] = 255; }
    out.fill(0);
    if let (true, Some((_, _, f))) = (jadi, &lalu) { for i in 0..w * h { if l[0].lubang[i] { out[i * 2] = f[i].0 as i32 - (i % w) as i32; out[i * 2 + 1] = f[i].1 as i32 - (i / w) as i32; } } }
    jadi as u32
}
