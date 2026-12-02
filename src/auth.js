import { GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from "firebase/auth";
import { auth, DOMINIO_PERMITIDO, iniciarFirebase } from "./firebase.js";

export function dominioValido(email) {
  return typeof email === "string" && email.toLowerCase().endsWith("@" + DOMINIO_PERMITIDO);
}

export async function entrarComGoogle() {
  await iniciarFirebase();
  const provider = new GoogleAuthProvider();
  // Sugere ao Google só contas do domínio. A validação real está no servidor e nas regras.
  provider.setCustomParameters({ hd: DOMINIO_PERMITIDO, prompt: "select_account" });
  const { user } = await signInWithPopup(auth, provider);
  if (!dominioValido(user.email) || !user.emailVerified) {
    await signOut(auth);
    throw new Error(`Use sua conta @${DOMINIO_PERMITIDO}.`);
  }
  return user;
}

export async function sair() { await iniciarFirebase(); return signOut(auth); }

export async function observarSessao(callback) {
  await iniciarFirebase();
  return onAuthStateChanged(auth, async (user) => {
    if (user && !dominioValido(user.email)) { await signOut(auth); return callback(null); }
    if (!user) return callback(null);
    const token = await user.getIdTokenResult();
    callback({ uid: user.uid, email: user.email, nome: (user.displayName || user.email.split("@")[0]), master: token.claims.master === true });
  });
}
