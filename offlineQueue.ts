/**
 * Commandes hors-ligne : si la connexion tombe (3G instable…) au moment d'envoyer, la commande est gardée
 * sur le téléphone (avec la capture du paiement) et envoyée automatiquement dès que le réseau revient.
 * Le client a DÉJÀ payé en Mobile Money : seule la déclaration est mise en attente.
 * Toutes les règles de sécurité (code unique, montant exact, limite horaire) sont appliquées à l'envoi, côté serveur.
 */
import { useEffect, useState } from "react";
import { api } from "./api";
import { saveMyOrder } from "./myOrders";
import type { Commande, OrderInput } from "./types";
import { blobToDataUrl, compressImage } from "./validation";

type Input = Omit<OrderInput, "preuve_url">;
interface Queued {
  input: Input;
  proof: string; // data URL (JPEG compressé)
  total: number;
  at: number;
}
const KEY = "cheztata-order-queue";
const subs = new Set<() => void>();
const notify = () => subs.forEach((f) => f());

const read = (): Queued[] => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "[]");
  } catch {
    return [];
  }
};
const write = (q: Queued[]) => {
  localStorage.setItem(KEY, JSON.stringify(q));
  notify();
};

export const isNetworkError = (e: unknown) =>
  !navigator.onLine || /failed to fetch|networkerror|network request|load failed|timeout|timed out|abort/i.test((e as Error)?.message || "");

export function useQueueCount() {
  const [n, setN] = useState(read().length);
  useEffect(() => {
    const f = () => setN(read().length);
    subs.add(f);
    return () => void subs.delete(f);
  }, []);
  return n;
}

export async function queueOrder(input: Input, file: File, total: number) {
  const proof = await blobToDataUrl(await compressImage(file, 900, 0.7));
  try {
    write([...read().filter((q) => q.input.numero !== input.numero), { input, proof, total, at: Date.now() }]);
  } catch {
    throw new Error("Mémoire du téléphone pleine : libère de la place puis réessaie.");
  }
}

const dataUrlToFile = async (u: string) => {
  const b = await (await fetch(u)).blob();
  return new File([b], "preuve.jpg", { type: b.type || "image/jpeg" });
};

let flushing = false;
/** Envoie les commandes en attente. Retourne les commandes envoyées et les refus (pour les afficher au client). */
export async function flushQueue(): Promise<{ sent: Commande[]; refused: { numero: string; message: string }[] }> {
  const out = { sent: [] as Commande[], refused: [] as { numero: string; message: string }[] };
  if (flushing || !navigator.onLine) return out;
  flushing = true;
  try {
    for (const item of read()) {
      try {
        const proof = await api.uploadProof(await dataUrlToFile(item.proof));
        const cmd = await api.createOrder({ ...item.input, preuve_url: proof });
        saveMyOrder({ numero: cmd.numero, phone: item.input.client_numero, total: cmd.total, date: new Date().toISOString() });
        out.sent.push(cmd);
        write(read().filter((q) => q.input.numero !== item.input.numero));
      } catch (e) {
        if (isNetworkError(e)) break; // on réessaiera au prochain retour du réseau
        const msg = (e as Error).message;
        // Si la 1re tentative était bien arrivée (réponse perdue), la commande existe déjà : pas une erreur.
        if (/déjà été utilisé/i.test(msg)) {
          const exist = await api.trackOrder(item.input.numero, item.input.client_numero).catch(() => null);
          if (exist) {
            saveMyOrder({ numero: exist.numero, phone: item.input.client_numero, total: exist.total, date: new Date().toISOString() });
            out.sent.push(exist);
            write(read().filter((q) => q.input.numero !== item.input.numero));
            continue;
          }
        }
        out.refused.push({ numero: item.input.numero, message: msg });
        write(read().filter((q) => q.input.numero !== item.input.numero));
      }
    }
  } finally {
    flushing = false;
  }
  return out;
}
