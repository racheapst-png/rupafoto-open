//! Lapis-lapis jaringan saraf untuk pencari wajah, pengenal bagian foto, pemotong orang (web/saraf.kerja.js), dan pengukur jarak (web/dalam.kerja.js).
//! Susunan angkanya tinggi x lebar x kanal. Urutan lapisnya diatur dari sana.
use crate::v4::V;
use core::slice::{from_raw_parts as see, from_raw_parts_mut as edit};

const NO: f32 = f32::INFINITY;
/// Batas bawah dan atas: 0 = bebas, 1 = tidak boleh minus, 6 = 0 sampai 6
fn limits(relu: u32) -> (V, V) {
    let (lo, hi) = match relu { 0 => (-NO, NO), 6 => (0., 6.), _ => (0., NO) };
    (V::all(lo), V::all(hi))
}
/// Pinggir yang ditambahkan supaya hasilnya pas ukuran / langkah
fn edge(n: usize, k: usize, step: usize, rate: usize) -> (usize, isize) {
    let out = n.div_ceil(step);
    (out, (((out - 1) * step + (k - 1) * rate + 1).saturating_sub(n) / 2) as isize)
}

/// Bobot [k, masuk, keluar] disusun ulang jadi blok 8 kanal keluar, supaya dibaca lurus dari depan ke belakang
#[unsafe(no_mangle)]
pub unsafe extern "C" fn susun(w: *const f32, taps: usize, cin: usize, out: usize, to: *mut f32) {
    let (n, blocks) = (taps * cin, out.div_ceil(8));
    let (w, to) = unsafe { (see(w, n * out), edit(to, n * blocks * 8)) };
    for b in 0..blocks { for i in 0..n { for j in 0..8 { to[(b * n + i) * 8 + j] = if b * 8 + j < out { w[i * out + b * 8 + j] } else { 0. }; } } }
}

/// Sama, dari bobot yang disusun cara PyTorch: [keluar, masuk, k]
#[unsafe(no_mangle)]
pub unsafe extern "C" fn susun_balik(w: *const f32, taps: usize, cin: usize, out: usize, to: *mut f32) {
    let (n, blocks) = (taps * cin, out.div_ceil(8));
    let (w, to) = unsafe { (see(w, n * out), edit(to, n * blocks * 8)) };
    to[(blocks - 1) * n * 8..].fill(0.);
    for (o, w) in w.chunks_exact(n).enumerate() { for (i, v) in w.iter().enumerate() { to[(o / 8 * n + i % taps * cin + i / taps) * 8 + o % 8] = *v; } }
}

/// N titik sekaligus untuk satu blok 8 kanal. rows = alamat baris masuk tiap titik kernel
#[inline(always)]
unsafe fn block<const N: usize>(rows: &[*const f32], taps: usize, cin: usize, mut w: *const f32, bias: *const f32, lo: V, hi: V, out: &mut [[f32; 8]; N]) {
    unsafe {
        let (mut p, mut q) = ([V::load(bias); N], [V::load(bias.add(4)); N]);
        for k in 0..taps {
            let at: [*const f32; N] = core::array::from_fn(|n| *rows.get_unchecked(n * taps + k));
            for c in 0..cin {
                let (a, b) = (V::load(w), V::load(w.add(4)));
                w = w.add(8);
                for n in 0..N { let x = V::spread(at[n].add(c)); p[n] = p[n].fma(x, a); q[n] = q[n].fma(x, b); }
            }
        }
        for n in 0..N { p[n].max(lo).min(hi).save(out[n].as_mut_ptr()); q[n].max(lo).min(hi).save(out[n].as_mut_ptr().add(4)); }
    }
}

