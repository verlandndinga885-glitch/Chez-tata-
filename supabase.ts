/**
 * MODE SUPABASE — activé automatiquement si VITE_SUPABASE_URL et
 * VITE_SUPABASE_ANON_KEY sont définis (fichier .env).
 * Toute la sécurité est appliquée côté base (RPC + RLS), voir supabase/schema.sql
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { uid } from "../format";
import type { Categorie, Commande, MenuData, Plat, Promo, SecurityLog } from "../types";
import { compressImage, normalizePhone, passwordIssue } from "../validation";
import { mergeSettings } from "./demo";
import type { Api } from "./types";

let client: SupabaseClient | null = null;
const sb = (): SupabaseClient => {
  if (!client) {
    client = createClient(import.meta.env.VITE_SUPABASE_URL as string, import.meta.env.VITE_SUPABASE_ANON_KEY as string, {
      auth: { persistSession: true, autoRefreshToken: true },
    });
  }
  return client;
};

const MENU_CACHE = "tata_menu_cache";

function fail(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function mapCommande(r: any): Commande {
  const pay = Array.isArray(r.paiements) ? r.paiements[0] : null;
  return {
    id: r.id,
    numero: r.numero,
    created_at: r.created_at,
    client_nom: r.client_nom,
    client_numero: r.client_numero,
    quartier: r.quartier,
    adresse: r.adresse,
    note: r.note || "",
    items: r.items || [],
    sous_total: r.sous_total,
    reduction: r.reduction,
    frais_livraison: r.frais_livraison,
    total: r.total,
    statut: r.statut,
    code_transaction: r.code_transaction || "",
    mode_paiement: pay?.mode ?? r.mode_paiement,
    paiement_statut: pay?.statut ?? r.paiement_statut,
    paiement_numero: pay?.numero_payeur ?? r.paiement_numero ?? "",
    preuve_url: r.preuve_url || "",
    livreur_id: r.livreur_id,
    promo_code: r.promo_code,
    fidelite: !!r.fidelite,
    eta_minutes: r.eta_minutes ?? 40,
  };
}

export const supabaseApi: Api = {
  mode: "supabase",

  async getMenu(): Promise<MenuData> {
    try {
      const [cats, plats, params, avis] = await Promise.all([
        sb().from("categories").select("*").order("ordre"),
        sb().from("plats").select("*").order("created_at"),
        sb().from("parametres").select("valeurs").eq("id", 1).maybeSingle(),
        sb().from("avis").select("*").order("created_at", { ascending: false }).limit(12),
      ]);
      fail(cats.error);
      fail(plats.error);
      const data: MenuData = {
        categories: (cats.data || []) as Categorie[],
        plats: (plats.data || []).map((p: any) => ({
          ...p,
          categorie: p.categorie || "",
          photo_url: p.photo_url || "",
          description: p.description || "",
          badge: p.badge || (p.populaire ? "populaire" : null),
          temps_prep: p.temps_prep ?? 20,
        })) as Plat[],
        settings: mergeSettings(params.data?.valeurs),
        avis: (avis.data || []) as MenuData["avis"],
      };
      localStorage.setItem(MENU_CACHE, JSON.stringify(data)); // mode hors-ligne
      return data;
    } catch (e) {
      const cache = localStorage.getItem(MENU_CACHE);
      if (cache) return JSON.parse(cache) as MenuData; // hors-ligne : dernier menu connu
      throw e;
    }
  },

  async checkPromo(code) {
    const { data } = await sb().rpc("verifier_promo", { p_code: code });
    return (data as Promo | null) || null;
  },

  async loyaltyAvailable(phone) {
    const { data } = await sb().rpc("fidelite_disponible", { p_phone: phone });
    return data === true;
  },

  async uploadProof(file) {
    const blob = await compressImage(file, 1000, 0.75);
    const path = `${uid()}.jpg`;
    const { error } = await sb().storage.from("preuves").upload(path, blob, { contentType: "image/jpeg", upsert: false });
    fail(error);
    return path;
  },

  async createOrder(input) {
    const { data, error } = await sb().rpc("creer_commande", { p: input });
    fail(error);
    if (!data?.ok) throw new Error(data?.erreur || "Commande refusée.");
    return mapCommande(data.commande);
  },

  async trackOrder(numero, phone) {
    const { data, error } = await sb().rpc("suivre_commande", { p_numero: numero, p_phone: normalizePhone(phone) });
    fail(error);
    return data ? mapCommande(data) : null;
  },

  async getLivreur(numero, phone) {
    const { data } = await sb().rpc("suivre_commande", { p_numero: numero, p_phone: normalizePhone(phone) });
    return data?.livreur || null;
  },

  async addAvis(a) {
    const { error } = await sb().from("avis").insert({ nom: a.nom.trim().slice(0, 40), note: a.note, texte: a.texte.trim().slice(0, 300) });
    fail(error);
  },

  async registerNotifs(i) {
    const { error } = await sb().rpc("enregistrer_notifs", {
      p_numero: i.numero,
      p_phone: normalizePhone(i.phone),
      p_whatsapp: i.whatsapp,
      p_plateforme: i.plateforme,
      p_token: i.token,
    });
    fail(error);
  },

  async savePushToken(token, platform) {
    // Silencieux : l'absence de la fonction SQL ne doit jamais bloquer l'appli
    await sb().rpc("enregistrer_push_token", { p_token: token, p_platform: platform });
  },

  // ---------------- ADMIN ----------------
  async adminSession() {
    const { data } = await sb().auth.getSession();
    if (!data.session) return false;
    const { data: ok } = await sb().rpc("is_admin");
    return ok === true;
  },

  async adminLogin(email, code) {
    if (code.length < 6 || code.length > 72) throw new Error("E-mail ou mot de passe incorrect.");
    const mail = email.trim().toLowerCase();
    // Connexion via l'Edge Function « admin-login » : max 5 essais / jour puis blocage 30 min, journal + IP.
    let res: Response | null = null;
    try {
      res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/admin-login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: import.meta.env.VITE_SUPABASE_ANON_KEY as string,
          // Clé « anon » classique (JWT) : aussi envoyée en Authorization ; les clés « sb_publishable_… » ne le sont pas
          ...(String(import.meta.env.VITE_SUPABASE_ANON_KEY).startsWith("eyJ") ? { Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}` } : {}),
        },
        body: JSON.stringify({ email: mail, code }),
      });
    } catch {
      throw new Error("Pas de connexion internet.");
    }
    if (res.status === 404) {
      // Fonction pas encore déployée : connexion directe (sans blocage 30 min). Déploie admin-login dès que possible.
      const { error } = await sb().auth.signInWithPassword({ email: mail, password: code });
      if (error) throw new Error("E-mail ou mot de passe incorrect.");
    } else {
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.erreur || "E-mail ou mot de passe incorrect.");
      const { error } = await sb().auth.setSession({ access_token: j.access_token, refresh_token: j.refresh_token });
      if (error) throw new Error("Session invalide, réessaie.");
    }
    const { data: ok } = await sb().rpc("is_admin");
    if (ok !== true) {
      await sb().auth.signOut();
      throw new Error("Ce compte n'est pas administrateur.");
    }
  },

  async adminLogout() {
    await sb().auth.signOut();
  },

  async adminOrders() {
    const { data, error } = await sb()
      .from("commandes")
      .select("*, paiements(mode, statut, numero_payeur)")
      .order("created_at", { ascending: false })
      .limit(500);
    fail(error);
    const list = (data || []).map(mapCommande);
    const paths = list.map((c) => c.preuve_url).filter(Boolean);
    if (paths.length) {
      const { data: signed } = await sb().storage.from("preuves").createSignedUrls(paths, 3600);
      const map = new Map((signed || []).map((s) => [s.path, s.signedUrl]));
      list.forEach((c) => (c.preuve_url = map.get(c.preuve_url) || ""));
    }
    return list;
  },

  async adminAction(id, action) {
    const { error } = await sb().rpc("admin_action", { p_id: id, p_action: action });
    fail(error);
  },

  async adminAssign(id, livreurId) {
    const { error } = await sb().from("commandes").update({ livreur_id: livreurId }).eq("id", id);
    fail(error);
  },

  async adminList(table: "livreurs" | "promos") {
    const { data, error } = await sb().from(table).select("*").order(table === "promos" ? "code" : "nom");
    fail(error);
    return (data || []) as never;
  },

  async adminUpsert(table, row) {
    const clean: Record<string, unknown> = { ...row, id: row.id || uid() };
    if (table === "plats") {
      clean.categorie = clean.categorie || null;
      clean.badge = clean.badge || null;
    }
    if (table === "promos") clean.code = String(clean.code).trim().toUpperCase();
    const { error } = await sb().from(table).upsert(clean);
    fail(error);
  },

  async adminRemove(table, id) {
    const { error } = await sb().from(table).delete().eq("id", id);
    fail(error);
  },

  async adminUploadImage(file) {
    const blob = await compressImage(file, 800, 0.8, true); // WebP (≈ 30 % plus léger que JPEG)
    const ext = blob.type === "image/webp" ? "webp" : "jpg";
    const path = `${uid()}.${ext}`;
    const { error } = await sb().storage.from("plats").upload(path, blob, { contentType: blob.type || "image/jpeg", cacheControl: "31536000" });
    fail(error);
    return sb().storage.from("plats").getPublicUrl(path).data.publicUrl;
  },

  async adminSaveSettings(s) {
    const { error } = await sb().from("parametres").upsert({ id: 1, valeurs: s });
    fail(error);
  },

  async adminChangeCode(newCode) {
    const issue = passwordIssue(newCode);
    if (issue) throw new Error(issue);
    const { error } = await sb().auth.updateUser({ password: newCode });
    fail(error);
  },

  async adminSecurityLogs() {
    const { data, error } = await sb().from("security_logs").select("*").order("created_at", { ascending: false }).limit(300);
    fail(error);
    return (data || []) as SecurityLog[];
  },

  async adminLogs() {
    const [p, e] = await Promise.all([
      sb().from("payments_logs").select("*").order("created_at", { ascending: false }).limit(300),
      sb().from("emails_log").select("*").order("created_at", { ascending: false }).limit(100),
    ]);
    fail(p.error);
    return {
      payments: (p.data || []) as any,
      emails: ((e.data || []) as any[]).map((x) => ({ id: x.id, created_at: x.created_at, to: x.destinataire, sujet: x.sujet, corps: x.corps })),
    };
  },
};
