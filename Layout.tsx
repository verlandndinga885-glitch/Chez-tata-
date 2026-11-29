import { useState, type ReactNode } from "react";
import { Download, Home, Menu as MenuIcon, MessageCircle, Moon, PackageSearch, ShoppingBag, Sun, UtensilsCrossed, WifiOff, X } from "lucide-react";
import { go, href, type Route } from "../lib/router";
import { fcfa, waLink } from "../lib/format";
import { quote } from "../lib/pricing";
import { useInstall, useOnline } from "../lib/pwa";
import { useTheme } from "../lib/theme";
import { useQueueCount } from "../lib/offlineQueue";
import { useCart, useCartLines } from "../store/cart";
import { useMenu } from "../store/menu";
import { Logo } from "./Logo";
import { toast } from "./Toaster";

export function InstallButton({ className = "" }: { className?: string }) {
  const { canInstall, showIosHint, install } = useInstall();
  if (!canInstall && !showIosHint) return null;
  return (
    <button
      onClick={() =>
        canInstall ? install() : toast("Sur iPhone : bouton Partager puis « Sur l'écran d'accueil »")
      }
      className={`flex items-center justify-center gap-2 rounded-full bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-orange-300 transition hover:bg-orange-700 active:scale-95 ${className}`}
    >
      <Download className="h-4 w-4" /> Installer l'appli
    </button>
  );
}

const LINKS = [
  { to: "/", label: "Accueil" },
  { to: "/menu", label: "Menu" },
  { to: "/suivi", label: "Suivre ma commande" },
];

export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  return (
    <button
      onClick={toggle}
      aria-label={theme === "dark" ? "Passer en mode clair" : "Passer en mode sombre"}
      className="flex h-10 w-10 items-center justify-center rounded-full text-stone-800 hover:bg-orange-50"
    >
      {theme === "dark" ? <Sun className="h-5 w-5 text-orange-400" /> : <Moon className="h-5 w-5" />}
    </button>
  );
}

