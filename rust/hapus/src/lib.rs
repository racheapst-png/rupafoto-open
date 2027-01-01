#![allow(dead_code)]
// Pintu untuk browser: rgb w*h*3 (f32 0..1) diganti hasilnya di tempat, lubang dan orang w*h (u8). Kembaliannya nilai penilai
mod hapus; mod isi;
#[unsafe(no_mangle)] pub extern "C" fn ambil(n: usize) -> *mut u8 { Box::into_raw(vec![0u32; n.div_ceil(4)].into_boxed_slice()) as *mut u8 }
/// # Safety
/// rgb dari ambil(w*h*12), lubang dan orang dari ambil(w*h)
#[unsafe(no_mangle)] pub unsafe extern "C" fn kerjakan(rgb: *mut f32, lubang: *const u8, orang: *const u8, w: usize, h: usize) -> f32 { unsafe {
    let r = std::slice::from_raw_parts_mut(rgb, w * h * 3); let l: Vec<bool> = std::slice::from_raw_parts(lubang, w * h).iter().map(|&v| v > 0).collect(); let o: Vec<bool> = std::slice::from_raw_parts(orang, w * h).iter().map(|&v| v > 0).collect();
    let (hasil, nilai) = hapus::hapus(w, h, r, &l, &o); r.copy_from_slice(&hasil); nilai } }
