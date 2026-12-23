// Suivi du Pasteur : chaque téléphone envoie l'avancement de son plan, chiffré.
// - Le Pasteur crée un code. Il protège une clé privée, gardée chiffrée en ligne.
// - Les responsables n'ont pas de code : leurs données sont chiffrées avec la clé publique du Pasteur,
//   elles ne peuvent donc être lues qu'avec le code du Pasteur.
// Stockage : Firestore (projet Life Word Mission), document mpv-data/plans2027-bobo et ses « items ».
const PROJET = "projects/lwm-burkina/databases/(default)/documents";
const BASE = "https://firestore.googleapis.com/v1/" + PROJET + "/mpv-data/plans2027-bobo";
const CLE = "AIzaSyB-EfzHPJ6IrKMB0_mDX9CrhD3vWhoKI0g";
const LOCAL = "plans2027-suivi"; // { appareil, pub, prv, envoye }
const TOURS = 310000;

export const possible = () => !!(window.crypto && crypto.subtle);
let loc = lire();
function lire() { try { return JSON.parse(localStorage.getItem(LOCAL) || "{}") || {}; } catch { return {}; } }
function garder() { try { localStorage.setItem(LOCAL, JSON.stringify(loc)); } catch {} }
function appareil() {
  if (!loc.appareil) { loc.appareil = [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, "0")).join(""); garder(); }
  return loc.appareil;
}

// ---------- chiffrement ----------
const b64 = (b) => { let s = ""; new Uint8Array(b).forEach((x) => { s += String.fromCharCode(x); }); return btoa(s); };
const de64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const txt = new TextEncoder(), lit = new TextDecoder();
const EC = { name: "ECDH", namedCurve: "P-256" };
const alea = (n) => crypto.getRandomValues(new Uint8Array(n));
async function cleDuCode(code, sel) {
  const k = await crypto.subtle.importKey("raw", txt.encode(code.trim().normalize("NFC")), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: sel, iterations: TOURS }, k, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
const clePartagee = (publique, privee) => crypto.subtle.deriveKey({ name: "ECDH", public: publique }, privee, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
const importerPub = (s) => crypto.subtle.importKey("raw", de64(s), EC, false, []);
async function chiffrer(pub, objet) {
  const eph = await crypto.subtle.generateKey(EC, true, ["deriveKey"]);
  const k = await clePartagee(await importerPub(pub), eph.privateKey), iv = alea(12);
  const c = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, k, txt.encode(JSON.stringify(objet)));
  return JSON.stringify({ e: b64(await crypto.subtle.exportKey("raw", eph.publicKey)), iv: b64(iv), c: b64(c) });
}
async function dechiffrer(privee, texte) {
  const m = JSON.parse(texte);
  const k = await clePartagee(await importerPub(m.e), privee);
  return JSON.parse(lit.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: de64(m.iv) }, k, de64(m.c))));
}

// ---------- base de données ----------
async function api(chemin, options = {}, params = "") {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 20000);
  try { return await fetch(`${BASE}${chemin}?key=${CLE}${params}`, { ...options, signal: c.signal }); }
  finally { clearTimeout(t); }
}
const ecrire = (chemin, value, params = "") => api(chemin, {
  method: "PATCH", headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ fields: { value: { stringValue: value }, updatedAt: { integerValue: String(Date.now()) } } }),
}, params);
async function lireCoffre() {
  const r = await api("");
  if (r.status === 404) return null;
  if (!r.ok) throw new Error("RESEAU");
  return JSON.parse((await r.json()).fields.value.stringValue);
}

