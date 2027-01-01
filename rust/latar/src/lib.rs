// Hapus latar: merapikan peta orang atau bendanya di foto, lalu membuang sisa warna latar lama di pinggirnya. Dipanggil web/latar.js.
// Foto selalu RGBA w x h, peta 0..1. Tempatnya dipesan lewat ambil, dan isinya hilang begitu mesinnya ditutup.
// Tanpa pustaka bawaan Rust, supaya berkasnya tetap kecil.
#![no_std]
extern crate alloc;
use alloc::{vec, vec::Vec};
use core::{alloc::{GlobalAlloc, Layout}, arch::wasm32::{memory_grow, memory_size, unreachable}, cell::UnsafeCell, slice::{from_raw_parts as baca, from_raw_parts_mut as tulis}};

#[panic_handler]
fn gagal(_: &core::panic::PanicInfo) -> ! { unreachable() }

// Memorinya diambil berurutan. Yang dilepas terakhir diambil langsung dipakai lagi, sisanya hilang bersama mesinnya
struct Tempat(UnsafeCell<usize>);
unsafe impl Sync for Tempat {}
#[global_allocator]
static TEMPAT: Tempat = Tempat(UnsafeCell::new(0));
unsafe impl GlobalAlloc for Tempat {
    unsafe fn alloc(&self, l: Layout) -> *mut u8 {
        let ujung = unsafe { &mut *self.0.get() };
        if *ujung == 0 { *ujung = memory_size(0) << 16; }
        let p = (*ujung + 15) & !15;
        *ujung = p + l.size();
        let punya = memory_size(0) << 16;
        if *ujung > punya && memory_grow(0, (*ujung - punya + 65535) >> 16) == usize::MAX { return core::ptr::null_mut(); }
        p as *mut u8
    }
    unsafe fn dealloc(&self, p: *mut u8, l: Layout) { let ujung = unsafe { &mut *self.0.get() }; if p as usize + l.size() == *ujung { *ujung = p as usize; } }
}

#[unsafe(no_mangle)]
pub unsafe extern "C" fn ambil(n: usize) -> *mut u8 { unsafe { TEMPAT.alloc(Layout::from_size_align_unchecked(n, 16)) } }

// Semua yang dipesan sesudah p dilepas
#[unsafe(no_mangle)]
pub unsafe extern "C" fn mundur(p: usize) { unsafe { *TEMPAT.0.get() = p; } }

fn atas(k: f32) -> usize { if k > k as usize as f32 { k as usize + 1 } else { (k as usize).max(1) } }
fn naik(a: f32, b: f32, v: f32) -> f32 { let v = ((v - a) / (b - a)).max(0.0).min(1.0); v * v * (3.0 - 2.0 * v) }

// Rata-rata kotak berjari-jari r. Yang lewat dari pinggir foto tidak dihitung
fn kotak(a: &mut [f32], w: usize, h: usize, r: usize) {
    let mut o = vec![0f32; w.max(h)];
    for y in 0..h {
        let b = &mut a[y * w..][..w];
        let mut s: f32 = b[..r.min(w)].iter().sum();
        for x in 0..w { if x + r < w { s += b[x + r]; } if x > r { s -= b[x - r - 1]; } o[x] = s / ((x + r).min(w - 1) - x.saturating_sub(r) + 1) as f32; }
        b.copy_from_slice(&o[..w]);
    }
    // Ke bawah dikerjakan sebaris penuh sekaligus, supaya memorinya dibaca berurutan
    let mut s = vec![0f32; w];
    let asal = a.to_vec();
    for y in 0..r.min(h) { for x in 0..w { s[x] += asal[y * w + x]; } }
    for y in 0..h {
        if y + r < h { let b = &asal[(y + r) * w..][..w]; for x in 0..w { s[x] += b[x]; } }
        if y > r { let b = &asal[(y - r - 1) * w..][..w]; for x in 0..w { s[x] -= b[x]; } }
        let k = 1.0 / ((y + r).min(h - 1) - y.saturating_sub(r) + 1) as f32;
        for (o, s) in a[y * w..][..w].iter_mut().zip(&s) { *o = s * k; }
    }
}

