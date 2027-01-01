// Mesin hitung Perjelas (foto kecil) dan Pertajam wajah: cuma fungsi TensorFlow.js yang dipakai pulih.js dan wajah.js. Yang baru dipakai ditambah di sini.
// Penyetelan browsernya (base_side_effects) harus dipanggil sendiri, kalau tidak mesinnya mati
import './node_modules/@tensorflow/tfjs-core/dist/base_side_effects.js';
export { add, avgPool, backend, clone, concat, conv2d, dispose, engine, env, image, leakyRelu, mul, ready, setBackend, slice, split, sub, tensor1d, tensor4d, tidy } from '@tensorflow/tfjs-core';
export * as wasm from '@tensorflow/tfjs-backend-wasm';