// La semaine du rapport va du dimanche au samedi. Les versions 1.9 et 1.10 la rangeaient au lundi : on recule d'un jour.
export function debutDeSemaine(k) {
  const [y, m, j] = k.split("-").map(Number), d = new Date(y, m - 1, j);
  d.setDate(d.getDate() - d.getDay());
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
// ce que le Pasteur a déjà reçu de ce rapport (heure d'envoi de la semaine k)
export function rapportRecu(id, k) {
  try { return JSON.parse(loc.envoye[id].contenu).semaines[k]?.envoye || null; } catch { return null; }
}

// ---------- côté Pasteur ----------
export const estPasteur = () => !!loc.prv;
export async function codeExiste() { return !!(await lireCoffre()); }
export async function creerCode(code) {
  const paire = await crypto.subtle.generateKey(EC, true, ["deriveKey"]);
  const jwk = await crypto.subtle.exportKey("jwk", paire.privateKey);
  const sel = alea(16), iv = alea(12);
  const c = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await cleDuCode(code, sel), txt.encode(JSON.stringify(jwk)));
  const pub = b64(await crypto.subtle.exportKey("raw", paire.publicKey));
  // refusé par le serveur si un code a déjà été créé
  const r = await ecrire("", JSON.stringify({ pub, sel: b64(sel), iv: b64(iv), c: b64(c) }), "&currentDocument.exists=false");
  if (r.status === 409 || r.status === 400 || r.status === 412) throw new Error("DEJA");
  if (!r.ok) throw new Error("RESEAU");
  loc.pub = pub; loc.prv = jwk; garder();
}
export async function ouvrirAvecCode(code) {
  const f = await lireCoffre();
  if (!f) throw new Error("AUCUN");
  let jwk;
  try { jwk = JSON.parse(lit.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: de64(f.iv) }, await cleDuCode(code, de64(f.sel)), de64(f.c)))); }
  catch { throw new Error("CODE"); }
  loc.pub = f.pub; loc.prv = jwk; garder();
}
// ---------- confidences : plaintes et mésententes, lues par le Pasteur seul ----------
// Chaque téléphone a aussi sa paire de clés : la réponse du Pasteur n'est lisible que par celui qui a écrit.
export async function clePubliqueAppareil() {
  if (!loc.moi) {
    const p = await crypto.subtle.generateKey(EC, true, ["deriveKey"]);
    loc.moi = { pub: b64(await crypto.subtle.exportKey("raw", p.publicKey)), prv: await crypto.subtle.exportKey("jwk", p.privateKey) }; garder();
  }
  return loc.moi.pub;
}
const monId = () => appareil();
export async function lireReponses() {
  if (!loc.moi) return null;
  const r = await api("/reponses/" + monId());
  if (r.status === 404) return {};
  if (!r.ok) throw new Error("RESEAU");
  const m = JSON.parse((await r.json()).fields.value.stringValue);
  return dechiffrer(await crypto.subtle.importKey("jwk", loc.moi.prv, EC, false, ["deriveKey"]), m.a);
}
export async function repondre(conf, idPlainte, reponse) {
  const toutes = { ...((loc.recu?.reponses || {})[conf.appareil] || {}), [idPlainte]: { ...reponse, quand: Date.now() } };
  const r = await ecrire("/reponses/" + conf.appareil, JSON.stringify({ a: await chiffrer(conf.pub, toutes), p: await chiffrer(loc.pub, toutes) }));
  if (!r.ok) throw new Error("RESEAU");
  loc.recu.reponses = { ...(loc.recu.reponses || {}), [conf.appareil]: toutes }; garder();
}
export function verrouiller() { delete loc.prv; delete loc.recu; garder(); }
export const dernierRecu = () => loc.recu || null;
// tout ce que les responsables ont envoyé : { quand, plans: { dmf: {nom, semaines, statuts, maj}, … } }
// le responsable et son adjoint remplissent chacun de leur côté : on réunit leurs deux envois
function reunir(chef, adj) {
  if (!chef || !adj) { const x = chef || adj; return chef ? x : { ...x, nom: "", adjoint: x.nom }; }
  const semaines = { ...adj.semaines };
  for (const [k, c] of Object.entries(chef.semaines)) {
    const a = semaines[k];
    if (!a) { semaines[k] = c; continue; }
    const chiffres = { ...a.chiffres };
    Object.entries(c.chiffres).forEach(([n, v]) => { if (v !== "") chiffres[n] = v; });
    const n = Math.max(a.taches.length, c.taches.length);
    semaines[k] = { taches: Array.from({ length: n }, (_, i) => !!(a.taches[i] || c.taches[i])), chiffres,
      diff: c.diff || a.diff, besoin: c.besoin || a.besoin, prochaine: c.prochaine || a.prochaine, envoye: c.envoye || a.envoye };
  }
  return { plan: chef.plan, nom: chef.nom, adjoint: chef.adjoint || adj.nom, semaines, statuts: { ...adj.statuts, ...chef.statuts }, perso: [...(chef.perso || []), ...(adj.perso || [])], maj: Math.max(chef.maj, adj.maj) };
}
export async function recevoir() {
  const privee = await crypto.subtle.importKey("jwk", loc.prv, EC, false, ["deriveKey"]);
  const envois = {}, confidences = [], reponses = {};
  const lister = async (dossier) => {
    const docs = []; let page = "";
    do {
      const r = await api(dossier, {}, "&pageSize=100" + (page ? "&pageToken=" + encodeURIComponent(page) : ""));
      if (!r.ok) throw new Error("RESEAU");
      const j = await r.json();
      docs.push(...(j.documents || [])); page = j.nextPageToken || "";
    } while (page);
    return docs;
  };
  for (const d of await lister("/items")) {
      try {
        const x = await dechiffrer(privee, d.fields.value.stringValue);
        if (x?.semaines) x.semaines = Object.fromEntries(Object.entries(x.semaines).map(([k, v]) => [debutDeSemaine(k), v]));
        if (x?.plan === "c") { if (x.liste.length) confidences.push(x); continue; }
        // plusieurs téléphones pour un même rôle : on garde le plus récent
        const role = x.role === "adjoint" ? "adjoint" : "chef", e = (envois[x.plan] = envois[x.plan] || {});
        if (!e[role] || x.maj > e[role].maj) e[role] = x;
      } catch { /* envoi illisible : ignoré */ }
  }
  if (confidences.length) for (const d of await lister("/reponses")) {
    try { reponses[d.name.split("/").pop()] = await dechiffrer(privee, JSON.parse(d.fields.value.stringValue).p); } catch { /* ignoré */ }
  }
  const plans = Object.fromEntries(Object.entries(envois).map(([id, e]) => [id, reunir(e.chef, e.adjoint)]));
  loc.recu = { quand: Date.now(), plans, confidences, reponses }; garder();
  return loc.recu;
}

