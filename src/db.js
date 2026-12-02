import {
  collection, doc, addDoc, updateDoc, deleteDoc, onSnapshot, query, orderBy, serverTimestamp,
} from "firebase/firestore";
import { db } from "./firebase.js";

// Escuta uma coleção em tempo real e entrega a lista para a tela.
export function ouvir(nomeColecao, callback, ordem = "criadoEm") {
  const q = query(collection(db, nomeColecao), orderBy(ordem, "desc"));
  return onSnapshot(q, (snap) => callback(snap.docs.map((d) => ({ id: d.id, ...d.data() }))));
}

export function criar(nomeColecao, dados) {
  return addDoc(collection(db, nomeColecao), { ...dados, criadoEm: serverTimestamp() });
}

export function atualizar(nomeColecao, id, dados) {
  return updateDoc(doc(db, nomeColecao, id), dados);
}

export function remover(nomeColecao, id) {
  return deleteDoc(doc(db, nomeColecao, id));
}
