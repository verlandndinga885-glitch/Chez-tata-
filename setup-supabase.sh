#!/usr/bin/env bash
# Configure TON projet Supabase en une commande : migrations SQL, Edge Function e-mails, secrets.
#
# Prérequis : Node 20+, un projet Supabase créé sur supabase.com
# Variables (ou le script te les demande) :
#   SUPABASE_ACCESS_TOKEN   https://supabase.com/dashboard/account/tokens
#   SUPABASE_PROJECT_REF    l'identifiant dans l'URL du projet (xxxx dans https://xxxx.supabase.co)
#   SUPABASE_DB_PASSWORD    le mot de passe de la base défini à la création du projet
#   RESEND_API_KEY          (optionnel) https://resend.com pour les e-mails de commande
set -euo pipefail
cd "$(dirname "$0")/.."

ask() { # ask VAR "question" [secret]
  local var="$1" q="$2" secret="${3:-}"
  if [ -z "${!var:-}" ]; then
    if [ -n "$secret" ]; then read -r -s -p "$q: " "$var"; echo; else read -r -p "$q: " "$var"; fi
  fi
  export "$var"
}

ask SUPABASE_ACCESS_TOKEN "Access token Supabase" secret
ask SUPABASE_PROJECT_REF  "Project ref (xxxx de https://xxxx.supabase.co)"
ask SUPABASE_DB_PASSWORD  "Mot de passe de la base" secret

SB="npx --yes supabase@latest"

echo "→ Liaison au projet $SUPABASE_PROJECT_REF"
$SB link --project-ref "$SUPABASE_PROJECT_REF" --password "$SUPABASE_DB_PASSWORD"

echo "→ Application des migrations (tables, sécurité RLS, stockage, journal d'audit)"
$SB db push --password "$SUPABASE_DB_PASSWORD"

echo "→ Déploiement des fonctions : notify-admin (e-mails), admin-login (connexion admin sécurisée), notify-status (notifications client)"
$SB functions deploy notify-admin  --no-verify-jwt --project-ref "$SUPABASE_PROJECT_REF"
$SB functions deploy admin-login   --no-verify-jwt --project-ref "$SUPABASE_PROJECT_REF"
$SB functions deploy notify-status --no-verify-jwt --project-ref "$SUPABASE_PROJECT_REF"

WEBHOOK_SECRET="${WEBHOOK_SECRET:-$(openssl rand -hex 24)}"
SECRETS=("WEBHOOK_SECRET=$WEBHOOK_SECRET")
[ -n "${RESEND_API_KEY:-}" ] && SECRETS+=("RESEND_API_KEY=$RESEND_API_KEY")
[ -n "${ADMIN_EMAIL:-}" ]    && SECRETS+=("ADMIN_EMAIL=$ADMIN_EMAIL")
[ -n "${MAIL_FROM:-}" ]      && SECRETS+=("MAIL_FROM=$MAIL_FROM")
# Notifications (toutes optionnelles : un canal non configuré est simplement ignoré)
[ -n "${FCM_SERVICE_ACCOUNT:-}" ] && SECRETS+=("FCM_SERVICE_ACCOUNT=$FCM_SERVICE_ACCOUNT")     # Firebase : JSON du compte de service (push Android / iPhone)
[ -n "${WHATSAPP_TOKEN:-}" ]      && SECRETS+=("WHATSAPP_TOKEN=$WHATSAPP_TOKEN")               # Meta WhatsApp Cloud API
[ -n "${WHATSAPP_PHONE_ID:-}" ]   && SECRETS+=("WHATSAPP_PHONE_ID=$WHATSAPP_PHONE_ID")
[ -n "${WHATSAPP_TEMPLATE:-}" ]   && SECRETS+=("WHATSAPP_TEMPLATE=$WHATSAPP_TEMPLATE")         # ex. statut_commande (modèle approuvé par Meta)
[ -n "${VAPID_PUBLIC_KEY:-}" ]    && SECRETS+=("VAPID_PUBLIC_KEY=$VAPID_PUBLIC_KEY" "VAPID_PRIVATE_KEY=${VAPID_PRIVATE_KEY:-}")  # Web Push (npx web-push generate-vapid-keys)
$SB secrets set "${SECRETS[@]}" --project-ref "$SUPABASE_PROJECT_REF"

# Adresse des Edge Functions pour les déclencheurs SQL (migration « webhooks »). Aucun secret : le secret des
# webhooks est généré dans la base et vérifié par les fonctions elles-mêmes.
OUT="supabase/functions-url.generated.sql"
cat > "$OUT" <<SQL
-- Adresse des Edge Functions Chez Tata (aucun secret ici) — à exécuter UNE fois dans Supabase > SQL Editor
insert into public.app_secrets (name, value) values ('functions_url', 'https://${SUPABASE_PROJECT_REF}.supabase.co/functions/v1')
on conflict (name) do update set value = excluded.value;
SQL

cat <<MSG

✅ Supabase est prêt (tables, sécurité, fonctions).

Étapes qui restent (30 secondes chacune) :
 1. SQL Editor → colle le contenu de $OUT → Run   (active les e-mails d'alerte et les notifications client)
 2. Crée ton compte admin : Authentication → Users → Add user (e-mail admin, mot de passe de 10+ caractères, coche "Auto Confirm User")
    — ou, avec la clé service_role (Settings → API, à ne JAMAIS publier) :
      SUPABASE_URL=https://${SUPABASE_PROJECT_REF}.supabase.co SUPABASE_SERVICE_ROLE_KEY=... node scripts/create-admin.mjs ton@email.com
 3. Authentication → Sign In / Providers → désactive "Allow new users to sign up", mot de passe minimum 10 caractères.
 4. Authentication → Attack Protection → active le CAPTCHA (Turnstile/hCaptcha).
 5. Settings → API : copie "Project URL" et la clé "anon public" pour Vercel (scripts/setup-vercel.sh).
 6. (E-mails) Edge Functions → Secrets : RESEND_API_KEY (resend.com, gratuit).
MSG
