#!/usr/bin/env bash
# Publie le site sur Vercel avec les variables Supabase. Relançable à tout moment.
#
# Prérequis : Node 20+, compte Vercel.
# Variables (ou le script te les demande) :
#   VERCEL_TOKEN             https://vercel.com/account/tokens   (ou fais `npx vercel login` avant)
#   VITE_SUPABASE_URL        https://xxxx.supabase.co
#   VITE_SUPABASE_ANON_KEY   clé "anon public" (PAS la service_role)
set -euo pipefail
cd "$(dirname "$0")/.."

ask() {
  local var="$1" q="$2"
  if [ -z "${!var:-}" ]; then read -r -p "$q: " "$var"; fi
  export "$var"
}
ask VITE_SUPABASE_URL "URL Supabase (https://xxxx.supabase.co)"
ask VITE_SUPABASE_ANON_KEY "Clé anon public Supabase"

case "$VITE_SUPABASE_ANON_KEY" in
  *service_role*) echo "✗ Ceci ressemble à la clé service_role. Utilise la clé 'anon public'."; exit 1 ;;
esac

TOKEN_ARG=()
[ -n "${VERCEL_TOKEN:-}" ] && TOKEN_ARG=(--token "$VERCEL_TOKEN")
VC="npx --yes vercel@latest"

echo "→ Liaison du projet Vercel"
$VC link --yes --project "${VERCEL_PROJECT:-cheztata}" "${TOKEN_ARG[@]}"

set_env() { # set_env NAME VALUE
  for target in production preview development; do
    $VC env rm "$1" "$target" --yes "${TOKEN_ARG[@]}" >/dev/null 2>&1 || true
    printf '%s' "$2" | $VC env add "$1" "$target" "${TOKEN_ARG[@]}" >/dev/null
  done
  echo "  ✓ $1"
}
echo "→ Variables d'environnement"
set_env VITE_SUPABASE_URL "$VITE_SUPABASE_URL"
set_env VITE_SUPABASE_ANON_KEY "$VITE_SUPABASE_ANON_KEY"

echo "→ Déploiement en production"
$VC deploy --prod --yes "${TOKEN_ARG[@]}"

cat <<MSG

✅ Site en ligne. Ajoute ton domaine : Vercel → Project → Settings → Domains (ex. www.cheztata.cg).
   Admin : https://TON-DOMAINE/admin-cheztata
   Téléchargements : https://TON-DOMAINE/telecharger
MSG
