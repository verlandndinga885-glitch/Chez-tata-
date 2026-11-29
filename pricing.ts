import type { Settings, Promo } from "./types";

export interface Quote {
  sous_total: number;
  reduction: number;
  reduction_label: string;
  frais: number;
  total: number;
}

/**
 * Calcul unique du prix. Même règle que la fonction SQL `creer_commande`
 * (le serveur recalcule TOUJOURS le total : on ne fait jamais confiance au client).
 * - Promotion du jour OU code promo : on prend la meilleure (pas de cumul)
 * - Fidélité : le plat le moins cher est offert
 * - Frais offerts si sous-total > seuil, ou si module "Livraison gratuite" actif
 */
export function quote(opts: {
  lines: { prix: number; qty: number }[];
  settings: Settings;
  promo?: Promo | null;
  fideliteDispo?: boolean;
}): Quote {
  const { lines, settings, promo, fideliteDispo } = opts;
  const sous_total = lines.reduce((s, l) => s + l.prix * l.qty, 0);
  const m = settings.modules;

  let pct = 0;
  let label = "";
  if (m.promotions.actif && m.promotions.pourcent > 0) {
    pct = m.promotions.pourcent;
    label = `${m.promotions.label} -${pct}%`;
  }
  if (m.code_promo.actif && promo && promo.actif && promo.reduction > pct) {
    pct = promo.reduction;
    label = `Code ${promo.code} -${pct}%`;
  }
  let reduction = Math.round((sous_total * pct) / 100);

  if (m.fidelite.actif && fideliteDispo && lines.length) {
    const cheapest = Math.min(...lines.map((l) => l.prix));
    reduction += cheapest;
    label = label ? `${label} + plat offert 🎁` : "Plat offert (fidélité) 🎁";
  }
  reduction = Math.min(reduction, sous_total);

  const gratuit = m.livraison_gratuite.actif || sous_total > settings.seuil_gratuit;
  const frais = lines.length === 0 || gratuit ? 0 : settings.frais_livraison;
  return { sous_total, reduction, reduction_label: label, frais, total: sous_total - reduction + frais };
}

export function isOpenNow(s: Settings, now = new Date()): boolean {
  const [oh, om] = s.ouverture.split(":").map(Number);
  const [fh, fm] = s.fermeture.split(":").map(Number);
  const cur = now.getHours() * 60 + now.getMinutes();
  return cur >= oh * 60 + om && cur < fh * 60 + fm;
}
