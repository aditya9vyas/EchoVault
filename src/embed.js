import { pipeline, env } from "@huggingface/transformers";
env.allowLocalModels = true;
env.allowRemoteModels = false;
env.localModelPath = new URL("../", self.location.href).pathname;
if (import.meta.env.PROD)
  env.backends.onnx.wasm.wasmPaths = env.localModelPath + "runtime/";
env.backends.onnx.wasm.numThreads = 1;
let model;
onmessage = async ({ data: { id, text } }) => {
  try {
    model ??= pipeline("feature-extraction", "runtime", {
      dtype: "q8",
      device: "wasm",
    });
    const output = await (
      await model
    )(text.slice(0, 1500), { pooling: "mean", normalize: true });
    postMessage({ id, vector: Array.from(output.data) });
  } catch (e) {
    postMessage({ id, error: e.message });
  }
};
