//! Hitungan piksel yang dipakai berulang-ulang waktu web mencoba dan mengukur hasil editnya.
use crate::v4::V;
use core::slice::{from_raw_parts as see, from_raw_parts_mut as edit};

/// Piksel RGBA ke OKLab. lin = 256 langkah sRGB ke cahaya sebenarnya
#[unsafe(no_mangle)]
pub unsafe extern "C" fn lab(px: *const u8, n: usize, lin: *const f32, l: *mut f32, a: *mut f32, b: *mut f32) {
    let (px, lin) = unsafe { (see(px, n * 4), &*(lin as *const [f32; 256])) };
    let mut i = 0;
    while i < n {
        let get = |k: usize| V::new(core::array::from_fn(|j| if i + j < n { lin[px[(i + j) * 4 + k] as usize] } else { 0. }));
        let (r, g, u) = (get(0), get(1), get(2));
        let dot = |x: f32, y: f32, z: f32, p: V, q: V, s: V| V::all(x) * p + V::all(y) * q + V::all(z) * s;
        let root = |x: V| {
            let mut y = x.third();
            for _ in 0..2 { let c = y * y * y; y = y * (c + x + x) / (c + c + x + V::all(1e-30)); } // hitam pekat: tanpa 1e-30 jadi 0 / 0
            y
        };
        let p = root(dot(0.412_221_47, 0.536_332_55, 0.051_445_995, r, g, u));
        let q = root(dot(0.211_903_5, 0.680_699_5, 0.107_396_96, r, g, u));
        let s = root(dot(0.088_302_46, 0.281_718_85, 0.629_978_7, r, g, u));
        let all = [dot(0.210_454_26, 0.793_617_8, -0.004_072_047, p, q, s), dot(1.977_998_5, -2.428_592_2, 0.450_593_7, p, q, s), dot(0.025_904_037, 0.782_771_77, -0.808_675_77, p, q, s)];
        for (v, to) in all.into_iter().zip([l, a, b]) {
            unsafe {
                if i + 4 <= n { v.save(to.add(i)); } else { let mut t = [0f32; 4]; v.save(t.as_mut_ptr()); edit(to.add(i), n - i).copy_from_slice(&t[..n - i]); }
            }
        }
        i += 4;
    }
}

/// Rata-rata kotak (2r + 1) x (2r + 1), pinggirnya diulang. tmp = tempat kerja seukuran gambarnya
#[unsafe(no_mangle)]
pub unsafe extern "C" fn kotak(src: *const f32, w: usize, h: usize, r: usize, tmp: *mut f32, to: *mut f32) {
    let (src, tmp, to, k) = unsafe { (see(src, w * h), edit(tmp, w * h), edit(to, w * h), 1. / (2 * r + 1) as f64) };
    for (o, s) in tmp.chunks_exact_mut(w).zip(src.chunks_exact(w)) {
        let mut sum = s[0] as f64 * (r + 1) as f64;
        for i in 1..=r { sum += s[i.min(w - 1)] as f64; }
        for i in 0..w { o[i] = (sum * k) as f32; sum += s[(i + r + 1).min(w - 1)] as f64 - s[i.saturating_sub(r)] as f64; }
    }
    // Ke bawah: semua kolom maju bersama, jadi memorinya dibaca berurutan
    let mut sum: Vec<f64> = tmp[..w].iter().map(|x| *x as f64 * (r + 1) as f64).collect();
    for i in 1..=r { for (t, s) in sum.iter_mut().zip(&tmp[i.min(h - 1) * w..][..w]) { *t += *s as f64; } }
    for (i, o) in to.chunks_exact_mut(w).enumerate() {
        let (next, last) = (&tmp[(i + r + 1).min(h - 1) * w..][..w], &tmp[i.saturating_sub(r) * w..][..w]);
        for (((o, t), n), l) in o.iter_mut().zip(sum.iter_mut()).zip(next).zip(last) { *o = (*t * k) as f32; *t += *n as f64 - *l as f64; }
    }
}

fn smooth(a: f64, b: f64, x: f64) -> f64 { let x = ((x - a) / (b - a)).clamp(0., 1.); x * x * (3. - 2. * x) }