/// Konvolusi. weight dari susun(), bias dibulatkan ke kelipatan 8. pad = pinggir atas dan kiri, -1 = dipaskan sendiri
#[unsafe(no_mangle)]
pub unsafe extern "C" fn konv(src: *const f32, h: usize, w: usize, cin: usize, k: usize, step: usize, rate: usize, pad: isize, weight: *const f32, bias: *const f32, out: usize, relu: u32, to: *mut f32) {
    let ((oh, top), (ow, left), (lo, hi)) = (edge(h, k, step, rate), edge(w, k, step, rate), limits(relu));
    let (top, left) = if pad < 0 { (top, left) } else { (pad, pad) };
    let (taps, blocks, zero) = (k * k, out.div_ceil(8), vec![0f32; cin]);
    let batch = (65536 / (cin * 4 * k)).clamp(1, 16) * 4; // sebanyak yang muat di memori cepat prosesor
    let mut rows = vec![zero.as_ptr(); batch * taps];
    let mut at = 0;
    while at < oh * ow {
        let n = batch.min(oh * ow - at);
        for i in 0..n {
            let (y, x) = (((at + i) / ow * step) as isize - top, ((at + i) % ow * step) as isize - left);
            for t in 0..taps {
                let (v, u) = (y + (t / k * rate) as isize, x + (t % k * rate) as isize);
                rows[i * taps + t] = if v < 0 || u < 0 || v >= h as isize || u >= w as isize { zero.as_ptr() } else { unsafe { src.add((v as usize * w + u as usize) * cin) } };
            }
        }
        for b in 0..blocks {
            let (wide, wb, bb) = (8.min(out - b * 8), unsafe { weight.add(b * taps * cin * 8) }, unsafe { bias.add(b * 8) });
            let mut i = 0;
            while i < n {
                let mut o4 = [[0f32; 8]; 4];
                let m = if n - i >= 4 { unsafe { block::<4>(&rows[i * taps..], taps, cin, wb, bb, lo, hi, &mut o4) }; 4 } else {
                    let mut o1 = [[0f32; 8]; 1];
                    unsafe { block::<1>(&rows[i * taps..], taps, cin, wb, bb, lo, hi, &mut o1) };
                    o4[0] = o1[0];
                    1
                };
                for (j, o) in o4[..m].iter().enumerate() { unsafe { edit(to.add((at + i + j) * out + b * 8), wide) }.copy_from_slice(&o[..wide]); }
                i += m;
            }
        }
        at += n;
    }
}

