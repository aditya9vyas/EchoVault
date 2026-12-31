const database = new Promise((resolve, reject) => {
  const request = indexedDB.open("echovault-v1", 1);
  request.onupgradeneeded = () =>
    request.result.createObjectStore("items", { keyPath: "id" });
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});
export async function transaction(action) {
  const db = await database;
  return new Promise((resolve, reject) => {
    const tx = db.transaction("items", "readwrite");
    const result = action(tx.objectStore("items"));
    tx.oncomplete = () => resolve(result?.result);
    tx.onabort = () => reject(tx.error);
  });
}
let worker;
export function embed(text) {
  worker ??= new Worker(new URL("./embed.js", import.meta.url), {
    type: "module",
  });
  const id = crypto.randomUUID();
  return new Promise((resolve, reject) => {
    function receive({ data }) {
      if (data.id !== id) return;
      worker.removeEventListener("message", receive);
      data.error ? reject(Error(data.error)) : resolve(data.vector);
    }
    worker.addEventListener("message", receive);
    worker.onerror = (e) => reject(Error(e.message));
    worker.postMessage({ id, text });
  });
}
