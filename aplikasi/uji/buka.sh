# Dipasang diam-diam, dibuka, lalu dipakai (buka.mjs). Dijalankan dari folder aplikasi/
./hasil/Rupafoto_*-setup.exe //S; A="$LOCALAPPDATA/Rupafoto/rupafoto.exe"; for i in $(seq 60); do [ -f "$A" ] && break; sleep 1; done; sleep 3; ls -l "$LOCALAPPDATA/Rupafoto"
# Mesin perakitnya jalan sebagai admin, dan di situ WebView2 mengabaikan variabelnya. Pintu uji ini cuma dibuka lewat registry mesin perakitnya, tidak ada di aplikasinya
for h in HKLM HKCU; do reg add "$h\\Software\\Policies\\Microsoft\\Edge\\WebView2\\AdditionalBrowserArguments" //v rupafoto.exe //t REG_SZ //d "--remote-debugging-port=9222" //f; done
node uji/buka.mjs "$(cygpath -w "$A")" ../tur/pendaki.webp
# Cara tombol Update memasang: selagi aplikasinya jalan, pemasangnya dipanggil dengan perintah yang sama dengan di src/baru.rs
"$A" & sleep 8; L=$(powershell -NoProfile -c "(Get-Process rupafoto).Id")
./hasil/Rupafoto_*-setup.exe //P //R //UPDATE; sleep 20; B=$(powershell -NoProfile -c "(Get-Process rupafoto).Id")
if [ -n "$B" ] && [ "$B" != "$L" ]; then echo "::notice::update: dipasang di atas yang jalan, lalu terbuka lagi"; else echo "::error::sesudah update aplikasinya tidak terbuka lagi ($L $B)"; exit 1; fi
powershell -NoProfile -c "Stop-Process -Name rupafoto"
