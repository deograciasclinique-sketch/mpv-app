// Alertes sur le téléphone, avant chaque tâche et chaque activité de l'église.
// Elles sont programmées sur l'appareil : elles sonnent même sans connexion et application fermée.
import { LocalNotifications } from "@capacitor/local-notifications";
import { pointDeLaSemaine } from "./roles.js";

const MAX = 200; // Android limite le nombre d'alarmes d'une application
const ESSAI = 9999;
const a = (jour, h, m = 0) => { const d = new Date(jour); d.setHours(h, m, 0, 0); return d; };
const plusJours = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const versDate = (s) => { const [y, m, j] = s.split("-").map(Number); return new Date(y, m - 1, j); };
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const dimanches = (annee, mois) => { const l = []; for (let j = 1; j <= 31; j++) { const d = new Date(annee, mois, j); if (d.getMonth() === mois && d.getDay() === 0) l.push(d); } return l; };

// prochaine date d'une tâche qui se répète
export function suivante(t) {
  const d = versDate(t.date);
  if (t.repete === "semaine") return iso(plusJours(d, 7));
  if (t.repete === "mois") {
    const jour = t.jour || d.getDate(), x = new Date(d.getFullYear(), d.getMonth() + 1, 1);
    const fin = new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate();
    x.setDate(Math.min(jour, fin)); return iso(x);
  }
  return t.date;
}

// activités de l'église et du plan, une ligne par date
export function activites(plans, id) {
  const sorties = [], vus = new Set();
  const ajouter = (jour, titre, source) => {
    const k = jour + "|" + titre.toLowerCase().replace(/[^a-zà-ÿ]/g, "").slice(0, 28);
    if (!vus.has(k)) { vus.add(k); sorties.push({ jour, titre, source }); }
  };
  const lire = (p, source) => (p.actions || []).forEach((x) => {
    if (x.aConfirmer) return;
    if (x.dates) x.dates.forEach((j) => ajouter(j, x.action, source));
    else if (x.debut && !x.recurrent) ajouter(x.debut, x.action, source);
  });
  const g = plans.find((p) => p.type === "general"), p = plans.find((x) => x.id === id);
  lire(g, "Assemblée");
  for (let m = 0; m < 12; m++) { // rendez-vous de chaque mois du plan général
    const d = dimanches(2027, m);
    ajouter(iso(m === 11 ? new Date(2027, 11, 18) : plusJours(d[d.length - 1], -1)), "Séminaire biblique", "Assemblée");
    if (m) ajouter(iso(d[1]), "Comité Directeur et point financier", "Assemblée");
  }
  if (p && p.id !== "general") lire(p, p.court);
  return sorties.sort((x, y) => x.jour.localeCompare(y.jour));
}

const dansJours = (n) => (n === 0 ? "aujourd'hui" : n === 1 ? "demain" : `dans ${n} jours`);

// toutes les alertes à venir : { quand: Date, titre, texte, onglet }
export function prevues({ plans, id, perso, reglages, rapportEnvoye, maintenant = new Date() }) {
  const l = [];
  const p = plans.find((x) => x.id === id);
  if (reglages.taches) for (const t of perso) {
    if (t.fait) continue;
    let x = { ...t };
    for (let i = 0; i < (t.repete ? 12 : 1); i++) {
      const [h, m] = (t.heure || "08:00").split(":").map(Number), jour = versDate(x.date);
      if (t.rappel) l.push({ quand: a(plusJours(jour, -t.rappel), h, m), titre: `Tâche ${dansJours(t.rappel)}`, texte: `${t.titre}${t.heure ? " à " + t.heure.replace(":", "h") : ""}`, onglet: "" });
      l.push({ quand: a(jour, h, m), titre: "C'est le moment", texte: t.titre, onglet: "" });
      if (t.repete) x = { ...x, date: suivante(x) };
    }
  }
  if (reglages.eglise) for (const x of activites(plans, id)) {
    const j = versDate(x.jour);
    for (const n of [3, 1]) l.push({ quand: a(plusJours(j, -n), 18), titre: `${x.source} : ${dansJours(n)}`, texte: x.titre, onglet: "calendrier" });
  }
  if (reglages.rapport && p) { // rapport à envoyer chaque samedi avant 22h00
    const d = new Date(maintenant); d.setDate(d.getDate() + (6 - d.getDay()));
    for (let i = 0; i < 26; i++) {
      const sam = plusJours(d, i * 7);
      if (p.type === "general") { l.push({ quand: a(sam, 22), titre: "Rapports de la semaine", texte: "L'heure limite est passée. Ouvrez « Rapports reçus ».", onglet: "suivi" }); continue; }
      if (rapportEnvoye(iso(plusJours(sam, -6)))) continue;
      l.push({ quand: a(sam, 18), titre: "Rapport de la semaine", texte: "Remplissez-le et envoyez-le ce soir avant 22h00.", onglet: "semaine" });
      l.push({ quand: a(sam, 21), titre: "Plus qu'une heure", texte: "Votre rapport doit partir avant 22h00.", onglet: "semaine" });
    }
  }
  if (reglages.role && p) { // chaque lundi matin, un point du rôle selon le document cadre
    const d = new Date(maintenant); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + ((8 - d.getDay()) % 7));
    for (let i = 0; i < 26; i++) {
      const lun = plusJours(d, i * 7);
      l.push({ quand: a(lun, 7), titre: p.type === "general" ? "Votre rôle de Pasteur principal" : "Votre rôle dans l'assemblée", texte: pointDeLaSemaine(id, lun), onglet: "role" });
    }
  }
  return l.filter((x) => x.quand > maintenant).sort((x, y) => x.quand - y.quand).slice(0, MAX);
}

// ---------- téléphone ----------
export async function autorisees() { try { return (await LocalNotifications.checkPermissions()).display === "granted"; } catch { return false; } }
export async function demander() { try { return (await LocalNotifications.requestPermissions()).display === "granted"; } catch { return false; } }
let file = Promise.resolve();
export function programmer(liste) {
  file = file.then(async () => {
    if (!(await autorisees())) return;
    const { notifications } = await LocalNotifications.getPending();
    const anciennes = notifications.filter((n) => n.id !== ESSAI).map((n) => ({ id: n.id }));
    if (anciennes.length) await LocalNotifications.cancel({ notifications: anciennes });
    if (liste.length) await LocalNotifications.schedule({ notifications: liste.map((x, i) => ({
      id: i + 1, title: x.titre, body: x.texte, schedule: { at: x.quand, allowWhileIdle: true }, extra: { onglet: x.onglet } })) });
  }).catch(() => {});
  return file;
}
export const essayer = () => LocalNotifications.schedule({ notifications: [{ id: ESSAI, title: "Plans 2027 Bobo", body: "Les alertes fonctionnent sur ce téléphone.", schedule: { at: new Date(Date.now() + 10000), allowWhileIdle: true } }] });
export const auToucher = (f) => LocalNotifications.addListener("localNotificationActionPerformed", (e) => f(e.notification?.extra?.onglet || ""));