// Peta kecil dibentangkan ke kotak (x0, y0, lebar, tinggi) di dalam peta w x h. Di luar kotaknya nol. Kalau dikecilkan, dirata-rata
#[unsafe(no_mangle)]
pub unsafe extern "C" fn bentang(asal: *const f32, n: usize, t: usize, x0: f32, y0: f32, lebar: f32, tinggi: f32, ke: *mut f32, w: usize, h: usize) {
    let (a, o) = unsafe { (baca(asal, n * t), tulis(ke, w * h)) };
    let (kx, ky) = (n as f32 / lebar, t as f32 / tinggi);
    let titik = |k: f32, x0: f32, n: usize, panjang: usize| -> Vec<Vec<(usize, usize, f32)>> {
        let m = atas(k);
        (0..panjang).map(|x| (0..m).filter_map(|i| {
            let u = (x as f32 + (i as f32 + 0.5) / m as f32 - x0) * k - 0.5;
            if u < -0.5 || u > n as f32 - 0.5 { return None; }
            let u = u.max(0.0).min(n as f32 - 1.0);
            Some((u as usize, (u as usize + 1).min(n - 1), u - (u as usize) as f32))
        }).collect()).collect()
    };
    let (tx, ty) = (titik(kx, x0, n, w), titik(ky, y0, t, h));
    let mut baris = vec![0f32; w];
    let (mx, my) = (atas(kx) as f32, atas(ky) as f32);
    for y in 0..h {
        let b = &mut o[y * w..][..w];
        b.fill(0.0);
        for &(j, k, f) in &ty[y] {
            let (p, q) = (&a[j * n..][..n], &a[k * n..][..n]);
            for (x, v) in baris.iter_mut().enumerate() { *v = tx[x].iter().map(|&(i, l, g)| (p[i] + (p[l] - p[i]) * g) * (1.0 - f) + (q[i] + (q[l] - q[i]) * g) * f).sum::<f32>() / mx; }
            for (o, v) in b.iter_mut().zip(&baris) { *o += v / my; }
        }
    }
}

// Pulau dan lubang yang lebih kecil dari kecil titik dibuang, asal peta awalnya juga tidak menganggapnya sungguhan
fn sapu(m: &mut [f32], awal: &[f32], w: usize, h: usize, kecil: usize) {
    let mut sudah = vec![false; w * h];
    let mut antre: Vec<usize> = Vec::new();
    for mulai in 0..w * h {
        if sudah[mulai] { continue; }
        let isi = m[mulai] > 0.5;
        antre.clear(); antre.push(mulai); sudah[mulai] = true;
        let mut i = 0;
        while i < antre.len() {
            let p = antre[i]; i += 1;
            let (x, y) = (p % w, p / w);
            for (ada, q) in [(x > 0, p.wrapping_sub(1)), (x + 1 < w, p + 1), (y > 0, p.wrapping_sub(w)), (y + 1 < h, p + w)] {
                if ada && !sudah[q] && (m[q] > 0.5) == isi { sudah[q] = true; antre.push(q); }
            }
        }
        if antre.len() >= kecil { continue; }
        let kira = antre.iter().map(|&p| awal[p]).sum::<f32>() / antre.len() as f32;
        if if isi { kira > 0.6 } else { kira < 0.8 } { continue; }
        // Sekalian pinggirnya yang setengah-setengah
        for &p in &antre {
            let (x, y) = (p % w, p / w);
            for v in y.saturating_sub(2)..(y + 3).min(h) { for u in x.saturating_sub(2)..(x + 3).min(w) { let q = v * w + u; if (m[q] > 0.5) == isi || (0.02..0.98).contains(&m[q]) { m[q] = if isi { 0.0 } else { 1.0 }; } } }
        }
    }
}