/// Winograd F(4, 3): konvolusi 3 x 3 dihitung per petak 4 x 4 lewat 36 perkalian, biasanya 144. Hasilnya sama sampai sekitar seperseratus ribu.
/// Bobot [3, 3, masuk, keluar] disiapkan jadi 36 perkalian matriks, tiap matriks disusun seperti susun()
#[unsafe(no_mangle)]
pub unsafe extern "C" fn susun_petak(w: *const f32, cin: usize, out: usize, to: *mut f32) {
    const G: [[f64; 3]; 6] = [[0.25, 0., 0.], [-1. / 6., -1. / 6., -1. / 6.], [-1. / 6., 1. / 6., -1. / 6.], [1. / 24., 1. / 12., 1. / 6.], [1. / 24., -1. / 12., 1. / 6.], [0., 0., 1.]];
    let (n, wide) = (cin * out, cin * out.div_ceil(8) * 8);
    let w = unsafe { see(w, 9 * n) };
    let mut part = vec![0f32; n];
    for f in 0..36 {
        let g: [f64; 9] = core::array::from_fn(|t| G[f / 6][t / 3] * G[f % 6][t % 3]);
        for (i, p) in part.iter_mut().enumerate() { *p = (0..9).map(|t| g[t] * w[t * n + i] as f64).sum::<f64>() as f32; }
        unsafe { susun(part.as_ptr(), 1, cin, out, to.add(f * wide)); }
    }
}
/// Enam baris masuk jadi enam baris petak, dan sebaliknya enam jadi empat
#[inline(always)]
fn masuk(d: [V; 6]) -> [V; 6] {
    let (two, four, five) = (V::all(2.), V::all(4.), V::all(5.));
    let (a, b, c, e) = (d[4] - d[2] * four, d[3] - d[1] * four, d[4] - d[2], (d[3] - d[1]) * two);
    [d[0] * four - d[2] * five + d[4], a + b, a - b, c + e, c - e, d[1] * four - d[3] * five + d[5]]
}
#[inline(always)]
fn keluar(m: [V; 6]) -> [V; 4] {
    let (a, b, c, d) = (m[1] + m[2], m[1] - m[2], m[3] + m[4], m[3] - m[4]);
    [m[0] + a + c, b + d * V::all(2.), a + c * V::all(4.), b + d * V::all(8.) + m[5]]
}
/// n titik berisi cin angka dikali satu matriks dari susun(). Jarak antar titik: ci untuk yang masuk, co untuk yang keluar
#[inline(always)]
unsafe fn kali(a: *const f32, n: usize, cin: usize, ci: usize, w: *const f32, co: usize, to: *mut f32) {
    unsafe fn isi<const N: usize>(a: *const f32, cin: usize, ci: usize, mut w: *const f32, co: usize, to: *mut f32) {
        unsafe {
            let (mut p, mut q) = ([V::all(0.); N], [V::all(0.); N]);
            for c in 0..cin {
                let (x, y) = (V::load(w), V::load(w.add(4)));
                w = w.add(8);
                for i in 0..N { let v = V::spread(a.add(i * ci + c)); p[i] = p[i].fma(v, x); q[i] = q[i].fma(v, y); }
            }
            for i in 0..N { p[i].save(to.add(i * co)); q[i].save(to.add(i * co + 4)); }
        }
    }
    unsafe {
        for b in (0..co).step_by(8) {
            let (w, mut i) = (w.add(b * cin), 0);
            while i + 4 <= n { isi::<4>(a.add(i * ci), cin, ci, w, co, to.add(i * co + b)); i += 4; }
            while i < n { isi::<1>(a.add(i * ci), cin, ci, w, co, to.add(i * co + b)); i += 1; }
        }
    }
}
/// Konvolusi 3 x 3 langkah 1 dengan bobot dari susun_petak(). rate = jarak titik kernelnya, petaknya ikut direnggangkan
#[unsafe(no_mangle)]
pub unsafe extern "C" fn petak(src: *const f32, h: usize, w: usize, cin: usize, rate: usize, weight: *const f32, bias: *const f32, out: usize, relu: u32, to: *mut f32) {
    const BANYAK: usize = 24;
    let ((lo, hi), ci, co, side) = (limits(relu), cin.div_ceil(4) * 4, out.div_ceil(8) * 8, 4 * rate);
    // Tiap petak: titik kiri atasnya. Petak yang renggang saling mengisi selanya
    let mut all = Vec::with_capacity(h.div_ceil(side) * w.div_ceil(side) * rate * rate);
    for y in (0..h).step_by(side) { for x in (0..w).step_by(side) { for r in 0..rate * rate { let (y, x) = (y + r / rate, x + r % rate); if y < h && x < w { all.push((y, x)); } } } }
    // Jarak antar matriksnya sengaja ganjil: kalau pas kelipatan 4096 byte, semuanya berebut tempat yang sama di memori cepat
    let (sa, sb, zero) = (BANYAK * ci + 20, BANYAK * co + 20, vec![0f32; ci]);
    let (mut a, mut b, mut plus, mut ujung) = (vec![0f32; 36 * sa], vec![0f32; 36 * sb], vec![0f32; co], vec![0f32; 36 * ci]);
    plus[..out].copy_from_slice(unsafe { see(bias, out) });
    for petak in all.chunks(BANYAK) {
        let n = petak.len();
        for (t, &(y, x)) in petak.iter().enumerate() {
            let mut at: [*const f32; 36] = [zero.as_ptr(); 36];
            for (i, p) in at.iter_mut().enumerate() {
                let (v, u) = ((y + i / 6 * rate) as isize - rate as isize, (x + i % 6 * rate) as isize - rate as isize);
                if v < 0 || u < 0 || v >= h as isize || u >= w as isize { continue; }
                *p = unsafe { src.add((v as usize * w + u as usize) * cin) };
                if ci > cin { ujung[i * ci..][..cin].copy_from_slice(unsafe { see(*p, cin) }); *p = ujung[i * ci..].as_ptr(); }
            }
            for c in (0..ci).step_by(4) {
                unsafe {
                    let mut m = [[V::all(0.); 6]; 6];
                    for i in 0..6 { m[i] = masuk([0, 1, 2, 3, 4, 5].map(|j| V::load(at.get_unchecked(i * 6 + j).add(c)))); }
                    for j in 0..6 {
                        let k = masuk([m[0][j], m[1][j], m[2][j], m[3][j], m[4][j], m[5][j]]);
                        for i in 0..6 { k[i].save(a.as_mut_ptr().add((i * 6 + j) * sa + t * ci + c)); }
                    }
                }
            }
        }
        for f in 0..36 { unsafe { kali(a.as_ptr().add(f * sa), n, cin, ci, weight.add(f * cin * co), co, b.as_mut_ptr().add(f * sb)); } }
        for (t, &(y, x)) in petak.iter().enumerate() {
            for c in (0..out).step_by(4) {
                unsafe {
                    let mut m = [[V::all(0.); 4]; 6];
                    for i in 0..6 { m[i] = keluar([0, 1, 2, 3, 4, 5].map(|j| V::load(b.as_ptr().add((i * 6 + j) * sb + t * co + c)))); }
                    let plus = V::load(plus.as_ptr().add(c));
                    for j in 0..4 {
                        let k = keluar([m[0][j], m[1][j], m[2][j], m[3][j], m[4][j], m[5][j]]);
                        for i in 0..4 {
                            let (v, u) = (y + i * rate, x + j * rate);
                            if v >= h || u >= w { continue; }
                            let (o, z) = (to.add((v * w + u) * out + c), (k[i] + plus).max(lo).min(hi));
                            if c + 4 <= out { z.save(o) } else { let mut s = [0f32; 4]; z.save(s.as_mut_ptr()); edit(o, out - c).copy_from_slice(&s[..out - c]); }
                        }
                    }
                }
            }
        }
    }
}

