// Plans 2027 — Église de Bobo-Dioulasso (Life Word Mission)
// Application des plans d'action : semaine type, rapport du dimanche, actions datées, calendrier.
// Toutes les données restent sur le téléphone (aucun compte, fonctionne sans connexion).
import "@fontsource-variable/bricolage-grotesque";
import "./style.css";
import "./data.js";
import { Capacitor, registerPlugin } from "@capacitor/core";
import { App } from "@capacitor/app";
import { StatusBar, Style } from "@capacitor/status-bar";
import { SplashScreen } from "@capacitor/splash-screen";
import { ICONES } from "./icones.js";
import { ouvrir, ouvertureActive } from "./ouverture.js";
import * as Suivi from "./suivi.js";
import * as Alertes from "./alertes.js";
import { ROLES, pointDeLaSemaine } from "./roles.js";

const PLANS = window.PLANS;
const AppShare = registerPlugin("AppShare");
const NATIF = Capacitor.isNativePlatform();
const CLE = "plans2027-bobo";
const LIEN_APK = "https://github.com/deograciasclinique-sketch/mpv-app/releases";

// ---------- état ----------
let etat = charger();
for (const p of Object.values(etat.semaines)) for (const k of Object.keys(p)) { const n = Suivi.debutDeSemaine(k); if (n !== k) { if (!p[n]) p[n] = p[k]; delete p[k]; } }
let onglet = null;
let semaineDecal = 0; // 0 = semaine en cours, -1 = semaine précédente…
let filtre = "tous";
let lecture = null; // plan ouvert en lecture seule depuis le plan général
let maj = null;      // { n, url } : nouvelle version disponible
let suiviPlan = null; // plan ouvert dans le suivi du Pasteur
let suiviEtat = "";   // message de chargement du suivi
let build = 0;       // numéro de la version installée
const API_VERSIONS = "https://api.github.com/repos/deograciasclinique-sketch/mpv-app/releases?per_page=40";

function charger() {
  try { return Object.assign({ monPlan: null, nom: "", statuts: {}, semaines: {} }, JSON.parse(localStorage.getItem(CLE) || "{}")); }
  catch { return { monPlan: null, nom: "", statuts: {}, semaines: {} }; }
}
function sauver() {
  try { localStorage.setItem(CLE, JSON.stringify(etat)); } catch {}
  Suivi.programmerEnvoi(paquets, majEnvoi);
  replanifier();
}
// ---------- tâches personnelles et alertes ----------
const persoDe = (id) => (etat.perso || {})[id] || [];
const reglages = () => ({ taches: true, eglise: true, rapport: true, role: true, ...(etat.alertes || {}) });
function alertesPrevues() {
  const id = etat.monPlan;
  if (!id) return [];
  return Alertes.prevues({ plans: PLANS, id, perso: persoDe(id), reglages: reglages(), rapportEnvoye: (debutIso) => !!etat.semaines[id]?.[debutIso]?.envoye });
}
let attenteAlertes = 0, alertesOk = true;
function replanifier() {
  if (!NATIF) return;
  clearTimeout(attenteAlertes);
  attenteAlertes = setTimeout(() => Alertes.programmer(alertesPrevues()), 1500);
}
async function verifierAlertes() {
  if (!NATIF) return;
  const ok = await Alertes.autorisees();
  if (ok !== alertesOk) { alertesOk = ok; if (!document.querySelector(".voile")) rendre(); }
}
// ce que le Pasteur reçoit : seulement si ce téléphone a rempli quelque chose dans son plan
function paquet() {
  const id = etat.monPlan;
  if (!id || id === "general") return null;
  const sem = {};
  Object.entries(etat.semaines[id] || {}).sort((a, b) => b[0].localeCompare(a[0])).forEach(([k, s]) => {
    if (Object.keys(sem).length < 16 && (s.taches.some(Boolean) || Object.values(s.chiffres).some((v) => v !== "") || s.diff || s.besoin || s.prochaine || s.envoye)) sem[k] = s;
  });
  const statuts = etat.statuts[id] || {};
  const adjoint = estAdjoint() ? null : adjointDe(id);
  if (!Object.keys(sem).length && !Object.keys(statuts).length && !adjoint && !persoDe(id).length) return null;
  return { plan: id, role: estAdjoint() ? "adjoint" : "chef", nom: etat.nom || "", adjoint: adjoint?.nom || "", semaines: sem, statuts, perso: persoDe(id).slice(-60) };
}
// les plaintes partent à part : elles ne sont jamais dans les rapports ni dans les plans
const confidences = () => etat.confidences || [];
function paquetConfidences() {
  if (!confidences().length && !Suivi.dernierEnvoi("c")) return null;
  return { plan: "c", de: etat.monPlan, role: estAdjoint() ? "adjoint" : "chef", nom: etat.nom || "", liste: confidences().map(({ id, genre, lieu, texte, solution, date }) => ({ id, genre, lieu, texte, solution, date })) };
}
const paquets = () => [paquet(), etat.monPlan && etat.monPlan !== "general" ? paquetConfidences() : null];
const quandCourt = (t) => { const d = new Date(t); return `${fr(d)} à ${String(d.getHours()).padStart(2, "0")}h${String(d.getMinutes()).padStart(2, "0")}`; };
function texteEnvoi() {
  const e = Suivi.dernierEnvoi(etat.monPlan);
  return e ? `Reçu par le Pasteur principal le ${quandCourt(e.quand)}.` : "Envoyé au Pasteur dès que vous remplissez et que vous avez une connexion.";
}
function majEnvoi() { const x = document.getElementById("envoi-pasteur"); if (x) x.textContent = texteEnvoi();
  const e = document.getElementById("etat-rapport"), p = plan(etat.monPlan); if (e && p) e.textContent = etatRapport(p, donneesSemaine(p));
}
// responsable ou adjoint : chacun remplit le plan sur son téléphone, le Pasteur voit les deux réunis
const estAdjoint = () => etat.role === "adjoint" && etat.monPlan !== "general";
const adjointDe = (id) => (etat.adjoints || {})[id] || null;
const plan = (id) => PLANS.find((p) => p.id === id);
const general = () => plan("general");

// ---------- dates ----------
const MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const JOURS = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const versDate = (s) => { const [a, m, j] = s.split("-").map(Number); return new Date(a, m - 1, j); };
const aujourdhui = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const fr = (d, annee = false) => `${d.getDate()} ${MOIS[d.getMonth()]}${annee ? " " + d.getFullYear() : ""}`;
function debutSemaine(decal = 0) {
  const d = aujourdhui();
  d.setDate(d.getDate() - d.getDay() + decal * 7); // la semaine va du dimanche au samedi
  return d;
}
// heure limite du rapport : samedi 22h00
function limite(debut) { const d = new Date(debut); d.setDate(d.getDate() + 6); d.setHours(22, 0, 0, 0); return d; }
function trimestre(a) {
  if (a.recurrent || !a.debut) return 0;
  const d = versDate(a.debut);
  if (d.getFullYear() > 2027) return 4;
  if (d.getFullYear() < 2027) return 1;
  return Math.floor(d.getMonth() / 3) + 1;
}
function etatDate(a, st) {
  if (st && st.s) return null;
  if (a.recurrent || !a.debut) return null;
  const t = aujourdhui(), d0 = versDate(a.debut), d1 = versDate(a.fin || a.debut);
  if (a.aConfirmer) return ["conf", "date à confirmer"];
  if (d1 < t) return ["retard", "en retard"];
  if (d0 <= t && t <= d1) return ["encours", "en cours"];
  const jours = Math.round((d0 - t) / 864e5);
  if (jours <= 14) return ["bientot", jours === 0 ? "aujourd'hui" : `dans ${jours} j`];
  return null;
}

// ---------- utilitaires ----------
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
function toast(msg) {
  const t = document.createElement("div");
  t.className = "toast"; t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}
async function partager(texte) {
  if (NATIF) {
    try { await AppShare.shareText({ text: texte }); return; } catch (e) { /* on essaie la suite */ }
  }
  if (navigator.share) { try { await navigator.share({ text: texte }); return; } catch {} }
  window.open("https://wa.me/?text=" + encodeURIComponent(texte), "_blank");
}
async function copier(texte) {
  try { await navigator.clipboard.writeText(texte); toast("Copié"); }
  catch {
    const z = document.createElement("textarea"); z.value = texte; document.body.appendChild(z); z.select();
    try { document.execCommand("copy"); toast("Copié"); } catch { toast("Copie impossible"); }
    z.remove();
  }
}

// ---------- rendu ----------
const app = document.getElementById("app");

function rendre() {
  const p = lecture ? plan(lecture) : plan(etat.monPlan);
  if (!p) return rendreChoix();
  const tabs = ongletsDe(p);
  if (!tabs.find((t) => t.id === onglet) && !(onglet === "confier" && p.type !== "general" && !lecture)) onglet = tabs[0].id;
  const chef = !lecture && estAdjoint() ? "Adjoint : " + etat.nom : p.chef;
  app.innerHTML = `
    <header class="entete">
      ${lecture ? `<button class="btn-icone" data-act="retour" aria-label="Retour">${ICONES.retour}</button>` : `<img class="logo" src="logo.png" alt="" />`}
      <div class="titres"><h1>${esc(p.court)}</h1><p>${esc(chef)}${lecture ? " · lecture" : ""}</p></div>
      <button class="btn-icone" data-act="menu" aria-label="Menu">${ICONES.menu}</button>
    </header>
    ${maj ? `<div class="maj"><div><b>Nouvelle version disponible</b><span>Version 1.${maj.n} · vos données sont conservées</span></div><button data-act="maj">Mettre à jour</button></div>` : ""}
    <main id="contenu"></main>
    <nav class="onglets">${tabs.map((t) => `<button class="${t.id === onglet ? "actif" : ""}" data-onglet="${t.id}"><span class="ic">${t.ic}</span>${t.lib}</button>`).join("")}</nav>`;
  const c = document.getElementById("contenu");
  ({ semaine: vueSemaine, actions: vueActions, calendrier: vueCalendrier, plan: vuePlan, assemblee: vueAssemblee, suivi: vueSuivi, confier: vueConfier })[onglet](c, p);
  window.scrollTo(0, 0);
}