// Pinggir petanya ditempelkan ke tepi yang ada di foto (guided filter), lalu dipertegas antara a dan b.
// Yang dilihat warnanya, bukan cuma terangnya: kulit dan daun bisa sama terang. Aturannya dicari di setengah ukuran, dipakainya di ukuran penuh
#[unsafe(no_mangle)]
pub unsafe extern "C" fn rapat(px: *const u8, m: *mut f32, w: usize, h: usize, r: usize, a: f32, b: f32) {
    let n = w * h;
    let (px, m) = unsafe { (baca(px, n * 4), tulis(m, n)) };
    let awal = m.to_vec();
    let (kw, kh) = (w.div_ceil(2), h.div_ceil(2));
    // 0..3 warna, 3 peta, 4..10 warna kali warna, 10..13 warna kali peta. Sesudahnya 0..4 dipakai untuk aturannya
    let mut v: [Vec<f32>; 13] = core::array::from_fn(|_| vec![0f32; kw * kh]);
    for y in 0..kh { for x in 0..kw {
        let k = y * kw + x;
        let mut c = [0f32; 4];
        for (u, t) in [(0, 0), (1, 0), (0, 1), (1, 1)] {
            let i = (y * 2 + t).min(h - 1) * w + (x * 2 + u).min(w - 1);
            for z in 0..3 { c[z] += px[i * 4 + z] as f32 / 1020.0; }
            c[3] += m[i] / 4.0;
        }
        for z in 0..4 { v[z][k] = c[z]; }
        for (z, (i, j)) in PASANG.into_iter().enumerate() { v[4 + z][k] = c[i] * c[j]; }
    } }
    let r = (r / 2).max(1);
    for v in v.iter_mut() { kotak(v, kw, kh, r); }
    for k in 0..kw * kh {
        let c: [f32; 4] = core::array::from_fn(|z| v[z][k]);
        let s: [f32; 9] = core::array::from_fn(|z| { let (i, j) = PASANG[z]; v[4 + z][k] - c[i] * c[j] + if z < 3 { 0.0006 } else { 0.0 } });
        let [rr, gg, bb, rg, rb, gb, p, q, t] = s;
        // Tiga persamaan warna, diselesaikan langsung
        let (d, e, f) = (gg * bb - gb * gb, rb * gb - rg * bb, rg * gb - rb * gg);
        let det = 1.0 / (rr * d + rg * e + rb * f);
        let o = [(d * p + e * q + f * t) * det, (e * p + (rr * bb - rb * rb) * q + (rb * rg - rr * gb) * t) * det, (f * p + (rb * rg - rr * gb) * q + (rr * gg - rg * rg) * t) * det];
        for z in 0..3 { v[z][k] = o[z]; }
        v[3][k] = c[3] - o[0] * c[0] - o[1] * c[1] - o[2] * c[2];
    }
    for v in v[..4].iter_mut() { kotak(v, kw, kh, r); }
    let bagi = |x: usize, n: usize| { let u = (x as f32 * 0.5 - 0.25).max(0.0); (u as usize, (u as usize + 1).min(n - 1), u - u as usize as f32) };
    for y in 0..h {
        let (j, l, g) = bagi(y, kh);
        for x in 0..w {
            let ((i, k, f), p) = (bagi(x, kw), (y * w + x) * 4);
            let di = |v: &[f32]| { let (a, b) = (v[j * kw + i], v[l * kw + i]); let (a, b) = (a + (v[j * kw + k] - a) * f, b + (v[l * kw + k] - b) * f); a + (b - a) * g };
            let mut s = di(&v[3]);
            for z in 0..3 { s += di(&v[z]) * px[p + z] as f32 / 255.0; }
            m[p / 4] = naik(a, b, s);
        }
    }
    sapu(m, &awal, w, h, n / 5000);
}
const PASANG: [(usize, usize); 9] = [(0, 0), (1, 1), (2, 2), (0, 1), (0, 2), (1, 2), (0, 3), (1, 3), (2, 3)];

