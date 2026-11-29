/**
 * MODE DÉMO — tout est stocké dans le navigateur (localStorage).
 * Les règles de sécurité (téléphone, code unique, montant exact, rate limit,
 * logs) sont les MÊMES que dans la fonction SQL `creer_commande` de Supabase.
 */
import {
  ADMIN_EMAIL,
  DEFAULT_AVIS,
  DEFAULT_CATEGORIES,
  DEFAULT_PLATS,
  DEFAULT_SETTINGS,
  DEMO_GRAND_CODE,
  MAX_ORDERS_PER_HOUR,
} from "../../config";
import { fcfa, uid } from "../format";
import { quote } from "../pricing";
import type {
  Avis,
  Categorie,
  Commande,
  EmailLog,
  Livreur,
  PaymentLog,
  Plat,
  Promo,
  SecurityLog,
  Settings,
} from "../types";
import { blobToDataUrl, compressImage, isValidCongoPhone, normalizePhone, normalizeTx, passwordIssue, validateTx } from "../validation";
import type { AdminAction, Api } from "./types";

interface DB {
  categories: Categorie[];
  plats: Plat[];
  avis: Avis[];
  livreurs: Livreur[];
  promos: Promo[];
  commandes: Commande[];
  logs: PaymentLog[];
  emails: EmailLog[];
  settings: Settings;
  codeHash: string; // "" = code par défaut
}

const KEY = "tata_db_v1";
const SESSION = "tata_admin_session";

const seed = (): DB => ({
  categories: DEFAULT_CATEGORIES,
  plats: DEFAULT_PLATS,
  avis: DEFAULT_AVIS,
  livreurs: [{ id: "l1", nom: "Jean (livreur démo)", numero: "06 111 22 33", quartier: "Moungali" }],
  promos: [{ id: "pr1", code: "TATA10", reduction: 10, actif: true }],
  commandes: [],
  logs: [],
  emails: [],
  settings: DEFAULT_SETTINGS,
  codeHash: "",
});

export function mergeSettings(s?: Partial<Settings>): Settings {
  return {
    ...DEFAULT_SETTINGS,
    ...(s || {}),
    modules: {
      promotions: { ...DEFAULT_SETTINGS.modules.promotions, ...(s?.modules?.promotions || {}) },
      code_promo: { ...DEFAULT_SETTINGS.modules.code_promo, ...(s?.modules?.code_promo || {}) },
      livraison_gratuite: { ...DEFAULT_SETTINGS.modules.livraison_gratuite, ...(s?.modules?.livraison_gratuite || {}) },
      fidelite: { ...DEFAULT_SETTINGS.modules.fidelite, ...(s?.modules?.fidelite || {}) },
      avis: { ...DEFAULT_SETTINGS.modules.avis, ...(s?.modules?.avis || {}) },
    },
  };
}

function load(): DB {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const db = JSON.parse(raw) as DB;
      db.settings = mergeSettings(db.settings);
      return db;
    }
  } catch {
    /* ignore */
  }
  const db = seed();
  localStorage.setItem(KEY, JSON.stringify(db));
  return db;
}

function save(db: DB) {
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
  } catch {
    throw new Error("Stockage du navigateur plein. Supprimez d'anciennes images ou commandes.");
  }
}

async function hash(s: string): Promise<string> {
  if (globalThis.crypto?.subtle) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("tata:" + s));
    return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
  }
  return "plain:" + s;
}

const wait = (ms = 120) => new Promise((r) => setTimeout(r, ms));

function addLog(db: DB, l: Omit<PaymentLog, "id" | "created_at">) {
  db.logs.unshift({ id: uid(), created_at: new Date().toISOString(), ...l });
  db.logs = db.logs.slice(0, 500);
}

function addEmail(db: DB, sujet: string, corps: string) {
  db.emails.unshift({ id: uid(), created_at: new Date().toISOString(), to: ADMIN_EMAIL, sujet, corps });
  db.emails = db.emails.slice(0, 200);
}

function loyaltyDispo(db: DB, phone: string): boolean {
  const seuil = db.settings.modules.fidelite.seuil || 10;
  const p = normalizePhone(phone);
  const mine = db.commandes.filter((c) => normalizePhone(c.client_numero) === p);
  const delivered = mine.filter((c) => c.statut === "livree").length;
  const used = mine.filter((c) => c.fidelite && c.statut !== "rejetee").length;
  return Math.floor(delivered / seuil) - used > 0;
}

