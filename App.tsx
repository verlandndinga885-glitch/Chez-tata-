import { lazy, Suspense, useEffect } from "react";
import { Shell } from "./components/Layout";
import { Toaster } from "./components/Toaster";
import { useRoute } from "./lib/router";
import { toast } from "./components/Toaster";
import { flushQueue } from "./lib/offlineQueue";
import Home from "./pages/Home";
import MenuPage from "./pages/Menu";
import { CartProvider } from "./store/cart";
import { MenuProvider } from "./store/menu";

// Le dashboard est séparé du site client (lien privé : #/admin-cheztata)
const AdminApp = lazy(() => import("./admin/AdminApp"));
// Pages secondaires chargées à la demande : l'accueil et le menu s'ouvrent plus vite en 3G
const CartPage = lazy(() => import("./pages/Cart"));
const TrackPage = lazy(() => import("./pages/Track"));
const DownloadPage = lazy(() => import("./pages/Download"));

/** Envoie les commandes gardées hors-ligne dès que la connexion revient. */
function QueueSync() {
  useEffect(() => {
    const run = async () => {
      const r = await flushQueue();
      r.sent.forEach((c) => toast(`✅ Commande ${c.numero} envoyée !`));
      r.refused.forEach((x) => toast(`Commande ${x.numero} refusée : ${x.message}`, "err"));
    };
    run();
    window.addEventListener("online", run);
    const t = setInterval(run, 30_000);
    return () => {
      window.removeEventListener("online", run);
      clearInterval(t);
    };
  }, []);
  return null;
}

export default function App() {
  const route = useRoute();
  const isAdmin = route.path === "/admin-cheztata";

  let page;
  if (route.path === "/menu") page = <MenuPage route={route} key={route.query.toString()} />;
  else if (route.path === "/panier") page = <CartPage />;
  else if (route.path === "/telecharger") page = <DownloadPage />;
  else if (route.path.startsWith("/suivi")) page = <TrackPage route={route} />;
  else page = <Home />;

  return (
    <MenuProvider>
      <CartProvider>
        <Toaster />
        <QueueSync />
        {isAdmin ? (
          <Suspense fallback={<div className="flex min-h-screen items-center justify-center bg-stone-950 text-orange-400">Chargement…</div>}>
            <AdminApp />
          </Suspense>
        ) : (
          <Shell route={route}>
            <Suspense fallback={<div className="p-10 text-center text-stone-500">Chargement…</div>}>{page}</Suspense>
          </Shell>
        )}
      </CartProvider>
    </MenuProvider>
  );
}
