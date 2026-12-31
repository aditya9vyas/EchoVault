import { initializeApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  connectAuthEmulator,
} from "firebase/auth";
import {
  getFirestore,
  collection,
  doc,
  onSnapshot,
  getDoc,
  writeBatch,
  Bytes,
  connectFirestoreEmulator,
  updateDoc,
} from "firebase/firestore";

const chunk = 700000;
export function connect(config, change, status, emulate = false) {
  const app = initializeApp(config);
  const auth = getAuth(app),
    db = getFirestore(app);
  if (emulate && import.meta.env.DEV) {
    connectAuthEmulator(auth, "http://127.0.0.1:9099", {
      disableWarnings: true,
    });
    connectFirestoreEmulator(db, "127.0.0.1", 8080);
  }
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  let unsubscribe, session;
  onAuthStateChanged(auth, (user) => {
    unsubscribe?.();
    session = null;
    if (!user) {
      change(null);
      return;
    }
    const root = collection(db, "users", user.uid, "memories");
    const account = { user, save, remove };
    session = account;
    const records = new Map();
    function ensure() {
      if (session !== account || auth.currentUser?.uid !== user.uid)
        throw Error("Account changed. Try again.");
      if (!navigator.onLine) throw Error("Reconnect to save cloud changes.");
    }
    async function save(x, starOnly = false) {
      ensure();
      const ref = doc(root, x.id);
      if (starOnly) return updateDoc(ref, { star: !!x.star });
      const file = x.file;
      if (file?.size > 12 * chunk)
        throw Error("Cloud files must be 8.4 MB or smaller.");
      if (new Blob([x.body, x.title, x.url || ""]).size > 900000)
        throw Error("Extracted text exceeds the 900 KB cloud limit.");
      const batch = writeBatch(db),
        parts = Math.ceil((file?.size || 0) / chunk);
      batch.set(ref, {
        title: x.title,
        body: x.body,
        type: x.type,
        url: x.url || "",
        time: x.time,
        star: !!x.star,
        parts,
        name: file?.name || "",
        mime: file?.type || "",
      });
      for (let i = 0; i < parts; i++) {
        const buffer = await file
          .slice(i * chunk, (i + 1) * chunk)
          .arrayBuffer();
        batch.set(doc(ref, "parts", String(i)), {
          data: Bytes.fromUint8Array(new Uint8Array(buffer)),
        });
      }
      ensure();
      await batch.commit();
    }
    async function remove(x) {
      ensure();
      const ref = doc(root, x.id),
        batch = writeBatch(db);
      for (let i = 0; i < x.parts; i++)
        batch.delete(doc(ref, "parts", String(i)));
      batch.delete(ref);
      await batch.commit();
    }
    change(account, []);
    status("Connecting…");
    let queue = Promise.resolve();
    unsubscribe = onSnapshot(
      root,
      { includeMetadataChanges: true },
      (snap) => {
        queue = queue
          .then(async () => {
            if (session !== account) return;
            for (const update of snap.docChanges()) {
              const { id, ref } = update.doc;
              if (update.type === "removed") {
                records.delete(id);
                continue;
              }
              const data = update.doc.data(),
                old = records.get(id);
              if (
                !/^[a-zA-Z0-9_-]{1,80}$/.test(id) ||
                !["Note", "PDF", "Image", "Website"].includes(data.type)
              )
                continue;
              const x = {
                id,
                time: data.time,
                title: data.title,
                body: data.body,
                type: data.type,
                star: !!data.star,
                parts: data.parts,
                url: "",
              };
              if (
                typeof data.url === "string" &&
                /^https?:\/\//i.test(data.url)
              ) {
                try {
                  x.url = new URL(data.url).href;
                } catch {}
              }
              if (old?.title === x.title && old.body === x.body)
                x.vector = old.vector;
              if (data.parts) {
                if (old?.file) x.file = old.file;
                else {
                  const pieces = await Promise.all(
                    Array.from({ length: data.parts }, async (_, i) =>
                      (await getDoc(doc(ref, "parts", String(i))))
                        .data()
                        .data.toUint8Array(),
                    ),
                  );
                  x.file = new File(pieces, String(data.name), {
                    type: data.mime,
                  });
                }
              }
              records.set(id, x);
            }
            if (session !== account) return;
            change(account, [...records.values()]);
            status(
              snap.metadata.hasPendingWrites
                ? "Saving…"
                : snap.metadata.fromCache
                  ? "Waiting for network"
                  : "Synced",
            );
          })
          .catch(() => {
            if (session === account)
              status("Sync interrupted. Reload to retry.", true);
          });
      },
      () => {
        if (session === account)
          status("Sync unavailable. Check account access.", true);
      },
    );
  });
  return {
    login: () => signInWithPopup(auth, provider),
    logout: () => signOut(auth),
  };
}