/// Konvolusi k x k (paling besar 5) yang tiap kanalnya sendiri-sendiri. weight = [k * k, kanal]
#[unsafe(no_mangle)]
pub unsafe extern "C" fn tipis(src: *const f32, h: usize, w: usize, c: usize, k: usize, step: usize, rate: usize, weight: *const f32, bias: *const f32, relu: u32, to: *mut f32) {
    let ((oh, top), (ow, left), (lo, hi), zero) = (edge(h, k, step, rate), edge(w, k, step, rate), limits(relu), vec![0f32; c]);
    let (mut row, taps) = ([zero.as_ptr(); 25], k * k);
    for i in 0..oh * ow {
        let (y, x) = ((i / ow * step) as isize - top, (i % ow * step) as isize - left);
        for (t, r) in row[..taps].iter_mut().enumerate() {
            let (v, u) = (y + (t / k * rate) as isize, x + (t % k * rate) as isize);
            *r = if v < 0 || u < 0 || v >= h as isize || u >= w as isize { zero.as_ptr() } else { unsafe { src.add((v as usize * w + u as usize) * c) } };
        }
        let o = unsafe { to.add(i * c) };
        let mut j = 0;
        while j + 4 <= c {
            unsafe {
                let mut s = V::load(bias.add(j));
                for (t, r) in row[..taps].iter().enumerate() { s = s.fma(V::load(r.add(j)), V::load(weight.add(t * c + j))); }
                s.max(lo).min(hi).save(o.add(j));
            }
            j += 4;
        }
        for j in j..c {
            unsafe {
                let mut s = *bias.add(j);
                for (t, r) in row[..taps].iter().enumerate() { s += *r.add(j) * *weight.add(t * c + j); }
                *o.add(j) = match relu { 0 => s, 6 => s.clamp(0., 6.), _ => s.max(0.) };
            }
        }
    }
}

/// a ditambah b. b boleh punya kanal lebih sedikit, sisanya dianggap 0
#[unsafe(no_mangle)]
pub unsafe extern "C" fn tambah(a: *const f32, ca: usize, b: *const f32, cb: usize, n: usize, relu: u32, to: *mut f32) {
    let (a, b, to, lo) = unsafe { (see(a, n * ca), see(b, n * cb), edit(to, n * ca), if relu > 0 { 0. } else { -NO }) };
    for ((o, a), b) in to.chunks_exact_mut(ca).zip(a.chunks_exact(ca)).zip(b.chunks_exact(cb)) {
        for ((o, a), b) in o.iter_mut().zip(a).zip(b) { *o = (a + b).max(lo); }
        for (o, a) in o[cb..].iter_mut().zip(&a[cb..]) { *o = a.max(lo); }
    }
}