/// Jumlah untuk satu bagian foto, lihat measure() di engine.js. lab = L, a, b berurutan. out = 10 jumlah dan jumlah bobot yang berwarna
#[unsafe(no_mangle)]
pub unsafe extern "C" fn ukur(mask: *const u8, mw: usize, mh: usize, lab: *const f32, w: usize, h: usize, flip: u32, out: *mut f64) {
    let (mask, lab, out) = unsafe { (see(mask, mw * mh), see(lab, w * h * 3), edit(out, 11)) };
    let (l, ab) = lab.split_at(w * h);
    let (a, b) = ab.split_at(w * h);
    let find = |i: usize, n: usize, m: usize| ((i as f64 + 0.5) / n as f64 * m as f64) as usize;
    let cols: Vec<_> = (0..w).map(|x| find(x, w, mw)).collect();
    out.fill(0.);
    for y in 0..h {
        let row = &mask[find(if flip > 0 { h - 1 - y } else { y }, h, mh) * mw..][..mw];
        for x in 0..w {
            let m = row[cols[x]] as f64 / 255.;
            if m == 0. { continue; }
            let i = y * w + x;
            let (l, a, b) = (l[i] as f64, a[i] as f64, b[i] as f64);
            let c = (a * a + b * b).sqrt();
            let t = m * (0.01 + smooth(0.01, 0.05, c));
            for (o, v) in out.iter_mut().zip([m, m * l, m * a, m * b, m * c, if l > 0.96 && c < 0.025 { m } else { 0. }, t * l, t * a, t * b, t * c, t]) { *o += v; }
        }
    }
}

/// Garis di pinggir benda, lihat halo() di cek.js. a, b = terang yang sudah dilembutkan. Kembali jumlah pikselnya
#[unsafe(no_mangle)]
pub unsafe extern "C" fn garis(a: *const f32, b: *const f32, w: usize, h: usize) -> u32 {
    let (a, b) = unsafe { (see(a, w * h), see(b, w * h)) };
    let mut n = 0;
    for y in 2..h - 2 { for x in 2..w - 2 {
        let i = y * w + x;
        let d = |s: &[f32]| ((s[i + 2] - s[i - 2]) as f64, (s[i + 2 * w] - s[i - 2 * w]) as f64);
        let ((ox, oy), (rx, ry)) = (d(a), d(b));
        let g = (ox * ox + oy * oy).sqrt();
        if g > 0.012 && -(ox * rx + oy * ry) / g > 0.03 { n += 1; }
    } }
    n
}

/// Bercak, lihat patch() di cek.js. a, b = L, a, b berurutan yang sudah dilembutkan
#[unsafe(no_mangle)]
pub unsafe extern "C" fn bercak(a: *const f32, b: *const f32, w: usize, h: usize) -> u32 {
    let (a, b) = unsafe { (see(a, w * h * 3), see(b, w * h * 3)) };
    let mut n = 0;
    for y in 5..h - 5 { for x in 5..w - 5 {
        let i = y * w + x;
        let g = |s: &[f32]| {
            let mut t = 0f64;
            for (k, m) in [(0, 1.), (1, 4.), (2, 4.)] { let p = i + k * w * h; let (u, v) = ((s[p + 5] - s[p - 5]) as f64, (s[p + 5 * w] - s[p - 5 * w]) as f64); t += m * (u * u + v * v); }
            t.sqrt()
        };
        if g(b) - 2.5 * g(a) > 0.02 { n += 1; }
    } }
    n
}

fn blur(s: &[f32], w: usize, h: usize, r: usize) -> Vec<f32> {
    let (mut tmp, mut out) = (vec![0f32; w * h], vec![0f32; w * h]);
    unsafe { kotak(s.as_ptr(), w, h, r, tmp.as_mut_ptr(), out.as_mut_ptr()) };
    out
}
/// Area ditempelkan ke tepi benda di fotonya, lihat snap() di spots.js: area = a * terang + b.
/// l, mean, vary = terang foto, rata-ratanya, dan ragamnya. mask = areanya
#[unsafe(no_mangle)]
pub unsafe extern "C" fn tempel(l: *const f32, mean: *const f32, vary: *const f32, mask: *const f32, w: usize, h: usize, r: usize, a: *mut f32, b: *mut f32) {
    let n = w * h;
    let (l, mean, vary, mask, a, b) = unsafe { (see(l, n), see(mean, n), see(vary, n), see(mask, n), edit(a, n), edit(b, n)) };
    let m = blur(mask, w, h, r);
    let im = blur(&mask.iter().zip(l).map(|(m, l)| m * l).collect::<Vec<_>>(), w, h, r);
    let slope: Vec<f32> = (0..n).map(|i| ((im[i] as f64 - mean[i] as f64 * m[i] as f64) / vary[i] as f64) as f32).collect();
    let rest: Vec<f32> = (0..n).map(|i| (m[i] as f64 - slope[i] as f64 * mean[i] as f64) as f32).collect();
    a.copy_from_slice(&blur(&slope, w, h, r));
    b.copy_from_slice(&blur(&rest, w, h, r));
}