export function Header({ route }: { route: Route }) {
  const [open, setOpen] = useState(false);
  const { count } = useCart();
  const { menu } = useMenu();
  const wa = menu ? waLink(menu.settings.whatsapp, "Bonjour Chez Tata 👋") : "#";

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-orange-100 bg-white/90 backdrop-blur-lg">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-2.5">
          <button onClick={() => setOpen(true)} aria-label="Menu" className="flex h-10 w-10 items-center justify-center rounded-full text-stone-800 hover:bg-orange-50 md:hidden">
            <MenuIcon className="h-6 w-6" />
          </button>
          <nav className="hidden items-center gap-1 md:flex">
            {LINKS.map((l) => (
              <a
                key={l.to}
                href={href(l.to)}
                className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                  route.path === l.to ? "bg-orange-100 text-orange-700" : "text-stone-600 hover:bg-orange-50"
                }`}
              >
                {l.label}
              </a>
            ))}
            <a href="/telecharger" className="rounded-full px-4 py-2 text-sm font-medium text-stone-600 transition hover:bg-orange-50">
              Télécharger l'appli
            </a>
          </nav>

          <a href={href("/")} aria-label="Accueil Chez Tata">
            <Logo />
          </a>

          <div className="flex items-center gap-2">
            <InstallButton className="hidden lg:flex" />
            <ThemeToggle />
            <button
              onClick={() => go("/panier")}
              aria-label="Panier"
              className="relative flex h-10 w-10 items-center justify-center rounded-full text-stone-800 hover:bg-orange-50"
            >
              <ShoppingBag className="h-6 w-6" />
              {count > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-orange-600 px-1 text-[11px] font-bold text-white">
                  {count}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {open && (
        <div className="fixed inset-0 z-50 md:hidden" onClick={() => setOpen(false)}>
          <div className="absolute inset-0 bg-stone-900/60 backdrop-blur-sm" />
          <aside onClick={(e) => e.stopPropagation()} className="absolute inset-y-0 left-0 flex w-72 flex-col bg-white p-5 shadow-2xl animate-[rise_.25s_ease]">
            <div className="mb-6 flex items-center justify-between">
              <Logo />
              <button onClick={() => setOpen(false)} aria-label="Fermer" className="rounded-full p-2 hover:bg-orange-50">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex flex-col gap-1">
              {LINKS.map((l) => (
                <a
                  key={l.to}
                  href={href(l.to)}
                  onClick={() => setOpen(false)}
                  className={`rounded-2xl px-4 py-3 font-medium ${route.path === l.to ? "bg-orange-100 text-orange-700" : "text-stone-700 hover:bg-orange-50"}`}
                >
                  {l.label}
                </a>
              ))}
              <a href="/telecharger" className="rounded-2xl px-4 py-3 font-medium text-stone-700 hover:bg-orange-50">
                Télécharger l'appli (Android, iPhone, PC)
              </a>
              <a href={wa} target="_blank" rel="noreferrer" className="rounded-2xl px-4 py-3 font-medium text-stone-700 hover:bg-orange-50">
                Contacter Tata (WhatsApp)
              </a>
            </div>
            <div className="mt-auto space-y-3">
              <InstallButton className="w-full" />
              <p className="text-center text-xs text-stone-400">Livraison à Brazzaville · 08h00 – 23h00</p>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}

export function BottomNav({ route }: { route: Route }) {
  const { menu } = useMenu();
  const { count } = useCart();
  const wa = menu ? waLink(menu.settings.whatsapp, "Bonjour Chez Tata 👋") : "#";
  const item = (to: string, label: string, Icon: typeof Home) => (
    <a
      href={href(to)}
      className={`flex flex-1 flex-col items-center gap-0.5 py-1.5 text-[11px] font-medium ${route.path === to ? "text-orange-600" : "text-stone-500"}`}
    >
      <Icon className="h-6 w-6" strokeWidth={route.path === to ? 2.4 : 1.8} />
      {label}
    </a>
  );
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-orange-100 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg md:hidden">
      <div className="mx-auto flex max-w-md items-end px-2">
        {item("/", "Accueil", Home)}
        {item("/menu", "Menu", UtensilsCrossed)}
        <a href={href("/panier")} className="-mt-5 flex flex-1 flex-col items-center gap-0.5 text-[11px] font-semibold text-orange-700">
          <span className="relative flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-orange-500 to-orange-700 text-white shadow-lg shadow-orange-400/50 ring-4 ring-white">
            <ShoppingBag className="h-6 w-6" />
            {count > 0 && (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1 text-[11px] font-extrabold text-orange-700 shadow ring-2 ring-orange-600">
                {count}
              </span>
            )}
          </span>
          Commander
        </a>
        {item("/suivi", "Suivi", PackageSearch)}
        <a href={wa} target="_blank" rel="noreferrer" className="flex flex-1 flex-col items-center gap-0.5 py-1.5 text-[11px] font-medium text-stone-500">
          <MessageCircle className="h-6 w-6" strokeWidth={1.8} />
          WhatsApp
        </a>
      </div>
    </nav>
  );
}

export function FloatingCart({ route }: { route: Route }) {
  const { count } = useCart();
  const lines = useCartLines();
  const { menu } = useMenu();
  if (!menu || count === 0 || !["/", "/menu"].includes(route.path)) return null;
  const q = quote({ lines: lines.map((l) => ({ prix: l.plat.prix, qty: l.qty })), settings: menu.settings });
  return (
    <div className="fixed inset-x-3 bottom-24 z-40 mx-auto max-w-lg animate-[slideUp_.35s_ease] md:bottom-6">
      <div className="flex items-center justify-between gap-3 rounded-full bg-stone-900 py-2 pl-5 pr-2 text-white shadow-2xl shadow-stone-900/40">
        <div className="leading-tight">
          <p className="text-[11px] text-orange-300">
            {count} article{count > 1 ? "s" : ""}
          </p>
          <p className="text-base font-bold">{fcfa(q.sous_total - q.reduction)}</p>
        </div>
        <button onClick={() => go("/panier")} className="rounded-full bg-orange-500 px-5 py-3 text-sm font-bold text-white transition hover:bg-orange-600 active:scale-95">
          Voir mon panier
        </button>
      </div>
    </div>
  );
}

export function OfflineBanner() {
  const online = useOnline();
  const pending = useQueueCount();
  if (online && !pending) return null;
  return (
    <div className="flex items-center justify-center gap-2 bg-stone-900 px-4 py-2 text-center text-xs font-medium text-white">
      <WifiOff className="h-4 w-4 shrink-0 text-orange-400" />
      {pending
        ? `${pending} commande${pending > 1 ? "s" : ""} en attente : envoi automatique dès que la connexion revient.`
        : "Hors-ligne : le menu reste disponible. Ta commande sera envoyée dès que la connexion revient."}
    </div>
  );
}

export function Shell({ route, children }: { route: Route; children: ReactNode }) {
  return (
    <div className="min-h-screen pb-[110px] md:pb-10">
      <OfflineBanner />
      <Header route={route} />
      {children}
      <FloatingCart route={route} />
      <BottomNav route={route} />
    </div>
  );
}
