/**
 * Verrou de l'appli : Face ID / empreinte (natif Capacitor, sinon WebAuthn) ou code PIN à 4 chiffres.
 *
 * ⚠️ C'est un verrou LOCAL (comme celui d'une appli bancaire) : il protège l'accès à l'écran sur CET appareil.
 * Il ne remplace JAMAIS le mot de passe admin, toujours redemandé pour valider un paiement.
 */
import { Capacitor } from "@capacitor/core";

export type LockScope = "client" | "admin";

interface LockCfg {
  mode: "bio" | "pin";
  cred?: string; // WebAuthn : identifiant du credential (base64url)
  salt?: string;
  hash?: string; // PBKDF2 du PIN (jamais le PIN en clair)
  fails: number;
  until: number; // bloqué jusqu'à (timestamp ms)
}

const KEY = (s: LockScope) => `cheztata-lock-${s}`;
const SKIP = (s: LockScope) => `cheztata-lock-skip-${s}`;
const MAX_FAILS = 5;
const BLOCK_MS = 30 * 60_000;

const unlocked = new Set<LockScope>(); // en mémoire : se réinitialise à chaque ouverture de l'appli

const read = (s: LockScope): LockCfg | null => {
  try {
    return JSON.parse(localStorage.getItem(KEY(s)) || "null");
  } catch {
    return null;
  }
};
const write = (s: LockScope, c: LockCfg) => localStorage.setItem(KEY(s), JSON.stringify(c));

export const isUnlocked = (s: LockScope) => unlocked.has(s);
export const markUnlocked = (s: LockScope) => void unlocked.add(s);
export const relock = (s: LockScope) => void unlocked.delete(s);

export function lockInfo(s: LockScope) {
  const c = read(s);
  const blockedMin = c && c.until > Date.now() ? Math.ceil((c.until - Date.now()) / 60000) : 0;
  return { enabled: !!c, mode: c?.mode, blockedMin };
}

export function disableLock(s: LockScope) {
  localStorage.removeItem(KEY(s));
  unlocked.delete(s);
}

/** Propose l'activation seulement si pas déjà active et pas refusée dans les 7 derniers jours */
export function shouldPromptSetup(s: LockScope): boolean {
  if (read(s)) return false;
  const t = Number(localStorage.getItem(SKIP(s)) || 0);
  return Date.now() - t > 7 * 86400_000;
}
export const snoozeSetup = (s: LockScope) => localStorage.setItem(SKIP(s), String(Date.now()));

/* ---------- Utilitaires binaires ---------- */
const rand = (n: number) => crypto.getRandomValues(new Uint8Array(n));
const toHex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
const fromHex = (h: string) => Uint8Array.from(h.match(/.{2}/g) || [], (x) => parseInt(x, 16));
const b64u = (buf: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

async function pbkdf2(pin: string, salt: Uint8Array<ArrayBuffer>): Promise<string> {
  if (!crypto?.subtle) throw new Error("Code PIN indisponible sur ce navigateur (HTTPS requis).");
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 150_000 }, key, 256);
  return toHex(new Uint8Array(bits));
}

/* ---------- Biométrie disponible ? ---------- */
export interface Biometry {
  available: boolean;
  label: string; // "Face ID", "Empreinte digitale", "Windows Hello"…
}

export async function biometry(): Promise<Biometry> {
  const none = { available: false, label: "Face ID / Empreinte" };
  if (Capacitor.isNativePlatform()) {
    try {
      const { NativeBiometric } = await import("@capgo/capacitor-native-biometric");
      const r = await NativeBiometric.isAvailable();
      if (!r.isAvailable) return none;
      const t = r.biometryType as unknown as number; // 1 Touch ID · 2 Face ID · 3 empreinte · 4 visage Android
      const label = t === 2 ? "Face ID" : t === 1 ? "Touch ID" : t === 3 ? "Empreinte digitale" : t === 4 ? "Reconnaissance faciale" : "Face ID / Empreinte";
      return { available: true, label };
    } catch {
      return none;
    }
  }
  try {
    if (window.isSecureContext && window.PublicKeyCredential && (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())) {
      const ua = navigator.userAgent;
      const label = /iphone|ipad/i.test(ua) ? "Face ID / Touch ID" : /android/i.test(ua) ? "Empreinte digitale" : /windows/i.test(ua) ? "Windows Hello" : "Biométrie de l'appareil";
      return { available: true, label };
    }
  } catch {
    /* non supporté */
  }
  return none;
}

