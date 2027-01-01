# Dari rust/ ke web/. Butuh: rustup target add wasm32-unknown-unknown
set -e
cd "$(dirname "$0")"
for v in "mesin.cepat +simd128,+relaxed-simd --enable-simd --enable-relaxed-simd" "mesin +simd128 --enable-simd" "mesin.lama -simd128"; do
  set -- $v
  RUSTFLAGS="-C target-feature=$2 --remap-path-prefix=$HOME=." cargo build -q --release --target wasm32-unknown-unknown --target-dir target/$1
  # Diperas lagi, hitungannya tetap sama: 29 KB lebih kecil untuk ketiganya. mesin.lama tidak boleh kemasukan SIMD
  npx -y -p binaryen@134.0.0 wasm-opt -O3 $3 $4 --enable-bulk-memory --enable-sign-ext --enable-mutable-globals --enable-nontrapping-float-to-int target/$1/wasm32-unknown-unknown/release/mesin.wasm -o ../web/$1.wasm
done
# Penambal Percantik, perapi Hapus latar, dan penajam logo: mesin sendiri-sendiri, satu versi saja, masuk gudang bersama modelnya (build.sh)
for v in noda latar ubah logo pose; do
  (cd $v && RUSTFLAGS="--remap-path-prefix=$HOME=." cargo build -q --release --target wasm32-unknown-unknown --target-dir ../target/$v)
  cp target/$v/wasm32-unknown-unknown/release/$v.wasm ../$v/$v.wasm
done
mv ../pose/pose.wasm ../pose/pose2.wasm; mv ../ubah/ubah.wasm ../ubah/ubah2.wasm # angkanya naik tiap isinya berubah: browser menyimpan yang lama selamanya
# Penghapus benda (pintar/hapus.js), pakai SIMD. Angkanya naik tiap isinya berubah
(cd hapus && RUSTFLAGS="-C target-feature=+simd128 --remap-path-prefix=$HOME=." cargo build -q --release --target wasm32-unknown-unknown --target-dir ../target/hapus)
cp target/hapus/wasm32-unknown-unknown/release/hapus.wasm ../hapus/hapus1.wasm
