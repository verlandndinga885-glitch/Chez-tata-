import { useRef, useState } from "react";
import { Camera, Copy, Edit3, Plus, Search, Trash2 } from "lucide-react";
import { FoodImg } from "../components/FoodImg";
import { toast } from "../components/Toaster";
import { api } from "../lib/api";
import { fcfa, uid } from "../lib/format";
import type { Badge, Categorie, Plat } from "../lib/types";
import { validateImage } from "../lib/validation";
import { useMenu } from "../store/menu";
import { Btn, Card, Label, Modal, Toggle, inp } from "./ui";

const EMPTY: Plat = {
  id: "",
  nom: "",
  description: "",
  prix: 0,
  categorie: "",
  photo_url: "",
  disponible: true,
  populaire: false,
  badge: null,
  temps_prep: 20,
};

export function AdminMenu() {
  const { menu, reload } = useMenu();
  const [edit, setEdit] = useState<Plat | null>(null);
  const [catNom, setCatNom] = useState("");
  const [catEmoji, setCatEmoji] = useState("🍽️");
  const [q, setQ] = useState("");
  const [filterCat, setFilterCat] = useState("");

  if (!menu) return null;
  const needle = q.trim().toLowerCase();
  const shown = menu.plats.filter(
    (p) => (!filterCat || p.categorie === filterCat) && (!needle || `${p.nom} ${p.description}`.toLowerCase().includes(needle))
  );
  const catName = (id: string) => menu.categories.find((c) => c.id === id)?.nom || "Sans catégorie";

  const toggleDispo = async (p: Plat) => {
    try {
      await api.adminUpsert("plats", { ...p, disponible: !p.disponible });
      toast(p.disponible ? `${p.nom} : RUPTURE` : `${p.nom} : disponible`);
      await reload();
    } catch (e) {
      toast((e as Error).message, "err");
    }
  };

  const remove = async (p: Plat) => {
    if (!confirm(`Supprimer « ${p.nom} » ?`)) return;
    try {
      await api.adminRemove("plats", p.id);
      toast("Plat supprimé");
      await reload();
    } catch (e) {
      toast((e as Error).message, "err");
    }
  };

  const addCat = async () => {
    const nom = catNom.trim();
    if (nom.length < 2) return toast("Donne un nom à la catégorie", "err");
    if (menu.categories.some((c) => c.nom.toLowerCase() === nom.toLowerCase())) return toast("Cette catégorie existe déjà", "err");
    try {
      await api.adminUpsert("categories", { id: uid(), nom, emoji: catEmoji || "🍽️", ordre: menu.categories.length + 1 });
      setCatNom("");
      toast(`Catégorie « ${nom} » créée`);
      await reload();
    } catch (e) {
      toast((e as Error).message, "err");
    }
  };

  const removeCat = async (c: Categorie) => {
    if (!confirm(`Supprimer la catégorie « ${c.nom} » ? Les plats resteront (sans catégorie).`)) return;
    try {
      await api.adminRemove("categories", c.id);
      await reload();
    } catch (e) {
      toast((e as Error).message, "err");
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <h2 className="mb-3 font-bold text-stone-900">Catégories</h2>
        <div className="mb-3 flex flex-wrap gap-2">
          {menu.categories.map((c) => (
            <span key={c.id} className="flex items-center gap-2 rounded-full bg-orange-50 py-1.5 pl-3 pr-1.5 text-sm font-medium text-stone-800">
              {c.emoji} {c.nom}
              <button onClick={() => removeCat(c)} aria-label={`Supprimer ${c.nom}`} className="rounded-full bg-white p-1 text-stone-400 hover:text-red-600">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </span>
          ))}
        </div>
        <div className="flex gap-2">
          <input value={catEmoji} onChange={(e) => setCatEmoji(e.target.value)} maxLength={4} className={inp + " !w-16 text-center text-lg"} aria-label="Emoji" />
          <input
            value={catNom}
            onChange={(e) => setCatNom(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addCat()}
            placeholder="Nouvelle catégorie : Petit-Déjeuner, Spécial Dimanche…"
            className={inp}
          />
          <Btn onClick={addCat}>
            <Plus className="h-4 w-4" /> Créer
          </Btn>
        </div>
      </Card>

      <div className="flex items-center justify-between">
        <h2 className="font-bold text-stone-900">
          Plats ({shown.length}
          {shown.length !== menu.plats.length ? ` sur ${menu.plats.length}` : ""})
        </h2>
        <Btn onClick={() => setEdit({ ...EMPTY, categorie: menu.categories[0]?.id || "" })}>
          <Plus className="h-4 w-4" /> Nouveau Plat
        </Btn>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher un plat…" aria-label="Chercher un plat" className={inp + " !pl-9"} />
        </div>
        <select value={filterCat} onChange={(e) => setFilterCat(e.target.value)} aria-label="Filtrer par catégorie" className={inp + " sm:!w-56"}>
          <option value="">Toutes les catégories</option>
          {menu.categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.emoji} {c.nom}
            </option>
          ))}
        </select>
      </div>

      {shown.length === 0 && <Card className="text-center text-sm text-stone-500">Aucun plat trouvé. Utilise « Nouveau Plat » pour en ajouter.</Card>}

      <div className="grid gap-3 sm:grid-cols-2">
        {shown.map((p) => (
          <Card key={p.id} className="flex gap-3 !p-3">
            <FoodImg src={p.photo_url} alt={p.nom} className={`h-24 w-24 shrink-0 rounded-xl ${p.disponible ? "" : "grayscale"}`} />
            <div className="flex min-w-0 flex-1 flex-col">
              <p className="truncate font-semibold text-stone-900">{p.nom}</p>
              <p className="text-xs text-stone-500">{catName(p.categorie)}</p>
              <p className="font-bold text-orange-600">{fcfa(p.prix)}</p>
              <div className="mt-auto flex items-center gap-1.5 pt-2">
                <button
                  onClick={() => toggleDispo(p)}
                  className={`rounded-full px-3 py-1.5 text-[11px] font-bold ${p.disponible ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}`}
                >
                  {p.disponible ? "● Disponible" : "● RUPTURE"}
                </button>
                <button onClick={() => setEdit(p)} aria-label="Modifier" className="ml-auto rounded-full bg-stone-100 p-2 text-stone-700 hover:bg-orange-100">
                  <Edit3 className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setEdit({ ...p, id: "", nom: `${p.nom} (copie)` })}
                  aria-label="Dupliquer"
                  title="Dupliquer ce plat"
                  className="rounded-full bg-stone-100 p-2 text-stone-700 hover:bg-orange-100"
                >
                  <Copy className="h-4 w-4" />
                </button>
                <button onClick={() => remove(p)} aria-label="Supprimer" className="rounded-full bg-stone-100 p-2 text-stone-700 hover:bg-red-100 hover:text-red-700">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {edit && (
        <PlatForm
          plat={edit}
          categories={menu.categories}
          onClose={() => setEdit(null)}
          onSaved={async () => {
            setEdit(null);
            await reload();
          }}
        />
      )}
    </div>
  );
}

function PlatForm({ plat, categories, onClose, onSaved }: { plat: Plat; categories: Categorie[]; onClose: () => void; onSaved: () => void }) {
  const [p, setP] = useState<Plat>(plat);
  const [prix, setPrix] = useState(String(plat.prix || ""));
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const isNew = !plat.id;

  const onFile = async (f: File | null) => {
    if (!f) return;
    const err = validateImage(f);
    if (err) return toast(err, "err");
    setBusy(true);
    try {
      const url = await api.adminUploadImage(f);
      setP((x) => ({ ...x, photo_url: url }));
    } catch (e) {
      toast((e as Error).message, "err");
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    const price = Number(prix.replace(/\D/g, ""));
    if (p.nom.trim().length < 2) return toast("Le nom est obligatoire", "err");
    if (!price) return toast("Entre un prix en FCFA", "err");
    setBusy(true);
    try {
      await api.adminUpsert("plats", {
        ...p,
        id: p.id || uid(),
        nom: p.nom.trim(),
        description: p.description.trim(),
        prix: price,
        temps_prep: Math.max(1, Number(p.temps_prep) || 20),
        badge: p.badge || (p.populaire ? "populaire" : null),
      });
      toast(isNew ? "Plat ajouté : visible tout de suite sur le site ✅" : "Plat modifié ✅");
      onSaved();
    } catch (e) {
      toast((e as Error).message, "err");
      setBusy(false);
    }
  };

  return (
    <Modal title={isNew ? "Nouveau plat" : "Modifier le plat"} onClose={onClose}>
      <div className="space-y-3">
        <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => onFile(e.target.files?.[0] || null)} />
        <button type="button" onClick={() => fileRef.current?.click()} className="relative block aspect-video w-full overflow-hidden rounded-2xl border-2 border-dashed border-orange-300 bg-orange-50">
          {p.photo_url ? (
            <FoodImg src={p.photo_url} alt="Aperçu" className="h-full w-full" />
          ) : (
            <span className="flex h-full flex-col items-center justify-center gap-1 text-sm font-semibold text-orange-700">
              <Camera className="h-8 w-8" /> Ajouter une photo
            </span>
          )}
          {p.photo_url && <span className="absolute bottom-2 right-2 rounded-full bg-black/60 px-3 py-1 text-xs font-semibold text-white">Changer la photo</span>}
        </button>

        <div>
          <Label>Nom du plat</Label>
          <input value={p.nom} onChange={(e) => setP({ ...p, nom: e.target.value })} className={inp} placeholder="Ex : Poulet DG" />
        </div>
        <div>
          <Label>Description</Label>
          <textarea value={p.description} onChange={(e) => setP({ ...p, description: e.target.value })} rows={3} className={inp} placeholder="Ingrédients, accompagnement…" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label hint="(FCFA)">Prix</Label>
            <input value={prix} onChange={(e) => setPrix(e.target.value)} inputMode="numeric" className={inp} placeholder="3500" />
          </div>
          <div>
            <Label hint="(min)">Préparation</Label>
            <input value={p.temps_prep} onChange={(e) => setP({ ...p, temps_prep: Number(e.target.value.replace(/\D/g, "")) })} inputMode="numeric" className={inp} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Catégorie</Label>
            <select value={p.categorie} onChange={(e) => setP({ ...p, categorie: e.target.value })} className={inp}>
              <option value="">— Aucune —</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.emoji} {c.nom}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label>Badge</Label>
            <select value={p.badge || ""} onChange={(e) => setP({ ...p, badge: (e.target.value || null) as Badge })} className={inp}>
              <option value="">Aucun</option>
              <option value="populaire">Populaire</option>
              <option value="nouveau">Nouveau</option>
              <option value="pimente">Pimenté</option>
            </select>
          </div>
        </div>
        <div className="flex items-center justify-between rounded-xl bg-stone-50 p-3">
          <span className="text-sm font-semibold text-stone-800">Disponible</span>
          <Toggle checked={p.disponible} onChange={(v) => setP({ ...p, disponible: v })} label="Disponible" />
        </div>
        <div className="flex items-center justify-between rounded-xl bg-stone-50 p-3">
          <span className="text-sm font-semibold text-stone-800">Afficher dans « Plats populaires »</span>
          <Toggle checked={p.populaire} onChange={(v) => setP({ ...p, populaire: v })} label="Populaire" />
        </div>
        <Btn className="w-full" onClick={save} disabled={busy}>
          {busy ? "Un instant…" : isNew ? "Ajouter le plat" : "Enregistrer"}
        </Btn>
      </div>
    </Modal>
  );
}
