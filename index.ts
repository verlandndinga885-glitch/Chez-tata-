// Edge Function : e-mail automatique à l'admin à chaque COMMANDE, chaque PAIEMENT et chaque TENTATIVE DE FRAUDE.
// Déclenchée par des triggers SQL (voir la migration « webhooks ») : INSERT sur "commandes", "paiements" et "security_logs" (fraude).
// Secret nécessaire : RESEND_API_KEY (envoi des e-mails). Le secret des webhooks est généré dans la base : rien à configurer.
// @ts-nocheck  (code Deno — non compilé par Vite)
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const ADMIN_EMAIL = Deno.env.get("ADMIN_EMAIL") ?? "verlandndinga885@gmail.com";
const MAIL_FROM = Deno.env.get("MAIL_FROM") ?? "Chez Tata <onboarding@resend.dev>"; // à remplacer par ton domaine vérifié
const fcfa = (n: number) => new Intl.NumberFormat("fr-FR").format(n) + " FCFA";

const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

// Le secret des webhooks est généré dans la base : rien à configurer. La variable WEBHOOK_SECRET reste acceptée.
async function webhookOk(req: Request) {
  const given = req.headers.get("x-webhook-secret") || "";
  if (!given) return false;
  const env = Deno.env.get("WEBHOOK_SECRET");
  if (env && given === env) return true;
  const { data } = await supabase.rpc("verifier_webhook", { p_secret: given });
  return data === true;
}

Deno.serve(async (req) => {
  if (!(await webhookOk(req))) return new Response("forbidden", { status: 403 });
  const payload = await req.json();
  const row = payload.record;

  let sujet = "";
  let corps = "";

  if (payload.table === "commandes") {
    const plats = (row.items || []).map((i: any) => `${i.qty}× ${i.nom}`).join(", ");
    sujet = `🍽️ Nouvelle commande ${row.numero} — ${fcfa(row.total)}`;
    corps = `Client : ${row.client_nom} (${row.client_numero})\nQuartier : ${row.quartier}\nAdresse : ${row.adresse}\nPlats : ${plats}\nTotal : ${fcfa(row.total)}\nNote : ${row.note || "-"}`;
  } else if (payload.table === "paiements") {
    const { data: cmd } = await supabase.from("commandes").select("numero, code_transaction").eq("id", row.commande_id).single();
    sujet = `💰 Paiement à vérifier ${cmd?.numero} — ${fcfa(row.montant)}`;
    corps = `Mode : ${row.mode === "airtel_money" ? "Airtel Money" : "MTN MoMo"}\nNuméro payeur : ${row.numero_payeur}\nCode transaction : ${cmd?.code_transaction}\nMontant : ${fcfa(row.montant)}\n\nConnecte-toi à /admin-cheztata pour valider.`;
  } else if (payload.table === "security_logs") {
    // Alerte fraude : connexion admin bloquée, code déjà utilisé, mauvais montant, trop de commandes, PIN saisi
    const d = row.detail || {};
    const raison = String(d.raison || "");
    const fraude =
      row.action === "admin_login_bloque" ||
      (row.action === "paiement_refuse" && /déjà été utilisé|doit correspondre EXACTEMENT|Limite atteinte|Trop de tentatives|PIN/i.test(raison));
    if (!fraude) return new Response("ignored");
    sujet = row.action === "admin_login_bloque" ? "🚨 Connexion admin BLOQUÉE (trop d'essais)" : `🚨 Tentative de fraude — paiement refusé (${d.commande || "?"})`;
    corps = `Action : ${row.action}\nQui : ${row.qui}\nIP : ${row.ip || "inconnue"}\nQuand : ${row.created_at}\nDétail : ${JSON.stringify(d)}`;
  } else {
    return new Response("ignored");
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${Deno.env.get("RESEND_API_KEY")}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: MAIL_FROM,
      to: [ADMIN_EMAIL],
      subject: sujet,
      text: corps,
    }),
  });

  await supabase.from("emails_log").insert({ destinataire: ADMIN_EMAIL, sujet, corps });
  return new Response(res.ok ? "sent" : "email error", { status: res.ok ? 200 : 500 });
});