function ongletsDe(p) {
  const t = [];
  if (p.type === "general") { t.push({ id: "assemblee", ic: ICONES.general, lib: "Assemblée" }); if (!lecture) t.push({ id: "suivi", ic: ICONES.suivi, lib: "Suivi" }); }
  else t.push({ id: "semaine", ic: ICONES.liste, lib: "Ma semaine" });
  t.push({ id: "actions", ic: ICONES.presse, lib: p.type === "general" ? "Dates clés" : "Mes actions" });
  t.push({ id: "calendrier", ic: ICONES.calendrier, lib: "Calendrier" });
  t.push({ id: "plan", ic: ICONES.livre, lib: "Mon plan" });
  return t;
}

function prochaineDate() {
  const t = aujourdhui();
  return (general().actions || []).filter((a) => a.debut && !a.recurrent && versDate(a.fin || a.debut) >= t).sort((x, y) => x.debut.localeCompare(y.debut))[0];
}
function rendreChoix() {
  const tuile = (p) => `
    <button class="tuile ${p.type}" data-choisir="${p.id}">
      <span class="tic">${ICONES[p.id]}</span>
      <b>${esc(p.court.replace("Groupe des ", ""))}</b>
      <span class="chef">${esc(p.chef)}</span>
    </button>`;
  const g = general();
  const d = prochaineDate();
  const j = d ? Math.round((versDate(d.debut) - aujourdhui()) / 864e5) : 0;
  // les graines du thème (« fécond et multiplié »), en spirale dans le coin de l'en-tête
  const graines = Array.from({ length: 90 }, (_, i) => {
    const a = i * 2.39996, r = 10.4 * Math.sqrt(i + 0.6);
    return `<circle cx="${(100 + Math.cos(a) * r).toFixed(1)}" cy="${(100 + Math.sin(a) * r).toFixed(1)}" r="3.6"${i < 10 ? ' fill="#FF6B6B"' : ""}/>`;
  }).join("");
  app.innerHTML = `
    <section class="hero">
      <svg class="hero-graines" viewBox="0 0 200 200" aria-hidden="true">${graines}</svg>
      <div class="hero-haut"><span class="rond"><img src="logo.png" alt="" /></span><span>Life Word Mission<br />Église de Bobo-Dioulasso</span></div>
      <h1>Plans d'action 2027</h1>
      <p class="hero-theme">« Un peuple fécond et multiplié », Exode 1.7</p>
    </section>
    <main class="accueil">
      ${d ? `<div class="prochaine"><div class="pd"><b>${versDate(d.debut).getDate()}</b><span>${MOIS[versDate(d.debut).getMonth()]}</span></div>
        <div><b>${esc(d.action)}</b><span>${d.aConfirmer ? "date à confirmer" : j > 1 ? `dans ${j} jours` : j === 1 ? "demain" : j === 0 ? "aujourd'hui" : "en cours"}</span></div></div>` : ""}
      <h2 class="accueil-q">Quel plan suivez-vous ?</h2>
      <button class="tuile-large" data-choisir="general">
        <span class="tic">${ICONES.general}</span>
        <span class="tl-txt"><b>${esc(g.court)}</b><span>${esc(g.chef)}</span></span>
      </button>
      <h3 class="rubrique">Départements</h3>
      <div class="tuiles">${PLANS.filter((p) => p.type === "dep").map(tuile).join("")}</div>
      <h3 class="rubrique">Groupes d'action</h3>
      <div class="tuiles">${PLANS.filter((p) => p.type === "groupe").map(tuile).join("")}</div>
      <button class="revoir" data-act="presentation">${ICONES.jouer} Revoir la présentation</button>
      <p class="pied">Le Pasteur principal suit l'avancement de chaque plan. L'application fonctionne sans connexion.</p>
    </main>`;
}

