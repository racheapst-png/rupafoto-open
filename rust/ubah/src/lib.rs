// Pembungkus inti.rs untuk browser. Dipanggil pintar/ubah.js dari jalur belakang, supaya halamannya tidak ikut berhenti.
// Tanpa pustaka bawaan Rust, supaya berkasnya tetap kecil.
#![no_std]
extern crate alloc;
use core::{alloc::{GlobalAlloc, Layout}, arch::wasm32::{memory_grow, memory_size, unreachable}, cell::UnsafeCell, slice::{from_raw_parts as baca, from_raw_parts_mut as tulis}};
mod inti;

#[panic_handler]
fn gagal(_: &core::panic::PanicInfo) -> ! { unreachable() }

// Memorinya diambil berurutan. Yang dilepas terakhir langsung dipakai lagi, sisanya hilang bersama mesinnya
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

// a = foto aslinya, b = buatan AI-nya, dua-duanya RGBA w x h. Sesudahnya b jadi tempelannya: yang tidak berubah tembus pandang
#[unsafe(no_mangle)]
pub unsafe extern "C" fn ubah(w: usize, h: usize, a: *const u8, b: *mut u8, peka: f32) -> u32 { unsafe { inti::ubah(w, h, baca(a, w * h * 4), tulis(b, w * h * 4), peka) } }
