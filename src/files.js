const runtime = new URL("./runtime/", document.baseURI).href;
async function ocr(image) {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("eng", 1, {
    workerPath: runtime + "worker.min.js",
    corePath: runtime + "tesseract-core-lstm.wasm.js",
    langPath: runtime.slice(0, -1),
  });
  try {
    return (await worker.recognize(image)).data.text;
  } finally {
    await worker.terminate();
  }
}
export async function extract(file) {
  if (file.type.startsWith("image/"))
    return { type: "Image", body: await ocr(file) };
  if (file.type !== "application/pdf")
    return { type: "Note", body: await file.text() };
  const pdf = await import("pdfjs-dist");
  pdf.GlobalWorkerOptions.workerSrc = (
    await import("pdfjs-dist/build/pdf.worker.min.mjs?url")
  ).default;
  const task = pdf.getDocument({ data: await file.arrayBuffer() });
  const doc = await task.promise;
  const pages = [];
  try {
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      let text = (await page.getTextContent()).items
        .map((t) => t.str)
        .join(" ");
      if (!text.trim()) {
        const canvas = document.createElement("canvas"),
          viewport = page.getViewport({ scale: 1.6 });
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        await page.render({ canvas, viewport }).promise;
        text = await ocr(canvas);
      }
      pages.push(text);
    }
    return { type: "PDF", body: pages.join("\n\n") };
  } finally {
    await task.destroy();
  }
}
