# Chez Tata — Mise en ligne complète (Supabase + Vercel + applis)

Tout est préparé dans ce dossier. Il reste les étapes qui demandent **tes comptes et tes mots de passe** (je ne peux pas les faire à ta place).
Compte le total : ~45 min la première fois.

| Ce que tu obtiens | Où |
|---|---|
| Site client | `https://TON-DOMAINE/` |
| **Admin (ajouter / retirer des articles, commandes…)** | `https://TON-DOMAINE/admin-cheztata` → onglet **Plats** |
| Page de téléchargement des applis | `https://TON-DOMAINE/telecharger` |
| Politique de confidentialité (exigée par le Play Store) | `https://TON-DOMAINE/confidentialite` |

## 0. Comptes nécessaires

- **Supabase** (gratuit pour démarrer) — supabase.com
- **Vercel** (gratuit) — vercel.com
- **GitHub** (gratuit) — construit les applis Android/PC dans le cloud (pas besoin de Mac, ni d'Android Studio)
- *(optionnel)* **Resend** pour les e-mails de commande — resend.com
- *(optionnel)* **Google Play** (≈ 25 $ une fois) · **Apple Developer** (99 $/an, seulement pour l'App Store)

## 1. Supabase (base de données, sécurité, photos)

1. Crée un projet sur supabase.com (note le **mot de passe de la base**).
2. Sur ton ordinateur, dans ce dossier :
   ```bash
   npm install
   ./scripts/setup-supabase.sh
   ```
   Le script te demande 3 informations (access token, project ref, mot de passe base) puis applique **toutes** les migrations
   (`supabase/migrations/`), déploie les 3 fonctions (e-mails, connexion admin, notifications) et génère `supabase/functions-url.generated.sql`.
3. Supabase → **SQL Editor** → colle le contenu de `supabase/functions-url.generated.sql` (1 ligne, aucun secret) → *Run* : active les e-mails d'alerte et les notifications. Le secret des webhooks est généré dans la base.
4. Crée **ton compte admin** (la clé *service_role* est dans Supabase → Settings → API ; ne la mets jamais ailleurs que dans cette commande) :
   ```bash
   SUPABASE_URL=https://xxxx.supabase.co SUPABASE_SERVICE_ROLE_KEY=eyJ... node scripts/create-admin.mjs ton@email.com
   ```
   Mot de passe : **10 caractères minimum, lettres + chiffres** (plus de code à 6 chiffres : trop facile à deviner par un robot).
5. Supabase → **Authentication → Sign In / Providers** : désactive **« Allow new users to sign up »**.
6. Supabase → **Authentication → Attack Protection** : active le **CAPTCHA** (Cloudflare Turnstile, gratuit).
7. Supabase → **Settings → API** : garde sous la main **Project URL** et la clé **anon public**.

> Tu avais déjà exécuté l'ancien `schema.sql` ? Aucun souci : les migrations sont rejouables sans erreur et ne dupliquent pas tes plats.

## 2. Vercel (le site)

**Option A — 1 commande**
```bash
./scripts/setup-vercel.sh      # demande l'URL Supabase + la clé anon, puis déploie en production
```

**Option B — automatique à chaque modification (recommandé ensuite)**
1. Mets le dossier sur GitHub (`git init && git add . && git commit -m "Chez Tata" && git push`).
2. Vercel → *Add New Project* → importe le dépôt (Vite est détecté ; `vercel.json` règle le reste).
3. *Environment Variables* : `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` (Production + Preview) → *Deploy*.

**Domaine** : Vercel → Project → Settings → Domains → ajoute `www.cheztata.cg` (et suis les DNS indiqués).

Déjà configuré dans `vercel.json` : réécriture de `/admin-cheztata`, HTTPS forcé (HSTS), politique CSP stricte (scripts uniquement depuis ton site),
anti-clickjacking, pas de cache sur l'admin, admin invisible pour Google.

## 3. Gérer les articles (plats)

Va sur `https://TON-DOMAINE/admin-cheztata` → connecte-toi → **Plats** :
- **Nouveau Plat** : photo, nom, description, prix, catégorie, badge → *Ajouter* (visible tout de suite sur le site).
- **Modifier**, **Dupliquer**, **Supprimer** (corbeille), bouton vert/rouge **Disponible / RUPTURE**.
- Barre de **recherche** et **filtre par catégorie**.
- Catégories : créer / supprimer en haut de la page.
- Chaque ajout / modification / suppression est enregistré dans la table `admin_audit` (qui, quoi, quand).
- Déconnexion automatique après 20 min d'inactivité.

## 4. Les applis (Android, PC) + page de téléchargement

Tout se construit **dans le cloud GitHub**, tu n'installes rien.

1. **Clé Android** (une seule fois, **sauvegarde-la** : sans elle impossible de mettre à jour l'appli) :
   ```bash
   ./scripts/make-keystore.sh      # affiche 4 valeurs à copier dans GitHub
   ```
2. GitHub → dépôt → *Settings → Secrets and variables → Actions* :
   - Secrets : `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`
   - *(optionnel, notifications push)* secret `GOOGLE_SERVICES_JSON` = contenu du `google-services.json` Firebase de l'appli `com.cheztata.cg`
   - Variable (onglet *Variables*) : `SITE_URL` = `https://www.cheztata.cg/`
3. Lance la construction :
   ```bash
   git tag v1.1.0 && git push --tags
   ```
   (ou GitHub → *Actions → Construire les applis → Run workflow*). ~20 min plus tard, l'onglet **Releases** contient :
   `ChezTata.apk` · `ChezTata.aab` (Play Store) · `ChezTata.msi` (Windows, Tauri) · `ChezTata-Setup.exe` (Windows, Electron) · `ChezTata.dmg` (Mac) · `ChezTata.AppImage` (Linux) · `SHA256SUMS.txt`.
4. **Active la page de téléchargement** `/telecharger` (3 boutons Android / iPhone / PC + QR Code, l'appareil du visiteur est mis en avant). Deux façons :
   - **Sans coder** : Admin → **Paramètres → Applications à télécharger** → colle le lien de chaque fichier (ex. `https://github.com/TON-COMPTE/TON-DEPOT/releases/latest/download/ChezTata.apk`), la version, la date, le poids. Enregistre : c'est en ligne tout de suite.
   - Ou dans `public/downloads.json` : `"base": "https://github.com/TON-COMPTE/TON-DEPOT/releases/latest/download/"` puis redéploie (utilisé quand le champ de l'admin est vide).
   ⚠️ Le dépôt doit être **public** pour que le public puisse télécharger les Releases (dépôt privé = téléchargement refusé).
   Si tu veux garder le code privé : crée un second dépôt public `cheztata-releases` et publie les fichiers dedans.

### Notifications (push + WhatsApp) et connexion admin protégée
Voir **`docs/GUIDE-APPS.md` §4** : Firebase (push Android/iPhone), Meta WhatsApp Cloud API (messages), clés Web Push (navigateur).
`./scripts/setup-supabase.sh` déploie déjà les fonctions `admin-login` (5 essais puis blocage 30 min, journal + IP) et `notify-status`,
et génère les webhooks (statut de commande → client ; fraude → e-mail). Les canaux non configurés sont simplement ignorés.

### iPhone / iPad
- **Maintenant, sans compte Apple** : installation depuis Safari (*Partager → Sur l'écran d'accueil*). La page `/telecharger` l'explique ; c'est une vraie appli plein écran avec icône.
- **App Store (appli native)** : obligatoire d'avoir un compte **Apple Developer (99 $/an)**. Le workflow vérifie déjà que l'appli iPhone compile
  (job `ios`). Quand tu auras le compte, dis-le-moi : je configure la signature + l'envoi automatique vers TestFlight.
  Puis mets l'URL App Store dans `downloads.json` → `stores.appstore`.

### Avertissements Windows / Mac
Les installateurs ne sont pas encore « signés » (certificats payants) : Windows affiche *« Informations complémentaires → Exécuter quand même »*, le Mac demande *clic droit → Ouvrir*. C'est expliqué sur la page de téléchargement.

### Play Store
Voir la checklist de `docs/GUIDE.md` §7. Envoie `ChezTata.aab`, l'URL `https://TON-DOMAINE/confidentialite` comme politique de confidentialité.

## 5. Checklist sécurité (à cocher avant d'ouvrir au public)

- [ ] Compte admin créé avec `create-admin.mjs`, mot de passe fort et unique
- [ ] Inscription publique **désactivée** + **CAPTCHA** activé (Supabase)
- [ ] Clé `service_role` jamais copiée dans Vercel, GitHub ni le code (seulement l'URL + la clé *anon*)
- [ ] `.env` jamais publié (déjà dans `.gitignore`, comme `*.keystore`)
- [ ] Numéros Airtel / MTN / WhatsApp réels dans Admin → Paramètres
- [ ] Test complet commande → paiement → validation (`docs/GUIDE.md` §8), y compris les refus (même code, mauvais montant, 4e commande)
- [ ] Mode démo **jamais** utilisé avec de vrais clients (le workflow refuse de construire les applis sans clés Supabase)
- [ ] Sauvegarde de `cheztata.keystore` + son mot de passe (2 endroits différents)
- [ ] Supabase → Database → Backups / plan Pro si le volume de commandes augmente

## 6. Dépannage rapide

| Symptôme | Cause / solution |
|---|---|
| `/admin-cheztata` affiche le site client | `vercel.json` non déployé : redéploie ; en local utilise `/#/admin-cheztata` |
| « Ce compte n'est pas administrateur » | Relance `create-admin.mjs` avec le même e-mail (il l'ajoute à la table `admins`) |
| Bandeau « Mode démo » en production | `VITE_SUPABASE_*` absentes sur Vercel **avant** le build : ajoute-les puis redéploie |
| Photos de plats qui ne s'affichent pas | Domaine d'image absent de la CSP (`vercel.json` → `img-src`) |
| Le workflow Android échoue sur la signature | Les 4 secrets `ANDROID_*` manquent ou sont mal copiés (relance `make-keystore.sh` seulement si tu n'as jamais publié l'appli) |
| Pas d'e-mail à la commande | `supabase/functions-url.generated.sql` non exécuté, ou clé Resend absente (`supabase secrets set RESEND_API_KEY=...`) |
