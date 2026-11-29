/** Commandes passées depuis CET appareil (numéro + téléphone), pour le suivi sans retaper. */
export interface MyOrder {
  numero: string;
  phone: string;
  total: number;
  date: string;
}
const KEY = "tata_my_orders";

export const getMyOrders = (): MyOrder[] => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "[]");
  } catch {
    return [];
  }
};

export const saveMyOrder = (o: MyOrder) => {
  const list = [o, ...getMyOrders().filter((x) => x.numero !== o.numero)].slice(0, 20);
  localStorage.setItem(KEY, JSON.stringify(list));
};

export const phoneFor = (numero: string) => getMyOrders().find((o) => o.numero === numero)?.phone || "";
