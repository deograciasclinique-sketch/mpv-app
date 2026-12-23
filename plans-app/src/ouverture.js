// Ouverture de l'application : animation du logo puis présentation en 4 écrans.
// Le fil conducteur : 40 graines (les 40 sauvés visés en décembre) qui se réorganisent d'un écran à l'autre.
import "./ouverture.css";
import { ICONES } from "./icones.js";

const N = 40;
const BLEU = "#1A3E8C", ROUGE = "#D62828", BLANC = "#FFFFFF";
const TAU = Math.PI * 2;
const calme = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------- formations des 40 graines : x, y (entre -1 et 1), r, couleur, delai (ms) ----------
const anneaux = [[10, 0.6], [14, 0.8], [16, 1]];
function autourDuLogo() {
  const pts = [];
  anneaux.forEach(([n, r], k) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + k * 0.22 - TAU / 4;
      pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, r: [0.042, 0.034, 0.026][k], c: k === 1 ? "#FF8A8A" : BLANC, t: k * 260 + i * 16 });
    }
  });
  return pts;
}
// de 10 à 40 : les graines s'ajoutent par étapes (15, 20, 30, 40), en spirale de tournesol
const ETAPES = [[10, 0], [15, 900], [20, 1500], [30, 2100], [40, 2700]];
function tournesol() {
  return Array.from({ length: N }, (_, i) => {
    const a = i * 2.39996, r = 0.94 * Math.sqrt((i + 0.6) / N);
    const e = ETAPES.findIndex(([n]) => i < n);
    const avant = e ? ETAPES[e - 1][0] : 0;
    return { x: Math.cos(a) * r, y: Math.sin(a) * r, r: 0.066, c: i < 10 ? BLEU : ROUGE, t: ETAPES[e][1] + (i - avant) * 22, cache: i >= 10 };
  });
}
// ramener et évangéliser : les graines dispersées rejoignent le cercle
function dispersees() {
  return Array.from({ length: N }, (_, i) => {
    if (i < 10) { const a = (i / 10) * TAU; return { x: Math.cos(a) * 0.3, y: Math.sin(a) * 0.3, r: 0.055, c: BLANC, t: 0 }; }
    const a = i * 2.39996, r = 1 + ((i * 7) % 11) / 16;
    return { x: Math.cos(a) * r * 1.05, y: Math.sin(a) * r * 0.85, r: 0.036, c: "#FFB9B9", t: 0 };
  });
}
function rassemblees() {
  return Array.from({ length: N }, (_, i) => {
    if (i < 10) { const a = (i / 10) * TAU; return { x: Math.cos(a) * 0.3, y: Math.sin(a) * 0.3, r: 0.055, c: BLANC, t: 0 }; }
    const j = i - 10, k = j < 13 ? 0 : 1, n = k ? 17 : 13, m = k ? j - 13 : j;
    const a = (m / n) * TAU + k * 0.18, r = k ? 0.84 : 0.57;
    return { x: Math.cos(a) * r, y: Math.sin(a) * r, r: 0.055, c: BLANC, t: 350 + j * 55 };
  });
}
// le rapport du dimanche : les graines forment une coche
function coche() {
  const A = [-0.78, 0.06], B = [-0.24, 0.6], C = [0.82, -0.56];
  const l1 = Math.hypot(B[0] - A[0], B[1] - A[1]), l2 = Math.hypot(C[0] - B[0], C[1] - B[1]);
  return Array.from({ length: N }, (_, i) => {
    const rang = i % 2, s = (Math.floor(i / 2) / (N / 2 - 1)) * (l1 + l2);
    const [P, Q, u] = s <= l1 ? [A, B, s / l1] : [B, C, (s - l1) / l2];
    return { x: P[0] + (Q[0] - P[0]) * u, y: P[1] + (Q[1] - P[1]) * u + (rang ? 0.075 : -0.075), r: 0.05, c: BLANC, t: i * 18 };
  });
}

