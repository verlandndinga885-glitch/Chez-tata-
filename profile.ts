/** Infos du client mémorisées SUR SON APPAREIL (jamais envoyées ailleurs) pour recommander en 1 clic. */
export interface Profile {
  nom: string;
  tel: string;
  quartier: string;
  adresse: string;
}
const KEY = "cheztata-profile";

export const getProfile = (): Profile | null => {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) || "null");
    return p && p.nom && p.tel ? p : null;
  } catch {
    return null;
  }
};
export const saveProfile = (p: Profile) => localStorage.setItem(KEY, JSON.stringify(p));
export const clearProfile = () => localStorage.removeItem(KEY);
