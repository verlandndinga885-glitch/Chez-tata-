# Chez Tata — Brazzaville

Commande de plats congolais, paiement Airtel Money / MTN MoMo, suivi en direct, dashboard admin.
React + Vite + Tailwind · Supabase · Vercel · Capacitor (Android/iOS) · Tauri (Windows .msi) · Electron (PC).

- **Mise en ligne complète : [`docs/DEPLOIEMENT.md`](docs/DEPLOIEMENT.md)**
- Guide fonctionnel et tests : [`docs/GUIDE.md`](docs/GUIDE.md)
- **Les 3 applis (Android, iPhone, Windows), notifications, Face ID : [`docs/GUIDE-APPS.md`](docs/GUIDE-APPS.md)**

Nouveautés v2 : mode sombre · filtres (Populaire / Nouveau / Rapide) · Face ID / empreinte / PIN · notifications push + WhatsApp ·
commandes envoyées après coupure réseau · journal `security_logs` (qui, quand, IP) · connexion admin limitée (5 essais puis blocage 30 min) ·
page `/telecharger` modifiable depuis l'admin (liens, version, photos).

```bash
npm install
npm run dev        # http://localhost:5173  (mode démo si pas de .env)
npm run build      # génère dist/
```

Admin : `/admin-cheztata` (en local : `/#/admin-cheztata`).
