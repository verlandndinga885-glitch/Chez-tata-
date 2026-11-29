/**
 * Notifications : push (appli Android/iPhone via Firebase, navigateur via Web Push) + WhatsApp.
 * Le client active après sa commande ; le serveur (Edge Function notify-status) envoie quand le statut
 * passe à « En préparation », « En livraison », « Livrée » ou si le paiement est rejeté.
 */
import { Capacitor } from "@capacitor/core";
import { api } from "./api";

const VAPID = (import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined) || "";

export const pushSupported = () =>
  Capacitor.isNativePlatform() || ("serviceWorker" in navigator && "PushManager" in window && "Notification" in window && !!VAPID);

async function nativeToken(): Promise<string> {
  const { PushNotifications } = await import("@capacitor/push-notifications");
  let perm = await PushNotifications.checkPermissions();
  if (perm.receive.startsWith("prompt")) perm = await PushNotifications.requestPermissions();
  if (perm.receive !== "granted") throw new Error("denied");

  let timer: ReturnType<typeof setTimeout> | undefined;
  const token = new Promise<string>((resolve, reject) => {
    timer = setTimeout(() => reject(new Error("timeout")), 12_000);
    PushNotifications.addListener("registration", (t) => resolve(t.value));
    PushNotifications.addListener("registrationError", (e) => reject(new Error(e.error)));
  });
  await PushNotifications.register();
  try {
    return await token;
  } finally {
    clearTimeout(timer);
    PushNotifications.removeAllListeners().then(() => import("./native").then((m) => m.listenPush()));
  }
}

const urlB64 = (s: string) => {
  const pad = "=".repeat((4 - (s.length % 4)) % 4);
  return Uint8Array.from(atob((s + pad).replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
};

async function webSubscription(): Promise<string> {
  if ((await Notification.requestPermission()) !== "granted") throw new Error("denied");
  const reg = await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64(VAPID) }));
  return JSON.stringify(sub);
}

export type NotifResult = "ok" | "denied" | "error";

/** Enregistre les préférences de notification de CETTE commande (push + WhatsApp). */
export async function enableNotifications(numero: string, phone: string, whatsapp: boolean): Promise<NotifResult> {
  let token = "";
  let denied = false;
  const native = Capacitor.isNativePlatform();
  if (pushSupported()) {
    try {
      token = await (native ? nativeToken() : webSubscription());
    } catch (e) {
      denied = (e as Error).message === "denied";
    }
  }
  try {
    await api.registerNotifs({ numero, phone, whatsapp, plateforme: native ? (Capacitor.getPlatform() as "android" | "ios") : "web", token });
  } catch {
    return "error";
  }
  return token || whatsapp ? "ok" : denied ? "denied" : "error";
}