/// Yang terkecil di kotak sekitar tiap titik, sejauh rx ke samping dan ry ke atas-bawah. Lebar jangkauannya digandakan terus, jadi yang luas pun cepat
fn least<T: Copy + PartialOrd>(s: &mut [T], w: usize, h: usize, rx: usize, ry: usize, top: T) {
    // b[i] jadi yang terkecil dari sejumlah satuan mulai i. Satuannya satu titik (ke samping) atau satu baris (ke bawah)
    fn spread<T: Copy + PartialOrd>(b: &mut [T], unit: usize, wide: usize) -> usize {
        let mut size = 1;
        while size * 2 <= wide {
            let (len, d) = (b.len(), size * unit);
            let mut i = 0;
            while i + d < len { let (x, y) = b.split_at_mut(i + d); let n = d.min(y.len()); for (p, q) in x[i..i + n].iter_mut().zip(&y[..n]) { if *q < *p { *p = *q; } } i += d; }
            size *= 2;
        }
        size
    }
    if rx > 0 {
        let mut b = vec![top; w + 2 * rx];
        for row in s.chunks_exact_mut(w) {
            b.fill(top); b[rx..rx + w].copy_from_slice(row);
            let d = 2 * rx + 1 - spread(&mut b, 1, 2 * rx + 1);
            for ((o, p), q) in row.iter_mut().zip(&b).zip(&b[d..]) { *o = if *q < *p { *q } else { *p }; }
        }
    }
    if ry > 0 {
        let mut b = vec![top; w * (h + 2 * ry)];
        b[ry * w..(ry + h) * w].copy_from_slice(s);
        let d = (2 * ry + 1 - spread(&mut b, w, 2 * ry + 1)) * w;
        for ((o, p), q) in s.iter_mut().zip(&b).zip(&b[d..]) { *o = if *q < *p { *q } else { *p }; }
    }
}
/// Yang terkecil (most = 0) atau terbesar (most = 1) di sekitar tiap titik. Hasilnya menimpa s
#[unsafe(no_mangle)]
pub unsafe extern "C" fn tepi(s: *mut f32, w: usize, h: usize, rx: usize, ry: usize, most: u32) {
    let s = unsafe { edit(s, w * h) };
    if most > 0 { for v in s.iter_mut() { *v = -*v; } }
    least(s, w, h, rx, ry, f32::INFINITY);
    if most > 0 { for v in s.iter_mut() { *v = -*v; } }
}

