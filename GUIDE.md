# Chez Tata — Guide complet (Brazzaville)

> ⚠️ **Mise à jour 1.1** : pour le déploiement (Supabase + Vercel + applis Android/PC + page de téléchargement) suis **`docs/DEPLOIEMENT.md`**, qui remplace les sections Netlify / « Grand Code à 6 chiffres » ci-dessous. Le compte admin est désormais protégé par un **mot de passe fort (10 caractères min.)**.

> Stack livrée : **React + Vite + Tailwind** (SPA, routage par `#`), **Supabase** (base, auth, storage, RLS),
> **PWA** puis **Capacitor** (APK Android). Sans `.env`, l'app tourne en **mode démo** (données dans le navigateur).

## 1. Les 2 liens

| Lien | Usage |
|---|---|
| `https://www.cheztata.cg/` | Site client (accueil `#/`, menu `#/menu`, panier `#/panier`, suivi `#/suivi`) |
| `https://www.cheztata.cg/admin-cheztata` | **Dashboard admin — à garder pour toi seul** (aucun lien visible sur le site) |

En local / aperçu : `…/#/admin-cheztata`. En production sur Vercel, `vercel.json` (déjà fourni) renvoie `/admin-cheztata` vers l'app.

## 2. Fichiers exacts

```
index.html                       titre, PWA, polices
capacitor.config.json            appId com.cheztata.cg, splash orange, push
public/manifest.json             manifest PWA
public/sw.js                     service worker (menu hors-ligne)
vercel.json                      réécriture /admin-cheztata + en-têtes de sécurité (CSP, HSTS…)
public/telecharger.html          page de téléchargement des applis
public/icons/icon-512.png        icône Chez Tata
.env.example                     variables Supabase
supabase/schema.sql              ⭐ SQL COMPLET (tables, RLS, RPC, storage, seed)
supabase/functions/notify-admin  e-mail auto (commande + paiement)
src/config.ts                    ⭐ TODO numéros Airtel / MTN, plats par défaut, quartiers
src/lib/api/demo.ts              mode démo (mêmes règles de sécurité que le SQL)
src/lib/api/supabase.ts          mode Supabase
src/lib/pricing.ts               calcul prix (promo, fidélité, livraison)
src/lib/validation.ts            téléphone 06/05/04, code transaction, images
src/pages/{Home,Menu,Cart,Track}.tsx
src/admin/*                      Commandes, Plats, Modules, Stats, Livreurs, Paramètres, Journaux
```

## 3. Mettre ton numéro Airtel Money / MTN MoMo

```ts
// src/config.ts
// TODO : Mettre ici ton numéro Airtel Money et MTN MoMo Chez Tata
airtel_numero: "05 000 00 00",
mtn_numero:    "06 000 00 00",
```
Même TODO dans `supabase/schema.sql` (section 8). **Ensuite tu pourras les changer sans coder** : Admin → Paramètres.

## 4. Brancher Supabase (production)

