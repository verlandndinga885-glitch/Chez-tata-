#!/usr/bin/env bash
# Génère la clé de signature Android (à faire UNE SEULE FOIS) et affiche les 4 secrets GitHub à créer.
# ⚠️ Sans cette clé, impossible de mettre à jour l'appli sur les téléphones déjà installés. SAUVEGARDE-LA (clé USB + coffre de mots de passe).
set -euo pipefail
cd "$(dirname "$0")/.."
command -v keytool >/dev/null || { echo "keytool introuvable : installe un JDK 17+ (https://adoptium.net)"; exit 1; }
[ -f cheztata.keystore ] && { echo "cheztata.keystore existe déjà : je ne l'écrase pas."; exit 1; }

PASS="$(openssl rand -base64 24 | tr -d '/+=' | cut -c1-24)"
keytool -genkeypair -v -keystore cheztata.keystore -alias cheztata -keyalg RSA -keysize 2048 -validity 10000 \
  -storepass "$PASS" -keypass "$PASS" -dname "CN=Chez Tata, O=Chez Tata, L=Brazzaville, C=CG"

cat <<MSG

✅ cheztata.keystore créé (déjà ignoré par git).

GitHub → Settings → Secrets and variables → Actions → New repository secret :
  ANDROID_KEYSTORE_BASE64    $(base64 -w0 cheztata.keystore 2>/dev/null || base64 cheztata.keystore | tr -d '\n')
  ANDROID_KEYSTORE_PASSWORD  $PASS
  ANDROID_KEY_ALIAS          cheztata
  ANDROID_KEY_PASSWORD       $PASS

Note ce mot de passe ailleurs maintenant : il ne sera plus affiché.
MSG