/// Seberapa penuh airnya dengan butiran yang bergerak, 0 sampai 1. Butiran itu tersebar rata: di air yang jauh pun hampir tiap petak punya, dan badannya ikut tergores.
/// Karang, busa, dan riak cuma ramai di satu tempat. far = seberapa menonjol tiap titik dari sekitarnya
fn murky(far: &[u8], w: usize, h: usize, at: impl Fn(usize, usize) -> (f64, f64)) -> f64 {
    let side = w.max(h);
    let mut cell = vec![[0f64; 4]; 24 * 24];
    let (mut many, mut hit) = (0f64, 0f64);
    for y in 0..h { for x in 0..w {
        let ((g, f), v) = (at(x, y), if far[y * w + x] > 10 { 1. } else { 0. });
        for (o, v) in cell[y * 24 / side * 24 + x * 24 / side].iter_mut().zip([1., v, g, f]) { *o += v; }
        if g > 0.8 { many += 1.; hit += v; }
    } }
    let mut open: Vec<f64> = cell.iter().filter(|c| c[0] > 0. && c[2] < 0.15 * c[0] && c[3] > 0.3 * c[0]).map(|c| c[1] / c[0]).collect();
    if open.len() < 6 || many < 0.002 * (w * h) as f64 { return 0.; }
    let k = open.len() / 4;
    let quiet = *open.select_nth_unstable_by(k, f64::total_cmp).1;
    smooth(0.016, 0.03, quiet) * smooth(0.06, 0.14, hit / many)
}
/// Nilai di urutan ke-share (0 sampai 1) dari kotak sekitar tiap titik yang need-nya ada. Garis tipis kebuang, tepi yang tegas tetap
fn rank(s: &[u8], w: usize, h: usize, r: usize, share: f64, need: &[f32]) -> Vec<u8> {
    let mut o = s.to_vec();
    let goal = (((2 * r + 1) * (2 * r + 1)) as f64 * share) as i32;
    for y in 0..h {
        if need[y * w..][..w].iter().all(|v| *v == 0.) { continue; }
        // Hitungan tiap terang di kotaknya digeser satu kolom demi satu kolom. low = berapa yang di bawah now
        let (mut many, mut now, mut low) = ([0i32; 256], 0usize, 0i32);
        let rows: Vec<&[u8]> = (0..=2 * r).map(|k| &s[(y + k).saturating_sub(r).min(h - 1) * w..][..w]).collect();
        for x in 0..=2 * r { for row in &rows { many[row[x.saturating_sub(r).min(w - 1)] as usize] += 1; } }
        for x in 0..w {
            if need[y * w + x] > 0. {
                while low > goal { now -= 1; low -= many[now]; }
                while low + many[now] <= goal { low += many[now]; now += 1; }
                o[y * w + x] = now as u8;
            }
            for row in &rows {
                let (out, into) = (row[x.saturating_sub(r)] as usize, row[(x + r + 1).min(w - 1)] as usize);
                many[out] -= 1; many[into] += 1;
                if out < now { low -= 1; } if into < now { low += 1; }
            }
        }
    }
    o
}
fn light(p: &[u8]) -> f32 { (p[0] as f32 + 2. * p[1] as f32 + p[2] as f32) / 4. }
/// Yang beda tipis dari sekitarnya diratakan, garis yang tegas dibiarkan (guided filter, He dkk. 2010). Di tempat gelap lebih rata, karena di sana sisa butirannya paling dikuatkan waktu kabutnya diangkat.
/// keep = seberapa banyak dipakai di tiap titik. Hasilnya ditulis ke px
fn settle(px: &mut [u8], w: usize, h: usize, r: usize, keep: &[f32]) {
    let l: Vec<f32> = px.chunks_exact(4).map(light).collect();
    let mean = blur(&l, w, h, r);
    let part: Vec<f32> = blur(&l.iter().map(|v| v * v).collect::<Vec<_>>(), w, h, r).iter().zip(&mean).map(|(s, m)| 1. / ((s - m * m).max(0.) + 36. - 28. * smooth(90., 160., *m as f64) as f32)).collect();
    for c in 0..3 {
        let s: Vec<f32> = px.iter().skip(c).step_by(4).map(|v| *v as f32).collect();
        let m = blur(&s, w, h, r);
        let slope: Vec<f32> = blur(&s.iter().zip(&l).map(|(s, l)| s * l).collect::<Vec<_>>(), w, h, r).iter().enumerate().map(|(i, x)| (x - mean[i] * m[i]) * part[i]).collect();
        let rest = blur(&(0..w * h).map(|i| m[i] - slope[i] * mean[i]).collect::<Vec<_>>(), w, h, r);
        let slope = blur(&slope, w, h, r);
        for i in 0..w * h { let v = slope[i] * l[i] + rest[i]; px[i * 4 + c] = (s[i] + (v - s[i]) * keep[i]).round().clamp(0., 255.) as u8; }
    }
}
/// Air yang penuh butiran: goresannya di badan dan di benda dekat dihapus, lalu sisa butirannya di badan diratakan: baju gelap lebih rata, kulit seperlunya. body = badan sampai ke pinggirnya, near = semua yang dekat.
/// Kembali seberapa banyak tiap titik diubah
fn sweep(px: &mut [u8], w: usize, h: usize, r: usize, body: &[f32], near: &[f32]) -> Vec<f32> {
    let n = w * h;
    let mid: Vec<Vec<u8>> = (0..3).map(|c| rank(&px.iter().skip(c).step_by(4).copied().collect::<Vec<_>>(), w, h, r, 0.3, near)).collect();
    let gap = |px: &[u8], i: usize| { let d: [f32; 3] = core::array::from_fn(|c| px[i * 4 + c] as f32 - mid[c][i] as f32); (d[0].min(d[1]).min(d[2]), d[0].max(d[1]).max(d[2])) };
    // Goresan itu putih: merah, hijau, dan birunya naik bersama. Yang warnanya lain (ikan, gambar di baju) benda sungguhan, apalagi yang hangat
    let mut tint = blur(&(0..n).map(|i| if near[i] > 0. { let d = |c: usize| px[i * 4 + c] as f32 - mid[c][i] as f32; let (a, b) = gap(px, i); -(b - a).max(1.6 * (d(0).max(d(1)) - d(2))) } else { 0. }).collect::<Vec<_>>(), w, h, 1);
    let plain = |t: f32| 1. - smooth(28., 56., -t as f64) as f32;
    let mut line: Vec<f32> = (0..n).map(|i| if near[i] > 0. { -near[i] * plain(tint[i]) * smooth(4., 12., gap(px, i).0 as f64) as f32 } else { 0. }).collect();
    least(&mut tint, w, h, r, r, 0.); // bendanya dijaga sampai ke pinggirnya
    least(&mut line, w, h, 1, 1, f32::INFINITY);
    for v in line.iter_mut() { *v = -*v; }
    let line = blur(&line, w, h, 1);
    // Yang jauh lebih gelap dari sekitarnya juga benda (ikan hitam), bukan butiran
    let used: Vec<f32> = (0..n).map(|i| if near[i] > 0. { line[i].max(body[i] * plain(tint[i]) * (1. - smooth(18., 40., -gap(px, i).1 as f64) as f32)) } else { 0. }).collect();
    for i in 0..n { if used[i] > 0. { for c in 0..3 { let s = px[i * 4 + c] as f32; px[i * 4 + c] = (s + (mid[c][i] as f32 - s) * used[i]).round() as u8; } } }
    let keep: Vec<f32> = (0..n).map(|i| body[i] * plain(tint[i]) * (0.95 - 0.6 * smooth(90., 160., light(&px[i * 4..]) as f64) as f32)).collect();
    settle(px, w, h, (3 * r).div_ceil(2), &keep);
    used
}
/// Bintik putih di foto bawah air: hilang kalau fotonya dikikis lalu dikembangkan lagi. Bekasnya diisi warna di sekitarnya, lihat read() di water.js.
/// px = piksel RGBA, dibersihkan di tempat. body, form, fog = peta badan orang, badan sampai ke pinggirnya, dan tebal kabutnya, ukuran mw x mh. dive = 1 kalau kameranya di dalam air. to = warna pengisinya, alfanya seberapa banyak dipakai
#[unsafe(no_mangle)]
pub unsafe extern "C" fn bintik(px: *mut u8, w: usize, h: usize, r: usize, body: *const f32, form: *const f32, fog: *const f32, mw: usize, mh: usize, dive: u32, to: *mut u8) {
    let n = w * h;
    let (px, body, form, fog, to) = unsafe { (edit(px, n * 4), see(body, mw * mh), see(form, mw * mh), see(fog, mw * mh), edit(to, n * 4)) };
    let find = |i: usize, n: usize, m: usize| ((i as f64 + 0.5) / n as f64 * m as f64) as usize;
    let mut far = vec![255u8; n];
    for c in 0..3 {
        let mut s: Vec<u8> = px.iter().skip(c).step_by(4).copied().collect();
        least(&mut s, w, h, r, r, 255);
        for v in s.iter_mut() { *v = 255 - *v; }
        least(&mut s, w, h, r, r, 255);
        for (i, d) in far.iter_mut().enumerate() { *d = (*d).min(px[i * 4 + c] - (255 - s[i])); }
    }
    let cols: Vec<_> = (0..w).map(|x| find(x, w, mw)).collect();
    let find = |x: usize, y: usize| find(y, h, mh) * mw + cols[x];
    let dirt = if dive == 0 { 0. } else { murky(&far, w, h, |x, y| { let i = find(x, y); (body[i] as f64, fog[i] as f64) }) };
    let mut mark: Vec<f32> = Vec::with_capacity(n);
    for y in 0..h { for x in 0..w {
        let i = find(x, y);
        let (g, f) = (body[i] as f64, fog[i] as f64);
        mark.push(-((smooth(0.25, 0.55, f) * 0.95).max(0.8 * g * smooth(0.12, 0.25, f)) * (1. - dirt * form[i] as f64) * smooth(4. + 4. * g, 18. + 6. * g, far[y * w + x] as f64)) as f32);
    } }
    drop(far);
    least(&mut mark, w, h, 1, 1, f32::INFINITY);
    for v in mark.iter_mut() { *v = -*v; }
    let mark = blur(&mark, w, h, 1);
    let wide = |s: Vec<f32>| { let s = blur(&s, w, h, 2 * r); blur(&s, w, h, 2 * r) };
    let all = wide(mark.iter().map(|v| 1.001 - v).collect());
    for c in 0..3 {
        let o = wide(mark.iter().enumerate().map(|(i, m)| px[i * 4 + c] as f32 * (1.001 - m)).collect());
        for i in 0..n {
            let (v, s) = (o[i] / all[i], px[i * 4 + c] as f32);
            to[i * 4 + c] = (v + 0.5).min(255.) as u8;
            px[i * 4 + c] = (s + (v - s) * mark[i]).round() as u8;
        }
    }
    for i in 0..n { to[i * 4 + 3] = (mark[i] * 255. + 0.5) as u8; }
    if dirt < 0.02 { return; }
    // Petanya kecil, jadi pinggirnya dihaluskan dulu
    let spread = |f: &dyn Fn(usize) -> f64| blur(&(0..n).map(|i| (dirt * f(find(i % w, i / w))) as f32).collect::<Vec<_>>(), w, h, r);
    let (own, near) = (spread(&|i| form[i] as f64), spread(&|i| (form[i] as f64).max(1. - smooth(0.25, 0.5, fog[i] as f64))));
    for (i, k) in sweep(px, w, h, r, &own, &near).into_iter().enumerate() {
        if k > 0.004 { for c in 0..3 { to[i * 4 + c] = px[i * 4 + c]; } to[i * 4 + 3] = (255. * (4. * k).min(1.).max(mark[i])) as u8; }
    }
}