// ---------- côté responsable ----------
export const dernierEnvoi = (id) => (loc.envoye || {})[id] || null;
let attente = 0, enCours = false;
export function programmerEnvoi(lirePaquet, apres, delai = 4000) {
  if (!possible()) return;
  clearTimeout(attente);
  attente = setTimeout(() => envoyer(lirePaquet, apres), delai);
}
async function envoyer(lirePaquet, apres) {
  if (enCours) return programmerEnvoi(lirePaquet, apres);
  enCours = true;
  try {
   for (const p of lirePaquet().filter(Boolean)) {
    const empreinte = JSON.stringify(p);
    if (dernierEnvoi(p.plan)?.contenu === empreinte) continue;
    if (p.plan === "c") { p.pub = await clePubliqueAppareil(); p.appareil = appareil(); }
    if (!loc.pub) { const f = await lireCoffre(); if (!f) return; loc.pub = f.pub; garder(); }
    const r = await ecrire(`/items/${p.plan}_${appareil()}`, await chiffrer(loc.pub, { ...p, maj: Date.now() }));
    if (!r.ok) throw new Error("RESEAU");
    loc.envoye = { ...(loc.envoye || {}), [p.plan]: { quand: Date.now(), contenu: empreinte } }; garder();
   }
   apres?.();
  } catch { /* hors connexion : renvoyé à la prochaine modification, ouverture ou reconnexion */ }
  finally { enCours = false; }
}