// Rata-rata warna benda dan latar di sekitar tiap titik, dihitung di gambar sepertiganya: warnanya pelan berubah
const Q: usize = 3;
struct Rata { v: [Vec<f32>; 8], w: usize }
impl Rata {
    // dalam di atas a = benda, di bawah b = latar. r = jangkauannya di foto
    fn baru(px: &[u8], dalam: &[f32], w: usize, h: usize, a: f32, b: f32, r: usize) -> Self {
        let (kw, kh) = (w.div_ceil(Q), h.div_ceil(Q));
        let mut v: [Vec<f32>; 8] = core::array::from_fn(|_| vec![0f32; kw * kh]);
        for i in 0..w * h {
            let s = if dalam[i] > a { 0 } else if dalam[i] < b { 4 } else { continue };
            let k = i / w / Q * kw + i % w / Q;
            for c in 0..3 { v[s + c][k] += px[i * 4 + c] as f32; }
            v[s + 3][k] += 1.0;
        }
        for v in v.iter_mut() { kotak(v, kw, kh, (r / Q).max(3)); }
        Rata { v, w: kw }
    }
    // Warna benda, warna latar, dan kuadrat jaraknya. None = salah satunya tidak ada di sekitar sini
    fn di(&self, x: usize, y: usize) -> Option<([f32; 3], [f32; 3], f32)> {
        let (k, v) = (y / Q * self.w + x / Q, &self.v);
        if v[3][k] < 0.1 || v[7][k] < 0.1 { return None; }
        let (f, b): ([f32; 3], [f32; 3]) = (core::array::from_fn(|c| v[c][k] / v[3][k]), core::array::from_fn(|c| v[4 + c][k] / v[7][k]));
        let mut besar = 0.0;
        for c in 0..3 { besar += (f[c] - b[c]) * (f[c] - b[c]); }
        Some((f, b, besar))
    }
}

// Pilihan pengguna: yang ditambah (s > 0) atau dikeluarkan dari peta m
#[unsafe(no_mangle)]
pub unsafe extern "C" fn campur(m: *mut f32, pilih: *const f32, n: usize, tambah: u32) {
    let (m, p) = unsafe { (tulis(m, n), baca(pilih, n)) };
    for (m, &p) in m.iter_mut().zip(p) { *m = if tambah > 0 { m.max(p) } else { *m * (1.0 - p) }; }
}

// Hasil akhirnya: tutup = pekat di tempat yang dibuang. tambah dan kurang = koreksi warna di pinggir yang disisakan: sisa warna latar lama diganti warna bendanya sendiri
#[unsafe(no_mangle)]
pub unsafe extern "C" fn susun(px: *const u8, m: *const f32, w: usize, h: usize, balik: u32, tutup: *mut u8, tambah: *mut u8, kurang: *mut u8) {
    let n = w * h;
    let (px, m, tutup, tambah, kurang) = unsafe { (baca(px, n * 4), baca(m, n), tulis(tutup, n * 4), tulis(tambah, n * 4), tulis(kurang, n * 4)) };
    let a: Vec<f32> = m.iter().map(|&v| if balik > 0 { 1.0 - v } else { v }).collect();
    let mut dalam = a.clone(); // seberapa jauh ke dalam bendanya
    kotak(&mut dalam, w, h, (w.max(h) / 480).max(1));
    let rata = Rata::baru(px, &dalam, w, h, 0.985, 0.02, w.max(h) / 110);
    for i in 0..n {
        tutup[i * 4 + 3] = ((1.0 - a[i]) * 255.0 + 0.5) as u8;
        tambah[i * 4 + 3] = 255; kurang[i * 4 + 3] = 255;
        if a[i] < 0.01 || dalam[i] > 0.985 { continue; }
        let Some((f, b, besar)) = rata.di(i % w, i / w) else { continue };
        if besar < 60.0 { continue; } // benda dan latarnya sewarna, tidak ada yang perlu dibuang
        // Seberapa mirip latar titik ini, dan paling banyak sebanyak bagian latarnya
        let mut mirip = 0.0;
        for c in 0..3 { mirip += (f[c] - px[i * 4 + c] as f32) * (f[c] - b[c]); }
        let k = (mirip / besar).max(0.0).min(1.0 - dalam[i] * dalam[i]) * (besar / 500.0).min(1.0);
        for c in 0..3 { let v = (f[c] - b[c]) * k; if v > 0.0 { tambah[i * 4 + c] = (v + 0.5).min(255.0) as u8 } else { kurang[i * 4 + c] = (0.5 - v).min(255.0) as u8 } }
    }
}