/// Nilai pada urutan ke-k kalau isinya diurutkan dari kecil. Isinya ikut teracak
#[unsafe(no_mangle)]
pub unsafe extern "C" fn urutan(v: *mut f32, n: usize, k: usize) -> f32 { *unsafe { edit(v, n) }.select_nth_unstable_by(k, f32::total_cmp).1 }

/// Rata-rata tiap lapis di sekitar tiap titik, hanya dari bagian yang ditandai mask. soft = mask yang dilembutkan, lab = L, a, b berurutan
#[unsafe(no_mangle)]
pub unsafe extern "C" fn sekitar(mask: *const u8, lab: *const f32, w: usize, h: usize, r: usize, soft: *mut f32, out: *mut f32) {
    let n = w * h;
    let (mask, lab, soft, out) = unsafe { (see(mask, n), see(lab, n * 3), edit(soft, n), edit(out, n * 3)) };
    let m: Vec<f32> = mask.iter().map(|x| *x as f32 / 255.).collect();
    soft.copy_from_slice(&blur(&m, w, h, r));
    for (o, c) in out.chunks_exact_mut(n).zip(lab.chunks_exact(n)) { o.copy_from_slice(&blur(&c.iter().zip(&m).map(|(c, m)| c * m).collect::<Vec<_>>(), w, h, r)); }
}
/// Seberapa beda warna di kedua sisi batas dua bagian, lihat blend() di engine.js. Kembali beda rata-ratanya, atau -1 kalau batasnya terlalu pendek
#[unsafe(no_mangle)]
pub unsafe extern "C" fn batas(p: *const f32, ps: *const f32, q: *const f32, qs: *const f32, n: usize) -> f64 {
    let (p, ps, q, qs) = unsafe { (see(p, n), see(ps, n * 3), see(q, n), see(qs, n * 3)) };
    let (mut many, mut gap) = (0., 0.);
    for i in (0..n).step_by(3) {
        if p[i].min(q[i]) < 0.2 { continue; }
        let d = |c: usize| ps[c * n + i] as f64 / p[i] as f64 - qs[c * n + i] as f64 / q[i] as f64;
        many += 1.;
        gap += smooth(0.02, 0.09, (d(0).powi(2) + 4. * d(1).powi(2) + 4. * d(2).powi(2)).sqrt());
    }
    if many * 3. > 0.002 * n as f64 { gap / many } else { -1. }
}

