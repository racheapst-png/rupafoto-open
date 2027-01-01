//! Mesin hitung Rupafoto. Dikompilasi jadi tiga berkas: web/mesin.cepat.wasm (kali-tambah sekaligus), web/mesin.wasm (SIMD biasa, dipakai iPhone),
//! dan web/mesin.lama.wasm (perangkat tanpa SIMD), lihat bangun.sh.
//! Yang memanggil: web/mesin.js. Semua alamat dan ukurannya dari sana, isinya angka saja.
#![allow(clippy::missing_safety_doc, clippy::too_many_arguments, clippy::needless_range_loop)]
mod piksel;
mod saraf;
mod v4;

/// Tempat untuk n byte, rata 16
#[unsafe(no_mangle)]
pub extern "C" fn ambil(n: usize) -> *mut u8 { unsafe { std::alloc::alloc(std::alloc::Layout::from_size_align_unchecked(n.max(16), 16)) } }
/// Dikembalikan begitu selesai dipakai
#[unsafe(no_mangle)]
pub unsafe extern "C" fn lepas(p: *mut u8, n: usize) { unsafe { std::alloc::dealloc(p, std::alloc::Layout::from_size_align_unchecked(n.max(16), 16)) } }
