#!/bin/bash
set -eu
mkdir -p public/runtime/onnx
cp node_modules/tesseract.js/dist/worker.min.js node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.asyncify.{mjs,wasm} public/runtime/
for file in config.json tokenizer.json tokenizer_config.json onnx/model_quantized.onnx; do
  dest="public/runtime/$file"
  if [ ! -s "$dest" ]; then
    curl -fsSL --retry 3 "https://huggingface.co/Xenova/all-MiniLM-L6-v2/resolve/main/$file" -o "$dest.tmp"
    mv "$dest.tmp" "$dest"
  fi
done
(cd extension && zip -q ../public/echovault.zip *.js *.json *.html)