fn halus(a: f32, b: f32, x: f32) -> f32 { let x = ((x - a) / (b - a)).clamp(0., 1.); x * x * (3. - 2. * x) }

/// Rata-rata warna sekitar yang cuma mengambil titik sewarna dan seterang, lihat lightMap() di engine.js. s = jarak antar titik, n = berapa titik ke tiap arah
#[unsafe(no_mangle)]
pub unsafe extern "C" fn serumpun(l: *const f32, a: *const f32, b: *const f32, w: usize, h: usize, s: usize, n: usize, oa: *mut f32, ob: *mut f32) {
    let (n, jauh) = (n as isize, n * s);
    // Empat titik sekaligus. lihat(peta, u, v) = isi tetangganya sejauh u, v langkah
    let hitung = |lihat: &dyn Fn(*const f32, isize, isize) -> V| -> (V, V) {
        let (l0, a0, b0) = (lihat(l, 0, 0), lihat(a, 0, 0), lihat(b, 0, 0));
        let (mut p, mut q, mut t) = (V::all(0.), V::all(0.), V::all(0.));
        for v in -n..=n {
            for u in -n..=n {
                let (la, aa, ba) = (lihat(l, u, v), lihat(a, u, v), lihat(b, u, v));
                let (dl, da, db) = (la - l0, aa - a0, ba - b0);
                let k = (V::all(1.) - (da * da + db * db) * V::all(900.) - dl * dl * V::all(60.)).max(V::all(0.));
                p = p + aa * k; q = q + ba * k; t = t + k;
            }
        }
        (p / t, q / t)
    };
    for y in 0..h {
        for x in (0..w).step_by(4) {
            let (m, i) = (4.min(w - x), y * w + x);
            let baris = |v: isize| (y as isize + v * s as isize).clamp(0, h as isize - 1) as usize * w;
            let (pa, pb) = if x >= jauh && x + 4 + jauh <= w {
                hitung(&|c, u, v| unsafe { V::load(c.add((baris(v) + x).wrapping_add_signed(u * s as isize))) })
            } else {
                hitung(&|c, u, v| V::new(core::array::from_fn(|j| unsafe { *c.add(baris(v) + ((x + j) as isize + u * s as isize).clamp(0, w as isize - 1) as usize) })))
            };
            for (p, to) in [(pa, oa), (pb, ob)] { let mut t = [0f32; 4]; unsafe { p.save(t.as_mut_ptr()); edit(to.add(i), m).copy_from_slice(&t[..m]); } }
        }
    }
}