async function verifyBio(cfg: LockCfg | null, reason: string): Promise<boolean> {
  if (Capacitor.isNativePlatform()) {
    try {
      const { NativeBiometric } = await import("@capgo/capacitor-native-biometric");
      await NativeBiometric.verifyIdentity({ reason, title: "Chez Tata", subtitle: reason, description: "Confirme que c'est bien toi" });
      return true;
    } catch {
      return false;
    }
  }
  try {
    const cred = await navigator.credentials.get({
      publicKey: {
        challenge: rand(32),
        allowCredentials: cfg?.cred ? [{ id: unb64u(cfg.cred), type: "public-key", transports: ["internal"] }] : [],
        userVerification: "required",
        timeout: 60_000,
      },
    });
    return !!cred;
  } catch {
    return false;
  }
}

/* ---------- Activation ---------- */
export async function enableBio(s: LockScope): Promise<{ ok: boolean; error?: string }> {
  const info = await biometry();
  if (!info.available) return { ok: false, error: "Ton appareil n'a pas de Face ID / empreinte configuré." };
  if (Capacitor.isNativePlatform()) {
    if (!(await verifyBio(null, "Activer le verrouillage"))) return { ok: false, error: "Vérification annulée." };
    write(s, { mode: "bio", fails: 0, until: 0 });
  } else {
    try {
      const cred = (await navigator.credentials.create({
        publicKey: {
          challenge: rand(32),
          rp: { name: "Chez Tata" },
          user: { id: rand(16), name: s === "admin" ? "admin-chez-tata" : "client-chez-tata", displayName: "Chez Tata" },
          pubKeyCredParams: [
            { type: "public-key", alg: -7 },
            { type: "public-key", alg: -257 },
          ],
          authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "discouraged" },
          attestation: "none",
          timeout: 60_000,
        },
      })) as PublicKeyCredential | null;
      if (!cred) return { ok: false, error: "Activation annulée." };
      write(s, { mode: "bio", cred: b64u(cred.rawId), fails: 0, until: 0 });
    } catch {
      return { ok: false, error: "Activation annulée ou non autorisée." };
    }
  }
  markUnlocked(s);
  return { ok: true };
}

export async function enablePin(s: LockScope, pin: string): Promise<void> {
  if (!/^\d{4}$/.test(pin)) throw new Error("Le PIN contient exactement 4 chiffres.");
  if (/^(\d)\1{3}$/.test(pin) || pin === "1234" || pin === "4321") throw new Error("PIN trop facile à deviner.");
  const salt = rand(16);
  write(s, { mode: "pin", salt: toHex(salt), hash: await pbkdf2(pin, salt), fails: 0, until: 0 });
  markUnlocked(s);
}

/* ---------- Déverrouillage ---------- */
export async function tryUnlock(s: LockScope, pin?: string): Promise<{ ok: boolean; msg?: string }> {
  const c = read(s);
  if (!c) return { ok: true };
  if (c.until > Date.now()) return { ok: false, msg: `Trop d'essais. Réessaie dans ${Math.ceil((c.until - Date.now()) / 60000)} min.` };

  if (c.mode === "bio") {
    const ok = await verifyBio(c, "Se connecter à Chez Tata");
    if (ok) markUnlocked(s);
    return ok ? { ok } : { ok, msg: "Non reconnu. Réessaie." };
  }

  if (!pin || !c.salt || !c.hash) return { ok: false };
  const good = (await pbkdf2(pin, fromHex(c.salt) as Uint8Array<ArrayBuffer>)) === c.hash;
  if (good) {
    write(s, { ...c, fails: 0, until: 0 });
    markUnlocked(s);
    return { ok: true };
  }
  const fails = c.fails + 1;
  if (fails >= MAX_FAILS) {
    write(s, { ...c, fails: 0, until: Date.now() + BLOCK_MS });
    return { ok: false, msg: "Trop d'essais. Bloqué 30 minutes." };
  }
  write(s, { ...c, fails });
  return { ok: false, msg: `PIN incorrect (${MAX_FAILS - fails} essai${MAX_FAILS - fails > 1 ? "s" : ""} restant${MAX_FAILS - fails > 1 ? "s" : ""}).` };
}