/// Kanal satu lapis ditaruh di gabungan yang lebih lebar, mulai dari kanal ke-at
#[unsafe(no_mangle)]
pub unsafe extern "C" fn sisip(src: *const f32, c: usize, n: usize, at: usize, wide: usize, to: *mut f32) {
    let (src, to) = unsafe { (see(src, n * c), edit(to, n * wide)) };
    for (o, s) in to.chunks_exact_mut(wide).zip(src.chunks_exact(c)) { o[at..at + c].copy_from_slice(s); }
}

/// Yang terbesar dari tiap kotak 2x2
#[unsafe(no_mangle)]
pub unsafe extern "C" fn kolam(src: *const f32, h: usize, w: usize, c: usize, to: *mut f32) {
    let (oh, ow) = (h.div_ceil(2), w.div_ceil(2));
    let (src, to) = unsafe { (see(src, h * w * c), edit(to, oh * ow * c)) };
    for (i, o) in to.chunks_exact_mut(c).enumerate() {
        let (y, x) = (i / ow * 2, i % ow * 2);
        o.fill(-NO);
        for (v, u) in [(y, x), (y, x + 1), (y + 1, x), (y + 1, x + 1)] {
            if v < h && u < w { for (o, s) in o.iter_mut().zip(&src[(v * w + u) * c..][..c]) { *o = o.max(*s); } }
        }
    }
}

/// Rata-rata seluruh gambar per kanal
#[unsafe(no_mangle)]
pub unsafe extern "C" fn rerata(src: *const f32, n: usize, c: usize, to: *mut f32) {
    let (src, to) = unsafe { (see(src, n * c), edit(to, c)) };
    let mut sum = vec![0f64; c];
    for s in src.chunks_exact(c) { for (t, s) in sum.iter_mut().zip(s) { *t += *s as f64; } }
    for (o, s) in to.iter_mut().zip(sum) { *o = (s / n as f64) as f32; }
}

/// Ubah ukuran secara halus. corner = 1: pojok bertemu pojok. 0: tengah titik bertemu tengah titik
#[unsafe(no_mangle)]
pub unsafe extern "C" fn ukuran(src: *const f32, h: usize, w: usize, c: usize, oh: usize, ow: usize, corner: u32, to: *mut f32) {
    let (src, to) = unsafe { (see(src, h * w * c), edit(to, oh * ow * c)) };
    let find = |i: usize, n: usize, o: usize| {
        let p = if corner > 0 { if o > 1 { i as f32 * (n - 1) as f32 / (o - 1) as f32 } else { 0. } } else { ((i as f32 + 0.5) * n as f32 / o as f32 - 0.5).max(0.) };
        let a = (p as usize).min(n - 1);
        (a, (a + 1).min(n - 1), p - a as f32)
    };
    let cols: Vec<_> = (0..ow).map(|x| find(x, w, ow)).collect();
    for (y, line) in to.chunks_exact_mut(ow * c).enumerate() {
        let (y0, y1, fy) = find(y, h, oh);
        for (o, &(x0, x1, fx)) in line.chunks_exact_mut(c).zip(&cols) {
            let [p, q, r, s] = [(y0, x0), (y0, x1), (y1, x0), (y1, x1)].map(|(y, x)| &src[(y * w + x) * c..][..c]);
            for j in 0..c { let (t, b) = (p[j] + (q[j] - p[j]) * fx, r[j] + (s[j] - r[j]) * fx); o[j] = t + (b - t) * fy; }
        }
    }
}

/// Peluang tiap kelas, di tempat yang sama
#[unsafe(no_mangle)]
pub unsafe extern "C" fn peluang(p: *mut f32, n: usize, c: usize) {
    for v in unsafe { edit(p, n * c) }.chunks_exact_mut(c) {
        let top = v.iter().fold(-NO, |a, b| a.max(*b));
        let mut sum = 0.;
        for x in v.iter_mut() { *x = (*x - top).exp(); sum += *x; }
        for x in v.iter_mut() { *x /= sum; }
    }
}

/// Lapis keluar yang lebih rapat: tiap titik jadi s x s titik, isinya dari s x s kelompok kanalnya
#[unsafe(no_mangle)]
pub unsafe extern "C" fn sebar(src: *const f32, h: usize, w: usize, s: usize, c: usize, to: *mut f32) {
    let (src, to, t) = unsafe { (see(src, h * w * s * s * c), edit(to, h * w * s * s * c), s * s) };
    for (i, v) in src.chunks_exact(t * c).enumerate() {
        for (j, x) in v.iter().enumerate() { let (o, y, u) = (j / t, i / w * s + j % t / s, i % w * s + j % s); to[(y * w * s + u) * c + o] = *x; }
    }
}