/// Glow: cahaya dari yang terang merembes ke sekitarnya, lihat spill() di engine.js. px dibaca dari bawah. gaya: 0 = bloom, 1 = streak, 2 = analog. to = RGBA, dari atas
#[unsafe(no_mangle)]
pub unsafe extern "C" fn pendar(px: *const u8, w: usize, h: usize, gaya: u32, to: *mut f32) {
    let n = w * h;
    let (px, to, unit) = unsafe { (see(px, n * 4), edit(to, n * 4), w.max(h) as f32 / 100.) };
    let mut y: Vec<f32> = px.chunks_exact(4).map(|p| (p[0] as f32 * 0.3 + p[1] as f32 * 0.59 + p[2] as f32 * 0.11) / 255.).collect();
    let terang = y.clone();
    let from = y.select_nth_unstable_by((n as f64 * 0.9) as usize, |a, b| a.total_cmp(b)).1.clamp(0.38, 0.78);
    let lin: [f32; 256] = core::array::from_fn(|i| (i as f32 / 255.).powf(2.2));
    let (mut light, mut all) = (vec![V::all(0.); n], 0f64);
    for (i, p) in px.chunks_exact(4).enumerate() {
        let k = halus(from, from + 0.2, terang[i].max(0.85 * p[0].max(p[1]).max(p[2]) as f32 / 255.));
        if k > 0. {
            let c = [k * lin[p[0] as usize], k * lin[p[1] as usize], k * lin[p[2] as usize], 0.];
            all += (c[0] + c[1] + c[2]) as f64;
            light[(h - 1 - i / w) * w + i % w] = V::new(c);
        }
    }
    let gain = (0.1 / (all / n as f64 / 3. + 0.02)).clamp(0.5, 3.) as f32;
    // Ekor cahaya: disapu bolak-balik, makin jauh makin pudar. 1e-20 supaya tidak jadi angka yang kelewat kecil, yang lambat dihitung prosesor
    let step = |v: V, s: V, a: V, b: V| v * a + s * b + V::all(1e-20);
    let wide = |s: &[V], far: f32| -> Vec<V> {
        let (a, b, half) = (V::all((-1. / far).exp()), V::all(1. - (-1. / far).exp()), V::all(0.5));
        let mut o = vec![V::all(0.); n];
        for (o, s) in o.chunks_exact_mut(w).zip(s.chunks_exact(w)) {
            let mut v = V::all(0.);
            for i in 0..w { v = step(v, s[i], a, b); o[i] = v * half; }
            v = V::all(0.);
            for i in (0..w).rev() { v = step(v, s[i], a, b); o[i] = o[i] + v * half; }
        }
        o
    };
    let tall = |s: &[V], far: f32| -> Vec<V> {
        let (a, b, half) = (V::all((-1. / far).exp()), V::all(1. - (-1. / far).exp()), V::all(0.5));
        let (mut o, mut v) = (vec![V::all(0.); n], vec![V::all(0.); w]);
        for (o, s) in o.chunks_exact_mut(w).zip(s.chunks_exact(w)) { for i in 0..w { v[i] = step(v[i], s[i], a, b); o[i] = v[i] * half; } }
        v.fill(V::all(0.));
        for (o, s) in o.chunks_exact_mut(w).zip(s.chunks_exact(w)).rev() { for i in 0..w { v[i] = step(v[i], s[i], a, b); o[i] = o[i] + v[i] * half; } }
        o
    };
    let soft = |s: &[V], far: f32| { let t = tall(&wide(s, far), far); tall(&wide(&t, far), far) };
    let (p, q, r, k) = match gaya {
        1 => { let t = tall(&light, unit * 0.25); (wide(&t, unit * 12.), wide(&t, unit * 3.5), soft(&light, unit * 1.5), [[0.95; 3], [0.5; 3], [0.25; 3]]) }
        2 => (soft(&light, unit * 0.9), soft(&light, unit * 3.), light, [[1.15, 0.36, 0.14], [0.55, 0.3, 0.2], [0.; 3]]),
        _ => (soft(&light, unit * 0.7), soft(&light, unit * 2.2), soft(&light, unit * 6.), [[0.45; 3], [0.5; 3], [0.45; 3]]),
    };
    let [kp, kq, kr] = k.map(|k: [f32; 3]| V::new([k[0] * gain, k[1] * gain, k[2] * gain, 0.]));
    for (i, o) in to.chunks_exact_mut(4).enumerate() { unsafe { (p[i] * kp + q[i] * kq + r[i] * kr).save(o.as_mut_ptr()); } }
}