// Foto besar waktu disimpan: garis potongnya dihitung lagi di ukuran penuh, dari petanya yang lebih kecil. px = sepotong foto, k = potongan penutupnya (pekatnya di angka keempat).
// Tiap titik di pinggir dilihat ada di mana di antara warna benda dan warna latar di dekatnya. o = penutup yang baru, dan sisa warna latar di px sekalian dibuang. s = berapa kali lebih besar dari petanya
#[unsafe(no_mangle)]
pub unsafe extern "C" fn tajam(px: *mut u8, k: *const u8, o: *mut u8, w: usize, h: usize, s: f32) {
    let n = w * h;
    let (px, k, o) = unsafe { (tulis(px, n * 4), baca(k, n * 4), tulis(o, n)) };
    let a: Vec<f32> = k.chunks_exact(4).map(|c| 1.0 - c[3] as f32 / 255.0).collect();
    for i in 0..n { o[i] = k[i * 4 + 3]; }
    if a.iter().all(|&v| v < 0.01) || a.iter().all(|&v| v > 0.99) { return; }
    let mut dalam = a.clone();
    kotak(&mut dalam, w, h, atas(3.0 * s));
    let rata = Rata::baru(px, &dalam, w, h, 0.985, 0.02, atas(8.0 * s));
    // Perkiraan tiap titik: berapa bagiannya yang benda
    let mut kira = a.clone();
    for i in 0..n {
        if a[i] < 0.01 || dalam[i] > 0.985 { continue; }
        let tegas = ((a[i] - 0.5) * s + 0.5).max(0.0).min(1.0);
        kira[i] = tegas;
        if let Some((f, b, besar)) = rata.di(i % w, i / w) && besar > 60.0 {
            let mut mirip = 0.0;
            for c in 0..3 { mirip += (f[c] - px[i * 4 + c] as f32) * (f[c] - b[c]); }
            let latar = (mirip / besar).max(0.0).min(1.0);
            kira[i] += (1.0 - latar - tegas) * naik(300.0, 2000.0, besar);
            let geser = latar.min(1.0 - dalam[i] * dalam[i]) * (besar / 500.0).min(1.0);
            for c in 0..3 { px[i * 4 + c] = (px[i * 4 + c] as f32 + (f[c] - b[c]) * geser + 0.5).max(0.0).min(255.0) as u8; }
        }
    }
    // Tepi yang keras (badan, baju) dipertegas, sesudah dirata-rata tipis supaya tekstur latarnya tidak jadi serpihan. Yang berhelai (rambut, bulu) petanya lebar setengah-setengah: dibiarkan halus
    let mut datar = kira.clone();
    kotak(&mut datar, w, h, 2);
    let mut helai: Vec<f32> = a.iter().map(|v| 4.0 * v * (1.0 - v)).collect();
    kotak(&mut helai, w, h, atas(4.0 * s));
    for i in 0..n {
        if a[i] < 0.01 || dalam[i] > 0.985 { continue; }
        let batas = |v: f32, k: f32| v.max(1.0 - (1.0 - a[i]) * k).min(a[i] * k);
        let (keras, halus, l) = (batas(naik(0.3, 0.7, datar[i]), 1.7), a[i] * 0.4 + batas(kira[i], 2.2) * 0.6, naik(0.3, 0.45, helai[i]));
        o[i] = ((1.0 - keras - (halus - keras) * l) * 255.0 + 0.5) as u8;
    }
}
