import { initializeApp } from "firebase/app";
import {
  connectAuthEmulator,
  getAuth,
  GoogleAuthProvider,
  signInWithCredential,
} from "firebase/auth";
import {
  connectFirestoreEmulator,
  getFirestore,
  doc,
  setDoc,
  getDocFromServer,
  deleteDoc,
  Bytes,
  terminate,
} from "firebase/firestore";
import assert from "node:assert/strict";
const sessions = [];
async function client(name) {
  const app = initializeApp(
    { apiKey: "demo", projectId: "demo-echovault" },
    name,
  );
  const auth = getAuth(app),
    db = getFirestore(app);
  sessions.push(db);
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
  if (name !== "guest")
    await signInWithCredential(
      auth,
      GoogleAuthProvider.credential(
        JSON.stringify({
          sub: name,
          email: name + "@example.org",
          email_verified: true,
        }),
      ),
    );
  return { db, uid: auth.currentUser?.uid };
}
try {
  const owner = await client("alice"),
    other = await client("bob"),
    guest = await client("guest");
  const path = "users/" + owner.uid + "/memories/check";
  for (const [key, value] of [
    [path, { type: "Note", time: 1, title: "test", body: "private", parts: 1 }],
    [path + "/parts/0", { data: Bytes.fromUint8Array(new Uint8Array([1])) }],
  ]) {
    const ref = doc(owner.db, key);
    await setDoc(ref, value);
    for (const { db } of [guest, other]) {
      const target = doc(db, key);
      for (const fn of [
        () => getDocFromServer(target),
        () => setDoc(target, value),
        () => deleteDoc(target),
      ])
        await assert.rejects(fn, { code: "permission-denied" });
    }
    assert((await getDocFromServer(ref)).exists());
    await deleteDoc(ref);
  }
  console.log(
    "Owner access and all 12 cross-account and anonymous denials passed",
  );
} finally {
  await Promise.all(sessions.map((db) => terminate(db)));
}
