//! Empat angka sekaligus. Perangkat baru memakai SIMD, yang lama menghitungnya satu-satu. Rumus di atasnya cukup ditulis sekali.
use core::ops::{Add, Div, Mul, Sub};

#[cfg(target_feature = "simd128")]
mod isi {
    use core::arch::wasm32::*;
    #[derive(Clone, Copy)]
    pub struct V(v128);
    impl V {
        #[inline(always)]
        pub fn all(x: f32) -> V { V(f32x4_splat(x)) }
        #[inline(always)]
        pub fn new(x: [f32; 4]) -> V { V(f32x4(x[0], x[1], x[2], x[3])) }
        #[inline(always)]
        pub unsafe fn load(p: *const f32) -> V { unsafe { V(v128_load(p as *const v128)) } }
        #[inline(always)]
        pub unsafe fn spread(p: *const f32) -> V { unsafe { V(v128_load32_splat(p as *const u32)) } }
        #[inline(always)]
        pub unsafe fn save(self, p: *mut f32) { unsafe { v128_store(p as *mut v128, self.0) } }
        #[inline(always)]
        pub fn add(self, o: V) -> V { V(f32x4_add(self.0, o.0)) }
        #[inline(always)]
        pub fn sub(self, o: V) -> V { V(f32x4_sub(self.0, o.0)) }
        #[inline(always)]
        pub fn mul(self, o: V) -> V { V(f32x4_mul(self.0, o.0)) }
        #[inline(always)]
        pub fn div(self, o: V) -> V { V(f32x4_div(self.0, o.0)) }
        /// self + a * b, sekali jalan di prosesor yang bisa
        #[inline(always)]
        #[cfg(target_feature = "relaxed-simd")]
        pub fn fma(self, a: V, b: V) -> V { V(f32x4_relaxed_madd(a.0, b.0, self.0)) }
        #[inline(always)]
        #[cfg(not(target_feature = "relaxed-simd"))]
        pub fn fma(self, a: V, b: V) -> V { V(f32x4_add(self.0, f32x4_mul(a.0, b.0))) }
        #[inline(always)]
        pub fn max(self, o: V) -> V { V(f32x4_pmax(self.0, o.0)) }
        #[inline(always)]
        pub fn min(self, o: V) -> V { V(f32x4_pmin(self.0, o.0)) }
        /// Tebakan awal akar pangkat tiga: pangkat duanya dibagi tiga langsung di bit angkanya
        #[inline(always)]
        pub fn third(self) -> V { V(i32x4_add(i32x4_trunc_sat_f32x4(f32x4_mul(f32x4_convert_i32x4(self.0), f32x4_splat(1. / 3.))), i32x4_splat(0x2a51_37a0))) }
    }
}
#[cfg(not(target_feature = "simd128"))]
mod isi {
    #[derive(Clone, Copy)]
    pub struct V([f32; 4]);
    impl V {
        #[inline(always)]
        fn each(self, o: V, f: impl Fn(f32, f32) -> f32) -> V { V([f(self.0[0], o.0[0]), f(self.0[1], o.0[1]), f(self.0[2], o.0[2]), f(self.0[3], o.0[3])]) }
        #[inline(always)]
        pub fn all(x: f32) -> V { V([x; 4]) }
        #[inline(always)]
        pub fn new(x: [f32; 4]) -> V { V(x) }
        #[inline(always)]
        pub unsafe fn load(p: *const f32) -> V { unsafe { V((p as *const [f32; 4]).read_unaligned()) } }
        #[inline(always)]
        pub unsafe fn spread(p: *const f32) -> V { unsafe { V([*p; 4]) } }
        #[inline(always)]
        pub unsafe fn save(self, p: *mut f32) { unsafe { (p as *mut [f32; 4]).write_unaligned(self.0) } }
        #[inline(always)]
        pub fn add(self, o: V) -> V { self.each(o, |a, b| a + b) }
        #[inline(always)]
        pub fn sub(self, o: V) -> V { self.each(o, |a, b| a - b) }
        #[inline(always)]
        pub fn mul(self, o: V) -> V { self.each(o, |a, b| a * b) }
        #[inline(always)]
        pub fn div(self, o: V) -> V { self.each(o, |a, b| a / b) }
        #[inline(always)]
        pub fn fma(self, a: V, b: V) -> V { self.add(a.mul(b)) }
        #[inline(always)]
        pub fn max(self, o: V) -> V { self.each(o, |a, b| if a < b { b } else { a }) }
        #[inline(always)]
        pub fn min(self, o: V) -> V { self.each(o, |a, b| if b < a { b } else { a }) }
        #[inline(always)]
        pub fn third(self) -> V { V(self.0.map(|x| f32::from_bits(((x.to_bits() as i32 as f32 * (1. / 3.)) as i32 + 0x2a51_37a0) as u32))) }
    }
}
pub use isi::V;
macro_rules! op { ($($t:ident $f:ident),*) => { $(impl $t for V { type Output = V; #[inline(always)] fn $f(self, o: V) -> V { V::$f(self, o) } })* } }
op!(Add add, Sub sub, Mul mul, Div div);
