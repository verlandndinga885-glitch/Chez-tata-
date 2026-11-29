-- Migration 1 : schéma complet (idempotent : peut être rejoué sans erreur).
-- Généré à partir de supabase/schema.sql
-- =====================================================================
--  CHEZ TATA — Brazzaville  |  Schéma Supabase COMPLET
--  Coller TOUT ce fichier dans Supabase > SQL Editor > Run
-- =====================================================================
create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 1. TABLES
-- ---------------------------------------------------------------------
create table if not exists public.categories (
  id         uuid primary key default gen_random_uuid(),
  nom        text not null unique,
  emoji      text default '🍽️',
  ordre      int  default 0,
  created_at timestamptz default now()
);

create table if not exists public.plats (
  id          uuid primary key default gen_random_uuid(),
  nom         text not null,
  description text default '',
  prix        integer not null check (prix >= 0),
  categorie   uuid references public.categories(id) on delete set null,
  photo_url   text default '',
  disponible  boolean default true,
  populaire   boolean default false,
  badge       text check (badge in ('populaire','nouveau','pimente')),
  temps_prep  int default 20,
  created_at  timestamptz default now()
);

create table if not exists public.livreurs (
  id         uuid primary key default gen_random_uuid(),
  nom        text not null,
  numero     text not null,
  quartier   text default '',
  created_at timestamptz default now()
);

create table if not exists public.promos (
  id        uuid primary key default gen_random_uuid(),
  code      text not null unique,
  reduction int  not null check (reduction between 1 and 100),   -- en %
  actif     boolean default true
);

create table if not exists public.avis (
  id         uuid primary key default gen_random_uuid(),
  nom        text not null check (char_length(nom) <= 40),
  note       int  not null check (note between 1 and 5),
  texte      text not null check (char_length(texte) <= 300),
  created_at timestamptz default now()
);

-- Paramètres (1 seule ligne) : numéros Airtel/MTN, frais, horaires, modules...
create table if not exists public.parametres (
  id      int primary key default 1 check (id = 1),
  valeurs jsonb not null
);

-- Liste des e-mails administrateurs
create table if not exists public.admins (
  email text primary key
);

create table if not exists public.commandes (
  id               uuid primary key default gen_random_uuid(),
  numero           text not null unique,                       -- ex: TATA-7K2QZ9
  client_nom       text not null,
  client_numero    text not null check (client_numero ~ '^0[456][0-9]{7}$'),
  quartier         text not null,
  adresse          text not null,
  note             text default '',
  items            jsonb not null,                             -- [{id,nom,prix,qty}]
  sous_total       int not null,
  reduction        int not null default 0,
  frais_livraison  int not null default 0,
  total            int not null,
  statut           text not null default 'en_attente'
                   check (statut in ('en_attente','en_preparation','en_livraison','livree','rejetee')),
  code_transaction text not null unique,                       -- UNIQUE : un code = une commande
  preuve_url       text not null,                              -- chemin dans le bucket privé "preuves"
  livreur_id       uuid references public.livreurs(id) on delete set null,
  promo_code       text,
  fidelite         boolean default false,
  eta_minutes      int default 40,
  created_at       timestamptz default now()
);
create index if not exists commandes_client_idx on public.commandes (client_numero, created_at desc);
create index if not exists commandes_statut_idx on public.commandes (statut, created_at desc);

create table if not exists public.paiements (
  id            uuid primary key default gen_random_uuid(),
  commande_id   uuid not null references public.commandes(id) on delete cascade,
  montant       int  not null,
  mode          text not null check (mode in ('airtel_money','mtn_momo')),
  statut        text not null default 'en_attente' check (statut in ('en_attente','valide','rejete')),
  numero_payeur text not null,                                  -- numéro Mobile Money (JAMAIS de PIN !)
  created_at    timestamptz default now()
);

-- Journal de CHAQUE tentative de paiement (acceptée ou refusée)
create table if not exists public.payments_logs (
  id               uuid primary key default gen_random_uuid(),
  created_at       timestamptz default now(),
  commande_numero  text,
  client_numero    text,
  montant          int,
  mode             text,
  code_transaction text,
  resultat         text,      -- accepte | refuse | valide | rejete
  raison           text
);
create index if not exists payments_logs_phone_idx on public.payments_logs (client_numero, created_at desc);