/// Pinggir area disamakan dengan tetangga yang sewarna, lihat rapi() di spots.js. m = 8 bagian per titik (yang tidak ada nol), k = berapa bagiannya, orang = nomor subjeknya atau -1.
/// di = titik yang dirapikan, tepi = bobot tiap titik, uv = letak tetangganya: semua x lalu semua y, paling banyak 40
#[unsafe(no_mangle)]
pub unsafe extern "C" fn rapikan(m: *mut f32, lab: *const f32, tepi: *const f32, w: usize, h: usize, di: *const u32, nd: usize, uv: *const i32, nu: usize, orang: i32, kali: u32) {
    let n = w * h;
    let (m, lab, tepi, di, uv) = unsafe { (edit(m, n * 8), see(lab, n * 3), see(tepi, n), see(di, nd), see(uv, nu * 2)) };
    let (l, ab) = lab.split_at(n);
    let (a, b) = ab.split_at(n);
    let mut baru = vec![0f32; nd * 8];
    for _ in 0..kali {
        for (&i, o) in di.iter().zip(baru.chunks_exact_mut(8)) {
            let i = i as usize;
            let (x, y, mut c, mut at, mut d, mut dekat) = ((i % w) as i32, (i / w) as i32, 0, [0usize; 40], [0f32; 40], f32::INFINITY);
            for z in 0..nu {
                let (u, v) = (x + uv[z], y + uv[nu + z]);
                if u < 0 || v < 0 || u >= w as i32 || v >= h as i32 { continue; }
                let j = v as usize * w + u as usize;
                let (dl, da, db) = (l[j] - l[i], a[j] - a[i], b[j] - b[i]);
                at[c] = j; d[c] = dl * dl * 250. + (da * da + db * db) * 1600.; dekat = dekat.min(d[c]); c += 1;
            }
            let (mut p, mut q, mut s) = (V::all(0.), V::all(0.), 0f32);
            for z in 0..c {
                let g = 1. - d[z] + dekat;
                if g > 0. { let (j, v) = (at[z], g * tepi[at[z]]); s += v; let r = &m[j * 8..][..8]; unsafe { p = p + V::load(r.as_ptr()) * V::all(v); q = q + V::load(r.as_ptr().add(4)) * V::all(v); } }
            }
            if s == 0. { o.copy_from_slice(&m[i * 8..][..8]); continue; } // tidak ada tetangganya. Jangan dibagi nol: bolongnya menyebar ke seluruh peta
            let mut r = [0f32; 8];
            unsafe { (p / V::all(s)).save(r.as_mut_ptr()); (q / V::all(s)).save(r.as_mut_ptr().add(4)); }
            let yakin = if orang < 0 { 1. } else { halus(0.1, 0.5, (2. * r[orang as usize] - 1.).abs()) };
            for k in 0..8 { let x = m[i * 8 + k]; o[k] = x + (r[k] - x) * yakin; }
        }
        for (&i, o) in di.iter().zip(baru.chunks_exact(8)) { m[i as usize * 8..][..8].copy_from_slice(o); }
    }
}

/// Subjek disebar dari wajahnya ke badannya mengikuti warna yang nyambung, lihat badan() di spots.js. isi = L, a, b, asal, kunci, dekat, kulit berurutan, masing-masing w * h. Hasilnya di s
#[unsafe(no_mangle)]
pub unsafe extern "C" fn rambat(isi: *const f32, w: usize, h: usize, s: *mut f32) {
    let n = w * h;
    let (isi, s) = unsafe { (see(isi, n * 7), edit(s, n)) };
    let [l, a, b, asal, kunci, dekat, kulit]: [&[f32]; 7] = core::array::from_fn(|i| &isi[i * n..][..n]);
    for i in 0..n { s[i] = asal[i].max(kunci[i]); }
    let mut o = vec![0f32; n];
    for _ in 0..5 {
        for r in [1isize, 2, 4, 8, 4, 2, 1] {
            for i in 0..n {
                if dekat[i] == 0. { o[i] = asal[i]; continue; }
                let (x, y, mut p, mut q) = ((i % w) as isize, (i / w) as isize, s[i], 1f32);
                for v in [-r, 0, r] { for u in [-r, 0, r] {
                    if u == 0 && v == 0 || x + u < 0 || y + v < 0 || x + u >= w as isize || y + v >= h as isize { continue; }
                    let j = ((y + v) * w as isize + x + u) as usize;
                    let (dl, da, db) = (l[j] - l[i], a[j] - a[i], b[j] - b[i]);
                    let g = 1. - (da * da + db * db) * 900. - dl * dl * 60.;
                    if g > 0. { p += s[j] * g; q += g; }
                } }
                // Yang sewarna dengan kulit wajahnya dan sudah tersambung ke badannya ditarik penuh, sisanya tetap mengingat tebakan pengenalnya
                p /= q; p += (asal[i] - p) * 0.04; p += (1. - p) * 0.25 * kulit[i] * halus(0.15, 0.45, p);
                o[i] = p.max(kunci[i]);
            }
            s.copy_from_slice(&o);
        }
    }
}
