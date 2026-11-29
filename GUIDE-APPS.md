# Chez Tata — Les 3 applis, notifications, Face ID, hors-ligne

Identifiant des applis : `com.cheztata.cg` · nom : **Chez Tata** · orange `#EA580C`.

## 1. Le plus simple : tout construire sur GitHub (aucun Mac, ni Android Studio, ni Rust à installer)

1. Mets le dossier sur GitHub, puis ajoute les secrets (*Settings → Secrets and variables → Actions*) :
   `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`
   (créés par `./scripts/make-keystore.sh`) · optionnels : `GOOGLE_SERVICES_JSON` (push Android), `VITE_VAPID_PUBLIC_KEY` (push navigateur).
2. `git tag v2.0.0 && git push --tags` (ou *Actions → Construire les applis → Run workflow*).
3. ~25 min plus tard, l'onglet **Releases** contient : `ChezTata.apk` · `ChezTata.aab` (Play Store) · **`ChezTata.msi`** (Windows, Tauri) · `ChezTata-Setup.exe` (Windows, Electron) · `ChezTata.dmg` · `ChezTata.AppImage` · `SHA256SUMS.txt`.
4. Colle les liens dans **Admin → Paramètres → Applications à télécharger** : la page `/telecharger` s'actualise (version, date, poids, QR Code).
5. **iPhone** : voir §2-B (compte Apple Developer obligatoire, 99 $/an).

## 2. Les commandes, une par une (si tu construis sur ton ordinateur)