-- Journal des e-mails envoyés (rempli par l'Edge Function notify-admin)
create table if not exists public.emails_log (
  id           uuid primary key default gen_random_uuid(),
  created_at   timestamptz default now(),
  destinataire text,
  sujet        text,
  corps        text
);

-- ---------------------------------------------------------------------
-- 2. FONCTIONS UTILITAIRES
-- ---------------------------------------------------------------------
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.admins a
    where lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

-- Normalise un numéro : "+242 06 123 45 67" -> "061234567"
create or replace function public.norm_phone(t text) returns text
language plpgsql immutable as $$
declare s text := regexp_replace(coalesce(t,''), '[^0-9]', '', 'g');
begin
  if left(s,5) = '00242' then s := substr(s,6);
  elsif left(s,3) = '242' and length(s) = 12 then s := substr(s,4);
  end if;
  return s;
end $$;

create or replace function public._refus(
  p_numero text, p_phone text, p_montant int, p_mode text, p_tx text, p_msg text
) returns jsonb language plpgsql security definer set search_path = public as $$
begin
  insert into public.payments_logs (commande_numero, client_numero, montant, mode, code_transaction, resultat, raison)
  values (p_numero, p_phone, p_montant, p_mode, p_tx, 'refuse', p_msg);
  return jsonb_build_object('ok', false, 'erreur', p_msg);
end $$;

-- JSON "client" d'une commande (sans la preuve ni le numéro du payeur)
create or replace function public._commande_json(c_id uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', c.id, 'numero', c.numero, 'created_at', c.created_at,
    'client_nom', c.client_nom, 'client_numero', c.client_numero,
    'quartier', c.quartier, 'adresse', c.adresse, 'note', c.note,
    'items', c.items, 'sous_total', c.sous_total, 'reduction', c.reduction,
    'frais_livraison', c.frais_livraison, 'total', c.total, 'statut', c.statut,
    'code_transaction', '', 'mode_paiement', p.mode, 'paiement_statut', p.statut,
    'paiement_numero', '', 'preuve_url', '', 'livreur_id', c.livreur_id,
    'promo_code', c.promo_code, 'fidelite', c.fidelite, 'eta_minutes', c.eta_minutes,
    'livreur', case when l.id is null then null
                    else jsonb_build_object('nom', l.nom, 'numero', l.numero) end
  )
  from public.commandes c
  left join public.paiements p on p.commande_id = c.id
  left join public.livreurs  l on l.id = c.livreur_id
  where c.id = c_id;
$$;

-- ---------------------------------------------------------------------
-- 3. RPC PUBLIQUES (le client n'accède JAMAIS aux tables directement)
-- ---------------------------------------------------------------------

-- Code promo valide ?
create or replace function public.verifier_promo(p_code text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', id, 'code', code, 'reduction', reduction, 'actif', actif)
  from public.promos where actif and upper(code) = upper(trim(p_code)) limit 1;
$$;

-- Le client a-t-il une commande gratuite de fidélité ?
create or replace function public.fidelite_disponible(p_phone text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare
  v_phone text := public.norm_phone(p_phone);
  v_seuil int; v_actif boolean; v_livrees int; v_utilisees int;
begin
  select coalesce((valeurs #>> '{modules,fidelite,actif}')::boolean, false),
         coalesce((valeurs #>> '{modules,fidelite,seuil}')::int, 10)
    into v_actif, v_seuil from public.parametres where id = 1;
  if not coalesce(v_actif,false) or v_phone !~ '^0[456][0-9]{7}$' then return false; end if;
  select count(*) filter (where statut = 'livree'),
         count(*) filter (where fidelite and statut <> 'rejetee')
    into v_livrees, v_utilisees from public.commandes where client_numero = v_phone;
  return floor(v_livrees::numeric / v_seuil) - v_utilisees > 0;
end $$;

-- Suivi : le client voit UNIQUEMENT sa commande (numéro + téléphone)
create or replace function public.suivre_commande(p_numero text, p_phone text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_id uuid;
begin
  select id into v_id from public.commandes
   where upper(numero) = upper(trim(p_numero)) and client_numero = public.norm_phone(p_phone);
  if v_id is null then return null; end if;
  return public._commande_json(v_id);
end $$;

-- ⭐ CRÉATION DE COMMANDE + TOUTES LES RÈGLES DE SÉCURITÉ PAIEMENT
create or replace function public.creer_commande(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_numero  text := upper(trim(coalesce(p->>'numero','')));
  v_phone   text := public.norm_phone(p->>'client_numero');
  v_payer   text := public.norm_phone(p->>'paiement_numero');
  v_tx      text := upper(regexp_replace(coalesce(p->>'code_transaction',''), '\s', '', 'g'));
  v_mode    text := p->>'mode_paiement';
  v_montant int  := coalesce(nullif(p->>'montant','')::numeric, -1)::int;
  v_preuve  text := coalesce(p->>'preuve_url','');
  v_set     jsonb;
  v_mod     jsonb;
  v_sous int := 0; v_items jsonb := '[]'::jsonb; v_it jsonb; v_plat public.plats%rowtype;
  v_qty int; v_min_prix int := null; v_max_prep int := 0;
  v_pct int := 0; v_promo_pct int; v_promo_code text := null;
  v_fid boolean := false; v_livrees int; v_utilisees int; v_seuil int;
  v_red int; v_frais int; v_total int; v_id uuid; v_eta int; v_recent int; v_refus int;
begin
  -- Formats
  if length(trim(coalesce(p->>'client_nom',''))) < 2 then
    return public._refus(v_numero, v_phone, v_montant, v_mode, v_tx, 'Nom obligatoire.'); end if;
  if v_phone !~ '^0[456][0-9]{7}$' then
    return public._refus(v_numero, v_phone, v_montant, v_mode, v_tx, 'Numéro client invalide (06 / 05 / 04 + 9 chiffres).'); end if;
  if v_payer !~ '^0[456][0-9]{7}$' then
    return public._refus(v_numero, v_phone, v_montant, v_mode, v_tx, 'Numéro Mobile Money invalide (06 / 05 / 04 + 9 chiffres).'); end if;
  if v_mode not in ('airtel_money','mtn_momo') then
    return public._refus(v_numero, v_phone, v_montant, v_mode, v_tx, 'Mode de paiement invalide.'); end if;
  if v_tx !~ '^[A-Z0-9._-]{6,24}$' or v_tx ~ '^[0-9]{4,5}$' then
    return public._refus(v_numero, v_phone, v_montant, v_mode, v_tx, 'Code de transaction invalide (ne saisissez JAMAIS votre PIN).'); end if;
  if v_numero !~ '^TATA-[A-Z0-9]{4,10}$' then
    return public._refus(v_numero, v_phone, v_montant, v_mode, v_tx, 'Numéro de commande invalide.'); end if;
  if v_preuve !~ '^[A-Za-z0-9_-]{8,64}\.jpg$' then
    return public._refus(v_numero, v_phone, v_montant, v_mode, v_tx, 'Capture d''écran du SMS obligatoire.'); end if;
  if coalesce(trim(p->>'quartier'),'') = '' or coalesce(trim(p->>'adresse'),'') = '' then
    return public._refus(v_numero, v_phone, v_montant, v_mode, v_tx, 'Quartier et adresse obligatoires.'); end if;

  -- Anti-abus : trop de tentatives refusées
  select count(*) into v_refus from public.payments_logs
   where client_numero = v_phone and resultat = 'refuse' and created_at > now() - interval '1 hour';
  if v_refus >= 10 then
    return public._refus(v_numero, v_phone, v_montant, v_mode, v_tx, 'Trop de tentatives. Réessayez dans une heure.'); end if;

  -- RATE LIMITING : 3 commandes / heure / numéro
  select count(*) into v_recent from public.commandes
   where client_numero = v_phone and created_at > now() - interval '1 hour';
  if v_recent >= 3 then
    return public._refus(v_numero, v_phone, v_montant, v_mode, v_tx,
      'Limite atteinte : 3 commandes maximum par heure et par numéro.'); end if;

  -- CODE DE TRANSACTION UNIQUE
  if exists (select 1 from public.commandes where code_transaction = v_tx) then
    return public._refus(v_numero, v_phone, v_montant, v_mode, v_tx,
      'Ce code de transaction a déjà été utilisé. Chaque paiement doit avoir un code unique.'); end if;

  -- Paramètres
  select valeurs into v_set from public.parametres where id = 1;
  v_mod := coalesce(v_set->'modules', '{}'::jsonb);

  -- Recalcul du sous-total CÔTÉ SERVEUR (prix de la base, jamais ceux du client)
  if jsonb_typeof(p->'items') <> 'array' or jsonb_array_length(p->'items') = 0 then
    return public._refus(v_numero, v_phone, v_montant, v_mode, v_tx, 'Panier vide.'); end if;
  for v_it in select * from jsonb_array_elements(p->'items') loop
    select * into v_plat from public.plats where id = (v_it->>'id')::uuid;
    if not found then
      return public._refus(v_numero, v_phone, v_montant, v_mode, v_tx, 'Un plat du panier n''existe plus.'); end if;
    if not v_plat.disponible then
      return public._refus(v_numero, v_phone, v_montant, v_mode, v_tx, '« ' || v_plat.nom || ' » est en rupture.'); end if;
    v_qty := coalesce((v_it->>'qty')::int, 0);
    if v_qty < 1 or v_qty > 50 then
      return public._refus(v_numero, v_phone, v_montant, v_mode, v_tx, 'Quantité invalide.'); end if;
    v_sous := v_sous + v_plat.prix * v_qty;
    v_min_prix := least(coalesce(v_min_prix, v_plat.prix), v_plat.prix);
    v_max_prep := greatest(v_max_prep, coalesce(v_plat.temps_prep, 20));
    v_items := v_items || jsonb_build_object('id', v_plat.id, 'nom', v_plat.nom, 'prix', v_plat.prix, 'qty', v_qty);
  end loop;

  -- Promotion du jour / code promo (le meilleur, pas de cumul)
  if coalesce((v_mod #>> '{promotions,actif}')::boolean, false) then
    v_pct := coalesce((v_mod #>> '{promotions,pourcent}')::int, 0);
  end if;
  if coalesce((v_mod #>> '{code_promo,actif}')::boolean, false) and coalesce(p->>'promo_code','') <> '' then
    select reduction, code into v_promo_pct, v_promo_code from public.promos
     where actif and upper(code) = upper(trim(p->>'promo_code'));
    if v_promo_pct is not null and v_promo_pct > v_pct then v_pct := v_promo_pct;
    else v_promo_code := null; end if;
  end if;
  v_red := round(v_sous * v_pct / 100.0)::int;

  -- Fidélité : le plat le moins cher est offert
  if coalesce((v_mod #>> '{fidelite,actif}')::boolean, false) then
    v_seuil := coalesce((v_mod #>> '{fidelite,seuil}')::int, 10);
    select count(*) filter (where statut = 'livree'),
           count(*) filter (where fidelite and statut <> 'rejetee')
      into v_livrees, v_utilisees from public.commandes where client_numero = v_phone;
    if floor(v_livrees::numeric / v_seuil) - v_utilisees > 0 then
      v_fid := true; v_red := v_red + v_min_prix;
    end if;
  end if;
  v_red := least(v_red, v_sous);

  -- Frais de livraison
  if coalesce((v_mod #>> '{livraison_gratuite,actif}')::boolean, false)
     or v_sous > coalesce((v_set->>'seuil_gratuit')::int, 15000) then
    v_frais := 0;
  else
    v_frais := coalesce((v_set->>'frais_livraison')::int, 1000);
  end if;
  v_total := v_sous - v_red + v_frais;

  -- MONTANT EXACT
  if v_montant <> v_total then
    return public._refus(v_numero, v_phone, v_montant, v_mode, v_tx,
      'Le montant envoyé (' || v_montant || ' FCFA) doit correspondre EXACTEMENT au total : ' || v_total || ' FCFA.');
  end if;

  v_eta := least(45, greatest(30, v_max_prep + 15));

  begin
    insert into public.commandes
      (numero, client_nom, client_numero, quartier, adresse, note, items, sous_total, reduction,
       frais_livraison, total, code_transaction, preuve_url, promo_code, fidelite, eta_minutes)
    values
      (v_numero, left(trim(p->>'client_nom'), 80), v_phone, left(p->>'quartier', 60),
       left(trim(p->>'adresse'), 200), left(coalesce(p->>'note',''), 300), v_items, v_sous, v_red,
       v_frais, v_total, v_tx, v_preuve, v_promo_code, v_fid, v_eta)
    returning id into v_id;

    insert into public.paiements (commande_id, montant, mode, numero_payeur)
    values (v_id, v_total, v_mode, v_payer);
  exception when unique_violation then
    return public._refus(v_numero, v_phone, v_montant, v_mode, v_tx,
      'Code de transaction ou numéro de commande déjà utilisé.');
  end;

  insert into public.payments_logs (commande_numero, client_numero, montant, mode, code_transaction, resultat, raison)
  values (v_numero, v_phone, v_total, v_mode, v_tx, 'accepte', 'Paiement soumis, en attente de validation admin');

  return jsonb_build_object('ok', true, 'commande', public._commande_json(v_id));
end $$;

-- ---------------------------------------------------------------------
-- 4. RPC ADMIN : valider / rejeter / changer le statut
-- ---------------------------------------------------------------------
create or replace function public.admin_action(p_id uuid, p_action text) returns void
language plpgsql security definer set search_path = public as $$
declare c public.commandes%rowtype; pay public.paiements%rowtype;
begin
  if not public.is_admin() then raise exception 'Accès refusé'; end if;
  select * into c from public.commandes where id = p_id;
  if not found then raise exception 'Commande introuvable'; end if;
  select * into pay from public.paiements where commande_id = p_id;

  if p_action = 'valider' then
    if c.statut <> 'en_attente' then raise exception 'Cette commande n''est plus en attente.'; end if;
    update public.paiements set statut = 'valide' where commande_id = p_id;
    update public.commandes set statut = 'en_preparation' where id = p_id;
    insert into public.payments_logs (commande_numero, client_numero, montant, mode, code_transaction, resultat, raison)
    values (c.numero, c.client_numero, c.total, pay.mode, c.code_transaction, 'valide', 'Paiement validé par l''admin');
  elsif p_action = 'rejeter' then
    update public.paiements set statut = 'rejete' where commande_id = p_id;
    update public.commandes set statut = 'rejetee' where id = p_id;
    insert into public.payments_logs (commande_numero, client_numero, montant, mode, code_transaction, resultat, raison)
    values (c.numero, c.client_numero, c.total, pay.mode, c.code_transaction, 'rejete', 'Paiement rejeté par l''admin');
  elsif p_action in ('preparation','livraison','livree') then
    if pay.statut <> 'valide' then raise exception 'Validez d''abord le paiement.'; end if;
    update public.commandes set statut = case p_action
      when 'preparation' then 'en_preparation' when 'livraison' then 'en_livraison' else 'livree' end
    where id = p_id;
  else
    raise exception 'Action inconnue';
  end if;
end $$;

-- Droits d'exécution
revoke all on function public.creer_commande(jsonb)           from public;
revoke all on function public.suivre_commande(text,text)      from public;
revoke all on function public.fidelite_disponible(text)       from public;
revoke all on function public.verifier_promo(text)            from public;
revoke all on function public.admin_action(uuid,text)         from public;
revoke all on function public._refus(text,text,int,text,text,text) from public;
revoke all on function public._commande_json(uuid)            from public;
grant execute on function public.creer_commande(jsonb)        to anon, authenticated;
grant execute on function public.suivre_commande(text,text)   to anon, authenticated;
grant execute on function public.fidelite_disponible(text)    to anon, authenticated;
grant execute on function public.verifier_promo(text)         to anon, authenticated;
grant execute on function public.admin_action(uuid,text)      to authenticated;
grant execute on function public.is_admin()                   to anon, authenticated;

-- ---------------------------------------------------------------------
-- 5. ROW LEVEL SECURITY
-- ---------------------------------------------------------------------
alter table public.categories    enable row level security;
alter table public.plats         enable row level security;
alter table public.livreurs      enable row level security;
alter table public.promos        enable row level security;
alter table public.avis          enable row level security;
alter table public.parametres    enable row level security;
alter table public.admins        enable row level security;
alter table public.commandes     enable row level security;
alter table public.paiements     enable row level security;
alter table public.payments_logs enable row level security;
alter table public.emails_log    enable row level security;

-- Lecture publique du menu
drop policy if exists "menu_categories_lecture" on public.categories;
create policy "menu_categories_lecture" on public.categories for select to anon, authenticated using (true);
drop policy if exists "menu_plats_lecture" on public.plats;
create policy "menu_plats_lecture" on public.plats      for select to anon, authenticated using (true);
drop policy if exists "parametres_lecture" on public.parametres;
create policy "parametres_lecture" on public.parametres for select to anon, authenticated using (true);
drop policy if exists "avis_lecture" on public.avis;
create policy "avis_lecture" on public.avis       for select to anon, authenticated using (true);
drop policy if exists "avis_ajout" on public.avis;
create policy "avis_ajout" on public.avis       for insert to anon, authenticated
  with check (char_length(texte) between 3 and 300 and note between 1 and 5);

-- ADMIN : accès total
drop policy if exists "admin_categories" on public.categories;
create policy "admin_categories" on public.categories    for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin_plats" on public.plats;
create policy "admin_plats" on public.plats         for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin_livreurs" on public.livreurs;
create policy "admin_livreurs" on public.livreurs      for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin_promos" on public.promos;
create policy "admin_promos" on public.promos        for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin_avis" on public.avis;
create policy "admin_avis" on public.avis          for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin_parametres" on public.parametres;
create policy "admin_parametres" on public.parametres    for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin_commandes" on public.commandes;
create policy "admin_commandes" on public.commandes     for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin_paiements" on public.paiements;
create policy "admin_paiements" on public.paiements     for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin_logs" on public.payments_logs;
create policy "admin_logs" on public.payments_logs for select to authenticated using (public.is_admin());
drop policy if exists "admin_emails" on public.emails_log;
create policy "admin_emails" on public.emails_log    for select to authenticated using (public.is_admin());
-- Table admins : AUCUNE policy => illisible/inscriptible via l'API (seulement via SQL Editor)
-- Clients : AUCUN accès direct à commandes/paiements. Ils passent par suivre_commande()
-- (numéro + téléphone) => un client ne voit que SES commandes.

-- ---------------------------------------------------------------------
-- 6. STORAGE (photos des plats + preuves de paiement)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('plats', 'plats', true, 3145728, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('preuves', 'preuves', false, 5242880, array['image/jpeg'])
on conflict (id) do nothing;

drop policy if exists "plats_lecture_publique" on storage.objects;
create policy "plats_lecture_publique" on storage.objects for select
  using (bucket_id = 'plats');
drop policy if exists "plats_admin_ecriture" on storage.objects;
create policy "plats_admin_ecriture" on storage.objects for all to authenticated
  using (bucket_id = 'plats' and public.is_admin()) with check (bucket_id = 'plats' and public.is_admin());
drop policy if exists "preuves_envoi_client" on storage.objects;
create policy "preuves_envoi_client" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'preuves');
drop policy if exists "preuves_lecture_admin" on storage.objects;
create policy "preuves_lecture_admin" on storage.objects for select to authenticated
  using (bucket_id = 'preuves' and public.is_admin());

-- ---------------------------------------------------------------------
-- 7. TEMPS RÉEL (admin)
-- ---------------------------------------------------------------------
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'commandes') then
    alter publication supabase_realtime add table public.commandes;
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 8. DONNÉES DE DÉPART
-- ---------------------------------------------------------------------
insert into public.admins (email) values ('verlandndinga885@gmail.com') on conflict do nothing;

insert into public.parametres (id, valeurs) values (1, jsonb_build_object(
  -- TODO : Mettre ici ton numéro Airtel Money et MTN MoMo Chez Tata
  'airtel_numero', '05 000 00 00',
  'mtn_numero',    '06 000 00 00',
  'frais_livraison', 1000,
  'seuil_gratuit',   15000,
  'ouverture', '08:00',
  'fermeture', '23:00',
  'adresse',   'Avenue de la Paix, Poto-Poto, Brazzaville, République du Congo',
  'whatsapp',  '242050000000',   -- TODO : numéro WhatsApp de Chez Tata (format international sans +)
  'email',     'verlandndinga885@gmail.com',
  'modules', jsonb_build_object(
    'promotions',         jsonb_build_object('actif', false, 'pourcent', 20, 'label', 'Spécial du jour'),
    'code_promo',         jsonb_build_object('actif', true),
    'livraison_gratuite', jsonb_build_object('actif', false),
    'fidelite',           jsonb_build_object('actif', true, 'seuil', 10),
    'avis',               jsonb_build_object('actif', true)
  )
)) on conflict (id) do nothing;

insert into public.categories (nom, emoji, ordre) values
  ('Grillades','🔥',1), ('Plats Congolais','🍲',2), ('Fast-Food','🍔',3),
  ('Jus & Boissons','🥤',4), ('Desserts','🍰',5)
on conflict (nom) do nothing;

insert into public.plats (nom, description, prix, categorie, photo_url, populaire, badge, temps_prep)
select v.nom, v.descr, v.prix, (select id from public.categories where nom = v.cat), v.photo, v.pop, v.badge, v.prep
from (values
 ('Poulet Mayo','Poulet mijoté et grillé, sauce mayo maison, frites dorées et salade fraîche.',3500,'Grillades','https://images.pexels.com/photos/14716239/pexels-photo-14716239.jpeg?auto=compress&cs=tinysrgb&w=700',true,'populaire',25),
 ('Poisson Braisé + Chikwangue','Capitaine braisé au charbon, mariné aux épices, servi avec chikwangue et piment.',5000,'Grillades','https://images.pexels.com/photos/6872197/pexels-photo-6872197.jpeg?auto=compress&cs=tinysrgb&w=700',true,'pimente',35),
 ('Saka-Saka + Riz','Feuilles de manioc pilées, cuites à l''huile de palme, avec du poisson fumé et du riz.',4000,'Plats Congolais','https://images.pexels.com/photos/5333327/pexels-photo-5333327.jpeg?auto=compress&cs=tinysrgb&w=700',true,'populaire',30),
 ('Pondu + Chikwangue','Le classique congolais : pondu mijoté longuement, accompagné de chikwangue moelleuse.',4500,'Plats Congolais','https://images.pexels.com/photos/37100094/pexels-photo-37100094.jpeg?auto=compress&cs=tinysrgb&w=700',false,null,30),
 ('Brochettes','Brochettes de bœuf marinées, grillées à la braise, oignons et piment à part.',2500,'Grillades','https://images.pexels.com/photos/36169132/pexels-photo-36169132.jpeg?auto=compress&cs=tinysrgb&w=700',true,'pimente',20),
 ('Hamburger Tata','Pain moelleux, steak juteux, fromage fondu, crudités et sauce secrète de Tata.',3000,'Fast-Food','https://images.pexels.com/photos/40690540/pexels-photo-40690540.jpeg?auto=compress&cs=tinysrgb&w=700',false,'nouveau',15),
 ('Pizza','Pizza au feu doux, mozzarella, sauce tomate maison et garniture généreuse.',7000,'Fast-Food','https://images.pexels.com/photos/31596394/pexels-photo-31596394.jpeg?auto=compress&cs=tinysrgb&w=700',false,'nouveau',30),
 ('Jus de Gingembre','Gingembre frais pressé, citron et une pointe de miel. Piquant et rafraîchissant.',1500,'Jus & Boissons','https://images.pexels.com/photos/38644452/pexels-photo-38644452.jpeg?auto=compress&cs=tinysrgb&w=700',true,'pimente',5),
 ('Jus d''Avocat','Avocat bien mûr mixé avec du lait frais. Onctueux et gourmand.',2000,'Jus & Boissons','https://images.pexels.com/photos/11009209/pexels-photo-11009209.jpeg?auto=compress&cs=tinysrgb&w=700',false,null,5),
 ('Gâteau Chocolat','Petit gâteau fondant au chocolat, crème fouettée et cerise.',2000,'Desserts','https://images.pexels.com/photos/3081657/pexels-photo-3081657.jpeg?auto=compress&cs=tinysrgb&w=700',false,'nouveau',10)
) as v(nom, descr, prix, cat, photo, pop, badge, prep)
where not exists (select 1 from public.plats);

insert into public.promos (code, reduction, actif) values ('TATA10', 10, true) on conflict (code) do nothing;

insert into public.avis (nom, note, texte)
select * from (values
 ('Merveille K.', 5, 'Le poisson braisé est incroyable ! Livré chaud à Moungali en 35 minutes.'),
 ('Brice M.', 5, 'Le meilleur saka-saka de Brazzaville. Paiement MoMo très simple.'),
 ('Grâce N.', 4, 'Brochettes délicieuses et livreur très poli. Je recommande Chez Tata.')
) as v(nom, note, texte)
where not exists (select 1 from public.avis);

-- =====================================================================
--  APRÈS AVOIR EXÉCUTÉ CE SCRIPT :
--  1) Authentication > Users > Add user : email verlandndinga885@gmail.com
--     mot de passe = ton GRAND CODE à 6 chiffres (coche "Auto Confirm User")
--  2) Authentication > Providers > Email : "Minimum password length" = 6
--  3) Database > Webhooks : INSERT sur "commandes" ET "paiements" -> Edge Function notify-admin
-- =====================================================================


-- =====================================================================
-- Migration 2 : durcissement sécurité + notifications push + journal admin
-- Idempotent : peut être rejoué sans erreur.
-- =====================================================================

-- 1) is_admin() : l'identité vient de auth.uid() ET l'e-mail doit être confirmé.
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.admins a
    join auth.users u on lower(u.email) = lower(a.email)
    where u.id = auth.uid()
      and u.email_confirmed_at is not null
  );
$$;

-- 2) Contraintes de données (NOT VALID : n'échoue pas sur les lignes existantes, s'applique aux nouvelles)
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'plats_nom_len') then
    alter table public.plats add constraint plats_nom_len check (char_length(nom) between 2 and 80) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'plats_prix_max') then
    alter table public.plats add constraint plats_prix_max check (prix <= 1000000) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'plats_desc_len') then
    alter table public.plats add constraint plats_desc_len check (char_length(coalesce(description, '')) <= 600) not valid;
  end if;
end $$;

create index if not exists plats_categorie_idx on public.plats (categorie);

-- 3) Jetons de notification push (appli Android / iOS)
create table if not exists public.push_tokens (
  token      text primary key,
  platform   text not null check (platform in ('android', 'ios', 'web')),
  created_at timestamptz not null default now(),
  last_seen  timestamptz not null default now()
);
alter table public.push_tokens enable row level security;
drop policy if exists "admin_push_tokens" on public.push_tokens;
create policy "admin_push_tokens" on public.push_tokens for select to authenticated using (public.is_admin());

create or replace function public.enregistrer_push_token(p_token text, p_platform text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_token is null or char_length(p_token) not between 20 and 4096 then return; end if;
  if p_platform is null or p_platform not in ('android', 'ios', 'web') then return; end if;
  if (select count(*) from public.push_tokens) > 50000 then return; end if;  -- garde-fou anti-abus
  insert into public.push_tokens (token, platform) values (p_token, p_platform)
  on conflict (token) do update set last_seen = now();
end $$;
revoke all on function public.enregistrer_push_token(text, text) from public;
grant execute on function public.enregistrer_push_token(text, text) to anon, authenticated;

-- 4) Journal d'audit : qui a ajouté / modifié / supprimé un plat, une catégorie, un code promo...
create table if not exists public.admin_audit (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  admin_email text,
  table_name  text not null,
  action      text not null,
  row_id      text,
  details     jsonb
);
create index if not exists admin_audit_date_idx on public.admin_audit (created_at desc);
alter table public.admin_audit enable row level security;
drop policy if exists "admin_audit_lecture" on public.admin_audit;
create policy "admin_audit_lecture" on public.admin_audit for select to authenticated using (public.is_admin());

create or replace function public._audit() returns trigger
language plpgsql security definer set search_path = public as $$
declare r jsonb;
begin
  if tg_op = 'DELETE' then r := to_jsonb(old); else r := to_jsonb(new); end if;
  insert into public.admin_audit (admin_email, table_name, action, row_id, details)
  values (
    coalesce(auth.jwt() ->> 'email', current_user),
    tg_table_name, tg_op, r ->> 'id',
    case
      when tg_table_name = 'plats'      then jsonb_build_object('nom', r ->> 'nom', 'prix', r -> 'prix', 'disponible', r -> 'disponible')
      when tg_table_name = 'parametres' then '{}'::jsonb
      else jsonb_build_object('nom', coalesce(r ->> 'nom', r ->> 'code'))
    end
  );
  return null;
end $$;
revoke all on function public._audit() from public;

drop trigger if exists audit_plats      on public.plats;
drop trigger if exists audit_categories on public.categories;
drop trigger if exists audit_promos     on public.promos;
drop trigger if exists audit_livreurs   on public.livreurs;
drop trigger if exists audit_parametres on public.parametres;
create trigger audit_plats      after insert or update or delete on public.plats      for each row execute function public._audit();
create trigger audit_categories after insert or update or delete on public.categories for each row execute function public._audit();
create trigger audit_promos     after insert or update or delete on public.promos     for each row execute function public._audit();
create trigger audit_livreurs   after insert or update or delete on public.livreurs   for each row execute function public._audit();
create trigger audit_parametres after insert or update or delete on public.parametres for each row execute function public._audit();

-- 5) Les anciennes lignes de journaux ne grossissent pas indéfiniment : nettoyage > 12 mois (appelable à la main)
create or replace function public.purger_vieux_journaux() returns void
language sql security definer set search_path = public as $$
  delete from public.admin_audit where created_at < now() - interval '12 months';
$$;
revoke all on function public.purger_vieux_journaux() from public;


-- =====================================================================
--  CHEZ TATA — Migration 3 : journal de sécurité (security_logs), blocage des connexions admin,
--  notifications par commande (push + WhatsApp).
--  Appliquée automatiquement par `supabase db push` (scripts/setup-supabase.sh).
--  Sans danger si relancée (idempotente).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. security_logs : qui · quand · IP · action
-- ---------------------------------------------------------------------
create table if not exists public.security_logs (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  qui         text,                         -- e-mail admin, "client:06xxxxxxx" ou "systeme"
  ip          text,
  action      text not null,
  detail      jsonb not null default '{}'::jsonb
);
create index if not exists security_logs_date_idx   on public.security_logs (created_at desc);
create index if not exists security_logs_action_idx on public.security_logs (action, created_at desc);
alter table public.security_logs enable row level security;
drop policy if exists "admin_security_logs" on public.security_logs;
create policy "admin_security_logs" on public.security_logs for select to authenticated using (public.is_admin());
-- Aucune policy d'écriture : seuls les triggers / Edge Functions (service_role) écrivent. Personne ne peut effacer les traces.

-- IP du visiteur (en-têtes de la requête Supabase)
create or replace function public._client_ip() returns text
language plpgsql stable as $$
declare h text := nullif(current_setting('request.headers', true), '');
begin
  if h is null then return null; end if;
  return nullif(trim(split_part(coalesce((h::json) ->> 'x-forwarded-for', ''), ',', 1)), '');
exception when others then return null;
end $$;

create or replace function public._qui() returns text
language sql stable as $$
  select coalesce(nullif(auth.jwt() ->> 'email', ''), 'visiteur');
$$;

-- Trigger générique : journalise chaque action sensible
create or replace function public._trg_log() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_row jsonb := case when TG_OP = 'DELETE' then to_jsonb(OLD) else to_jsonb(NEW) end;
begin
  if TG_TABLE_NAME = 'payments_logs' then
    insert into public.security_logs (qui, ip, action, detail)
    values (
      case when NEW.resultat in ('valide', 'rejete') then public._qui() else 'client:' || coalesce(NEW.client_numero, '?') end,
      public._client_ip(), 'paiement_' || NEW.resultat,
      jsonb_build_object('commande', NEW.commande_numero, 'montant', NEW.montant, 'mode', NEW.mode,
                         'code_transaction', NEW.code_transaction, 'raison', NEW.raison));
    return NEW;

  elsif TG_TABLE_NAME = 'commandes' then
    if TG_OP = 'INSERT' then
      insert into public.security_logs (qui, ip, action, detail)
      values ('client:' || NEW.client_numero, public._client_ip(), 'commande_creee',
              jsonb_build_object('commande', NEW.numero, 'total', NEW.total));
    elsif NEW.statut is distinct from OLD.statut then
      insert into public.security_logs (qui, ip, action, detail)
      values (public._qui(), public._client_ip(), 'commande_statut',
              jsonb_build_object('commande', NEW.numero, 'de', OLD.statut, 'vers', NEW.statut));
    end if;
    return NEW;

  else -- plats, categories, promos, livreurs, parametres (actions de l'admin)
    insert into public.security_logs (qui, ip, action, detail)
    values (public._qui(), public._client_ip(), 'admin_' || lower(TG_OP) || '_' || TG_TABLE_NAME,
            jsonb_build_object('id', v_row ->> 'id', 'nom', coalesce(v_row ->> 'nom', v_row ->> 'code', '')));
    return coalesce(NEW, OLD);
  end if;
end $$;

drop trigger if exists trg_log_payments on public.payments_logs;
create trigger trg_log_payments after insert on public.payments_logs for each row execute function public._trg_log();

drop trigger if exists trg_log_commandes on public.commandes;
create trigger trg_log_commandes after insert or update on public.commandes for each row execute function public._trg_log();

do $$
declare t text;
begin
  foreach t in array array['plats', 'categories', 'promos', 'livreurs', 'parametres'] loop
    execute format('drop trigger if exists trg_log_%1$s on public.%1$I', t);
    execute format('create trigger trg_log_%1$s after insert or update or delete on public.%1$I for each row execute function public._trg_log()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- 2. Connexion admin : 5 essais / jour puis blocage 30 min (Edge Function admin-login)
-- ---------------------------------------------------------------------
create table if not exists public.admin_attempts (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  email       text,
  ip          text,
  ok          boolean not null default false
);
create index if not exists admin_attempts_idx on public.admin_attempts (created_at desc);
alter table public.admin_attempts enable row level security;   -- aucune policy : service_role uniquement

-- ---------------------------------------------------------------------
-- 3. Notifications : jetons push + préférences WhatsApp (liés à UNE commande)
-- ---------------------------------------------------------------------
create table if not exists public.commande_push_tokens (
  id               uuid primary key default gen_random_uuid(),
  created_at       timestamptz not null default now(),
  commande_numero  text not null,
  plateforme       text not null check (plateforme in ('android', 'ios', 'web')),
  token            text not null,
  unique (commande_numero, token)
);
alter table public.commande_push_tokens enable row level security;  -- aucune policy : service_role uniquement

create table if not exists public.notif_prefs (
  commande_numero  text primary key,
  whatsapp         boolean not null default true,
  created_at       timestamptz not null default now()
);
alter table public.notif_prefs enable row level security;       -- aucune policy : service_role uniquement

-- Le client enregistre ses préférences : seulement si numéro de commande ET téléphone correspondent
create or replace function public.enregistrer_notifs(
  p_numero text, p_phone text, p_whatsapp boolean, p_plateforme text, p_token text
) returns boolean language plpgsql security definer set search_path = public as $$
declare v_num text := upper(trim(coalesce(p_numero, ''))); v_phone text := public.norm_phone(p_phone);
begin
  if not exists (select 1 from public.commandes where numero = v_num and client_numero = v_phone) then
    return false;
  end if;
  insert into public.notif_prefs (commande_numero, whatsapp) values (v_num, coalesce(p_whatsapp, true))
  on conflict (commande_numero) do update set whatsapp = excluded.whatsapp;

  if coalesce(length(p_token), 0) between 20 and 4096 and p_plateforme in ('android', 'ios', 'web') then
    insert into public.commande_push_tokens (commande_numero, plateforme, token) values (v_num, p_plateforme, p_token)
    on conflict (commande_numero, token) do nothing;
  end if;
  return true;
end $$;

revoke all on function public.enregistrer_notifs(text, text, boolean, text, text) from public;
grant execute on function public.enregistrer_notifs(text, text, boolean, text, text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 4. Nettoyage (à lancer de temps en temps, ou via pg_cron) : jetons > 60 jours, journaux > 12 mois
-- ---------------------------------------------------------------------
create or replace function public.nettoyer_notifs() returns void
language sql security definer set search_path = public as $$
  delete from public.commande_push_tokens where created_at < now() - interval '60 days';
  delete from public.notif_prefs where created_at < now() - interval '60 days';
$$;
revoke all on function public.nettoyer_notifs() from public;

create or replace function public.purger_security_logs() returns void
language sql security definer set search_path = public as $$
  delete from public.security_logs where created_at < now() - interval '12 months';
  delete from public.admin_attempts where created_at < now() - interval '30 days';
$$;
revoke all on function public.purger_security_logs() from public;

-- =====================================================================
--  WEBHOOKS NÉCESSAIRES (déjà générés par setup-supabase.sh) :
--   • commandes    — UPDATE → Edge Function notify-status  (notifications client)
--   • security_logs — INSERT → Edge Function notify-admin   (alertes fraude par e-mail)
--   Ils sont installés par la migration 5 (« webhooks ») plus loin dans ce fichier.
-- =====================================================================


-- ===== Migration 4 =====
-- Migration 4 : ferme les fonctions internes.
-- Supabase accorde EXECUTE à anon / authenticated par défaut : « revoke from public » ne suffit pas.
revoke all on function public._audit()                                          from public, anon, authenticated;
revoke all on function public._trg_log()                                        from public, anon, authenticated;
revoke all on function public._commande_json(uuid)                              from public, anon, authenticated;
revoke all on function public._refus(text, text, integer, text, text, text)     from public, anon, authenticated;
revoke all on function public.nettoyer_notifs()                                 from public, anon, authenticated;
revoke all on function public.purger_security_logs()                            from public, anon, authenticated;
revoke all on function public.purger_vieux_journaux()                           from public, anon, authenticated;

-- admin_action : réservée aux comptes connectés (et elle vérifie encore is_admin())
revoke all on function public.admin_action(uuid, text) from public, anon;
grant execute on function public.admin_action(uuid, text) to authenticated;

-- search_path fixé pour les fonctions utilitaires
alter function public.norm_phone(text) set search_path = public;
alter function public._client_ip()     set search_path = public;
alter function public._qui()           set search_path = public;


-- ===== Migration 5 =====
-- Migration 5 : appels automatiques vers les Edge Functions (e-mails d'alerte + notifications client).
-- Le secret partagé est généré ICI et reste dans la base (jamais affiché, rien à copier ailleurs).
-- L'adresse des fonctions (functions_url) est ajoutée par scripts/setup-supabase.sh (supabase/functions-url.generated.sql).
create extension if not exists pg_net with schema extensions;

create table if not exists public.app_secrets (
  name  text primary key,
  value text not null
);
alter table public.app_secrets enable row level security;           -- aucune policy
revoke all on public.app_secrets from public, anon, authenticated;  -- service_role uniquement

insert into public.app_secrets (name, value)
select 'webhook_secret', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
where not exists (select 1 from public.app_secrets where name = 'webhook_secret');

-- Les Edge Functions vérifient le secret reçu en appelant cette fonction (réservée au service_role)
create or replace function public.verifier_webhook(p_secret text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(p_secret, '') <> ''
     and exists (select 1 from public.app_secrets where name = 'webhook_secret' and value = p_secret);
$$;
revoke all on function public.verifier_webhook(text) from public, anon, authenticated;
grant execute on function public.verifier_webhook(text) to service_role;

-- Trigger : envoie la ligne modifiée à l'Edge Function dont le nom est passé en argument.
-- Une panne de notification ne bloque JAMAIS une commande (exception avalée).
create or replace function public._appeler_fonction() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare v_secret text; v_url text;
begin
  select value into v_secret from public.app_secrets where name = 'webhook_secret';
  select value into v_url    from public.app_secrets where name = 'functions_url';
  if v_secret is null or v_url is null then return new; end if;
  perform net.http_post(
    url     := v_url || '/' || TG_ARGV[0],
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-webhook-secret', v_secret),
    body    := jsonb_build_object(
                 'type', TG_OP, 'table', TG_TABLE_NAME, 'schema', TG_TABLE_SCHEMA,
                 'record', to_jsonb(new),
                 'old_record', case when TG_OP = 'UPDATE' then to_jsonb(old) else null end),
    timeout_milliseconds := 5000
  );
  return new;
exception when others then
  return new;
end $$;
revoke all on function public._appeler_fonction() from public, anon, authenticated;

drop trigger if exists notify_admin_commandes on public.commandes;
create trigger notify_admin_commandes after insert on public.commandes
  for each row execute function public._appeler_fonction('notify-admin');

drop trigger if exists notify_admin_paiements on public.paiements;
create trigger notify_admin_paiements after insert on public.paiements
  for each row execute function public._appeler_fonction('notify-admin');

drop trigger if exists notify_admin_security on public.security_logs;
create trigger notify_admin_security after insert on public.security_logs
  for each row when (new.action in ('admin_login_bloque', 'paiement_refuse'))
  execute function public._appeler_fonction('notify-admin');

drop trigger if exists notify_status_commandes on public.commandes;
create trigger notify_status_commandes after update of statut on public.commandes
  for each row when (old.statut is distinct from new.statut)
  execute function public._appeler_fonction('notify-status');
