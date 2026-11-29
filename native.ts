/**
 * Intégration Capacitor (appli Android / iPhone) : SplashScreen, StatusBar, notifications reçues.
 * Sur le web (navigateur / PWA) et dans l'appli Windows (Tauri), cette fonction ne fait rien.
 */
import { Capacitor } from "@capacitor/core";
import { toast } from "../components/Toaster";

export async function setStatusBar(dark: boolean) {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const { StatusBar, Style } = await import("@capacitor/status-bar");
    await StatusBar.setStyle({ style: Style.Dark }); // texte clair sur fond orange / noir
    await StatusBar.setBackgroundColor({ color: dark ? "#1A1A1A" : "#EA580C" }); // Android uniquement
  } catch {
    /* iOS ou plugin absent */
  }
}

/** Écoute les notifications : toast si l'appli est ouverte, ouvre le suivi si on touche la notification. */
export async function listenPush() {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const { PushNotifications } = await import("@capacitor/push-notifications");
    PushNotifications.addListener("pushNotificationReceived", (n) => toast(`🔔 ${n.title || "Chez Tata"} — ${n.body || ""}`));
    PushNotifications.addListener("pushNotificationActionPerformed", (a) => {
      const numero = a.notification.data?.numero;
      window.location.hash = numero ? `#/suivi/${numero}` : "#/suivi";
    });
  } catch {
    /* push non configuré (google-services.json manquant) */
  }
}

export async function initNative() {
  if (!Capacitor.isNativePlatform()) return;
  await setStatusBar(document.documentElement.classList.contains("dark"));
  try {
    const { SplashScreen } = await import("@capacitor/splash-screen");
    await SplashScreen.hide({ fadeOutDuration: 300 });
  } catch {
    /* plugin absent */
  }
  await listenPush();
}
