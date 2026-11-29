import type { Categorie, Plat, Settings, Avis } from "./lib/types";

export const ADMIN_EMAIL = "verlandndinga885@gmail.com";
export const DEMO_GRAND_CODE = "123456"; // ⚠️ mode démo uniquement — à changer dans Admin > Paramètres

export const QUARTIERS = [
  "Moungali",
  "Poto-Poto",
  "Bacongo",
  "Makélékélé",
  "Ouenzé",
  "Talangaï",
  "Mfilou",
  "Madibou",
  "Djiri",
  "Centre-ville / Plateau",
  "Autre quartier de Brazzaville",
];

export const MAX_ORDERS_PER_HOUR = 3;

/** Photo Pexels optimisée (légère) */
const px = (id: number, w = 700) =>
  `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${w}`;
export { px };

export const HERO_IMG = px(40262791, 1100);
export const PROMO_IMG = px(8774179, 900);

export const DEFAULT_SETTINGS: Settings = {
  // TODO : Mettre ici ton numéro Airtel Money et MTN MoMo Chez Tata
  airtel_numero: "05 000 00 00",
  mtn_numero: "06 000 00 00",
  frais_livraison: 1000,
  seuil_gratuit: 15000,
  ouverture: "08:00",
  fermeture: "23:00",
  adresse: "Avenue de la Paix, Poto-Poto, Brazzaville, République du Congo",
  // TODO : Mettre ici le numéro WhatsApp de Chez Tata (format international sans +, ex: 242050000000)
  whatsapp: "242050000000",
  email: ADMIN_EMAIL,
  hero_url: "",
  promo_url: "",
  // TODO : Après avoir uploadé tes fichiers (APK / IPA ou lien App Store / MSI), colle les liens ici
  // ou, sans coder : Admin > Paramètres > Applications à télécharger
  apk_url: "",
  ios_url: "",
  windows_url: "",
  dl_offre: "1 Jus de Gingembre OFFERT sur ta première commande avec le code : TATA10",
  app_version: "2.0",
  app_maj: "",
  apk_taille: "48 Mo",
  ios_taille: "52 Mo",
  windows_taille: "65 Mo",
  modules: {
    promotions: { actif: false, pourcent: 20, label: "Spécial du jour" },
    code_promo: { actif: true },
    livraison_gratuite: { actif: false },
    fidelite: { actif: true, seuil: 10 },
    avis: { actif: true },
  },
};

export const DEFAULT_CATEGORIES: Categorie[] = [
  { id: "cat-grillades", nom: "Grillades", emoji: "🔥", ordre: 1 },
  { id: "cat-congolais", nom: "Plats Congolais", emoji: "🍲", ordre: 2 },
  { id: "cat-fastfood", nom: "Fast-Food", emoji: "🍔", ordre: 3 },
  { id: "cat-boissons", nom: "Jus & Boissons", emoji: "🥤", ordre: 4 },
  { id: "cat-desserts", nom: "Desserts", emoji: "🍰", ordre: 5 },
];

export const DEFAULT_PLATS: Plat[] = [
  {
    id: "p-poulet-mayo",
    nom: "Poulet Mayo",
    description: "Poulet mijoté et grillé, sauce mayo maison, frites dorées et salade fraîche.",
    prix: 3500,
    categorie: "cat-grillades",
    photo_url: px(14716239),
    disponible: true,
    populaire: true,
    badge: "populaire",
    temps_prep: 25,
  },
  {
    id: "p-poisson-braise",
    nom: "Poisson Braisé + Chikwangue",
    description: "Capitaine braisé au charbon, mariné aux épices, servi avec chikwangue et piment.",
    prix: 5000,
    categorie: "cat-grillades",
    photo_url: px(6872197),
    disponible: true,
    populaire: true,
    badge: "pimente",
    temps_prep: 35,
  },
  {
    id: "p-saka-saka",
    nom: "Saka-Saka + Riz",
    description: "Feuilles de manioc pilées, cuites à l'huile de palme, avec du poisson fumé et du riz.",
    prix: 4000,
    categorie: "cat-congolais",
    photo_url: px(5333327),
    disponible: true,
    populaire: true,
    badge: "populaire",
    temps_prep: 30,
  },
  {
    id: "p-pondu",
    nom: "Pondu + Chikwangue",
    description: "Le classique congolais : pondu mijoté longuement, accompagné de chikwangue moelleuse.",
    prix: 4500,
    categorie: "cat-congolais",
    photo_url: px(37100094),
    disponible: true,
    populaire: false,
    badge: null,
    temps_prep: 30,
  },
  {
    id: "p-brochettes",
    nom: "Brochettes",
    description: "Brochettes de bœuf marinées, grillées à la braise, oignons et piment à part.",
    prix: 2500,
    categorie: "cat-grillades",
    photo_url: px(36169132),
    disponible: true,
    populaire: true,
    badge: "pimente",
    temps_prep: 20,
  },
  {
    id: "p-hamburger",
    nom: "Hamburger Tata",
    description: "Pain moelleux, steak juteux, fromage fondu, crudités et sauce secrète de Tata.",
    prix: 3000,
    categorie: "cat-fastfood",
    photo_url: px(40690540),
    disponible: true,
    populaire: false,
    badge: "nouveau",
    temps_prep: 15,
  },
  {
    id: "p-pizza",
    nom: "Pizza",
    description: "Pizza au feu doux, mozzarella, sauce tomate maison et garniture généreuse.",
    prix: 7000,
    categorie: "cat-fastfood",
    photo_url: px(31596394),
    disponible: true,
    populaire: false,
    badge: "nouveau",
    temps_prep: 30,
  },
  {
    id: "p-gingembre",
    nom: "Jus de Gingembre",
    description: "Gingembre frais pressé, citron et une pointe de miel. Piquant et rafraîchissant.",
    prix: 1500,
    categorie: "cat-boissons",
    photo_url: px(38644452),
    disponible: true,
    populaire: true,
    badge: "pimente",
    temps_prep: 5,
  },
  {
    id: "p-avocat",
    nom: "Jus d'Avocat",
    description: "Avocat bien mûr mixé avec du lait frais. Onctueux et gourmand.",
    prix: 2000,
    categorie: "cat-boissons",
    photo_url: px(11009209),
    disponible: true,
    populaire: false,
    badge: null,
    temps_prep: 5,
  },
  {
    id: "p-dessert",
    nom: "Gâteau Chocolat",
    description: "Petit gâteau fondant au chocolat, crème fouettée et cerise.",
    prix: 2000,
    categorie: "cat-desserts",
    photo_url: px(3081657),
    disponible: true,
    populaire: false,
    badge: "nouveau",
    temps_prep: 10,
  },
];

export const DEFAULT_AVIS: Avis[] = [
  { id: "a1", nom: "Merveille K.", note: 5, texte: "Le poisson braisé est incroyable ! Livré chaud à Moungali en 35 minutes.", created_at: "2025-01-10" },
  { id: "a2", nom: "Brice M.", note: 5, texte: "Le meilleur saka-saka de Brazzaville. Paiement MoMo très simple.", created_at: "2025-01-14" },
  { id: "a3", nom: "Grâce N.", note: 4, texte: "Brochettes délicieuses et livreur très poli. Je recommande Chez Tata.", created_at: "2025-01-18" },
];

export const FOOD_FALLBACK = "linear-gradient(135deg,#FDBA74,#EA580C)";
