//! Perjelas untuk logo dan tulisan dua warna. Fotonya tidak digambar ulang: garis tengah antara dua warnanya dicari, lalu ditarik tajam di ukuran besar.
//! Cuma buat gambar yang memang dua warna (kenali), di foto biasa gradasinya akan hilang semua.

static mut WARNA: [f32; 6] = [0.0; 6]; // dua warnanya: yang paling luas, lalu lawannya

#[unsafe(no_mangle)]
pub extern "C" fn ambil(n: usize) -> *mut u8 {
    let mut v = vec![0u8; n];
    let p = v.as_mut_ptr();
    core::mem::forget(v);
    p
}

fn jauh(a: [f32; 3], b: [f32; 3]) -> f32 {
    (a[0] - b[0]).powi(2) + (a[1] - b[1]).powi(2) + (a[2] - b[2]).powi(2)
}

/// Warna yang paling sering (16 tingkat per kanal), dirata-rata. None kalau tidak ada yang dipilih
fn terbanyak(px: &[[f32; 3]], pilih: impl Fn([f32; 3]) -> bool) -> Option<[f32; 3]> {
    let kunci = |c: [f32; 3]| (c[0] as usize >> 4) << 8 | (c[1] as usize >> 4) << 4 | (c[2] as usize >> 4);
    let mut n = vec![0u32; 4096];
    for &c in px.iter().filter(|&&c| pilih(c)) {
        n[kunci(c)] += 1;
    }
    let (k, &banyak) = n.iter().enumerate().max_by_key(|x| x.1)?;
    if banyak == 0 {
        return None;
    }
    let mut t = [0.0f64; 3];
    for &c in px.iter().filter(|&&c| pilih(c) && kunci(c) == k) {
        for j in 0..3 {
            t[j] += c[j] as f64;
        }
    }
    Some(t.map(|v| (v / banyak as f64) as f32))
}

/// Letak sebuah warna di garis dari a ke b (0 sampai 1), dan seberapa jauh dia dari garisnya
fn letak(c: [f32; 3], a: [f32; 3], v: [f32; 3], vv: f32) -> (f32, f32) {
    let t = ((c[0] - a[0]) * v[0] + (c[1] - a[1]) * v[1] + (c[2] - a[2]) * v[2]) / vv;
    let di = [a[0] + t * v[0], a[1] + t * v[1], a[2] + t * v[2]];
    (t, jauh(c, di).sqrt())
}

/// 1 = gambarnya cuma dua warna. p = RGBA w x h
#[unsafe(no_mangle)]
pub unsafe extern "C" fn kenali(p: *const u8, w: usize, h: usize) -> u32 {
    let d = unsafe { core::slice::from_raw_parts(p, w * h * 4) };
    // Dinilai dari gambar kecil (sisi 320), tiap petaknya dirata-rata supaya bintik JPEG tidak ikut
    let s = w.max(h).div_ceil(320);
    let mut px = Vec::with_capacity((w / s + 1) * (h / s + 1));
    for y in 0..h / s {
        for x in 0..w / s {
            let mut t = [0u32; 3];
            for j in 0..s {
                for i in 0..s {
                    let o = ((y * s + j) * w + x * s + i) * 4;
                    for c in 0..3 {
                        t[c] += d[o + c] as u32;
                    }
                }
            }
            px.push(t.map(|v| (v / (s * s) as u32) as f32));
        }
    }
    let Some(a) = terbanyak(&px, |_| true) else { return 0 };
    let lain = px.iter().filter(|&&c| jauh(c, a) > 6400.0).count();
    if lain * 50 < px.len() {
        return 0;
    }
    let Some(b) = terbanyak(&px, |c| jauh(c, a) > 6400.0) else { return 0 };
    let v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    let terang = |c: [f32; 3]| 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
    let (mut garis, mut pekat) = (0usize, 0usize);
    for &c in &px {
        let (t, off) = letak(c, a, v, jauh(a, b));
        if off < 28.0 && t > -0.15 && t < 1.15 {
            garis += 1;
            if !(0.12..=0.88).contains(&t) {
                pekat += 1;
            }
        }
    }
    // Hampir semua titiknya ada di garis antara dua warna itu, dan kebanyakan sudah di ujungnya. Foto, gradasi, dan logo banyak warna tidak lolos
    if (terang(a) - terang(b)).abs() < 100.0 || garis * 100 < px.len() * 97 || pekat * 100 < px.len() * 80 {
        return 0;
    }
    unsafe { WARNA = [a[0], a[1], a[2], b[0], b[1], b[2]] };
    1
}