const ECRANS = [
  { fond: BLEU, cls: "sombre", forme: autourDuLogo, titre: "Un peuple fécond et multiplié",
    texte: "Le thème de l'année 2027 pour l'Église de Bobo-Dioulasso. <b>Exode 1.7</b>" },
  { fond: BLANC, cls: "clair", forme: tournesol, titre: "De 10 à 40 sauvés fidèles",
    texte: "L'objectif proposé, étape par étape.",
    plus: `<ol class="ouv-etapes">${[["15", "mars"], ["20", "juin"], ["30", "sept."], ["40", "déc."]].map(([n, m]) => `<li><b>${n}</b><span>${m}</span></li>`).join("")}</ol>` },
  { fond: ROUGE, cls: "sombre", forme: dispersees, ensuite: [rassemblees, 500], titre: "Ramener et évangéliser",
    texte: "Deux priorités pour tous les départements : <b>ramener ceux qui sont partis</b> et <b>évangéliser les non-sauvés</b>." },
  { fond: BLEU, cls: "sombre", forme: coche, titre: "Un rapport chaque samedi",
    texte: "Cochez vos tâches, notez vos chiffres, envoyez votre rapport au Pasteur, ici dans l'application, <b>chaque samedi avant 22h00</b>." },
];

// ---------- moteur ----------
function scene(canvas, logo) {
  const ctx = canvas.getContext("2d");
  let W = 0, H = 0, D = 1, boucle = 0, debut = 0, fin = false;
  const g = Array.from({ length: N }, () => ({ x: 0, y: 0, r: 0, c: BLANC }));
  let de = null, vers = null;
  const centre = { y: 0.5, y0: 0.5, y1: 0.5, u: 1 };
  const duree = 750;
  const lisse = (u) => 1 - Math.pow(1 - u, 3);
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const melange = (a, b, u) => { const p = Array.isArray(a) ? a : rgb(a), q = rgb(b); return p.map((v, i) => Math.round(v + (q[i] - v) * u)); };
  function taille() {
    D = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = W * D; canvas.height = H * D;
    dessiner(performance.now());
  }
  function rayon() { return Math.min(W * 0.4, H * 0.215, 210); }
  function dessiner(t) {
    const R = rayon(), ec = t - debut;
    let actif = false;
    const uc = Math.min(1, Math.max(0, ec / 800));
    centre.y = centre.y0 + (centre.y1 - centre.y0) * lisse(uc);
    if (uc < 1) actif = true;
    ctx.setTransform(D, 0, 0, D, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const cx = W / 2, cy = H * centre.y;
    logo.style.width = logo.style.height = R * 0.94 + "px";
    logo.style.left = cx + "px"; logo.style.top = cy + "px";
    if (vers) for (let i = 0; i < N; i++) {
      const a = de[i], b = vers[i], p = g[i];
      const u = Math.min(1, Math.max(0, (ec - b.t) / duree)), e = lisse(u);
      if (u < 1) actif = true;
      if (b.cache) {
        // la graine quitte d'abord sa place, puis naît au centre de la spirale
        const s = Math.max(0, 1 - ec / 300);
        if (ec < b.t) { p.x = a.x; p.y = a.y; p.r = a.r * s; p.c = a.c; }
        else { p.x = b.x * (0.35 + 0.65 * e); p.y = b.y * (0.35 + 0.65 * e); p.r = b.r * e; p.c = b.c; }
      } else {
        p.x = a.x + (b.x - a.x) * e; p.y = a.y + (b.y - a.y) * e; p.r = a.r + (b.r - a.r) * e; p.c = melange(a.c, b.c, e);
      }
      if (p.r <= 0.001) continue;
      ctx.fillStyle = Array.isArray(p.c) ? `rgb(${p.c.join(",")})` : p.c;
      ctx.beginPath(); ctx.arc(cx + p.x * R, cy + p.y * R, p.r * R, 0, TAU); ctx.fill();
    }
    return actif;
  }
  function tourner(t) { boucle = 0; if (fin) return; if (dessiner(t)) boucle = requestAnimationFrame(tourner); }
  function aller(formation, cy) {
    de = g.map((p) => ({ ...p })); vers = formation;
    centre.y0 = centre.y; centre.y1 = cy;
    debut = calme() ? -1e6 : performance.now();
    if (!boucle) boucle = requestAnimationFrame(tourner);
  }
  window.addEventListener("resize", taille);
  taille();
  return { aller, fermer() { fin = true; cancelAnimationFrame(boucle); window.removeEventListener("resize", taille); } };
}

let ouverte = null;
export const ouvertureActive = () => ouverte;

// presentation : montrer les 4 écrans ; intro : jouer d'abord l'animation du logo
export function ouvrir({ presentation, intro, boutonFin, barre, fin }) {
  if (ouverte) return;
  const el = document.createElement("div");
  el.className = "ouv sombre";
  el.style.backgroundColor = BLEU;
  el.innerHTML = `
    <canvas aria-hidden="true"></canvas>
    <div class="ouv-logo"><img src="logo.png" alt="" /></div>
    <div class="ouv-nom"><b>Plans 2027</b><span>Église de Bobo-Dioulasso</span></div>
    <button class="ouv-passer" data-o="fin">Passer</button>
    <div class="ouv-bas">
      <div class="ouv-textes" aria-live="polite"></div>
      <div class="ouv-pied">
        <div class="ouv-pos" aria-hidden="true">${ECRANS.map(() => "<i></i>").join("")}</div>
        <button class="ouv-suite" data-o="suite"></button>
      </div>
    </div>`;
  document.body.appendChild(el);
  document.documentElement.classList.add("ouv-fige");
  const $ = (s) => el.querySelector(s);
  const s = scene($("canvas"), $(".ouv-logo"));
  const minuteries = [];
  const plusTard = (f, ms) => minuteries.push(setTimeout(f, ms));
  const vider = () => { while (minuteries.length) clearTimeout(minuteries.pop()); };
  let n = -1, termine = false;

  function terminer() {
    if (termine) return; termine = true;
    vider(); el.classList.add("part");
    document.documentElement.classList.remove("ouv-fige");
    ouverte = null; document.removeEventListener("keydown", clavier);
    barre?.(BLEU, true); fin?.(n >= 0);
    setTimeout(() => { s.fermer(); el.remove(); }, 380);
  }
  function montrer(i) {
    if (i < 0) return;
    if (i >= ECRANS.length) return terminer();
    vider();
    const e = ECRANS[i], sens = i >= n ? 1 : -1; n = i;
    el.className = `ouv ${e.cls} pres${i === 0 ? " avec-logo" : ""}`;
    el.style.backgroundColor = e.fond;
    barre?.(e.fond, e.cls === "sombre");
    const bloc = document.createElement("div");
    bloc.className = "ouv-texte"; bloc.style.setProperty("--sens", sens);
    bloc.innerHTML = `<h1>${e.titre}</h1><p>${e.texte}</p>${e.plus || ""}`;
    $(".ouv-textes").replaceChildren(bloc);
    el.querySelectorAll(".ouv-pos i").forEach((x, k) => x.classList.toggle("on", k <= i));
    $(".ouv-suite").textContent = i === ECRANS.length - 1 ? boutonFin : "Suivant";
    s.aller(e.forme(), 0.31);
    if (e.ensuite) plusTard(() => s.aller(e.ensuite[0](), 0.31), calme() ? 0 : e.ensuite[1]);
    if (i === 1) bloc.querySelectorAll(".ouv-etapes li").forEach((li, k) => plusTard(() => li.classList.add("on"), calme() ? 0 : ETAPES[k + 1][1] + 200));
  }
  function clavier(ev) {
    if (n < 0) return terminer();
    if (ev.key === "ArrowRight") montrer(n + 1);
    if (ev.key === "ArrowLeft") montrer(n - 1);
    if (ev.key === "Escape") terminer();
  }
  document.addEventListener("keydown", clavier);
  let x0 = null, y0 = 0, glisse = false;
  el.addEventListener("touchstart", (ev) => { x0 = ev.touches[0].clientX; y0 = ev.touches[0].clientY; glisse = false; }, { passive: true });
  el.addEventListener("touchend", (ev) => {
    if (x0 === null || n < 0) return;
    const dx = ev.changedTouches[0].clientX - x0, dy = ev.changedTouches[0].clientY - y0; x0 = null;
    if (Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy)) return;
    glisse = true; setTimeout(() => { glisse = false; }, 400);
    if (dx < 0) { if (n < ECRANS.length - 1) montrer(n + 1); } else montrer(n - 1);
  });
  el.addEventListener("click", (ev) => {
    if (glisse) return;
    if (n < 0) return presentation ? montrer(0) : terminer(); // toucher l'écran passe l'animation
    const o = ev.target.closest("[data-o]")?.dataset.o;
    if (o === "fin") terminer();
    if (o === "suite") montrer(n + 1);
  });
  ouverte = { retour() { if (n > 0) montrer(n - 1); else terminer(); } };

  if (intro) {
    el.classList.add("ouv-intro");
    barre?.(BLEU, true);
    s.aller(autourDuLogo(), 0.46);
    plusTard(() => (presentation ? montrer(0) : terminer()), calme() ? 900 : 2100);
  } else montrer(0);
}