Pour tout : `npm install` puis un fichier `.env` Supabase **avant** chaque `npm run build` (sinon l'appli part en mode démo).

### A. Android — APK + AAB (Capacitor)
```bash
npm install
npm run build
npx cap add android                      # une seule fois
npx capacitor-assets generate --android --iconBackgroundColor "#EA580C" --splashBackgroundColor "#EA580C"   # icône + splash orange/logo blanc (dossier assets/)
# Notifications : copie google-services.json (Firebase) dans android/app/
npx cap sync android
npx cap open android                     # Android Studio
cd android && ./gradlew assembleDebug    # APK de test : android/app/build/outputs/apk/debug/app-debug.apk
# Play Store : ./scripts/make-keystore.sh (clé de signature, à sauvegarder !) puis
./gradlew bundleRelease                  # → android/app/build/outputs/bundle/release/app-release.aab
```
Plugins déjà branchés : PushNotifications, Biometric (`@capgo/capacitor-native-biometric`), SplashScreen, StatusBar.

### B. iPhone — IPA (Capacitor)
```bash
npm install
npm run build
npx cap add ios
npx capacitor-assets generate --ios --iconBackgroundColor "#EA580C" --splashBackgroundColor "#EA580C"
npx cap sync ios
npx cap open ios                         # Xcode (Mac)
```
Xcode : *Signing & Capabilities* → ton Team Apple → Bundle ID `com.cheztata.cg` → **+ Capability : Push Notifications** → `Info.plist` : `NSFaceIDUsageDescription` = « Se connecter rapidement à Chez Tata avec Face ID » → **Product → Archive → Distribute App → App Store Connect** (ou *Ad Hoc* pour un `.ipa`).

**Sans Mac : Codemagic** (codemagic.io, gratuit pour démarrer) — le fichier `codemagic.yaml` est déjà prêt :
1. Connecte ton dépôt GitHub · 2. *Teams → Integrations → App Store Connect* : ajoute ta clé API, nomme-la **Chez Tata** · 3. Crée le groupe de variables **cheztata** (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) · 4. Lance le workflow *ios-testflight* → l'IPA part dans TestFlight.
⚠️ Un iPhone n'installe pas un `.ipa` téléchargé sur un site : il faut **TestFlight** ou l'**App Store**. Mets ce lien dans le champ « iPhone » de l'admin. (EAS Build est pour Expo / React Native : ici, utilise Codemagic.)

### C. Windows — .msi (Tauri)
```bash
# 1) une seule fois : Rust (https://rustup.rs), « Outils de build C++ » Visual Studio, WebView2 (déjà dans Windows 11)
npm install
npm run build
npx tauri build
#   → src-tauri/target/release/bundle/msi/Chez Tata_2.0.0_x64_fr-FR.msi   (+ un installateur .exe NSIS)
npx tauri dev                            # pour essayer sans installer
```
Fenêtre 1200×800, icône orange, menu **Chez Tata → Accueil / Menu / Suivi**, le client commande comme sur téléphone. Si l'écran reste blanc : dans `src-tauri/tauri.conf.json`, mets `"csp": null` et signale-le-moi.

## 3. Page de téléchargement `/telecharger`
Boutons Android / iPhone / PC (l'appareil du visiteur passe en premier), version, poids, date, **QR Code** par appli. Tout se règle dans **Admin → Paramètres** (liens, version, date, poids, photos du site, numéros Airtel / MTN, frais, horaires).
Un bouton sans lien affiche « Bientôt disponible ». Les liens doivent commencer par `https://`.

## 4. Notifications : push + message WhatsApp
Le client les active sur la page de succès de sa commande. Quand l'admin passe la commande en **En préparation**, **En livraison**, **Livrée** (ou rejette le paiement), la fonction `notify-status` envoie : une notification push (si activée) + un message WhatsApp (si coché). Chaque canal non configuré est ignoré, sans erreur.

| Canal | Mise en place (une fois) | Secret Supabase |
|---|---|---|
| Push Android | Firebase → projet → ajouter l'appli Android `com.cheztata.cg` → `google-services.json` (secret GitHub `GOOGLE_SERVICES_JSON`) · Paramètres → Comptes de service → *Générer une clé* | `FCM_SERVICE_ACCOUNT` (le JSON) |
| Push iPhone | même projet Firebase → appli iOS → clé APNs (.p8) importée dans Firebase → `GoogleService-Info.plist` dans `ios/App/App/` + ajout de `FirebaseMessaging` dans `AppDelegate` (étape native Xcode) | idem |
| WhatsApp | developers.facebook.com → app *Business* → produit **WhatsApp** → *Phone number ID* + jeton permanent (utilisateur système) → créer le modèle **`statut_commande`**, catégorie *Utilitaire*, langue *fr*, texte : `Chez Tata 🍽️ — Commande {{1}} : {{2}}` | `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID`, `WHATSAPP_TEMPLATE=statut_commande` |
| Push navigateur | `npx web-push generate-vapid-keys` → clé publique dans `VITE_VAPID_PUBLIC_KEY` (Vercel + `.env`) | `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` |

```bash
npx supabase secrets set FCM_SERVICE_ACCOUNT="$(cat compte-service.json)" WHATSAPP_TOKEN=... WHATSAPP_PHONE_ID=... WHATSAPP_TEMPLATE=statut_commande
```
Les déclencheurs sont installés par les migrations (secret généré dans la base) ; il ne reste qu'à exécuter `supabase/functions-url.generated.sql` une fois. Vérifie un envoi : Admin → Journaux → `security_logs` → ligne `notif_envoyee` (détail : push OK/KO, WhatsApp envoyé ou erreur).
Sur le Congo, le numéro WhatsApp du client est `242` + ses 9 chiffres (06 / 05 / 04…), ajouté automatiquement. WhatsApp exige l'accord du client : la case « message WhatsApp » est cochée par lui sur la page de succès.

## 5. Face ID / empreinte / PIN — ce que c'est, et ce que ce n'est pas
- **Client** : après sa 1re commande, il peut enregistrer nom / téléphone / adresse **sur son téléphone** ; la commande suivante se remplit en 1 clic avec Face ID / empreinte. Le client n'a ni compte ni mot de passe : le menu n'est jamais bloqué.
- **Admin** : après la 1re connexion, Face ID / empreinte (ou PIN à 4 chiffres si l'appareil n'en a pas) rouvre l'admin en 1 clic. Reverrouillage après 2 min en arrière-plan. **Valider un paiement redemande toujours le mot de passe.**
- Android / iPhone : biométrie native du système. Navigateur / PC : WebAuthn (Windows Hello, Touch ID…), sinon PIN.
- C'est un **verrou local de l'appareil** (comme une appli de banque), pas une authentification serveur : le mot de passe admin (10 caractères minimum) reste la vraie protection. PIN : 5 erreurs = blocage 30 min.

## 6. Hors-ligne
Le menu s'affiche sans connexion (dernier menu mémorisé). Si le réseau coupe au moment d'envoyer une commande, elle est gardée sur le téléphone (avec la capture de paiement) puis envoyée automatiquement au retour du réseau. Les règles de sécurité (code unique, montant exact, 3 commandes / heure) s'appliquent à l'envoi.

## 7. Sécurité — ce qui est appliqué, et où
| Exigence | Où |
|---|---|
| Mot de passe admin haché (bcrypt), jamais en clair | Supabase Auth |
| 5 essais par jour puis blocage 30 min · journal avec IP · e-mail d'alerte | Edge Function `admin-login` + table `admin_attempts` |
| Confirmation du mot de passe avant chaque validation de paiement | Admin → Commandes |
| Code de transaction unique · montant EXACT · numéro 06 / 05 / 04 (9 chiffres) · 3 commandes / h / numéro | SQL `creer_commande` (impossible à contourner depuis le navigateur) |
| PIN Mobile Money jamais demandé ni stocké (un « code de transaction » de 4–5 chiffres est refusé) | SQL `creer_commande` + formulaire |
| Qui / quand / IP / action pour toutes les actions | table `security_logs` (Admin → Journaux) |
| Question de sécurité (« Combien font 2+3 ? ») après 2 échecs | formulaire de paiement + connexion admin |
| E-mail à chaque commande, paiement, tentative de fraude | `notify-admin` |

Limite connue : la question de sécurité est côté navigateur (elle freine les robots simples, pas un attaquant déterminé) ; les vraies protections sont celles de la base de données. Active aussi le **CAPTCHA Supabase** (Authentication → Attack Protection) : il protège l'API de connexion directe.

## 8. Dépannage
| Symptôme | Cause / solution |
|---|---|
| `npm install` échoue sur `@capgo/capacitor-native-biometric` | Vérifie la version compatible avec ta version de Capacitor (`npm view @capgo/capacitor-native-biometric versions`) et ajuste `package.json` |
| Pas de Face ID dans l'appli | Face ID / empreinte non configuré dans les réglages du téléphone → le PIN est proposé à la place |
| Pas de notification | `google-services.json` absent à la construction, secret `FCM_SERVICE_ACCOUNT` manquant, ou client qui a refusé la permission (WhatsApp part quand même) |
| WhatsApp : `échec` dans `security_logs` | Modèle non approuvé par Meta, mauvais `PHONE_ID`, ou jeton expiré |
| `/telecharger` affiche « Bientôt disponible » | Liens vides : Admin → Paramètres → Applications à télécharger |
