#!/usr/bin/env node
/**
 * Crée (ou met à jour) le compte administrateur dans Supabase.
 * À lancer UNE FOIS sur ton ordinateur — la clé "service_role" ne doit JAMAIS être mise dans le site ni sur Vercel.
 *
 *   SUPABASE_URL=https://xxxx.supabase.co SUPABASE_SERVICE_ROLE_KEY=eyJ... node scripts/create-admin.mjs ton@email.com
 *
 * Le mot de passe est demandé de façon masquée (10 caractères min., lettres + chiffres).
 */
import readline from "node:readline";
import { createClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const email = (process.argv[2] || "").trim().toLowerCase();

if (!url || !key || !/^\S+@\S+\.\S+$/.test(email)) {
  console.error("Usage : SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/create-admin.mjs ton@email.com");
  process.exit(1);
}

function passwordIssue(pw) {
  if (pw.length < 10) return "Minimum 10 caractères.";
  if (pw.length > 72) return "Maximum 72 caractères.";
  if (!/[a-zA-Z]/.test(pw) || !/\d/.test(pw)) return "Mélange des lettres ET des chiffres.";
  if (/^(.)\1+$/.test(pw)) return "Trop facile à deviner.";
  return null;
}

function askHidden(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl._writeToOutput = (s) => {
      if (s.includes(question)) rl.output.write(s);
      else rl.output.write("*".repeat(s.replace(/[\r\n]/g, "").length));
    };
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write("\n");
      resolve(answer);
    });
  });
}

const pw1 = process.env.ADMIN_PASSWORD || (await askHidden("Mot de passe admin : "));
const issue = passwordIssue(pw1);
if (issue) {
  console.error("✗ " + issue);
  process.exit(1);
}
if (!process.env.ADMIN_PASSWORD) {
  const pw2 = await askHidden("Confirme le mot de passe : ");
  if (pw1 !== pw2) {
    console.error("✗ Les deux mots de passe ne correspondent pas.");
    process.exit(1);
  }
}

const sb = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });

// Utilisateur existant ?
let existing = null;
for (let page = 1; page <= 20 && !existing; page++) {
  const { data, error } = await sb.auth.admin.listUsers({ page, perPage: 200 });
  if (error) {
    console.error("✗ Impossible de lire les utilisateurs :", error.message);
    process.exit(1);
  }
  existing = data.users.find((u) => (u.email || "").toLowerCase() === email) || null;
  if (data.users.length < 200) break;
}

if (existing) {
  const { error } = await sb.auth.admin.updateUserById(existing.id, { password: pw1, email_confirm: true });
  if (error) {
    console.error("✗", error.message);
    process.exit(1);
  }
  console.log("✓ Compte existant mis à jour (nouveau mot de passe).");
} else {
  const { error } = await sb.auth.admin.createUser({ email, password: pw1, email_confirm: true });
  if (error) {
    console.error("✗", error.message);
    process.exit(1);
  }
  console.log("✓ Compte créé.");
}

const { error: adminErr } = await sb.from("admins").upsert({ email });
if (adminErr) {
  console.error("✗ Ajout dans la table admins impossible (les migrations sont-elles appliquées ?) :", adminErr.message);
  process.exit(1);
}
console.log(`✓ ${email} est administrateur. Connecte-toi sur /admin-cheztata`);
