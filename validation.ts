/** Normalise un numéro congolais : retire espaces, +242, 00242 */
export function normalizePhone(raw: string): string {
  let s = raw.replace(/[\s.\-()]/g, "");
  if (s.startsWith("+242")) s = s.slice(4);
  else if (s.startsWith("00242")) s = s.slice(5);
  else if (s.startsWith("242") && s.length === 12) s = s.slice(3);
  // Les numéros congolais s'écrivent sur 9 chiffres: 0 + 8 chiffres (06 / 05 / 04)
  return s;
}

/** 06 / 05 / 04 + 9 chiffres au total */
export function isValidCongoPhone(raw: string): boolean {
  return /^0[456]\d{7}$/.test(normalizePhone(raw));
}

export function formatPhone(raw: string): string {
  const s = normalizePhone(raw);
  if (s.length !== 9) return raw;
  return `${s.slice(0, 2)} ${s.slice(2, 5)} ${s.slice(5, 7)} ${s.slice(7)}`;
}

export function normalizeTx(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, "");
}

/**
 * Code de transaction : 6 à 24 caractères alphanumériques (., - autorisés).
 * Un code de 4–5 chiffres ressemble à un PIN => REFUSÉ (on ne veut JAMAIS un PIN).
 */
export function validateTx(raw: string): string | null {
  const tx = normalizeTx(raw);
  if (!tx) return "Entrez le code de transaction reçu par SMS.";
  if (!/^[A-Z0-9.\-_]{6,24}$/.test(tx)) return "Code invalide (6 à 24 caractères, lettres et chiffres).";
  if (/^\d{4,5}$/.test(tx)) return "Ceci ressemble à un code PIN. Ne le partagez jamais !";
  return null;
}

export function validateImage(file: File): string | null {
  if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) return "Format accepté : JPG, PNG ou WEBP.";
  if (file.size > 8 * 1024 * 1024) return "Image trop lourde (8 Mo maximum).";
  return null;
}

/** Réduit une image (côté navigateur) avant stockage/envoi */
export function compressImage(file: File, maxSide = 900, quality = 0.78, preferWebp = false): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const ratio = Math.min(1, maxSide / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * ratio);
      canvas.height = Math.round(img.height * ratio);
      canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        (b) => {
          URL.revokeObjectURL(url);
          // Safari ancien : toBlob("image/webp") renvoie du PNG → on retombe sur du JPEG
          if (b && preferWebp && b.type !== "image/webp") return canvas.toBlob((j) => (j ? resolve(j) : reject(new Error("Compression impossible"))), "image/jpeg", quality);
          b ? resolve(b) : reject(new Error("Compression impossible"));
        },
        preferWebp ? "image/webp" : "image/jpeg",
        quality
      );
    };
    img.onerror = () => reject(new Error("Image illisible"));
    img.src = url;
  });
}

export const blobToDataUrl = (b: Blob) =>
  new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result as string);
    r.onerror = () => rej(new Error("Lecture impossible"));
    r.readAsDataURL(b);
  });

/** Règle du mot de passe administrateur (changement). Connexion : 6 caractères min. pour garder les anciens codes. */
const COMMON_PASSWORDS = ["123456", "1234567890", "password", "motdepasse", "azerty", "azertyuiop", "cheztata", "azerty123", "qwerty123"];

export function passwordIssue(pw: string): string | null {
  if (pw.length < 10) return "Minimum 10 caractères.";
  if (pw.length > 72) return "Maximum 72 caractères.";
  if (!/[a-zA-Z]/.test(pw) || !/\d/.test(pw)) return "Mélange des lettres ET des chiffres.";
  if (/^(.)\1+$/.test(pw)) return "Mot de passe trop facile à deviner.";
  if (COMMON_PASSWORDS.some((c) => pw.toLowerCase().includes(c))) return "Mot de passe trop courant.";
  return null;
}