1. Crée un projet sur supabase.com.
2. **SQL Editor** → colle **tout** `supabase/schema.sql` → *Run* (une seule fois).
3. **Authentication → Users → Add user** : e-mail `verlandndinga885@gmail.com`, mot de passe = **ton Grand Code (6 chiffres)**, coche *Auto Confirm*.
4. **Authentication → Providers → Email** : *Minimum password length* = **6**. Désactive « Allow new users to sign up » (personne d'autre ne doit pouvoir créer de compte).
5. **Project Settings → API** : copie URL + anon key dans `.env` (copie de `.env.example`) :
   ```
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJ...
   ```
6. `npm run build` → publie le dossier `dist/` (Netlify / Cloudflare Pages / Vercel), avec les 2 variables d'environnement.
7. **E-mails automatiques** (à chaque commande + chaque paiement) :
   ```bash
   supabase functions deploy notify-admin --no-verify-jwt
   supabase secrets set RESEND_API_KEY=re_xxx WEBHOOK_SECRET=un_long_secret
   ```
   Puis **Database → Webhooks → Create** : 2 webhooks `INSERT` (table `commandes` et table `paiements`) → *Supabase Edge Function* `notify-admin`, avec l'en-tête `x-webhook-secret: un_long_secret`.
   Crée un compte resend.com et vérifie ton domaine (ex. `cheztata.cg`) puis change l'expéditeur dans `index.ts`.

### Sécurité en place (côté base de données — impossible à contourner depuis le navigateur)

| Règle | Où |
|---|---|
| Code de transaction unique (`unique` + contrôle) | `commandes.code_transaction`, `creer_commande()` |
| Montant = total EXACT (recalculé sur le serveur depuis les prix en base) | `creer_commande()` |
| Téléphone congolais 06/05/04 + 9 chiffres (aussi `check` SQL) | `creer_commande()`, table `commandes` |
| Rate limiting : max 3 commandes / heure / numéro (+ blocage après 10 refus/h) | `creer_commande()` |
| Aucun PIN : jamais demandé ni stocké ; les codes de 4–5 chiffres sont refusés | `creer_commande()` + UI |
| Journal de CHAQUE paiement (accepté / refusé / validé / rejeté) | table `payments_logs` |
| E-mail admin à chaque commande + paiement | Webhooks + `notify-admin` |
| RLS : le client n'a **aucun** accès direct aux commandes ; il suit la sienne via `suivre_commande(numéro, téléphone)` | policies + RPC |
| Admin = e-mail présent dans `admins` + session Supabase ; double confirmation par Grand Code avant « Valider Paiement » | `is_admin()`, `admin_action()` |
| Captures de paiement dans un bucket **privé** (liens signés 1 h, visibles seulement par l'admin) | storage `preuves` |

⚠️ **Mode démo = pas sécurisé** (tout est dans le navigateur). N'utilise jamais le mode démo avec de vrais clients.
⚠️ Un Grand Code à 6 chiffres est faible face à un robot : Supabase limite déjà les tentatives de connexion ; active en plus **CAPTCHA** (Authentication → Attack Protection) et garde l'URL admin secrète.

## 5. PWA (étape 1)

Déjà incluse : `manifest.json`, icône, `sw.js` (le menu reste consultable hors-ligne, le dernier menu est mémorisé), bouton **« Installer l'appli »** (en-tête / menu latéral ; iPhone : message « Partager → Sur l'écran d'accueil »).
Teste avec Chrome → DevTools → *Lighthouse → PWA*. Le site doit être servi en **HTTPS**.

## 6. Capacitor → APK Android (étape 2)

`appId = com.cheztata.cg`, `appName = Chez Tata`, plugins `PushNotifications` + `SplashScreen` (fond orange `#EA580C`) — voir `capacitor.config.json`. Les paquets sont déjà installés.

```bash
npm install
npm run build                       # génère dist/
npx cap add android                 # une seule fois
npx cap sync android                # à refaire après chaque build

# Icône + splash orange (met icon-only.png 1024x1024 et splash.png 2732x2732 dans /assets)
mkdir -p assets && cp public/icons/icon-512.png assets/icon-only.png && cp public/icons/icon-512.png assets/splash.png
npx @capacitor/assets generate --android --iconBackgroundColor "#EA580C" --splashBackgroundColor "#EA580C"
npx cap sync android

# APK de test (installable sur ton téléphone)
cd android && ./gradlew assembleDebug
#   → android/app/build/outputs/apk/debug/app-debug.apk

# Ou ouvrir dans Android Studio
npx cap open android
```

**Notifications push (FCM)** : crée un projet Firebase → ajoute l'app Android `com.cheztata.cg` → télécharge `google-services.json` dans `android/app/` → `npx cap sync android`. Le token est récupéré dans `src/lib/native.ts` (TODO : l'enregistrer dans Supabase, puis envoyer les push depuis une Edge Function quand le statut change).

**APK / AAB signé pour le Play Store**
```bash
keytool -genkey -v -keystore cheztata.keystore -alias cheztata -keyalg RSA -keysize 2048 -validity 10000
# Android Studio : Build > Generate Signed Bundle / APK > Android App Bundle (.aab)
# ou en ligne de commande après avoir configuré la signature dans android/app/build.gradle :
cd android && ./gradlew bundleRelease
#   → android/app/build/outputs/bundle/release/app-release.aab
```
⚠️ **Sauvegarde `cheztata.keystore` et ses mots de passe** (sans eux, impossible de mettre l'appli à jour). Ne le mets JAMAIS sur Git.

## 7. Checklist publication Play Store

- [ ] Compte **Google Play Console** (frais uniques ≈ 25 $) + vérification d'identité
- [ ] Nom : **Chez Tata**, package `com.cheztata.cg`, `versionCode` / `versionName` incrémentés (`android/app/build.gradle`)
- [ ] Fichier **.aab signé** (pas l'APK debug) + Play App Signing activé
- [ ] Icône 512×512, **image de présentation 1024×500**, 2 à 8 captures d'écran téléphone (menu, panier, suivi)
- [ ] Description courte (80 car.) + longue, en **français**, catégorie *Alimentation et boissons*
- [ ] **Politique de confidentialité** (URL publique) : données collectées = nom, téléphone, adresse, capture de paiement ; aucune donnée de carte ni PIN
- [ ] Formulaire **Sécurité des données** + **Classification du contenu** + public cible (18+ / tous)
- [ ] Déclarer que l'appli vend des biens physiques livrés : le paiement Mobile Money manuel est autorisé (pas de contenu numérique)
- [ ] `google-services.json` ajouté (notifications) + permission notifications Android 13 testée
- [ ] Test sur 2 téléphones réels (Android 8+ et récent), réseau 3G/4G lent, mode avion (menu hors-ligne)
- [ ] Numéros Airtel / MTN + WhatsApp **réels** dans Admin → Paramètres
- [ ] Mode démo désactivé : `.env` Supabase présent **avant** `npm run build`
- [ ] Grand Code changé (≠ 123456), compte admin Supabase créé, inscription publique désactivée
- [ ] Test interne (*Internal testing*) avec 5 amis → *Production* → attendre la validation Google (1 à 7 jours)

## 8. ✅ Checklist de test (5 minutes)

1. **Admin** → ouvre `/#/admin-cheztata` → connecte-toi (e-mail + Grand Code).
2. Onglet **Plats → Nouveau Plat** : photo, nom « Poulet DG », description, prix 6 000, catégorie, Disponible = oui → *Ajouter*.
3. Ouvre le **site client** (autre onglet) → le plat apparaît dans **Menu** sans recharger (≤ 15 s).
4. **Client** : ajoute 1 « Poulet DG » + 1 « Brochettes » → *Voir mon panier* → total = 6 000 + 2 500 + 1 000 livraison = **9 500 FCFA**.
5. Étape 2 : nom, téléphone `06 123 45 67`, quartier Moungali, adresse → *Passer au paiement*.
6. Étape 3 : choisis **Airtel Money**, note la référence `TATA-XXXXXX`. Remplis : numéro payeur `05 111 22 33`, code de transaction `MP240101.1234.A12345`, montant **9500**, capture d'écran → *J'ai payé, envoyer*.
7. Page succès : « Commande reçue, en attente de validation » + numéro + temps estimé → *Suivre ma commande* (statut **Reçue**).
8. **Tests de sécurité** (doivent être REFUSÉS) : même code de transaction ; montant 9000 ; téléphone `07…` ; 4e commande en 1 h avec le même numéro.
9. **Admin → Commandes** : la commande est en tête (bip + badge). Ouvre la capture → **Valider Paiement** → saisis le Grand Code.
10. Vérifie : statut **« En préparation »** côté admin ET côté client (la page de suivi se met à jour toute seule en ≤ 5 s).
11. Admin : assigne un livreur → **Passer en Livraison** → **Marquer Livrée** → le suivi passe à « Livrée » (+ formulaire d'avis).
12. Admin → **Journaux** : toutes les tentatives (acceptées, refusées, validées) et les e-mails sont listés ; **Stats** : vente du jour = 9 500 FCFA.
13. Admin → **Modules** : active « Promotions -20 % » → le prix baisse dans le panier ; crée le code `TATA10` et teste-le.

## 9. Nouveautés v2 — checklist de test finale

**TODO avant d'ouvrir au public** : `src/config.ts` → `// TODO : Mettre ici ton numéro Airtel Money et MTN MoMo Chez Tata`
(ou, sans coder : Admin → Paramètres → numéros Airtel / MTN / WhatsApp).

1. **Carte Poulet Mayo** : description sur 2 lignes max avec « … », prix en FCFA gras orange, temps, bouton **+ Ajouter** ; rien n'est caché par la barre du bas ; bouton Commander central 56 px avec le nombre d'articles.
2. **Face ID / empreinte** (sur téléphone, en appli ou en HTTPS) : passe une commande → sur la page de succès, *Activer Face ID / Empreinte* ; relance la commande suivante → *Remplir avec Face ID* (1 clic). Admin : connecte-toi → on te propose d'activer Face ID / PIN ; ferme et rouvre l'admin → écran de verrouillage. Sans Face ID sur l'appareil : PIN à 4 chiffres proposé.
3. **Mode sombre** : bouton soleil / lune en haut à droite → fond #1A1A1A, cartes #262626 ; ferme et rouvre l'appli : le choix est gardé.
4. **Admin → Plats → Nouveau Plat** (photo, nom, description, prix, catégorie, Disponible) ; bouton **RUPTURE** en 1 clic ; **Paramètres** : numéros, frais, horaires, photos du site, liens des applis.
5. **Commander + payer manuellement + valider** (voir §8). Sécurité : 2 refus d'affilée → *question de sécurité* (« Combien font 3+4 ? ») ; 5 mots de passe admin faux → blocage 30 min (Admin → Journaux → `security_logs` : qui, quand, IP, action) ; e-mail d'alerte à chaque tentative de fraude.
6. **Notifications** : sur la page de succès, *Activer les notifications* ; dans l'admin, passe la commande « En préparation » puis « En livraison » → notification + message WhatsApp.
7. **Hors-ligne** : active le mode avion → le menu s'affiche ; remplis une commande et envoie : « Commande enregistrée » ; désactive le mode avion → elle part toute seule (bandeau + notification « Commande … envoyée »).
8. **Télécharger et installer les 3 applis** : `/telecharger` → Android (APK), iPhone (TestFlight / App Store), Windows (.msi) — voir `docs/GUIDE-APPS.md`.
