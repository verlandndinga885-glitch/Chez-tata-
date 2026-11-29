import type {
  Commande,
  EmailLog,
  Livreur,
  MenuData,
  OrderInput,
  PaymentLog,
  SecurityLog,
  Promo,
  Settings,
  TableName,
} from "../types";

export type AdminAction = "valider" | "rejeter" | "preparation" | "livraison" | "livree";

export interface Api {
  mode: "demo" | "supabase";

  // --- Client ---
  getMenu(): Promise<MenuData>;
  checkPromo(code: string): Promise<Promo | null>;
  loyaltyAvailable(phone: string): Promise<boolean>;
  uploadProof(file: File): Promise<string>;
  createOrder(input: OrderInput): Promise<Commande>;
  trackOrder(numero: string, phone: string): Promise<Commande | null>;
  getLivreur(numero: string, phone: string): Promise<{ nom: string; numero: string } | null>;
  addAvis(a: { nom: string; note: number; texte: string }): Promise<void>;
  registerNotifs(i: { numero: string; phone: string; whatsapp: boolean; plateforme: "android" | "ios" | "web"; token: string }): Promise<void>;
  savePushToken(token: string, platform: string): Promise<void>;

  // --- Admin ---
  adminSession(): Promise<boolean>;
  adminLogin(email: string, code: string): Promise<void>;
  adminLogout(): Promise<void>;
  adminOrders(): Promise<Commande[]>;
  adminAction(id: string, action: AdminAction): Promise<void>;
  adminAssign(id: string, livreurId: string | null): Promise<void>;
  adminList(table: "livreurs"): Promise<Livreur[]>;
  adminList(table: "promos"): Promise<Promo[]>;
  adminUpsert(table: TableName, row: Record<string, unknown>): Promise<void>;
  adminRemove(table: TableName, id: string): Promise<void>;
  adminUploadImage(file: File): Promise<string>;
  adminSaveSettings(s: Settings): Promise<void>;
  adminChangeCode(newCode: string): Promise<void>;
  adminLogs(): Promise<{ payments: PaymentLog[]; emails: EmailLog[] }>;
  adminSecurityLogs(): Promise<SecurityLog[]>;
}
