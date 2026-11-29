/* Service worker Chez Tata — PWA + menu consultable hors-ligne */
const CACHE = "cheztata-v3";
const SHELL = ["/", "/index.html", "/manifest.json", "/icons/icon-192.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Pages statiques hors appli (téléchargement, confidentialité…) : jamais interceptées ni mises en cache comme l'appli
  const SPA = ["/", "/index.html", "/admin-cheztata", "/admin-cheztata/", "/telecharger"];
  if (req.mode === "navigate" && !SPA.includes(url.pathname)) return;
  if (url.pathname === "/downloads.json") return;

  // Jamais de cache pour l'API Supabase (données toujours fraîches ; le menu est mis en cache par l'app)
  if (url.hostname.endsWith("supabase.co")) return;

  // Pages : réseau d'abord, cache en secours (hors-ligne)
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put("/index.html", copy));
          return res;
        })
        .catch(() => caches.match("/index.html").then((r) => r || caches.match("/")))
    );
    return;
  }

  // Images, polices, scripts : cache d'abord puis mise à jour en arrière-plan
  const cacheable = url.origin === self.location.origin || /pexels\.com|gstatic\.com|googleapis\.com/.test(url.hostname);
  if (!cacheable) return;
  e.respondWith(
    caches.match(req).then((cached) => {
      const net = fetch(req)
        .then((res) => {
          if (res && (res.ok || res.type === "opaque")) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || net;
    })
  );
});

// Notifications push web (commande « En préparation », « En livraison »…)
self.addEventListener("push", (e) => {
  let d = { title: "Chez Tata", body: "Mise à jour de ta commande" };
  try {
    if (e.data) d = { ...d, ...e.data.json() };
  } catch (_) {
    /* message non JSON */
  }
  e.waitUntil(
    self.registration.showNotification(d.title, {
      body: d.body,
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      tag: d.numero || "cheztata",
      data: { numero: d.numero },
    })
  );
});

// Toucher la notification ouvre le suivi de la commande
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const numero = e.notification.data && e.notification.data.numero;
  const url = "/#/" + (numero ? "suivi/" + numero : "suivi");
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if ("focus" in c) {
          c.navigate(url);
          return c.focus();
        }
      }
      return self.clients.openWindow(url);
    })
  );
});
