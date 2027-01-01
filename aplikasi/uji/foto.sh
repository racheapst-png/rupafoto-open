# Mac dan Linux: dipasang, dibuka, difoto. Dijalankan dari folder aplikasi/
set -e
tulis() { base64 < "$1" | tr -d '\n' | fold -w 3000 | sed 's/^/FOTO /'; echo; }
if [ "$(uname)" = Darwin ]; then
  # Yang minta persetujuan lisensi dijawab Y
  yes | PAGER=cat hdiutil attach -nobrowse -mountpoint /tmp/rupa hasil/*.dmg | tail -3 || true; ls /tmp/rupa; cp -R /tmp/rupa/Rupafoto.app /Applications/; codesign --verify --deep --strict /Applications/Rupafoto.app && echo '::notice::tanda tangannya utuh'
  lipo -archs /Applications/Rupafoto.app/Contents/MacOS/*; open /Applications/Rupafoto.app; sleep 40; pgrep -fl Rupafoto.app || { log show --last 2m --predicate 'process == "rupafoto" OR eventMessage CONTAINS "upafoto"' --style compact | tail -40; ls ~/Library/Logs/DiagnosticReports; exit 1; }
  screencapture -x layar.png; sips -s format jpeg -s formatOptions 45 -Z 1280 layar.png --out layar.jpg > /dev/null
else
  sudo apt-get update -q; sudo apt-get install -y -q ./hasil/*.deb xvfb imagemagick dbus-x11; ldd "$(command -v rupafoto)" | grep 'not found' && exit 1
  export DISPLAY=:9; Xvfb :9 -screen 0 1280x800x24 & sleep 2; dbus-run-session rupafoto & sleep 40; pgrep -x rupafoto; import -window root -quality 45 layar.jpg
  # AppImage dari Linux lain, tanpa pustaka yang dipasang
  pkill -x rupafoto; chmod +x hasil/*.AppImage; ./hasil/*.AppImage --appimage-extract-and-run > app.log 2>&1 & sleep 30; pgrep -f appimage_extracted | head -2 && echo '::notice::AppImage terbuka' || { cat app.log; exit 1; }
fi
echo "::notice::terbuka di $(uname), masih hidup sesudah 40 detik"; tulis layar.jpg
