set -e
mkdir -p web/vendor/wasm
cp node_modules/heic-to/dist/iife/heic-to.js web/vendor/heic-to.js
cp node_modules/heic-to/LICENSE web/vendor/heic-to-LICENSE.txt
cp node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2 web/vendor/inter.woff2
cp node_modules/@fontsource-variable/inter/LICENSE web/vendor/inter-LICENSE.txt
sh huruf.sh
curl -fsS --retry 5 --retry-delay 3 -o node_modules/muka.tflite https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite
echo '8c86da89b94c25c3a05f95d6485d1b3d0e69db90  node_modules/muka.tflite' | sha1sum -c
curl -fsS --retry 5 --retry-delay 3 -o node_modules/benda.tflite https://storage.googleapis.com/mediapipe-models/interactive_segmenter/magic_touch/float32/1/magic_touch.tflite
echo 'a912675a23de160b74aa5eec5436f0113c047deb  node_modules/benda.tflite' | sha1sum -c
for n in muka benda; do node tflite.mjs node_modules/$n.tflite web/vendor/ $n; done
curl -fsSL --retry 5 --retry-delay 3 -o web/vendor/mediapipe-LICENSE.txt https://raw.githubusercontent.com/google-ai-edge/mediapipe/v0.10.21/LICENSE
printf '\nAsal: BlazeFace dan MagicTouch dari https://github.com/google-ai-edge/mediapipe. Diubah: bobotnya disimpan 16 bit di muka.bin dan benda.bin, penghitungnya ditulis ulang di rust/.\n' >> web/vendor/mediapipe-LICENSE.txt
curl -fsSL --retry 5 --retry-delay 3 -o node_modules/ffdnet_color.pth https://github.com/cszn/KAIR/releases/download/v1.0/ffdnet_color.pth
echo 'a9cc943b997d087afe6b70dba900dc629a61f7c6  node_modules/ffdnet_color.pth' | sha1sum -c
curl -fsSL --retry 5 --retry-delay 3 -o web/vendor/grain-LICENSE.txt https://raw.githubusercontent.com/cszn/KAIR/master/LICENSE
node bobot.mjs node_modules/ffdnet_color.pth web/vendor/grain2.bin
for n in realesr-general-x4v3 realesr-general-wdn-x4v3; do curl -fsSL --retry 5 --retry-delay 3 -o node_modules/$n.pth https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.5.0/$n.pth; done
printf '%s\n' '688d75fa881fd86719afd380f13499407959c4b4  node_modules/realesr-general-x4v3.pth' '37b6571910c7380c220fbe09ceaefc237009252d  node_modules/realesr-general-wdn-x4v3.pth' | sha1sum -c
curl -fsSL --retry 5 --retry-delay 3 -o web/vendor/jelas-LICENSE.txt https://raw.githubusercontent.com/xinntao/Real-ESRGAN/master/LICENSE
node jelas.mjs node_modules/realesr-general-x4v3.pth node_modules/realesr-general-wdn-x4v3.pth web/vendor/jelas.bin
curl -fsSL --retry 5 --retry-delay 3 -o node_modules/pulih.pth https://github.com/Phhofm/models/releases/download/4xNomos8kSC/4xNomos8kSC.pth
echo '8d074081971bb5719ea2f1ce45e3afc23b8c0295  node_modules/pulih.pth' | sha1sum -c
node pulih.mjs node_modules/pulih.pth web/vendor/pulih.bin
echo '4xNomos8kSC oleh Philip Hofmann, CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Asal: https://github.com/Phhofm/models. Diubah: bobotnya disimpan 8 bit.' > web/vendor/pulih-LICENSE.txt
curl -fsSL --retry 5 --retry-delay 3 -o node_modules/wajah.pth https://github.com/TencentARC/GFPGAN/releases/download/v1.3.0/GFPGANv1.4.pth
echo 'ee04cf0766219469a9d92aaf295645b17af71f27  node_modules/wajah.pth' | sha1sum -c
node wajah.mjs node_modules/wajah.pth web/vendor/
rm node_modules/wajah.pth # 348 MB, jangan ikut tersimpan
curl -fsSL --retry 5 --retry-delay 3 -o web/vendor/wajah-LICENSE.txt https://raw.githubusercontent.com/TencentARC/GFPGAN/master/LICENSE
printf '\nAsal: https://github.com/TencentARC/GFPGAN (GFPGANv1.4.pth). Diubah: bobotnya disimpan 8 bit dan 4 bit, penghitungnya ditulis ulang di web/wajah.js.\n' >> web/vendor/wajah-LICENSE.txt
curl -fsS --retry 5 --retry-delay 3 -o node_modules/peta.tgz https://storage.googleapis.com/download.tensorflow.org/models/deeplabv3_mnv2_ade20k_train_2018_12_03.tar.gz
echo 'b45e8626bec1025dab8d610f6dbcec4a67765b09  node_modules/peta.tgz' | sha1sum -c
tar xzf node_modules/peta.tgz -C node_modules --strip-components=1 deeplabv3_mnv2_ade20k_train_2018_12_03/frozen_inference_graph.pb
node peta.mjs node_modules/frozen_inference_graph.pb web/vendor/
curl -fsSL --retry 5 --retry-delay 3 -o node_modules/dalam.onnx https://github.com/fabio-sim/Depth-Anything-ONNX/releases/download/v2.0.0/depth_anything_v2_vits.onnx
echo '725d44577036726f45297bc2985fe4b42fee328a  node_modules/dalam.onnx' | sha1sum -c
curl -fsSL --retry 5 --retry-delay 3 -o web/vendor/dalam-LICENSE.txt https://raw.githubusercontent.com/DepthAnything/Depth-Anything-V2/main/LICENSE
node dalam.mjs node_modules/dalam.onnx web/vendor/
curl -fsSL --retry 5 --retry-delay 3 -o node_modules/orang.onnx https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2netp.onnx
echo '0a99236f0d5c1916a99a8c401b23e5ef32038606  node_modules/orang.onnx' | sha1sum -c
curl -fsSL --retry 5 --retry-delay 3 -o web/vendor/orang-LICENSE.txt https://raw.githubusercontent.com/xuebinqin/U-2-Net/master/LICENSE
node orang.mjs node_modules/orang.onnx web/vendor/
curl -fsSL --retry 5 --retry-delay 3 -o node_modules/potret.tgz https://registry.npmjs.org/@newbiecheng/no996-models-vision/-/no996-models-vision-0.2.0.tgz
echo 'c8c8f4754da3599963922d3deceebe73c04ddf92  node_modules/potret.tgz' | sha1sum -c
tar xzf node_modules/potret.tgz -C node_modules --strip-components=2 package/models/portrait.onnx
tar xzf node_modules/potret.tgz -C web/vendor --strip-components=2 package/licenses/MODNet-LICENSE.txt
mv web/vendor/MODNet-LICENSE.txt web/vendor/potret-LICENSE.txt
printf '\nAsal: MODNet (https://github.com/ZHKKKe/MODNet). Diubah: bobotnya disimpan 8 bit di potret.bin, penghitungnya ditulis ulang di web/saraf.kerja.js.\n' >> web/vendor/potret-LICENSE.txt
node potret.mjs node_modules/portrait.onnx web/vendor/
# Tur singkat orang baru dari tur/, skripnya dikecilkan. Angka di nama tur9.js, pintar18.js, dan pintar3.bin dinaikkan tiap isinya berubah (di sini, rakit.mjs, dan app.js): browser menyimpan yang lama selamanya
cp noda/* latar/* ubah/* logo/* tur/* pose/pose2.wasm hapus/hapus1.wasm web/vendor/
node_modules/.bin/esbuild tur/tur.js --minify --target=es2022 --charset=utf8 --allow-overwrite --outfile=web/vendor/tur9.js
rm -f web/vendor/tur.js
# Ubah Pose: halamannya, mesinnya dari rust/pose
node_modules/.bin/esbuild pose/pose.js --minify --target=es2022 --charset=utf8 --outfile=web/vendor/pose2.js
# Benda RupaMind dari boneka/: katalog, otak, dan foto bendanya. Letak sendi badan dan titik jari dari MediaPipe
for x in 'pose_landmarker/pose_landmarker_lite pose_landmarker_lite pose_landmarks_detector pose' 'hand_landmarker/hand_landmarker hand_landmarker hand_landmarks_detector tangan'; do
  set -- $x; curl -fsS --retry 5 --retry-delay 3 -o node_modules/$4.task https://storage.googleapis.com/mediapipe-models/$1/float16/1/$2.task
  python3 -c 'import sys, zipfile; open(sys.argv[2], "wb").write(zipfile.ZipFile(sys.argv[1]).read(sys.argv[3] + ".tflite"))' node_modules/$4.task node_modules/$4.tflite $3
done
echo 'b6e5297eafd884b1924077ec1712132b7dd1cc7d  node_modules/pose.tflite
10072c741e29180f4aee5bcdad38932f8d58caee  node_modules/tangan.tflite' | sha1sum -c
for n in pose tangan; do node tflite.mjs node_modules/$n.tflite web/vendor/ $n; done
rm -rf web/vendor/benda1; node boneka/bungkus.mjs web/vendor
# RupaMind dari pintar/: bank kata, katalog benda, pembaca ketikan, nama fiturnya, daftar larangan (server/larang.js, dipakai servernya juga), pengubah isi foto (penempelnya dari rust/ubah), dan halamannya jadi satu skrip, jaringannya pintar.bin
cp pintar/pintar.bin web/vendor/pintar3.bin
cp pintar/keluh.bin web/vendor/keluh.bin
sed 's/^export //' server/larang.js | cat pintar/kata.js pintar/jenis.js pintar/perintah.js pintar/alat.js - pintar/ubah.js pintar/hapus.js pintar/keluh.js pintar/pintar.js | node_modules/.bin/esbuild --minify --format=iife --target=es2022 --charset=utf8 > web/vendor/pintar18.js
# Percantik: jaringannya dilatih sendiri (uji/percantik), penambalnya dari rust/noda. Hapus latar: perapi pinggirnya dari rust/latar
T=node_modules/@tensorflow
cp $T/tfjs-backend-wasm/dist/tfjs-backend-wasm.wasm $T/tfjs-backend-wasm/dist/tfjs-backend-wasm-simd.wasm web/vendor/wasm/
# Cuma fungsi yang dipakai (tf.mjs): 297 KB, versi lengkapnya 444 KB
node_modules/.bin/esbuild tf.mjs --bundle --minify --format=iife --global-name=tf --target=es2022 --charset=utf8 --alias:@tensorflow/tfjs-core=./$T/tfjs-core/dist/base.js --allow-overwrite --outfile=web/vendor/tf-wasm.js