/// Tiap titik dibuat rata-rata 0 dan sebaran 1, lalu dikali dan ditambah
#[unsafe(no_mangle)]
pub unsafe extern "C" fn rata(src: *const f32, n: usize, c: usize, mul: *const f32, add: *const f32, to: *mut f32) {
    let (src, mul, add, to) = unsafe { (see(src, n * c), see(mul, c), see(add, c), edit(to, n * c)) };
    for (o, s) in to.chunks_exact_mut(c).zip(src.chunks_exact(c)) {
        let mean = s.iter().map(|x| *x as f64).sum::<f64>() / c as f64;
        let vary = s.iter().map(|x| (*x as f64 - mean).powi(2)).sum::<f64>() / c as f64;
        let (mean, k) = (mean as f32, (1. / (vary + 1e-6).sqrt()) as f32);
        for i in 0..c { o[i] = (s[i] - mean) * k * mul[i] + add[i]; }
    }
}

/// GELU di tempat yang sama
#[unsafe(no_mangle)]
pub unsafe extern "C" fn gelu(p: *mut f32, n: usize) {
    for x in unsafe { edit(p, n) } {
        let z = x.abs() * core::f32::consts::FRAC_1_SQRT_2;
        let t = 1. / (1. + 0.327_591_1 * z);
        let erf = 1. - ((((1.061_405_4 * t - 1.453_152) * t + 1.421_413_7) * t - 0.284_496_74) * t + 0.254_829_6) * t * (-z * z).exp();
        *x *= 0.5 + 0.5 * erf.copysign(*x);
    }
}

/// a ditambah b yang dikali per kanal, di tempat a
#[unsafe(no_mangle)]
pub unsafe extern "C" fn campur(a: *mut f32, b: *const f32, n: usize, c: usize, mul: *const f32) {
    let (a, b, mul) = unsafe { (edit(a, n * c), see(b, n * c), see(mul, c)) };
    for (a, b) in a.chunks_exact_mut(c).zip(b.chunks_exact(c)) { for i in 0..c { a[i] += b[i] * mul[i]; } }
}

/// Perhatian antar titik. qkv = n titik berisi tanya, kunci, dan isi berurutan, dibagi ke beberapa kepala
#[unsafe(no_mangle)]
pub unsafe extern "C" fn perhatian(qkv: *const f32, n: usize, heads: usize, dim: usize, to: *mut f32) {
    let (d, wide) = (dim / heads, n.div_ceil(8) * 8);
    let (qkv, to, k) = unsafe { (see(qkv, n * dim * 3), edit(to, n * dim), (d as f32).sqrt().recip()) };
    let (zero, mut key, mut val, mut at, mut out) = (vec![0f32; wide], vec![0f32; d * wide], vec![0f32; n * d.div_ceil(8) * 8], vec![0f32; n * n], vec![0f32; n * d]);
    for h in 0..heads {
        let part = |j: usize, k: f32| -> Vec<f32> { qkv.chunks_exact(dim * 3).flat_map(|v| v[j * dim + h * d..][..d].iter().map(move |x| x * k)).collect() };
        let (q, ks, v) = (part(0, k), part(1, 1.), part(2, 1.));
        unsafe {
            susun_balik(ks.as_ptr(), 1, d, n, key.as_mut_ptr());
            konv(q.as_ptr(), n, 1, d, 1, 1, 1, 0, key.as_ptr(), zero.as_ptr(), n, 0, at.as_mut_ptr());
            peluang(at.as_mut_ptr(), n, n);
            susun(v.as_ptr(), 1, n, d, val.as_mut_ptr());
            konv(at.as_ptr(), n, 1, n, 1, 1, 1, 0, val.as_ptr(), zero.as_ptr(), d, 0, out.as_mut_ptr());
        }
        for (o, v) in to.chunks_exact_mut(dim).zip(out.chunks_exact(d)) { o[h * d..][..d].copy_from_slice(v); }
    }
}
