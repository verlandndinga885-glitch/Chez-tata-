# Chez Tata — mise en ligne sur TON Supabase et TON Vercel

## 1. Supabase — FAIT (projet « Chez Tata »)
| | |
|---|---|
| Projet | **Chez Tata** · région Paris (eu-west-3) · offre gratuite |
| Référence | `ycorzblbzltppanbwwfx` |
| URL | `https://ycorzblbzltppanbwwfx.supabase.co` |
| Clé publique « anon » (c'est la clé du site, pas un secret) | Supabase → Settings → API → *anon public* (je la mets dans Vercel pour toi) |
| Tableau de bord | https://supabase.com/dashboard/project/ycorzblbzltppanbwwfx |

Installé et testé : tables, sécurité (RLS), menu d'exemple (10 plats, 5 catégories, code `TATA10`), photos (buckets `plats` et `preuves`),
journal `security_logs`, 3 fonctions (`admin-login`, `notify-admin`, `notify-status`), déclencheurs e-mails / notifications.
Test de bout en bout réussi : mauvais montant refusé, code de transaction déjà utilisé refusé, commande valide acceptée, journal rempli, notification déclenchée.

### Ce qu'il reste à faire dans Supabase (2 minutes, depuis le tableau de bord)
1. **Créer ton compte admin** — *Authentication → Users → Add user → Create new user* : e-mail `verlandndinga885@gmail.com`, un mot de passe de **10 caractères minimum** (que toi seul connais), coche **Auto Confirm User**.
2. *Authentication → Sign In / Providers* : désactive **Allow new users to sign up** · mot de passe minimum **10**.
3. *Authentication → Attack Protection* : active le **CAPTCHA** (Turnstile ou hCaptcha).
4. *Edge Functions → Secrets* : `RESEND_API_KEY` (compte gratuit sur resend.com) pour recevoir les e-mails de commande / fraude.
5. (Plus tard) WhatsApp / Firebase : voir `docs/GUIDE-APPS.md` §4.

## 2. Vercel — le site
Vercel construit le site depuis GitHub (le plus fiable : chaque modification publiée se met en ligne toute seule).

1. GitHub → **New repository** → nom `cheztata` → *Private* convient → *Create*.
2. Décompresse **`chez-tata-site.zip`** → sur la page du dépôt : *uploading an existing file* → glisse **tout le contenu du dossier** → *Commit changes*.
3. Dis-moi « c'est fait » : je connecte le dépôt à Vercel, j'ajoute les variables Supabase et je lance la mise en ligne.
4. Plus tard, pour les applis (Android, Windows…) : envoie aussi le contenu de `chez-tata-v2.2.zip` dans le même dépôt (les applis se construisent alors toutes seules, voir `docs/GUIDE-APPS.md`).

Variables Vercel (je les ajoute pour toi) : `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY`.
Domaine : *Vercel → Project → Settings → Domains* → `www.cheztata.cg` (ensuite : Supabase → Authentication → URL Configuration → *Site URL* = ton domaine).
