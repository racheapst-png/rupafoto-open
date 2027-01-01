# Huruf untuk halaman Text, disalin apa adanya dari paketnya (semuanya OFL atau Apache 2.0). Namanya mengikuti HURUF di web/teks.js.
# contoh.webp = nama tiap hurufnya jadi satu gambar kecil, dibuat uji/huruf.js
set -e
mkdir -p web/vendor/huruf
salin() { cp "node_modules/$1/files/$2.woff2" "web/vendor/huruf/$3.woff2"; }
for n in 4:400-normal 7:700-normal 4i:400-italic 7i:700-italic; do salin @fontsource/poppins "poppins-latin-${n#*:}" "poppins-${n%%:*}"; done
for n in playfair:playfair-display cormorant:cormorant-garamond; do
  salin "@fontsource-variable/${n#*:}" "${n#*:}-latin-wght-normal" "${n%%:*}"
  salin "@fontsource-variable/${n#*:}" "${n#*:}-latin-wght-italic" "${n%%:*}-i"
done
salin @fontsource-variable/caveat caveat-latin-wght-normal caveat
for n in abril:abril-fatface bebas:bebas-neue anton:anton pacifico:pacifico vibes:great-vibes spidol:permanent-marker ketik:special-elite piksel:press-start-2p; do salin "@fontsource/${n#*:}" "${n#*:}-latin-400-normal" "${n%%:*}"; done
[ ! -f huruf/contoh.webp ] || cp huruf/contoh.webp web/vendor/huruf/contoh.webp
for p in @fontsource/poppins @fontsource-variable/playfair-display @fontsource-variable/cormorant-garamond @fontsource-variable/caveat @fontsource/abril-fatface @fontsource/bebas-neue @fontsource/anton @fontsource/pacifico @fontsource/great-vibes @fontsource/permanent-marker @fontsource/special-elite @fontsource/press-start-2p; do
  printf '\n===== %s =====\n' "$p"; cat "node_modules/$p/LICENSE"
done > web/vendor/huruf/LICENSE.txt