// ----- Ma semaine -----
function cleSemaine() { return iso(debutSemaine(semaineDecal)); }
function donneesSemaine(p) {
  etat.semaines[p.id] = etat.semaines[p.id] || {};
  const k = cleSemaine();
  etat.semaines[p.id][k] = etat.semaines[p.id][k] || { taches: [], chiffres: {}, diff: "", besoin: "", prochaine: "" };
  return etat.semaines[p.id][k];
}
function texteRapport(p, s, recu) {
  const l = debutSemaine(semaineDecal), d = new Date(l); d.setDate(d.getDate() + 6);
  const titre = (p.modele[0] || "RAPPORT").split("—")[0].trim();
  const resp = (p.modele[1] || "").split(":")[0].trim() || "Responsable";
  const moiAdjoint = !recu && estAdjoint();
  const nom = p.chef;
  const adjoint = recu ? recu.adjoint : moiAdjoint ? etat.nom : adjointDe(p.id)?.nom;
  const n = p.semaine.length;
  const faites = [], non = [];
  for (let i = 0; i < n; i++) (s.taches[i] ? faites : non).push(i + 1);
  const ch = p.chiffres.map((c) => `${c} : ${s.chiffres[c] !== undefined && s.chiffres[c] !== "" ? s.chiffres[c] : "..."}`).join(" / ");
  return [
    `${titre} — semaine du ${fr(l)} au ${fr(d, true)}`,
    `${resp} : ${nom}${adjoint ? ` / Adjoint : ${adjoint}` : ""}${moiAdjoint ? " (rempli par l'adjoint)" : ""}`,
    `1. Fait : ${faites.length ? "tâches " + faites.join(", ") : "aucune tâche"}${non.length ? " (pas fait : " + non.join(", ") + ")" : ""} — ${faites.length}/${n}`,
    `2. Chiffres : ${ch}`,
    `3. Difficulté : ${s.diff || "aucune"}`,
    `4. Besoin : ${s.besoin || "aucun"}`,
    `5. Semaine prochaine : ${s.prochaine || "..."}`,
  ].join("\n");
}
function etatRapport(p, s) {
  if (!s.envoye) return "";
  const retard = s.envoye > limite(debutSemaine(semaineDecal)).getTime() ? " (après 22h00)" : "";
  return Suivi.rapportRecu(p.id, cleSemaine()) === s.envoye
    ? `✓ Reçu par le Pasteur, envoyé le ${quandCourt(s.envoye)}${retard}`
    : "Rapport prêt. Il partira dès que le téléphone aura une connexion.";
}
function vueSemaine(c, p) {
  const s = donneesSemaine(p);
  const l = debutSemaine(semaineDecal), d = new Date(l); d.setDate(d.getDate() + 6);
  const nb = p.semaine.filter((_, i) => s.taches[i]).length;
  const pct = Math.round((nb / p.semaine.length) * 100);
  const passee = etat.semaines[p.id]?.[iso(debutSemaine(-1))];
  const oubli = semaineDecal === 0 && passee && !passee.envoye && (passee.taches.some(Boolean) || Object.values(passee.chiffres).some((v) => v !== ""));
  c.innerHTML = `
    ${oubli ? `<button class="adjoint alerte" data-act="sem-prec">${ICONES.liste}<span><b>Rapport de la semaine passée non envoyé</b>Ouvrir pour l'envoyer maintenant</span></button>` : ""}
    <p class="vu-pasteur">${ICONES.oeil}<span>Le Pasteur principal voit vos tâches, vos chiffres et vos actions. <b id="envoi-pasteur">${texteEnvoi()}</b></span></p>
    ${estAdjoint() ? "" : `<button class="adjoint" data-act="adjoint">${ICONES.adjoint}<span>${adjointDe(p.id) ? `<b>Adjoint : ${esc(adjointDe(p.id).nom)}</b>Modifier ou inviter` : `<b>Choisir mon adjoint</b>Il vous aide et vous remplace en cas d'absence`}</span></button>`}
    <div class="carte">
      <div class="semaine-nav">
        <button data-act="sem-prec" aria-label="Semaine précédente">‹</button>
        <div class="lib">Semaine du ${fr(l)} au ${fr(d)}<div class="petit">${semaineDecal === 0 ? "semaine en cours" : semaineDecal < 0 ? "semaine passée" : "semaine à venir"}</div></div>
        <button data-act="sem-suiv" aria-label="Semaine suivante">›</button>
      </div>
      <div class="barre"><div style="width:${pct}%"></div></div>
      <div class="petit" style="margin-top:6px">${nb} tâche${nb > 1 ? "s" : ""} faite${nb > 1 ? "s" : ""} sur ${p.semaine.length}</div>
    </div>
    ${carteRole(p)}
    ${cartePerso(p)}
    <div class="carte"><h2>Ma semaine type</h2>
      ${p.semaine.map((t, i) => `
        <div class="tache ${s.taches[i] ? "faite" : ""}" data-tache="${i}">
          <div class="case ${s.taches[i] ? "coche" : ""}">${s.taches[i] ? "✓" : ""}</div>
          <div class="txt"><span class="num">${i + 1}.</span>${esc(t)}</div>
        </div>`).join("")}
    </div>
    <button class="adjoint" data-act="confier">${ICONES.confier}<span><b>Confier un problème au Pasteur</b>${resumeConfidences()}</span></button>
    <div class="carte"><h2>${esc("Mon rapport de la semaine")}</h2>
      <p class="petit">Remplissez les chiffres de la semaine, puis envoyez le rapport ici <b>chaque samedi avant 22h00</b>. Le Pasteur principal le reçoit dans son espace.</p>
      <div class="grille2">
        ${p.chiffres.map((ch) => `<div><label class="champ">${esc(ch)}</label><input class="nombre" inputmode="numeric" data-chiffre="${esc(ch)}" value="${esc(s.chiffres[ch] ?? "")}" /></div>`).join("")}
      </div>
      <label class="champ">Difficulté</label><textarea data-champ="diff" placeholder="Ce qui a été difficile cette semaine">${esc(s.diff)}</textarea>
      <label class="champ">Besoin</label><textarea data-champ="besoin" placeholder="L'aide dont vous avez besoin">${esc(s.besoin)}</textarea>
      <label class="champ">Semaine prochaine</label><textarea data-champ="prochaine" placeholder="Ce qui est prévu">${esc(s.prochaine)}</textarea>
      <h3>Aperçu du rapport</h3>
      <div class="apercu" id="apercu">${esc(texteRapport(p, s))}</div>
      ${s.envoye ? "" : `<button class="btn wa" data-act="envoyer">Envoyer mon rapport au Pasteur</button>`}
      <div class="envoye" id="etat-rapport" role="status">${etatRapport(p, s)}</div>
      <button class="btn clair" data-act="wa">Partager aussi sur WhatsApp</button>
      ${p.rapportNote && p.id === "ddsef" ? `<p class="petit" style="margin-top:10px">${esc(p.rapportNote)}</p>` : ""}
    </div>`;
}

// ----- Mon rôle selon le document cadre -----
function carteRole(p) {
  return `<button class="role" data-role="${p.id}">${ICONES.role}<span><small>${p.type === "general" ? "Rôle du Pasteur principal" : "Mon rôle"}, rappel de la semaine</small><b>${esc(pointDeLaSemaine(p.id, debutSemaine(0)))}</b>Voir tout le rôle</span></button>`;
}
function voirRole(id) {
  const p = plan(id), r = ROLES[id];
  const liste = (l) => `<ol class="role-liste">${l.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>`;
  feuille(`<h2>${esc(p.type === "dep" ? p.court : r.titre)}</h2>
    <p class="role-but">${esc(r.resume)}</p>
    ${liste(r.missions)}
    ${r.commun ? `<h3>Comme tout porte-parole de département</h3>${liste(r.commun)}` : ""}
    ${r.adjoint ? `<h3>Pasteur principal adjoint</h3>${liste(r.adjoint)}` : `<h3>Son adjoint</h3><p class="intro">Il l'assiste et le remplace en cas d'empêchement ou d'absence.</p>`}
    <p class="petit">${esc(r.nomme)} ${p.type === "groupe" ? "Le détail ci-dessus et le rôle de l'adjoint sont proposés par l'assemblée." : "D'après le Document cadre de l'Église." + (r.adjoint ? "" : " L'adjoint de département est un choix de l'assemblée.")}</p>
    <button class="btn vert" type="button" data-x>J'ai compris</button>`, () => {});
}

// ----- Mes tâches programmées -----
const REPETE = { "": "Une seule fois", semaine: "Chaque semaine", mois: "Chaque mois" };
const JOURS_LONGS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
function quandTache(t) {
  const d = versDate(t.date), n = Math.round((d - aujourdhui()) / 864e5);
  const jour = n === 0 ? "aujourd'hui" : n === 1 ? "demain" : `${JOURS[d.getDay()]} ${fr(d)}`;
  return `${jour}${t.heure ? " à " + t.heure.replace(":", "h") : ""}${t.repete === "semaine" ? ", chaque " + JOURS_LONGS[d.getDay()] : t.repete ? ", chaque mois" : ""}`;
}
const trierPerso = (l) => [...l].sort((x, y) => (x.fait ? 1 : 0) - (y.fait ? 1 : 0) || (x.date + (x.heure || "")).localeCompare(y.date + (y.heure || "")));
function cartePerso(p) {
  const l = trierPerso(persoDe(p.id));
  const ouvertes = l.filter((t) => !t.fait), faites = l.filter((t) => t.fait).slice(-3);
  const ligne = (t) => { const retard = !t.fait && versDate(t.date) < aujourdhui(); return `
    <div class="tache perso ${t.fait ? "faite" : ""}">
      <button class="case ${t.fait ? "coche" : ""}" data-perso-fait="${t.id}" aria-label="${t.fait ? "Remettre à faire" : "Marquer comme fait"} : ${esc(t.titre)}">${t.fait ? "✓" : ""}</button>
      <button class="txt" data-perso="${t.id}">${esc(t.titre)}<span class="${retard ? "tard" : ""}">${retard ? "en retard, " : ""}${quandTache(t)}</span></button>
    </div>`; };
  return `
    ${NATIF && !alertesOk ? `<button class="adjoint alerte" data-act="activer-alertes">${ICONES.cloche}<span><b>Activer les alertes</b>Pour être prévenu avant chaque tâche et chaque activité de l'église</span></button>` : ""}
    <div class="carte"><h2>Mes tâches programmées</h2>
      ${ouvertes.concat(faites).map(ligne).join("") || `<p class="intro">Ajoutez vos propres tâches avec une date et une heure. Le téléphone vous prévient avant.</p>`}
      <button class="btn vert ajout" data-act="nouvelle-tache">${ICONES.plus} Ajouter une tâche</button>
    </div>`;
}
function editerTache(id) {
  const p = plan(etat.monPlan), t = persoDe(p.id).find((x) => x.id === id);
  const v0 = t || { titre: "", date: iso(aujourdhui()), heure: "08:00", rappel: 1, repete: "" };
  const opt = (o, val) => Object.entries(o).map(([k, lib]) => `<option value="${k}" ${String(val) === k ? "selected" : ""}>${lib}</option>`).join("");
  const v = feuille(`<h2>${t ? "Modifier la tâche" : "Nouvelle tâche"}</h2>
    <label class="champ" for="tt">Ce qu'il faut faire</label><input class="nombre" id="tt" value="${esc(v0.titre)}" autocomplete="off" />
    <div class="grille2"><div><label class="champ" for="td">Date</label><input class="nombre" id="td" type="date" value="${v0.date}" /></div>
      <div><label class="champ" for="th">Heure</label><input class="nombre" id="th" type="time" value="${v0.heure || ""}" /></div></div>
    <div class="grille2"><div><label class="champ" for="tr">Me prévenir</label><select class="nombre" id="tr">${opt({ 0: "À l'heure", 1: "1 jour avant", 3: "3 jours avant", 7: "1 semaine avant" }, v0.rappel)}</select></div>
      <div><label class="champ" for="tp">Répéter</label><select class="nombre" id="tp">${opt(REPETE, v0.repete)}</select></div></div>
    <p class="porte-msg" role="status"></p>
    ${p.type === "general" ? "" : `<p class="petit">Le Pasteur principal voit aussi ces tâches.</p>`}
    <button class="btn vert" type="submit" value="ok">Enregistrer</button>
    ${t ? `<button class="btn clair" type="submit" value="supprimer">Supprimer</button>` : `<button class="btn clair" type="button" data-x>Annuler</button>`}`, async (f, bouton) => {
    etat.perso = etat.perso || {};
    const liste = persoDe(p.id).filter((x) => x.id !== id);
    if (bouton?.value !== "supprimer") {
      const titre = f.querySelector("#tt").value.trim(), date = f.querySelector("#td").value;
      if (!titre || !date) { f.querySelector(".porte-msg").textContent = titre ? "Choisissez une date." : "Écrivez ce qu'il faut faire."; return; }
      liste.push({ id: id || Date.now().toString(36), titre, date, jour: versDate(date).getDate(), heure: f.querySelector("#th").value, rappel: Number(f.querySelector("#tr").value), repete: f.querySelector("#tp").value, fait: t?.fait || "" });
    }
    etat.perso[p.id] = liste; sauver(); f.remove(); rendre();
    if (NATIF && bouton?.value !== "supprimer" && !(await Alertes.autorisees())) activerAlertes();
  });
  if (!t) v.querySelector("#tt").focus();
}
function cocherTache(id) {
  const t = persoDe(etat.monPlan).find((x) => x.id === id);
  if (!t) return;
  if (t.repete) { t.date = Alertes.suivante(t); toast("Fait. Prochaine fois : " + quandTache(t).split(",")[0]); }
  else t.fait = t.fait ? "" : iso(aujourdhui());
  sauver(); const y = window.scrollY; rendre(); window.scrollTo(0, y);
}
async function activerAlertes() {
  alertesOk = await Alertes.demander();
  if (alertesOk) { toast("Alertes activées"); replanifier(); }
  else toast("Autorisez les notifications de l'application dans les réglages du téléphone");
  rendre();
}
function reglerAlertes() {
  const r = reglages();
  const cases = [["taches", "Mes tâches programmées"], ["eglise", "Activités de l'église et de mon plan (3 jours avant et la veille, à 18h)"], ["rapport", etat.monPlan === "general" ? "Rapports reçus, le samedi à 22h" : "Rapport de la semaine, le samedi à 18h et à 21h"], ["role", "Rappel de mon rôle, chaque lundi à 7h"]];
  const prochaines = alertesPrevues().slice(0, 6);
  const v = feuille(`<h2>Mes alertes</h2>
    ${cases.map(([k, lib]) => `<label class="choix-alerte"><input type="checkbox" name="${k}" ${r[k] ? "checked" : ""} /><span>${lib}</span></label>`).join("")}
    <h3>Prochaines alertes</h3>
    ${prochaines.map((x) => `<div class="pa"><b>${quandCourt(x.quand)}</b><span>${esc(x.titre)}. ${esc(x.texte)}</span></div>`).join("") || `<p class="petit">Aucune alerte prévue.</p>`}
    ${NATIF ? `<button class="btn clair" type="button" data-essai>Essayer : une alerte dans 10 secondes</button>` : `<p class="petit">Les alertes sonnent sur l'application Android, pas sur ordinateur.</p>`}
    <button class="btn vert" type="submit">Enregistrer</button>`, (f) => {
    etat.alertes = Object.fromEntries(cases.map(([k]) => [k, f.querySelector(`[name=${k}]`).checked]));
    sauver(); f.remove(); toast("Alertes enregistrées");
  });
  v.querySelector("[data-essai]")?.addEventListener("click", async () => {
    if (!(await Alertes.demander())) return toast("Autorisez les notifications dans les réglages du téléphone");
    alertesOk = true; replanifier();
    try { await Alertes.essayer(); toast("Fermez l'application et attendez 10 secondes"); } catch { toast("Alerte impossible sur ce téléphone"); }
  });
}

// ----- Mes actions -----
const STATUTS = [["fait", "Fait"], ["retard", "Fait en retard"], ["reporte", "Reporté"], ["pasfait", "Pas fait"]];
function statutsDe(p) { etat.statuts[p.id] = etat.statuts[p.id] || {}; return etat.statuts[p.id]; }
function taux(p, t) {
  const st = statutsDe(p);
  const liste = p.actions.filter((a) => trimestre(a) === t);
  const faites = liste.filter((a) => ["fait", "retard"].includes(st[a.id]?.s)).length;
  return { faites, total: liste.length, pct: liste.length ? Math.round((faites / liste.length) * 100) : 0 };
}
function trimCourant() {
  const t = aujourdhui();
  if (t.getFullYear() < 2027) return 1;
  if (t.getFullYear() > 2027) return 4;
  return Math.floor(t.getMonth() / 3) + 1;
}
function vueActions(c, p) {
  const st = statutsDe(p);
  const tc = trimCourant();
  const lib = { 1: "1er trim.", 2: "2e trim.", 3: "3e trim.", 4: "4e trim." };
  let liste = p.actions;
  if (filtre !== "tous") {
    if (filtre === "afaire") liste = liste.filter((a) => !st[a.id]?.s);
    else if (filtre === "retard") liste = liste.filter((a) => etatDate(a, st[a.id])?.[0] === "retard");
    else liste = liste.filter((a) => trimestre(a) === Number(filtre));
  }
  const groupes = [1, 2, 3, 4, 0].map((t) => [t, liste.filter((a) => trimestre(a) === t)]).filter(([, l]) => l.length);
  const nomT = { 0: "Toute l'année", 1: "1er trimestre (janv. – mars)", 2: "2e trimestre (avr. – juin)", 3: "3e trimestre (juil. – sept.)", 4: "4e trimestre (oct. – déc.)" };
  c.innerHTML = `
    <div class="carte"><h2>Taux de réalisation</h2>
      <div class="trims">${[1, 2, 3, 4].map((t) => { const r = taux(p, t); return `<div class="trim ${t === tc ? "cur" : ""}"><b>${r.pct} %</b><span>${lib[t]} · ${r.faites}/${r.total}</span></div>`; }).join("")}</div>
      <p class="petit" style="margin:10px 0 0">Taux = actions faites ÷ actions prévues. Revues : 4 avril, 4 juillet, 3 octobre 2027 et 2 janvier 2028.</p>
      <button class="btn clair" data-act="partager-eval">Partager mon évaluation</button>
    </div>
    <div class="filtres">
      ${[["tous", "Toutes"], ["afaire", "À faire"], ["retard", "En retard"], ["1", "T1"], ["2", "T2"], ["3", "T3"], ["4", "T4"]].map(([v, l]) => `<button class="${filtre === v ? "actif" : ""}" data-filtre="${v}">${l}</button>`).join("")}
    </div>
    ${groupes.length ? groupes.map(([t, l]) => `<h3 style="color:var(--vert);margin:16px 4px 8px;font-size:15px">${nomT[t]}</h3>` + l.map((a) => carteAction(a, st[a.id])).join("")).join("") : `<div class="vide">Aucune action ici.</div>`}`;
}
function carteAction(a, s) {
  const b = etatDate(a, s);
  return `<div class="action" data-action="${a.id}">
    <div class="quand">${esc(a.quand)}${b ? `<span class="badge ${b[0]}">${b[1]}</span>` : ""}</div>
    <div class="quoi">${esc(a.action)}</div>
    ${a.resp || a.indic ? `<div class="meta">${a.resp ? "👤 " + esc(a.resp) : ""}${a.indic ? " · 📏 " + esc(a.indic) : ""}</div>` : ""}
    <div class="statuts">${STATUTS.map(([v, l]) => `<button class="${s?.s === v ? "on " + v : ""}" data-statut="${v}">${l}</button>`).join("")}</div>
    ${s?.s && s.s !== "pasfait" && s.s !== "reporte" ? `<div class="realise">Réalisé le <input type="date" data-date value="${s.d || ""}" /></div>` : ""}
  </div>`;
}
function texteEvaluation(p) {
  const st = statutsDe(p);
  const t = trimCourant();
  const r = taux(p, t);
  const noms = { fait: "Fait", retard: "Fait en retard", reporte: "Reporté", pasfait: "Pas fait" };
  const lignes = p.actions.filter((a) => trimestre(a) === t).map((a) => {
    const s = st[a.id];
    return `- ${a.quand} : ${a.action} → ${s?.s ? noms[s.s] + (s.d ? " le " + fr(versDate(s.d)) : "") : "pas encore fait"}`;
  });
  return [`ÉVALUATION — ${p.court} — ${t === 1 ? "1er" : t + "e"} trimestre 2027`, `Responsable : ${p.chef}${estAdjoint() ? ` / rempli par l'adjoint : ${etat.nom}` : ""}`,
    `Taux de réalisation : ${r.faites}/${r.total} (${r.pct} %)`, "", ...lignes].join("\n");
}

// ----- Calendrier -----
function vueCalendrier(c, p) {
  const t = aujourdhui();
  const evts = [];
  const vus = new Set();
  const ajouter = (src, a) => {
    if (a.dates) return a.dates.forEach((j) => ajouter(src, { ...a, dates: null, recurrent: false, debut: j, fin: j }));
    if (!a.debut || a.recurrent) return;
    const k = a.debut + "|" + a.action.toLowerCase().replace(/[^a-zà-ÿ]/g, "").slice(0, 40);
    if (vus.has(k)) return; vus.add(k);
    const d1 = versDate(a.fin || a.debut); if (d1 >= t) evts.push({ d: versDate(a.debut), fin: d1, a, src });
  };
  (general().actions || []).forEach((a) => ajouter("Assemblée", a));
  if (p.id !== "general") (p.actions || []).forEach((a) => ajouter(p.court, a));
  if (!lecture) persoDe(p.id).filter((x) => !x.fait).forEach((x) => { const d = versDate(x.date); if (d >= t) evts.push({ d, fin: d, a: { action: x.titre, quand: quandTache(x) }, src: "Ma tâche" }); });
  evts.sort((x, y) => x.d - y.d);
  const prochains = evts.slice(0, 25);
  const rec = [...(general().actions || []), ...(p.id !== "general" ? p.actions || [] : [])].filter((a) => a.recurrent);
  c.innerHTML = `
    <div class="carte"><h2>Prochaines dates</h2>
      ${prochains.length ? prochains.map((e) => `<div class="evt"><div class="jour"><b>${e.d.getDate()}</b><span>${MOIS[e.d.getMonth()]}</span></div>
        <div><div class="txt">${esc(e.a.action)}</div><div class="src">${esc(e.a.quand)} · ${esc(e.src)}</div></div></div>`).join("") : `<div class="vide">Aucune date à venir.</div>`}
    </div>
    ${rec.length ? `<div class="carte"><h2>Chaque semaine ou chaque mois</h2>${rec.map((a) => `<div class="evt"><div class="jour"><b>↻</b><span>régulier</span></div><div><div class="txt">${esc(a.action)}</div><div class="src">${esc(a.quand)}</div></div></div>`).join("")}</div>` : ""}`;
}

// ----- Mon plan -----
function vuePlan(c, p) {
  c.innerHTML = `<div class="carte doc"><h1 style="font-size:18px;color:var(--vert);margin:0 0 6px">${esc(p.titre)}</h1>${p.html.replace(/<table>/g, '<div class="tbl"><table>').replace(/<\/table>/g, "</table></div>")}</div>`;
}

// ----- Assemblée (plan général) -----
function vueAssemblee(c) {
  const t = aujourdhui();
  const g = general();
  const prochain = (g.actions || []).filter((a) => a.debut && !a.recurrent && versDate(a.fin || a.debut) >= t).sort((x, y) => x.debut.localeCompare(y.debut))[0];
  const ligne = (type) => PLANS.filter((p) => p.type === type).map((p) => `
    <button class="plan-btn ${p.type}" data-lire="${p.id}"><span class="pastille">${p.type === "dep" ? "D" : "G"}</span>
    <span><b>${esc(p.court)}</b><span>${esc(p.chef)}</span></span></button>`).join("");
  c.innerHTML = `
    ${lecture ? "" : carteRole(g) + cartePerso(g)}
    <div class="carte"><h2>2027 : on repart de 10 sauvés</h2>
      <p class="intro">Deux priorités pour toute l'année : <b>ramener ceux qui sont partis</b> et <b>évangéliser les non-sauvés</b>.</p>
      <p class="petit">Objectif proposé : 15 sauvés fidèles en mars, 20 en juin, 30 en septembre, 40 en décembre.</p>
      ${prochain ? `<h3>Prochaine date clé</h3><div class="evt"><div class="jour"><b>${versDate(prochain.debut).getDate()}</b><span>${MOIS[versDate(prochain.debut).getMonth()]}</span></div><div class="txt">${esc(prochain.action)}<div class="src">${esc(prochain.quand)}</div></div></div>` : ""}
    </div>
    <div class="carte"><h2>Le rapport de la semaine</h2>
      <p class="intro">Chaque responsable envoie son rapport dans l'application, <b>le samedi avant 22h00</b>. Le Pasteur principal le lit dans « Suivi », « Rapports reçus ». Le dimanche après le culte : 10 minutes de point ensemble.</p></div>
    <div class="choix"><h2>Départements</h2>${ligne("dep")}<h2>Groupes d'action</h2>${ligne("groupe")}</div>`;
}

// ----- Responsable ou adjoint -----
function feuille(html, valider) {
  const v = document.createElement("div");
  v.className = "voile";
  v.innerHTML = `<form class="feuille">${html}</form>`;
  v.addEventListener("click", (e) => { if (e.target === v || e.target.closest("[data-x]")) v.remove(); });
  v.addEventListener("submit", (e) => { e.preventDefault(); valider(v, e.submitter); });
  document.body.appendChild(v);
  return v;
}
function choisirRole(id) {
  const p = plan(id);
  const v = feuille(`<h2>${esc(p.court)}</h2>
    <p class="intro">Quel est votre rôle dans ce plan ?</p>
    <button class="btn vert" type="button" data-chef>Je suis le responsable</button>
    <button class="btn clair" type="button" data-adj>Je suis l'adjoint</button>
    <div class="moi" hidden><label class="champ" for="moi">Votre nom</label><input class="nombre" id="moi" value="${esc(etat.nom)}" autocomplete="name" />
      <p class="porte-msg" role="status"></p><button class="btn vert" type="submit" value="adjoint">Continuer comme adjoint</button></div>`, (f) => {
    const nom = f.querySelector("#moi").value.trim();
    if (!nom) { f.querySelector(".porte-msg").textContent = "Écrivez votre nom."; return; }
    etat.nom = nom; entrer(f, "adjoint");
  });
  const entrer = (f, role) => { etat.role = role; etat.monPlan = id; onglet = null; sauver(); f.remove(); rendre(); voirRole(id); };
  v.querySelector("[data-chef]").addEventListener("click", () => entrer(v, "chef"));
  v.querySelector("[data-adj]").addEventListener("click", (e) => { v.querySelector(".moi").hidden = false; v.querySelector("[data-chef]").hidden = true; e.target.hidden = true; v.querySelector("#moi").focus(); });
}
function choisirAdjoint() {
  const p = plan(etat.monPlan), a = adjointDe(p.id);
  const v = feuille(`<h2>Mon adjoint</h2>
    <p class="intro">Choisissez une personne de confiance de votre équipe. Son nom apparaîtra dans vos rapports et chez le Pasteur principal.</p>
    <label class="champ" for="an">Nom et prénom</label><input class="nombre" id="an" value="${esc(a?.nom)}" autocomplete="off" />
    <p class="porte-msg" role="status"></p>
    <button class="btn vert" type="submit" value="inviter">Enregistrer et inviter sur WhatsApp</button>
    <button class="btn clair" type="submit" value="garder">Enregistrer seulement</button>
    ${a ? `<button class="btn clair" type="submit" value="retirer">Retirer cet adjoint</button>` : `<button class="btn clair" type="button" data-x>Annuler</button>`}`, (f, bouton) => {
    etat.adjoints = etat.adjoints || {};
    if (bouton?.value === "retirer") delete etat.adjoints[p.id];
    else {
      const nom = f.querySelector("#an").value.trim();
      if (!nom) { f.querySelector(".porte-msg").textContent = "Écrivez le nom de votre adjoint."; return; }
      etat.adjoints[p.id] = { nom };
      if (bouton?.value === "inviter") partager(`Bonjour ${nom}, je t'ai choisi comme adjoint pour le plan 2027 « ${p.court} » de l'Église de Bobo-Dioulasso.\n\n1. Installe l'application : ${build ? `${LIEN_APK}/download/plans-bobo-v1.${build}/Plans-2027-Bobo.apk` : LIEN_APK}\n2. Choisis « ${p.court} ».\n3. Touche « Je suis l'adjoint » et écris ton nom.\n\nMerci de ton aide. Que Dieu te bénisse.`);
    }
    sauver(); f.remove(); rendre();
  });
  if (!a) v.querySelector("#an").focus();
}

// ----- Confier un problème : plaintes, mésententes et propositions -----
const GENRES = { plainte: "Plainte", mesentente: "Mésentente", difficulte: "Difficulté dans ma fonction" };
const ETATS = { nouveau: "À traiter", cours: "En cours", resolu: "Résolu" };
const etatDe = (r) => (r?.statut && ETATS[r.statut] ? r.statut : "nouveau");
function resumeConfidences() {
  const l = confidences(), rep = etat.reponses || {}, nv = l.filter((x) => rep[x.id] && rep[x.id].quand > (etat.reponsesVues || 0)).length;
  if (nv) return nv === 1 ? "Le Pasteur vous a répondu" : `${nv} nouvelles réponses du Pasteur`;
  return l.length ? `${l.length} déposé${l.length > 1 ? "s" : ""}, lu par le Pasteur seul` : "Plainte, mésentente, et votre proposition pour la résoudre";
}
function vueConfier(c) {
  const rep = etat.reponses || {}, ok = !!Suivi.dernierEnvoi("c");
  c.innerHTML = `
    <button class="lien-retour" data-act="confier-retour">${ICONES.retour} Ma semaine</button>
    <div class="carte porte">${ICONES.confier}
      <h2>Confier un problème</h2>
      <p class="intro">Dites ce qui ne va pas dans l'Église ou dans votre fonction, et ce que vous proposez pour le résoudre.</p>
      <p class="petit"><b>Seul le Pasteur principal peut le lire.</b> Ce n'est ni dans vos rapports, ni visible par ${estAdjoint() ? "votre responsable" : "votre adjoint"}. Votre nom est transmis au Pasteur.</p>
      <button class="btn vert ajout" data-act="nouvelle-confidence">${ICONES.plus} Déposer un problème</button>
      <p class="petit">Si le problème concerne le Pasteur lui-même, parlez-en au Coordonnateur de district. En cas de danger ou de violence, prévenez d'abord les secours ou la police.</p>
    </div>
    ${[...confidences()].reverse().map((x) => { const r = rep[x.id], e = etatDe(r); return `<div class="carte conf">
      <div class="conf-haut"><b>${GENRES[x.genre]}</b><span class="badge et-${e}">${r ? ETATS[e] : ok ? "Envoyé" : "En attente d'envoi"}</span></div>
      <p class="petit">${x.lieu === "fonction" ? "Dans ma fonction" : "Dans l'Église"}, le ${fr(versDate(x.date), true)}</p>
      <p>${esc(x.texte)}</p>${x.solution ? `<h3>Ma proposition</h3><p>${esc(x.solution)}</p>` : ""}
      ${r?.texte ? `<div class="reponse"><b>Réponse du Pasteur</b><p>${esc(r.texte)}</p></div>` : ""}
      <button class="lien" data-conf="${x.id}">Modifier ou retirer</button></div>`; }).join("")}`;
  if (Object.values(rep).some((r) => r.quand > (etat.reponsesVues || 0))) { etat.reponsesVues = Date.now(); sauver(); }
}
function deposer(id) {
  const x = confidences().find((y) => y.id === id) || { genre: "plainte", lieu: "eglise", texte: "", solution: "" };
  const radios = (nom, o, val) => `<div class="radios">${Object.entries(o).map(([k, lib]) => `<label><input type="radio" name="${nom}" value="${k}" ${k === val ? "checked" : ""} /><span>${lib}</span></label>`).join("")}</div>`;
  const v = feuille(`<h2>${id ? "Modifier" : "Déposer un problème"}</h2>
    ${radios("genre", GENRES, x.genre)}
    ${radios("lieu", { eglise: "Dans l'Église", fonction: "Dans ma fonction" }, x.lieu)}
    <label class="champ" for="ct">Ce que j'ai vu ou vécu</label><textarea id="ct" rows="4" placeholder="Les faits : quoi, quand, avec quelles conséquences">${esc(x.texte)}</textarea>
    <label class="champ" for="cs">Ma proposition pour le résoudre</label><textarea id="cs" rows="3" placeholder="Ce qui pourrait ramener la paix ou régler le problème">${esc(x.solution)}</textarea>
    <p class="porte-msg" role="status"></p>
    <button class="btn vert" type="submit" value="ok">Confier au Pasteur</button>
    ${id ? `<button class="btn clair" type="submit" value="retirer">Retirer</button>` : `<button class="btn clair" type="button" data-x>Annuler</button>`}`, (f, b) => {
    const reste = confidences().filter((y) => y.id !== id);
    if (b?.value !== "retirer") {
      const texte = f.querySelector("#ct").value.trim();
      if (!texte) { f.querySelector(".porte-msg").textContent = "Écrivez d'abord ce qui s'est passé."; return; }
      reste.push({ id: id || Date.now().toString(36), genre: f.querySelector("[name=genre]:checked").value, lieu: f.querySelector("[name=lieu]:checked").value, texte, solution: f.querySelector("#cs").value.trim(), date: x.date || iso(aujourdhui()) });
    }
    etat.confidences = reste.sort((p, q) => p.id.localeCompare(q.id)); sauver(); f.remove(); rendre();
    if (b?.value !== "retirer") toast("Confié au Pasteur");
  });
  if (!id) v.querySelector("#ct").focus();
}
async function chercherReponses() {
  if (!confidences().length || !Suivi.dernierEnvoi("c")) return;
  try {
    const r = await Suivi.lireReponses();
    if (!r || JSON.stringify(r) === JSON.stringify(etat.reponses || {})) return;
    etat.reponses = r; sauver();
    if ((onglet === "semaine" || onglet === "confier") && !document.querySelector(".voile")) { const y = window.scrollY; rendre(); window.scrollTo(0, y); }
  } catch { /* hors connexion */ }
}
// côté Pasteur
const lus = () => etat.rapportsLus || {};
function vueRapports(c, recu) {
  const k = cleSemaine(), l = debutSemaine(semaineDecal), d = new Date(l); d.setDate(d.getDate() + 6);
  const fin = limite(l), passe = Date.now() > fin;
  const tous = PLANS.filter((p) => p.type !== "general").map((p) => ({ p, x: recu?.plans[p.id], s: recu?.plans[p.id]?.semaines[k] }));
  const recus = tous.filter((i) => i.s?.envoye).sort((x, y) => y.s.envoye - x.s.envoye), manquants = tous.filter((i) => !i.s?.envoye);
  c.innerHTML = `
    <button class="lien-retour" data-act="suivi-retour">${ICONES.retour} Tous les plans</button>
    <div class="carte"><h2>Rapports reçus</h2>${navSemaine(l, d)}
      <div class="suivi-total"><div><b>${recus.length}<small>/12</small></b>reçus</div><div><b>${manquants.length}</b>${passe ? "manquants" : "attendus samedi 22h00"}</div></div>
      <button class="btn clair" data-act="suivi-actualiser">Actualiser</button>
      <p class="petit" id="suivi-etat" role="status">${suiviEtat || (recu ? "Mis à jour le " + quandCourt(recu.quand) : "")}</p></div>
    ${recus.map(({ p, x, s }) => `<div class="carte conf"><div class="conf-haut"><b>${esc(p.court)}</b><span class="badge ${s.envoye > fin.getTime() ? "et-cours" : "et-resolu"}">${s.envoye > fin.getTime() ? "En retard" : "À l'heure"}</span></div>
      <p class="petit">${esc(p.chef)}, envoyé le ${quandCourt(s.envoye)}${lus()[p.id + k] ? "" : " · <b>nouveau</b>"}</p>
      <div class="apercu">${esc(texteRapport(p, s, x))}</div></div>`).join("")}
    ${recus.length ? `<button class="btn vert" data-act="synthese">Partager la synthèse des rapports</button>` : ""}
    ${manquants.length ? `<h3 class="rubrique">${passe ? "Pas encore reçus" : "Attendus avant samedi 22h00"}</h3><div class="carte manquants">${manquants.map(({ p }) => `<div><b>${esc(p.court)}</b><span>${esc(p.chef)}</span></div>`).join("")}
      <button class="btn clair" data-act="rappel-rapports">Envoyer un rappel sur WhatsApp</button></div>` : ""}`;
  if (recus.some(({ p }) => !lus()[p.id + k])) { etat.rapportsLus = { ...lus(), ...Object.fromEntries(recus.map(({ p, s }) => [p.id + k, s.envoye])) }; try { localStorage.setItem(CLE, JSON.stringify(etat)); } catch {} }
}
function partagerRapports(rappel) {
  const recu = Suivi.dernierRecu(), k = cleSemaine(), l = debutSemaine(semaineDecal), d = new Date(l); d.setDate(d.getDate() + 6);
  const tous = PLANS.filter((p) => p.type !== "general"), s = (p) => recu?.plans[p.id]?.semaines[k];
  const non = tous.filter((p) => !s(p)?.envoye).map((p) => `- ${p.court} : ${p.chef}`).join("\n");
  if (rappel) return partager(`Bonjour à tous. Merci d'envoyer votre rapport de la semaine du ${fr(l)} au ${fr(d)} dans l'application Plans 2027 Bobo. L'heure limite est le samedi à 22h00.\n\nRapports attendus :\n${non}\n\nQue Dieu vous bénisse.`);
  partager(`SYNTHÈSE DES RAPPORTS, semaine du ${fr(l)} au ${fr(d, true)}\nÉglise de Bobo-Dioulasso\n\n${tous.filter((p) => s(p)?.envoye).map((p) => texteRapport(p, s(p), recu.plans[p.id])).join("\n\n")}${non ? "\n\nNon reçus :\n" + non : ""}`);
}
const confRecues = (recu) => (recu?.confidences || []).flatMap((c) => c.liste.map((x) => ({ c, x, r: (recu.reponses?.[c.appareil] || {})[x.id] })))
  .sort((a, b) => ["nouveau", "cours", "resolu"].indexOf(etatDe(a.r)) - ["nouveau", "cours", "resolu"].indexOf(etatDe(b.r)) || b.x.date.localeCompare(a.x.date));
function deQui(c) {
  const p = plan(c.de); if (!p) return c.nom || "Responsable";
  return `${c.role === "adjoint" ? (c.nom || "Adjoint") + ", adjoint" : p.chef} (${p.court})`;
}
function vuePlaintes(c, recu) {
  const l = confRecues(recu);
  c.innerHTML = `<button class="lien-retour" data-act="suivi-retour">${ICONES.retour} Tous les plans</button>
    <p class="vu-pasteur">${ICONES.cadenas}<span>Vous seul pouvez lire cette page. Écoutez chaque partie avant de décider.</span></p>
    ${l.map(({ c: q, x, r }) => { const e = etatDe(r); return `<form class="carte conf" data-rep="${q.appareil}|${x.id}">
      <div class="conf-haut"><b>${GENRES[x.genre] || "Problème"}</b><span class="badge et-${e}">${ETATS[e]}</span></div>
      <p class="petit">${esc(deQui(q))}, le ${fr(versDate(x.date), true)}. ${x.lieu === "fonction" ? "Dans sa fonction." : "Dans l'Église."}</p>
      <p>${esc(x.texte)}</p>${x.solution ? `<h3>Sa proposition</h3><p>${esc(x.solution)}</p>` : ""}
      <div class="radios">${Object.entries(ETATS).map(([k, lib]) => `<label><input type="radio" name="st" value="${k}" ${k === e ? "checked" : ""} /><span>${lib}</span></label>`).join("")}</div>
      <label class="champ">Ma réponse<textarea name="rep" rows="2">${esc(r?.texte)}</textarea></label>
      <p class="porte-msg" role="status"></p><button class="btn vert" type="submit">Enregistrer et répondre</button></form>`; }).join("") || `<div class="vide">Aucun problème déposé.</div>`}`;
}

// ----- Suivi : espace du Pasteur -----
function vueSuivi(c) {
  if (!Suivi.possible()) { c.innerHTML = `<div class="vide">Ce téléphone est trop ancien pour l'espace du Pasteur.</div>`; return; }
  if (!Suivi.estPasteur()) {
    c.innerHTML = `
      <div class="carte porte">${ICONES.cadenas}
        <h2>Espace du Pasteur principal</h2>
        <p class="intro">Voyez ici l'avancement des 8 départements et des 4 groupes : tâches faites, chiffres, difficultés, besoins et actions de l'année.</p>
        <form id="porte">
          <label class="champ" for="code">Code du Pasteur</label>
          <input class="nombre" id="code" type="password" autocomplete="off" />
          <button class="btn vert" type="submit">Ouvrir</button>
        </form>
        <p class="porte-msg" id="porte-msg" role="status"></p>
        <button class="btn clair" data-act="creer-code">Première fois : créer le code</button>
      </div>`;
    return;
  }
  const recu = Suivi.dernierRecu();
  if (suiviPlan === "@rapports") return vueRapports(c, recu);
  if (suiviPlan === "@plaintes") return vuePlaintes(c, recu);
  if (suiviPlan) return vueSuiviPlan(c, plan(suiviPlan), recu?.plans[suiviPlan]);
  const k = cleSemaine(), l = debutSemaine(semaineDecal), d = new Date(l); d.setDate(d.getDate() + 6);
  const suivis = PLANS.filter((p) => p.type !== "general");
  const infos = suivis.map((p) => {
    const x = recu?.plans[p.id], s = x?.semaines[k];
    const faites = s ? p.semaine.filter((_, i) => s.taches[i]).length : 0;
    const act = x ? p.actions.filter((a) => ["fait", "retard"].includes(x.statuts[a.id]?.s)).length : 0;
    return { p, x, s, faites, act, alerte: !!(s && (s.diff || s.besoin)) };
  });
  const nouveaux = suivis.reduce((n, p) => n + Object.entries(recu?.plans[p.id]?.semaines || {}).filter(([k2, s]) => s.envoye && !lus()[p.id + k2]).length, 0);
  const aTraiter = confRecues(recu).filter((q) => etatDe(q.r) === "nouveau").length;
  const actifs = infos.filter((i) => i.s).length, rapports = infos.filter((i) => i.s?.envoye).length;
  const ligne = (i) => `
    <button class="suivi-ligne" data-suivi="${i.p.id}">
      <span class="sl-ic ${i.p.type}">${ICONES[i.p.id]}</span>
      <span class="sl-txt"><b>${esc(i.p.court)}</b>
        ${i.x?.adjoint ? `<span>Adjoint : ${esc(i.x.adjoint)}</span>` : ""}
        <span>${i.s ? `${i.faites}/${i.p.semaine.length} tâches · ${i.s.envoye ? "rapport envoyé" : "rapport pas encore envoyé"}` : i.x ? "rien cette semaine" : "rien reçu pour l'instant"}</span>
        ${i.alerte ? `<span class="sl-alerte">${i.s.besoin ? "Besoin : " + esc(i.s.besoin) : "Difficulté : " + esc(i.s.diff)}</span>` : ""}
        <span class="barre"><i style="width:${Math.round((i.faites / i.p.semaine.length) * 100)}%"></i></span></span>
      <span class="sl-act"><b>${i.act}/${i.p.actions.length}</b>actions</span>
    </button>`;
  c.innerHTML = `
    <div class="carte">${navSemaine(l, d)}
      <div class="suivi-total"><div><b>${actifs}<small>/12</small></b>plans remplis</div><div><b>${rapports}<small>/12</small></b>rapports envoyés</div></div>
      <button class="btn clair" data-act="suivi-actualiser">Actualiser</button>
      <p class="petit" id="suivi-etat" role="status">${suiviEtat || (recu ? "Reçu le " + quandCourt(recu.quand) : "")}</p>
    </div>
    <button class="reception" data-suivi="@rapports">${ICONES.boite}<span><b>Rapports reçus</b>${nouveaux ? `${nouveaux} nouveau${nouveaux > 1 ? "x" : ""} à lire` : "Envoyés chaque samedi avant 22h00"}</span></button>
    <button class="adjoint ${aTraiter ? "alerte" : ""}" data-suivi="@plaintes">${ICONES.confier}<span><b>Plaintes et mésententes</b>${aTraiter ? `${aTraiter} à traiter` : confRecues(recu).length ? "Rien de nouveau à traiter" : "Aucun problème déposé"}</span></button>
    <h3 class="rubrique">Départements</h3>${infos.filter((i) => i.p.type === "dep").map(ligne).join("")}
    <h3 class="rubrique">Groupes d'action</h3>${infos.filter((i) => i.p.type === "groupe").map(ligne).join("")}
    <button class="btn clair" data-act="suivi-fermer">Verrouiller cet espace sur ce téléphone</button>`;
  if (!recu || Date.now() - recu.quand > 60e3) actualiserSuivi();
}
const navSemaine = (l, d) => `<div class="semaine-nav">
    <button data-act="sem-prec" aria-label="Semaine précédente">‹</button>
    <div class="lib">Semaine du ${fr(l)} au ${fr(d)}</div>
    <button data-act="sem-suiv" aria-label="Semaine suivante">›</button></div>`;
function vueSuiviPlan(c, p, x) {
  const l = debutSemaine(semaineDecal), d = new Date(l); d.setDate(d.getDate() + 6);
  const s = x?.semaines[cleSemaine()], st = x?.statuts || {};
  const noms = Object.fromEntries(STATUTS);
  c.innerHTML = `
    <button class="lien-retour" data-act="suivi-retour">${ICONES.retour} Tous les plans</button>
    <div class="carte"><h2>${esc(p.court)}</h2>
      <p class="petit">${esc(p.chef)}${x?.adjoint ? " · adjoint : " + esc(x.adjoint) : ""}${x ? " · dernier envoi le " + quandCourt(x.maj) : " · rien reçu pour l'instant"}</p>
      ${navSemaine(l, d)}
      ${s ? p.semaine.map((t, i) => `<div class="tache ${s.taches[i] ? "faite" : ""}"><div class="case ${s.taches[i] ? "coche" : ""}">${s.taches[i] ? "✓" : ""}</div><div class="txt"><span class="num">${i + 1}.</span>${esc(t)}</div></div>`).join("")
        + `<h3>Rapport${s.envoye ? "" : " (pas encore envoyé)"}</h3><div class="apercu">${esc(texteRapport(p, s, x))}</div>` : `<div class="vide">Rien n'est rempli pour cette semaine.</div>`}
    </div>
    <div class="carte"><h2>Actions de l'année</h2>
      ${p.actions.map((a) => { const e = st[a.id], b = etatDate(a, e); return `<div class="sa"><div><b>${esc(a.quand)}</b><span>${esc(a.action)}</span></div>
        <span class="badge ${e?.s ? "st-" + e.s : b ? b[0] : "conf"}">${e?.s ? noms[e.s] + (e.d ? " le " + fr(versDate(e.d)) : "") : b ? b[1] : "à venir"}</span></div>`; }).join("")}
    </div>
    ${x?.perso?.length ? `<div class="carte"><h2>Tâches programmées par le responsable</h2>${trierPerso(x.perso).map((q) => `<div class="tache ${q.fait ? "faite" : ""}"><div class="case ${q.fait ? "coche" : ""}">${q.fait ? "✓" : ""}</div><div class="txt">${esc(q.titre)}<div class="petit">${quandTache(q)}</div></div></div>`).join("")}</div>` : ""}
    <button class="btn vert" data-lire="${p.id}">Lire le plan complet</button>
    <button class="btn clair" data-role="${p.id}">Voir le rôle de ce responsable</button>`;
}
async function actualiserSuivi() {
  if (suiviEtat) return;
  const dire = (m) => { suiviEtat = m; const e = document.getElementById("suivi-etat"); if (e && m) e.textContent = m; };
  dire("Réception en cours…");
  try { await Suivi.recevoir(); suiviEtat = ""; if (onglet === "suivi" && !lecture) { const y = window.scrollY; rendre(); window.scrollTo(0, y); } }
  catch { dire("Pas de connexion. Voici les dernières données reçues."); suiviEtat = ""; }
}
const ERREURS = { CODE: "Ce code n'est pas le bon.", AUCUN: "Aucun code n'existe encore. Touchez « Première fois : créer le code ».", DEJA: "Le code a déjà été créé. Entrez-le ci-dessus.", RESEAU: "Pas de connexion : réessayez plus tard." };
const messageErreur = (e) => ERREURS[e.message] || ERREURS.RESEAU;
function creerCodePasteur() {
  const v = document.createElement("div");
  v.className = "voile";
  v.innerHTML = `<form class="feuille"><h2>Créer le code du Pasteur</h2>
    <p class="intro">Ce code ouvre le suivi de tous les plans. Choisissez au moins 8 caractères et gardez-le pour vous.</p>
    <label class="champ" for="c1">Nouveau code</label><input class="nombre" id="c1" type="password" autocomplete="new-password" />
    <label class="champ" for="c2">Le même code, encore une fois</label><input class="nombre" id="c2" type="password" autocomplete="new-password" />
    <p class="porte-msg" role="status"></p>
    <p class="petit">Notez-le en lieu sûr : un code oublié ne peut pas être retrouvé.</p>
    <button class="btn vert" type="submit">Créer le code</button>
    <button class="btn clair" type="button" data-x>Annuler</button></form>`;
  const msg = v.querySelector(".porte-msg");
  v.addEventListener("click", (e) => { if (e.target === v || e.target.closest("[data-x]")) v.remove(); });
  v.addEventListener("submit", async (e) => {
    e.preventDefault();
    const a = v.querySelector("#c1").value.trim(), b = v.querySelector("#c2").value.trim();
    if (a.length < 8) { msg.textContent = "Il faut au moins 8 caractères."; return; }
    if (a !== b) { msg.textContent = "Les deux codes ne sont pas pareils."; return; }
    msg.textContent = "Création en cours…";
    try { await Suivi.creerCode(a); v.remove(); toast("Code créé"); rendre(); } catch (err) { msg.textContent = messageErreur(err); }
  });
  document.body.appendChild(v);
  v.querySelector("#c1").focus();
}

// ---------- mise à jour dans l'application ----------
async function verifierMaj(manuel = false) {
  if (!NATIF) return;
  try {
    if (!build) build = Number((await AppShare.getVersion()).build) || 0;
    if (manuel) toast("Recherche d'une mise à jour…");
    const r = await fetch(API_VERSIONS, { headers: { Accept: "application/vnd.github+json" } });
    if (!r.ok) throw new Error("réponse " + r.status);
    const liste = await r.json();
    let best = null;
    for (const v of liste) {
      const m = /^plans-bobo-v1\.(\d+)$/.exec(v.tag_name || "");
      const a = (v.assets || []).find((x) => x.name === "Plans-2027-Bobo.apk");
      if (m && a && (!best || Number(m[1]) > best.n)) best = { n: Number(m[1]), url: a.browser_download_url };
    }
    etat.dernierControle = Date.now(); sauver();
    if (best && best.n > build) {
      maj = best; rendre();
      if (manuel) installerMaj();
    } else {
      maj = null;
      if (manuel) toast("Vous avez déjà la dernière version (1." + build + ")");
    }
  } catch (e) {
    if (manuel) toast("Pas de connexion : réessayez plus tard");
  }
}
async function installerMaj() {
  if (!maj) return verifierMaj(true);
  toast("Téléchargement de la mise à jour… (3 à 4 Mo)");
  try {
    await AppShare.installUpdate({ url: maj.url });
  } catch (e) {
    if (String(e.message || e).includes("AUTORISATION")) {
      alert("Pour installer la mise à jour, autorisez « Installer des applications inconnues » pour Plans 2027 Bobo dans l'écran qui vient de s'ouvrir, puis revenez et appuyez à nouveau sur « Mettre à jour ».");
    } else {
      toast("Téléchargement impossible, ouverture du lien…");
      try { await AppShare.openUrl({ url: maj.url }); } catch { window.open(maj.url, "_blank"); }
    }
  }
}

// ---------- menu ----------
function menu() {
  const v = document.createElement("div");
  v.className = "voile";
  v.innerHTML = `<div class="feuille"><h2>Menu</h2>
    ${NATIF ? `<button class="item" data-m="maj">${ICONES.telecharger} Mettre à jour l'application${build ? " (version 1." + build + ")" : ""}</button>` : ""}
    <button class="item" data-m="changer">${ICONES.changer} Changer de plan</button>
    ${plan(etat.monPlan) && etat.monPlan !== "general" && !estAdjoint() ? `<button class="item" data-m="adjoint">${ICONES.adjoint} Mon adjoint</button>` : ""}
    ${plan(etat.monPlan) ? `<button class="item" data-m="alertes">${ICONES.cloche} Mes alertes</button>` : ""}
    ${plan(etat.monPlan) ? `<button class="item" data-m="role">${ICONES.role} ${etat.monPlan === "general" ? "Rôle du Pasteur principal" : "Mon rôle"}</button>` : ""}
    ${plan(etat.monPlan) && etat.monPlan !== "general" ? `<button class="item" data-m="confier">${ICONES.confier} Confier un problème au Pasteur</button>` : ""}
    <button class="item" data-m="nom">${ICONES.crayon} Mon nom ${etat.nom ? "(" + esc(etat.nom) + ")" : ""}</button>
    ${NATIF ? `<button class="item" data-m="apk">${ICONES.partager} Envoyer l'application à un responsable</button>` : ""}
    <button class="item" data-m="presentation">${ICONES.jouer} Revoir la présentation</button>
    <button class="item" data-m="sauvegarde">${ICONES.sauver} Sauvegarder mes données</button>
    <button class="item" data-m="restaurer">${ICONES.restaurer} Restaurer une sauvegarde</button>
    <button class="item" data-m="fermer">${ICONES.fermer} Fermer</button>
    <p class="petit">Votre avancement est envoyé, chiffré, au Pasteur principal seulement. Plans 2027 · Église de Bobo-Dioulasso · Life Word Mission</p></div>`;
  v.addEventListener("click", async (e) => {
    const m = e.target.closest("[data-m]")?.dataset.m;
    if (e.target === v || m === "fermer") return v.remove();
    if (!m) return;
    v.remove();
    if (m === "maj") return verifierMaj(true);
    if (m === "adjoint") return choisirAdjoint();
    if (m === "confier") { lecture = null; onglet = "confier"; rendre(); return chercherReponses(); }
    if (m === "role") return voirRole(etat.monPlan);
    if (m === "alertes") return reglerAlertes();
    if (m === "presentation") return lancerOuverture(false);
    if (m === "changer") { etat.monPlan = null; lecture = null; sauver(); rendre(); }
    if (m === "nom") { const n = prompt("Votre nom (il apparaît dans vos rapports) :", etat.nom || ""); if (n !== null) { etat.nom = n.trim(); sauver(); rendre(); } }
    if (m === "apk") { try { await AppShare.shareApk({ text: "Application Plans 2027 de l'église de Bobo-Dioulasso : ouvrez le fichier puis Installer." }); } catch { partager("Plans 2027 Bobo : " + LIEN_APK); } }
    if (m === "sauvegarde") partager("SAUVEGARDE-PLANS2027:" + btoa(unescape(encodeURIComponent(JSON.stringify({ ...etat, confidences: undefined, reponses: undefined })))));
    if (m === "restaurer") {
      const t = prompt("Collez ici le texte de sauvegarde :");
      if (t) {
        try { const j = JSON.parse(decodeURIComponent(escape(atob(t.trim().replace(/^SAUVEGARDE-PLANS2027:/, ""))))); etat = Object.assign(etat, j); sauver(); rendre(); toast("Données restaurées"); }
        catch { toast("Texte de sauvegarde non valide"); }
      }
    }
  });
  document.body.appendChild(v);
}

// ---------- événements ----------
function quitterLecture() { lecture = null; onglet = suiviPlan ? "suivi" : null; rendre(); }
app.addEventListener("submit", async (e) => {
  if (e.target.dataset.rep) {
    e.preventDefault();
    const f = e.target, [ap, id] = f.dataset.rep.split("|"), msg = f.querySelector(".porte-msg");
    const conf = Suivi.dernierRecu().confidences.find((q) => q.appareil === ap);
    msg.textContent = "Envoi en cours…";
    try { await Suivi.repondre(conf, id, { statut: f.elements.st.value, texte: f.elements.rep.value.trim() }); toast("Réponse envoyée"); const y = window.scrollY; rendre(); window.scrollTo(0, y); }
    catch { msg.textContent = "Pas de connexion : réessayez plus tard."; }
    return;
  }
  if (e.target.id !== "porte") return;
  e.preventDefault();
  const msg = document.getElementById("porte-msg"), code = document.getElementById("code").value;
  if (!code.trim()) { msg.textContent = "Entrez le code."; return; }
  msg.textContent = "Ouverture en cours…";
  try { await Suivi.ouvrirAvecCode(code); rendre(); } catch (err) { msg.textContent = messageErreur(err); }
});
window.addEventListener("online", () => Suivi.programmerEnvoi(paquets, majEnvoi, 500));
app.addEventListener("click", (e) => {
  const el = (sel) => e.target.closest(sel);
  let x;
  if ((x = el("[data-choisir]")) && x.dataset.choisir !== "general") return choisirRole(x.dataset.choisir);
  if (x) { etat.monPlan = x.dataset.choisir; onglet = null; sauver(); rendre(); return voirRole("general"); }
  if ((x = el("[data-onglet]"))) { suiviPlan = null; onglet = x.dataset.onglet; return rendre(); }
  if ((x = el("[data-suivi]"))) { suiviPlan = x.dataset.suivi;
    if (suiviPlan === "@rapports") { const k0 = iso(debutSemaine(0)), r0 = Suivi.dernierRecu()?.plans || {}; semaineDecal = new Date().getDay() === 6 || Object.values(r0).some((q) => q.semaines[k0]?.envoye) ? 0 : -1; } return rendre(); }
  if ((x = el("[data-lire]"))) { lecture = x.dataset.lire; onglet = "plan"; return rendre(); }
  if ((x = el("[data-filtre]"))) { filtre = x.dataset.filtre; return rendre(); }
  const p = lecture ? plan(lecture) : plan(etat.monPlan);
  if ((x = el("[data-tache]"))) {
    const s = donneesSemaine(p), i = Number(x.dataset.tache);
    s.taches[i] = !s.taches[i]; sauver(); return rendre();
  }
  if ((x = el("[data-statut]"))) {
    const id = x.closest("[data-action]").dataset.action, st = statutsDe(p), v = x.dataset.statut;
    if (st[id]?.s === v) delete st[id];
    else st[id] = { s: v, d: ["fait", "retard"].includes(v) ? st[id]?.d || iso(aujourdhui()) : "" };
    sauver(); const y = window.scrollY; rendre(); window.scrollTo(0, y); return;
  }
  const act = el("[data-act]")?.dataset.act;
  if (act === "menu") return menu();
  if (act === "presentation") return lancerOuverture(false);
  if (act === "maj") return installerMaj();
  if (act === "retour") return quitterLecture();
  if (act === "synthese") return partagerRapports(false);
  if (act === "rappel-rapports") return partagerRapports(true);
  if (act === "suivi-retour") { semaineDecal = 0; suiviPlan = null; return rendre(); }
  if (act === "suivi-actualiser") return actualiserSuivi();
  if (act === "suivi-fermer") { Suivi.verrouiller(); return rendre(); }
  if (act === "creer-code") return creerCodePasteur();
  if (act === "adjoint") return choisirAdjoint();
  if (act === "confier") { onglet = "confier"; rendre(); return chercherReponses(); }
  if (act === "confier-retour") { onglet = "semaine"; return rendre(); }
  if (act === "nouvelle-confidence") return deposer();
  if ((x = el("[data-conf]"))) return deposer(x.dataset.conf);
  if (act === "nouvelle-tache") return editerTache();
  if (act === "activer-alertes") return activerAlertes();
  if ((x = el("[data-perso-fait]"))) return cocherTache(x.dataset.persoFait);
  if ((x = el("[data-role]"))) return voirRole(x.dataset.role);
  if ((x = el("[data-perso]"))) return editerTache(x.dataset.perso);
  if (act === "sem-prec") { semaineDecal--; return rendre(); }
  if (act === "sem-suiv") { semaineDecal++; return rendre(); }
  if (act === "wa") return partager(texteRapport(p, donneesSemaine(p)));
  if (act === "envoyer") {
    donneesSemaine(p).envoye = Date.now(); sauver(); Suivi.programmerEnvoi(paquets, majEnvoi, 100);
    const y = window.scrollY; rendre(); window.scrollTo(0, y); return;
  }
  if (act === "partager-eval") return partager(texteEvaluation(p));
});
app.addEventListener("input", (e) => {
  const p = lecture ? plan(lecture) : plan(etat.monPlan);
  if (!p) return;
  const t = e.target;
  if (t.dataset.chiffre !== undefined || t.dataset.champ) {
    const s = donneesSemaine(p);
    if (t.dataset.chiffre !== undefined) s.chiffres[t.dataset.chiffre] = t.value; else s[t.dataset.champ] = t.value;
    sauver();
    const ap = document.getElementById("apercu"); if (ap) ap.textContent = texteRapport(p, s);
  }
  if (t.dataset.date !== undefined) {
    const id = t.closest("[data-action]").dataset.action, st = statutsDe(p);
    if (st[id]) { st[id].d = t.value; sauver(); }
  }
});

// Bouton retour d'Android
if (NATIF) {
  App.addListener("backButton", () => {
    if (ouvertureActive()) return ouvertureActive().retour();
    const v = document.querySelector(".voile");
    if (v) return v.remove();
    if (lecture) return quitterLecture();
    if (onglet === "suivi" && suiviPlan) { suiviPlan = null; return rendre(); }
    const p = plan(etat.monPlan);
    if (p && onglet !== ongletsDe(p)[0].id) { onglet = null; return rendre(); }
    App.exitApp();
  });
}

// ---------- ouverture ----------
// Animation du logo à chaque lancement ; présentation la première fois, puis depuis le menu.
const PRESENTATION = 2; // à augmenter pour montrer une nouvelle présentation à tous
function barreEtat(couleur, sombre) {
  if (!NATIF) return;
  StatusBar.setBackgroundColor({ color: couleur }).catch(() => {});
  StatusBar.setStyle({ style: sombre ? Style.Dark : Style.Light }).catch(() => {});
}
function lancerOuverture(auLancement) {
  const presentation = !auLancement || etat.presentationVue !== PRESENTATION;
  ouvrir({
    presentation, intro: auLancement, barre: barreEtat,
    boutonFin: plan(etat.monPlan) ? "Ouvrir mon plan" : "Choisir mon plan",
    fin: (vue) => { if (vue) { etat.presentationVue = PRESENTATION; sauver(); } },
  });
}

rendre();
Suivi.programmerEnvoi(paquets, majEnvoi, 3000);
setTimeout(chercherReponses, 3500);
try { lancerOuverture(true); } catch { document.querySelector(".ouv")?.remove(); document.documentElement.classList.remove("ouv-fige"); barreEtat("#1A3E8C", true); }
if (NATIF) SplashScreen.hide({ fadeOutDuration: 150 }).catch(() => {});
// version PC / navigateur : installable comme une application, fonctionne sans connexion
if (!NATIF && "serviceWorker" in navigator && window.isSecureContext && location.protocol !== "file:") {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
// contrôle automatique des mises à jour (au plus une fois toutes les 12 heures)
if (NATIF) {
  AppShare.getVersion().then((v) => { build = Number(v.build) || 0; }).catch(() => {});
  verifierAlertes(); replanifier();
  App.addListener("resume", () => { verifierAlertes(); replanifier(); }).catch?.(() => {});
  Alertes.auToucher((o) => { if (plan(etat.monPlan)) { document.querySelector(".voile")?.remove(); lecture = null; suiviPlan = null; onglet = o === "role" ? null : o || null; rendre(); if (o === "role") voirRole(etat.monPlan); } });
  if (!etat.dernierControle || Date.now() - etat.dernierControle > 12 * 3600e3) setTimeout(() => verifierMaj(false), 2500);
}