/// Rata-rata bergeser sejauh r di sepanjang tiap baris: n titik berjarak maju, m baris berjarak turun
fn halus(v: &mut [f32], n: usize, m: usize, maju: usize, turun: usize, r: usize) {
    let mut s = vec![0.0f32; n];
    for j in 0..m {
        let di = |i: usize| j * turun + i * maju;
        for (i, x) in s.iter_mut().enumerate() {
            *x = v[di(i)];
        }
        let at = |i: isize| s[i.clamp(0, n as isize - 1) as usize];
        let mut jumlah: f32 = (-(r as isize)..=r as isize).map(at).sum();
        for i in 0..n as isize {
            v[di(i as usize)] = jumlah / (2 * r + 1) as f32;
            jumlah += at(i + r as isize + 1) - at(i - r as isize);
        }
    }
}

/// Bobot bicubic (Catmull-Rom) untuk tiap titik hasil di satu arah: titik asal pertama dan empat bobotnya
fn bobot(n: usize, k: usize) -> Vec<([usize; 4], [f32; 4])> {
    (0..n * k)
        .map(|i| {
            let x = (i as f32 + 0.5) / k as f32 - 0.5;
            let f = x - x.floor();
            let at = x.floor() as isize;
            let (f2, f3) = (f * f, f * f * f);
            let q = [-0.5 * f3 + f2 - 0.5 * f, 1.5 * f3 - 2.5 * f2 + 1.0, -1.5 * f3 + 2.0 * f2 + 0.5 * f, 0.5 * f3 - 0.5 * f2];
            ([-1, 0, 1, 2].map(|d| (at + d).clamp(0, n as isize - 1) as usize), q)
        })
        .collect()
}

/// Dibesarkan k kali. Dipanggil sesudah kenali() menjawab 1
#[unsafe(no_mangle)]
pub unsafe extern "C" fn besarkan(p: *const u8, w: usize, h: usize, k: usize) -> *mut u8 {
    let d = unsafe { core::slice::from_raw_parts(p, w * h * 4) };
    let c = unsafe { WARNA };
    let a = [c[0], c[1], c[2]];
    let v = [c[3] - c[0], c[4] - c[1], c[5] - c[2]];
    let vv = v[0] * v[0] + v[1] * v[1] + v[2] * v[2];
    let asal: Vec<f32> = d.chunks_exact(4).map(|q| letak([q[0] as f32, q[1] as f32, q[2] as f32], a, v, vv).0).collect();
    // Garis setipis satu titik tidak pernah sampai pekat penuh, jadi ditegaskan dulu. Tanpa ini hurufnya putus
    let t: Vec<f32> = (0..w * h)
        .map(|i| {
            let (x, y) = (i % w, i / w);
            let mut s = 0.0;
            for (j, wj) in [1.0, 2.0, 1.0].iter().enumerate() {
                let yy = (y + j).saturating_sub(1).min(h - 1);
                for (m, wm) in [1.0, 2.0, 1.0].iter().enumerate() {
                    s += wj * wm * asal[yy * w + (x + m).saturating_sub(1).min(w - 1)];
                }
            }
            asal[i] + 0.6 * (asal[i] - s / 16.0)
        })
        .collect();
    let (ww, hh) = (w * k, h * k);
    let (bx, by) = (bobot(w, k), bobot(h, k));
    let mut lebar = vec![0.0f32; ww * h];
    for y in 0..h {
        for (x, (at, q)) in bx.iter().enumerate() {
            lebar[y * ww + x] = (0..4).map(|i| t[y * w + at[i]] * q[i]).sum();
        }
    }
    let mut besar = vec![0.0f32; ww * hh];
    for (y, (at, q)) in by.iter().enumerate() {
        for x in 0..ww {
            besar[y * ww + x] = (0..4).map(|i| lebar[at[i] * ww + x] * q[i]).sum();
        }
    }
    drop(lebar);
    // Bintik JPEG bikin tepinya bergerigi: dihaluskan selebar seperempat titik asal, dua kali. Lebih lebar dari ini titik di huruf i hilang. Garisnya tetap di tempatnya
    for _ in 0..2 {
        halus(&mut besar, ww, hh, 1, ww, k / 4);
        halus(&mut besar, hh, ww, ww, 1, k / 4);
    }
    let out = ambil(ww * hh * 4);
    let o = unsafe { core::slice::from_raw_parts_mut(out, ww * hh * 4) };
    let paling_landai = 0.16 / k as f32;
    for y in 0..hh {
        for x in 0..ww {
            let i = y * ww + x;
            let gx = (besar[y * ww + (x + 1).min(ww - 1)] - besar[y * ww + x.saturating_sub(1)]) * 0.5;
            let gy = (besar[(y + 1).min(hh - 1) * ww + x] - besar[y.saturating_sub(1) * ww + x]) * 0.5;
            // Jarak titik ini ke garis tengahnya, dalam titik hasil: tepinya selalu selebar satu titik, seburem apa pun asalnya
            let m = (gx * gx + gy * gy).sqrt().max(paling_landai);
            let s = ((besar[i] - 0.5) / m + 0.5).clamp(0.0, 1.0);
            for j in 0..3 {
                o[i * 4 + j] = (a[j] + s * v[j] + 0.5).clamp(0.0, 255.0) as u8;
            }
            o[i * 4 + 3] = 255;
        }
    }
    out
}