function secLog(action: string, qui: string, detail: Record<string, unknown> = {}) {
  const list = JSON.parse(localStorage.getItem("tata_security_logs") || "[]");
  list.unshift({ id: uid(), created_at: new Date().toISOString(), qui: qui.trim().toLowerCase() || "inconnu", ip: null, action, detail });
  localStorage.setItem("tata_security_logs", JSON.stringify(list.slice(0, 200)));
}

export const demoApi: Api = {
  mode: "demo",

  async getMenu() {
    await wait(60);
    const db = load();
    return { categories: db.categories, plats: db.plats, settings: db.settings, avis: db.avis };
  },

  async checkPromo(code) {
    const db = load();
    const c = code.trim().toUpperCase();
    return db.promos.find((p) => p.actif && p.code.toUpperCase() === c) || null;
  },

  async loyaltyAvailable(phone) {
    if (!isValidCongoPhone(phone)) return false;
    return loyaltyDispo(load(), phone);
  },

  async uploadProof(file) {
    const blob = await compressImage(file, 900, 0.72);
    return blobToDataUrl(blob);
  },

  async createOrder(input) {
    await wait(300);
    const db = load();
    const phone = normalizePhone(input.client_numero);
    const payer = normalizePhone(input.paiement_numero);
    const tx = normalizeTx(input.code_transaction);
    const refuse = (raison: string): never => {
      addLog(db, {
        commande_numero: input.numero,
        client_numero: phone,
        montant: input.montant,
        mode: input.mode_paiement,
        code_transaction: tx,
        resultat: "refuse",
        raison,
      });
      save(db);
      throw new Error(raison);
    };

    // 1. Validations de format
    if (!input.client_nom.trim()) throw new Error("Le nom est obligatoire.");
    if (!isValidCongoPhone(phone)) throw new Error("Numéro client invalide (06 / 05 / 04 + 9 chiffres).");
    if (!isValidCongoPhone(payer)) return refuse("Numéro Mobile Money invalide (06 / 05 / 04 + 9 chiffres).");
    if (!input.quartier || !input.adresse.trim()) throw new Error("Quartier et adresse obligatoires.");
    const txErr = validateTx(tx);
    if (txErr) return refuse(txErr);
    if (!input.preuve_url) throw new Error("La capture d'écran du SMS est obligatoire.");
    if (!input.items.length) throw new Error("Panier vide.");
    if (db.commandes.some((c) => c.numero === input.numero)) throw new Error("Numéro de commande déjà utilisé. Réessayez.");

    // 2. Rate limiting : 3 commandes / heure / numéro
    const since = Date.now() - 3600_000;
    const recent = db.commandes.filter(
      (c) => normalizePhone(c.client_numero) === phone && new Date(c.created_at).getTime() > since
    );
    if (recent.length >= MAX_ORDERS_PER_HOUR)
      return refuse(`Limite atteinte : ${MAX_ORDERS_PER_HOUR} commandes maximum par heure et par numéro.`);

    // 3. Code de transaction unique
    if (db.commandes.some((c) => c.code_transaction === tx))
      return refuse("Ce code de transaction a déjà été utilisé. Chaque paiement doit avoir un code unique.");

    // 4. Recalcul du total côté "serveur"
    const lines = [];
    for (const it of input.items) {
      const p = db.plats.find((x) => x.id === it.id);
      if (!p) return refuse("Un plat du panier n'existe plus.");
      if (!p.disponible) return refuse(`« ${p.nom} » est en rupture.`);
      if (!Number.isInteger(it.qty) || it.qty < 1 || it.qty > 50) return refuse("Quantité invalide.");
      lines.push({ id: p.id, nom: p.nom, prix: p.prix, qty: it.qty });
    }
    const promo = input.promo_code
      ? db.promos.find((p) => p.actif && p.code.toUpperCase() === input.promo_code!.toUpperCase()) || null
      : null;
    const fid = db.settings.modules.fidelite.actif && loyaltyDispo(db, phone);
    const q = quote({ lines, settings: db.settings, promo, fideliteDispo: fid });

    // 5. Montant EXACT
    if (Math.round(input.montant) !== q.total)
      return refuse(`Le montant envoyé (${fcfa(input.montant)}) doit correspondre EXACTEMENT au total : ${fcfa(q.total)}.`);

    const maxPrep = Math.max(...lines.map((l) => db.plats.find((p) => p.id === l.id)!.temps_prep));
    const cmd: Commande = {
      id: uid(),
      numero: input.numero,
      created_at: new Date().toISOString(),
      client_nom: input.client_nom.trim(),
      client_numero: phone,
      quartier: input.quartier,
      adresse: input.adresse.trim(),
      note: input.note.trim(),
      items: lines,
      sous_total: q.sous_total,
      reduction: q.reduction,
      frais_livraison: q.frais,
      total: q.total,
      statut: "en_attente",
      code_transaction: tx,
      mode_paiement: input.mode_paiement,
      paiement_statut: "en_attente",
      paiement_numero: payer,
      preuve_url: input.preuve_url,
      livreur_id: null,
      promo_code: promo ? promo.code : null,
      fidelite: fid,
      eta_minutes: Math.min(45, Math.max(30, maxPrep + 15)),
    };
    db.commandes.unshift(cmd);
    addLog(db, {
      commande_numero: cmd.numero,
      client_numero: phone,
      montant: q.total,
      mode: cmd.mode_paiement,
      code_transaction: tx,
      resultat: "accepte",
      raison: "Paiement soumis, en attente de validation admin",
    });
    addEmail(
      db,
      `🍽️ Nouvelle commande ${cmd.numero} — ${fcfa(cmd.total)}`,
      `Client : ${cmd.client_nom} (${phone})\nQuartier : ${cmd.quartier}\nAdresse : ${cmd.adresse}\nPlats : ${lines
        .map((l) => `${l.qty}× ${l.nom}`)
        .join(", ")}\nTotal : ${fcfa(cmd.total)}`
    );
    addEmail(
      db,
      `💰 Paiement à vérifier ${cmd.numero} — ${fcfa(cmd.total)}`,
      `Mode : ${cmd.mode_paiement === "airtel_money" ? "Airtel Money" : "MTN MoMo"}\nNuméro payeur : ${payer}\nCode transaction : ${tx}\nMontant : ${fcfa(cmd.total)}`
    );
    save(db);
    return cmd;
  },

  async trackOrder(numero, phone) {
    const db = load();
    const c = db.commandes.find(
      (x) => x.numero.toUpperCase() === numero.trim().toUpperCase() && normalizePhone(x.client_numero) === normalizePhone(phone)
    );
    return c ? { ...c, preuve_url: "" } : null;
  },

  async getLivreur(numero, phone) {
    const db = load();
    const c = db.commandes.find((x) => x.numero === numero && normalizePhone(x.client_numero) === normalizePhone(phone));
    const l = c && db.livreurs.find((x) => x.id === c.livreur_id);
    return l ? { nom: l.nom, numero: l.numero } : null;
  },

  async addAvis(a) {
    const db = load();
    db.avis.unshift({ id: uid(), nom: a.nom.trim().slice(0, 40), note: Math.min(5, Math.max(1, a.note)), texte: a.texte.trim().slice(0, 300), created_at: new Date().toISOString() });
    save(db);
  },

  async registerNotifs() {
    /* Mode démo : aucune notification réelle (nécessite Supabase + Edge Function notify-status) */
  },

  // ---------------- ADMIN ----------------
  async adminSession() {
    const raw = sessionStorage.getItem(SESSION);
    return !!raw && Number(raw) > Date.now();
  },

  async adminLogin(email, code) {
    await wait(300);
    // 5 tentatives par jour, puis blocage 30 minutes (comme l'Edge Function admin-login en production)
    const day = new Date().toDateString();
    const raw = localStorage.getItem("tata_admin_fail");
    let fail = raw ? (JSON.parse(raw) as { n: number; day: string; until: number }) : { n: 0, day, until: 0 };
    if (fail.day !== day) fail = { n: 0, day, until: 0 };
    if (fail.until > Date.now()) {
      secLog("admin_login_bloque", email);
      throw new Error(`Trop de tentatives. Réessayez dans ${Math.ceil((fail.until - Date.now()) / 60000)} min.`);
    }
    const db = load();
    const expected = db.codeHash || (await hash(DEMO_GRAND_CODE));
    const ok = email.trim().toLowerCase() === ADMIN_EMAIL && code.length >= 6 && (await hash(code)) === expected;
    if (!ok) {
      fail.n += 1;
      if (fail.n >= 5) fail.until = Date.now() + 30 * 60_000;
      localStorage.setItem("tata_admin_fail", JSON.stringify(fail));
      secLog(fail.until > Date.now() ? "admin_login_bloque" : "admin_login_echec", email, { essais_restants: Math.max(0, 5 - fail.n) });
      throw new Error("E-mail ou mot de passe incorrect.");
    }
    localStorage.removeItem("tata_admin_fail");
    secLog("admin_login_ok", email);
    sessionStorage.setItem(SESSION, String(Date.now() + 8 * 3600_000));
  },

  async adminLogout() {
    sessionStorage.removeItem(SESSION);
  },

  async adminOrders() {
    return load().commandes;
  },

  async adminAction(id, action: AdminAction) {
    const db = load();
    const c = db.commandes.find((x) => x.id === id);
    if (!c) throw new Error("Commande introuvable");
    const log = (resultat: PaymentLog["resultat"], raison: string) =>
      addLog(db, {
        commande_numero: c.numero,
        client_numero: c.client_numero,
        montant: c.total,
        mode: c.mode_paiement,
        code_transaction: c.code_transaction,
        resultat,
        raison,
      });
    switch (action) {
      case "valider":
        if (c.statut !== "en_attente") throw new Error("Cette commande n'est plus en attente.");
        c.paiement_statut = "valide";
        c.statut = "en_preparation";
        log("valide", "Paiement validé par l'admin");
        break;
      case "rejeter":
        c.paiement_statut = "rejete";
        c.statut = "rejetee";
        log("rejete", "Paiement rejeté par l'admin");
        break;
      case "preparation":
        if (c.paiement_statut !== "valide") throw new Error("Validez d'abord le paiement.");
        c.statut = "en_preparation";
        break;
      case "livraison":
        if (c.paiement_statut !== "valide") throw new Error("Validez d'abord le paiement.");
        c.statut = "en_livraison";
        break;
      case "livree":
        if (c.paiement_statut !== "valide") throw new Error("Validez d'abord le paiement.");
        c.statut = "livree";
        break;
    }
    save(db);
  },

  async adminAssign(id, livreurId) {
    const db = load();
    const c = db.commandes.find((x) => x.id === id);
    if (c) c.livreur_id = livreurId;
    save(db);
  },

  async adminList(table: "livreurs" | "promos") {
    const db = load();
    return (table === "livreurs" ? db.livreurs : db.promos) as never;
  },

  async adminUpsert(table, row) {
    const db = load();
    const list = db[table] as unknown as { id: string }[];
    const id = (row.id as string) || uid();
    const i = list.findIndex((x) => x.id === id);
    const next = { ...row, id };
    if (table === "promos") (next as unknown as Promo).code = String(row.code).trim().toUpperCase();
    if (i >= 0) list[i] = { ...list[i], ...next };
    else list.push(next);
    save(db);
  },

  async adminRemove(table, id) {
    const db = load();
    (db[table] as unknown as { id: string }[]) = (db[table] as unknown as { id: string }[]).filter((x) => x.id !== id);
    if (table === "categories") db.plats.forEach((p) => p.categorie === id && (p.categorie = ""));
    save(db);
  },

  async adminUploadImage(file) {
    const blob = await compressImage(file, 800, 0.75);
    return blobToDataUrl(blob);
  },

  async adminSaveSettings(s) {
    const db = load();
    db.settings = mergeSettings(s);
    save(db);
  },

  async adminChangeCode(newCode) {
    const issue = passwordIssue(newCode);
    if (issue) throw new Error(issue);
    const db = load();
    db.codeHash = await hash(newCode);
    save(db);
  },

  async adminSecurityLogs() {
    return JSON.parse(localStorage.getItem("tata_security_logs") || "[]") as SecurityLog[];
  },

  async savePushToken() {
    /* mode démo : rien à enregistrer */
  },

  async adminLogs() {
    const db = load();
    return { payments: db.logs, emails: db.emails };
  },
};
