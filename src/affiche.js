/*
 * AFFICHE — dessine l'affiche d'un programme (séminaire, formation, prière,
 * convention…) sur un <canvas> de 1080 × 1350 (format 4:5, idéal pour
 * WhatsApp, Facebook et l'impression A4 portrait).
 *
 * Tout est dessiné sur le téléphone : aucune connexion nécessaire.
 */

export const AFFICHE_L = 1080;
export const AFFICHE_H = 1350;

// Modèles de couleurs (fond, fond 2, accent, texte sur fond, panneau, texte panneau)
export const MODELES = {
  bleu:   { nom: "Bleu & or",   fond: "#1E2A4A", fond2: "#0F1730", accent: "#C89B3C", texte: "#FFFFFF", panneau: "#FFFFFF", texteP: "#1E2A4A" },
  rouge:  { nom: "Rouge",       fond: "#7A1F1F", fond2: "#3D0D0D", accent: "#F2C14E", texte: "#FFFFFF", panneau: "#FFF8EC", texteP: "#5A1414" },
  vert:   { nom: "Vert",        fond: "#14533F", fond2: "#082A20", accent: "#E8C25A", texte: "#FFFFFF", panneau: "#FFFFFF", texteP: "#0F3D2E" },
  violet: { nom: "Violet",      fond: "#4B3A7A", fond2: "#221845", accent: "#F0C75E", texte: "#FFFFFF", panneau: "#FFFFFF", texteP: "#33255C" },
  clair:  { nom: "Clair",       fond: "#F7F1E3", fond2: "#E9DDC2", accent: "#9C7A26", texte: "#1E2A4A", panneau: "#1E2A4A", texteP: "#FFFFFF" },
  noir:   { nom: "Noir & or",   fond: "#141414", fond2: "#000000", accent: "#D4AF37", texte: "#FFFFFF", panneau: "#FFFFFF", texteP: "#141414" },
  orange: { nom: "Orange",      fond: "#C2561A", fond2: "#6E2A07", accent: "#FFE08A", texte: "#FFFFFF", panneau: "#FFFFFF", texteP: "#6E2A07" },
  ciel:   { nom: "Bleu ciel",   fond: "#1C7DB8", fond2: "#0B3F63", accent: "#FFD45C", texte: "#FFFFFF", panneau: "#FFFFFF", texteP: "#0B3F63" },
  rose:   { nom: "Rose",        fond: "#B23A6F", fond2: "#5C1636", accent: "#FFD7A8", texte: "#FFFFFF", panneau: "#FFFFFF", texteP: "#5C1636" },
};

// Mises en page proposées
export const DESIGNS = {
  classique: "Classique",
  uni: "Couleur unique",
  bandeau: "Bandeau",
  moderne: "Moderne",
  elegant: "Élégant",
};

/* ---------- couleurs ---------- */
function rgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function hex(r, g, b) { return "#" + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join(""); }
export function melange(a, b, t) { const x = rgb(a), y = rgb(b); return hex(x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t); }
function lum(h) { const [r, g, b] = rgb(h).map((v) => v / 255); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }
const HEX = /^#[0-9a-fA-F]{6}$/;

// Palette utilisée : un modèle, ou une couleur choisie librement (« perso »).
export function paletteDe(a) {
  if (a.modele === "perso" && HEX.test(a.couleur || "")) {
    const c = a.couleur, sombre = lum(c) < 0.5;
    return {
      nom: "Ma couleur", fond: c, fond2: melange(c, "#000000", sombre ? 0.4 : 0.15),
      accent: sombre ? "#F2C94C" : melange(c, "#000000", 0.6),
      texte: sombre ? "#FFFFFF" : "#1E2A4A", panneau: sombre ? "#FFFFFF" : "#1E2A4A",
      texteP: sombre ? melange(c, "#000000", 0.35) : "#FFFFFF",
    };
  }
  return MODELES[a.modele] || MODELES.bleu;
}

const SERIF = "Fraunces, Georgia, serif";
const SANS = "Inter, system-ui, sans-serif";

/* ---------- dates en français ---------- */
const JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const d = (s) => (s ? new Date(s + "T00:00:00") : null);
const maj = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

export function texteDates(debut, fin) {
  const a = d(debut);
  if (!a || isNaN(a)) return "";
  const b = d(fin);
  const long = (x) => `${JOURS[x.getDay()]} ${x.getDate() === 1 ? "1er" : x.getDate()} ${MOIS[x.getMonth()]} ${x.getFullYear()}`;
  if (!b || isNaN(b) || b <= a) return maj(long(a));
  const memeAn = a.getFullYear() === b.getFullYear();
  const memeMois = memeAn && a.getMonth() === b.getMonth();
  const ja = `${JOURS[a.getDay()]} ${a.getDate() === 1 ? "1er" : a.getDate()}`;
  if (memeMois) return `Du ${ja} au ${long(b)}`;
  if (memeAn) return `Du ${ja} ${MOIS[a.getMonth()]} au ${long(b)}`;
  return `Du ${long(a)} au ${long(b)}`;
}

/* ---------- chargement des polices et des images ---------- */
export async function chargerPolices() {
  if (!document.fonts || !document.fonts.load) return;
  try {
    await Promise.all([
      document.fonts.load(`700 80px ${SERIF}`),
      document.fonts.load(`600 40px ${SERIF}`),
      document.fonts.load(`700 40px ${SANS}`),
      document.fonts.load(`600 40px ${SANS}`),
      document.fonts.load(`400 40px ${SANS}`),
    ]);
  } catch (e) { /* on dessine avec la police de secours */ }
}

export function chargerImage(src) {
  return new Promise((ok) => {
    if (!src) return ok(null);
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => ok(null);
    img.src = src;
  });
}

/* ---------- outils de texte ---------- */
function couper(ctx, texte, largeur) {
  const lignes = [];
  for (const para of String(texte || "").split(/\n/)) {
    const mots = para.split(/\s+/).filter(Boolean);
    let l = "";
    for (const m of mots) {
      const essai = l ? l + " " + m : m;
      if (ctx.measureText(essai).width <= largeur || !l) l = essai;
      else { lignes.push(l); l = m; }
    }
    if (l) lignes.push(l);
  }
  return lignes;
}

// Cherche la plus grande taille pour que le texte tienne dans la boîte (maxLignes au plus).
function ajuster(ctx, texte, police, largeur, hauteur, tailleMax, tailleMin, interligne, maxLignes) {
  for (let t = tailleMax; t >= tailleMin; t -= 2) {
    ctx.font = police(t);
    const lignes = couper(ctx, texte, largeur);
    if (lignes.length <= maxLignes && lignes.length * t * interligne <= hauteur) return { t, lignes };
  }
  ctx.font = police(tailleMin);
  let lignes = couper(ctx, texte, largeur);
  if (lignes.length > maxLignes) {
    lignes = lignes.slice(0, maxLignes);
    lignes[maxLignes - 1] = lignes[maxLignes - 1].replace(/\s*\S*$/, "") + "…";
  }
  return { t: tailleMin, lignes };
}

function rondRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/* ---------- petites icônes dessinées (pas d'émoji : même rendu partout) ---------- */
function icone(ctx, type, cx, cy, coul, fondIcone) {
  ctx.save();
  ctx.fillStyle = coul;
  ctx.beginPath(); ctx.arc(cx, cy, 30, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = fondIcone; ctx.fillStyle = fondIcone; ctx.lineWidth = 4; ctx.lineCap = "round"; ctx.lineJoin = "round";
  if (type === "date") {
    rondRect(ctx, cx - 15, cy - 12, 30, 28, 4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - 15, cy - 3); ctx.lineTo(cx + 15, cy - 3); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - 8, cy - 17); ctx.lineTo(cx - 8, cy - 8); ctx.moveTo(cx + 8, cy - 17); ctx.lineTo(cx + 8, cy - 8); ctx.stroke();
  } else if (type === "heure") {
    ctx.beginPath(); ctx.arc(cx, cy, 15, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx, cy - 9); ctx.lineTo(cx, cy); ctx.lineTo(cx + 7, cy + 5); ctx.stroke();
  } else if (type === "lieu") {
    ctx.beginPath();
    ctx.arc(cx, cy - 5, 11, Math.PI, 0);
    ctx.lineTo(cx, cy + 15); ctx.closePath(); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy - 5, 4, 0, Math.PI * 2); ctx.fill();
  } else if (type === "tel") {
    rondRect(ctx, cx - 9, cy - 15, 18, 30, 4); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy + 9, 2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

/* ---------- l'affiche ---------- */
/**
 * a = { modele, type, titreType, theme, verset, organisateur, pays, date, dateFin,
 *       heure, lieu, orateurs (texte, un par ligne ou séparés par des virgules),
 *       roleOrateur, contact, slogan }
 * images = { logo: Image|null, photo: Image|null }
 */

/* ---------- l'affiche ---------- */
/**
 * a = { design, modele, couleur, type, titreType, theme, verset, organisateur, pays,
 *       date, dateFin, heure, lieu, orateurs, roleOrateur, contact, slogan }
 * images = { logo: Image|null, photo: Image|null }
 */
export function dessinerAffiche(canvas, a, images = {}) {
  canvas.width = AFFICHE_L; canvas.height = AFFICHE_H;
  const ctx = canvas.getContext("2d");
  const M = paletteDe(a);
  const D = { ctx, a, M, images, W: AFFICHE_L, H: AFFICHE_H, m: 70 };
  D.infos = [
    ["date", texteDates(a.date, a.dateFin)],
    ["heure", (a.heure || "").trim()],
    ["lieu", (a.lieu || "").trim()],
  ].filter(([, t]) => t);
  D.orateurs = String(a.orateurs || "").split(/\n|,|;/).map((s) => s.trim()).filter(Boolean);
  D.role = (a.roleOrateur || "").trim() || "Avec";
  const f = { classique, uni: classique, bandeau, moderne, elegant }[a.design] || classique;
  ctx.textBaseline = "alphabetic";
  f(D);
  return canvas;
}

/* ---------- briques communes ---------- */
function espacement(ctx, px) { if ("letterSpacing" in ctx) ctx.letterSpacing = px + "px"; }

function logo(D, cx, cy, r, anneau) {
  const { ctx, images } = D;
  if (!images.logo) return false;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.closePath();
  ctx.fillStyle = "#fff"; ctx.fill(); ctx.clip();
  ctx.drawImage(images.logo, cx - r - 6, cy - r - 6, 2 * r + 12, 2 * r + 12);
  ctx.restore();
  if (anneau) { ctx.strokeStyle = anneau; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke(); }
  return true;
}

function photo(D, cx, cy, r, anneau) {
  const { ctx } = D, im = D.images.photo;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.closePath(); ctx.clip();
  const s = Math.max((2 * r) / im.width, (2 * r) / im.height);
  ctx.drawImage(im, cx - (im.width * s) / 2, cy - (im.height * s) / 2, im.width * s, im.height * s);
  ctx.restore();
  ctx.strokeStyle = anneau; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
}

// Écrit un texte ajusté dans une boîte ; renvoie la hauteur utilisée. valign : "haut" | "milieu"
function bloc(D, texte, police, x, y, w, h, tMax, tMin, inter, maxL, align, coul, valign = "haut") {
  const { ctx } = D;
  if (!texte) return 0;
  const r = ajuster(ctx, texte, police, w, h, tMax, tMin, inter, maxL);
  ctx.font = police(r.t); ctx.fillStyle = coul; ctx.textAlign = align;
  const ht = r.lignes.length * r.t * inter;
  const ax = align === "center" ? x + w / 2 : align === "right" ? x + w : x;
  let yy = y + (valign === "milieu" ? (h - ht) / 2 : 0) + r.t * 0.88;
  r.lignes.forEach((l) => { ctx.fillText(l, ax, yy, w); yy += r.t * inter; });
  return ht;
}

function etiquette(D, texte, cx, y, fond, coul, align = "center", x0) {
  const { ctx } = D;
  const t = String(texte || "Programme").toUpperCase();
  ctx.font = `700 34px ${SANS}`; espacement(ctx, 3);
  const bw = Math.min(D.W - 2 * D.m, ctx.measureText(t).width + 80);
  const bx = align === "center" ? cx - bw / 2 : x0;
  ctx.fillStyle = fond; rondRect(ctx, bx, y, bw, 66, 33); ctx.fill();
  ctx.fillStyle = coul; ctx.textAlign = "center";
  ctx.fillText(t, bx + bw / 2, y + 45, bw - 40);
  espacement(ctx, 0);
  return bw;
}

// Noms des orateurs : jamais coupés ; renvoie la hauteur utilisée.
function noms(D, x, y, w, hMax, align, coulRole, coulNoms, unParLigne) {
  const { ctx } = D, liste = D.orateurs;
  if (!liste.length) return 0;
  ctx.textAlign = align;
  const ax = align === "center" ? x + w / 2 : x;
  ctx.font = `600 28px ${SANS}`; ctx.fillStyle = coulRole;
  ctx.fillText(D.role, ax, y + 26);
  let best = null;
  for (let t = 46; t >= 24; t -= 2) {
    ctx.font = `700 ${t}px ${SERIF}`;
    let lignes = [];
    if (unParLigne) lignes = liste.slice(0, 4);
    else {
      let l = "";
      for (const n of liste) {
        const e = l ? l + "  •  " + n : n;
        if (!l || ctx.measureText(e).width <= w) l = e; else { lignes.push(l); l = n; }
      }
      if (l) lignes.push(l);
    }
    best = { t, lignes };
    if (lignes.length <= 4 && lignes.every((x) => ctx.measureText(x).width <= w) && 40 + lignes.length * t * 1.2 <= hMax) break;
  }
  ctx.font = `700 ${best.t}px ${SERIF}`; ctx.fillStyle = coulNoms;
  best.lignes.forEach((l, i) => ctx.fillText(l, ax, y + 40 + best.t * 0.9 + i * best.t * 1.2, w));
  return 40 + best.lignes.length * best.t * 1.2;
}

// Lignes date / heure / lieu avec icônes ; renvoie la hauteur.
function lignesInfos(D, x, y, w, coulTexte, coulIcone, glyphe, pas = 78) {
  const { ctx } = D;
  D.infos.forEach(([type, t], i) => {
    const cy = y + 39 + i * pas;
    icone(ctx, type, x + 30, cy, coulIcone, glyphe);
    const x0 = x + 82, lw = w - 82;
    const poids = type === "date" ? 700 : 600;
    const r = ajuster(ctx, t, (tt) => `${poids} ${tt}px ${SANS}`, lw, pas - 8, 38, 22, 1.15, 2);
    ctx.font = `${poids} ${r.t}px ${SANS}`; ctx.fillStyle = coulTexte; ctx.textAlign = "left";
    const hh = r.lignes.length * r.t * 1.15;
    r.lignes.forEach((l, j) => ctx.fillText(l, x0, cy - hh / 2 + r.t * 0.85 + j * r.t * 1.15, lw));
  });
  return D.infos.length * pas;
}

function pied(D, yS, yC, coulS, coulC, align = "center", x) {
  const { a, W, m } = D;
  const w = W - 2 * m, x0 = x == null ? m : x;
  if ((a.slogan || "").trim()) bloc(D, a.slogan.trim(), (t) => `700 ${t}px ${SERIF}`, x0, yS - 46, w - (x0 - m), 60, 46, 26, 1.1, 1, align, coulS);
  if ((a.contact || "").trim()) bloc(D, "Infos : " + a.contact.trim(), (t) => `600 ${t}px ${SANS}`, x0, yC - 30, w - (x0 - m), 40, 28, 18, 1.1, 1, align, coulC);
}

const themeTexte = (a) => (a.theme ? `« ${a.theme.trim()} »` : "");
const organisateur = (a) => [a.organisateur, a.pays].filter(Boolean).join(" — ");

/* ---------- 1. Classique (rayons) et 2. Couleur unique (fond plat) ---------- */
function classique(D) {
  const { ctx, a, M, W, H, m } = D;
  const decor = a.design !== "uni";
  if (decor) {
    const g = ctx.createLinearGradient(0, 0, W * 0.4, H);
    g.addColorStop(0, M.fond); g.addColorStop(1, M.fond2);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.globalAlpha = lum(M.fond) > 0.6 ? 0.10 : 0.07; ctx.fillStyle = M.accent;
    for (let i = 0; i < 18; i++) {
      const ang = (i / 18) * Math.PI * 2;
      ctx.beginPath(); ctx.moveTo(W / 2, 470); ctx.arc(W / 2, 470, 1100, ang, ang + Math.PI / 36); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    ctx.save(); ctx.strokeStyle = M.accent; ctx.globalAlpha = 0.18; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(W + 40, -40, 260, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(-80, H + 60, 300, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = M.accent; ctx.lineWidth = 4; rondRect(ctx, 24, 24, W - 48, H - 48, 28); ctx.stroke();
  } else {
    ctx.fillStyle = M.fond; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = M.accent; ctx.lineWidth = 2; ctx.strokeRect(30, 30, W - 60, H - 60);
  }

  // en-tête
  const lt = 118, ly = 58;
  const aLogo = logo(D, m + lt / 2, ly + lt / 2, lt / 2, M.accent);
  const tx = aLogo ? m + lt + 26 : m, lw = W - tx - m;
  ctx.textAlign = "left"; ctx.fillStyle = M.accent; ctx.font = `700 40px ${SANS}`; espacement(ctx, 4);
  ctx.fillText("LIFE WORD MISSION", tx, ly + 48, lw); espacement(ctx, 0);
  bloc(D, organisateur(a), (t) => `600 ${t}px ${SANS}`, tx, ly + 66, lw, 70, 32, 22, 1.2, 2, "left", M.texte);

  etiquette(D, a.titreType || a.type, W / 2, 236, M.accent, M.fond2);

  const avecPhoto = !!D.images.photo;
  const zt = avecPhoto ? { y: 330, h: 230, max: 3 } : { y: 330, h: 300, max: 4 };
  bloc(D, themeTexte(a), (t) => `700 ${t}px ${SERIF}`, m + 10, zt.y, W - 2 * m - 20, zt.h, 92, 44, 1.12, zt.max, "center", M.texte, "milieu");
  let y = zt.y + zt.h + 10;
  if ((a.verset || "").trim()) y += 16 + bloc(D, a.verset.trim(), (t) => `italic 600 ${t}px ${SERIF}`, m + 30, y, W - 2 * m - 60, 80, 32, 24, 1.2, 2, "center", M.accent);

  const ph = 64 + D.infos.length * 78;
  const py = D.infos.length ? Math.min(900, H - 170 - ph) : H - 190;
  if (avecPhoto) {
    const r = Math.min(140, Math.max(90, (py - 24 - y) / 2));
    const cx = m + r + 10, cy = Math.min(Math.max(y + r + 10, 745), py - 24 - r);
    photo(D, cx, cy, r, M.accent);
    noms(D, cx + r + 40, cy - 80, W - m - (cx + r + 40), 2 * r, "left", M.texte, M.accent, true);
  } else {
    const yo = Math.max(y + 20, 680);
    noms(D, m, yo, W - 2 * m, py - 18 - yo, "center", M.texte, M.accent, false);
  }

  if (D.infos.length) {
    ctx.fillStyle = M.panneau;
    if (decor) { ctx.shadowColor = "rgba(0,0,0,.25)"; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8; }
    rondRect(ctx, m - 10, py, W - 2 * m + 20, ph, decor ? 26 : 14); ctx.fill();
    ctx.shadowColor = "transparent"; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    lignesInfos(D, m + 14, py + 32, W - 2 * m - 40, M.texteP, M.accent, M.panneau);
  }
  pied(D, H - 100, H - 52, M.accent, M.texte);
}

/* ---------- 3. Bandeau : en-tête et pied de couleur, corps clair ---------- */
function bandeau(D) {
  const { ctx, a, M, W, H, m } = D;
  const clair = lum(M.fond) > 0.6;
  const corps = clair ? "#FFFFFF" : melange(M.fond, "#FFFFFF", 0.93);
  const encre = clair ? "#1E2A4A" : melange(M.fond, "#000000", 0.25);
  const accentF = lum(M.accent) > 0.6 ? melange(M.accent, "#000000", 0.35) : M.accent;
  ctx.fillStyle = corps; ctx.fillRect(0, 0, W, H);

  const hb = 430;
  ctx.fillStyle = M.fond; ctx.fillRect(0, 0, W, hb);
  ctx.fillStyle = M.accent; ctx.fillRect(0, hb, W, 12);
  // motif discret dans le bandeau
  ctx.save(); ctx.globalAlpha = 0.08; ctx.strokeStyle = M.texte; ctx.lineWidth = 2;
  for (let i = -H; i < W; i += 46) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + hb, hb); ctx.stroke(); }
  ctx.restore();

  logo(D, W / 2, 105, 62, M.accent);
  ctx.textAlign = "center"; ctx.fillStyle = M.accent; ctx.font = `700 38px ${SANS}`; espacement(ctx, 6);
  ctx.fillText("LIFE WORD MISSION", W / 2, 222, W - 2 * m); espacement(ctx, 0);
  bloc(D, organisateur(a), (t) => `600 ${t}px ${SANS}`, m, 236, W - 2 * m, 44, 32, 22, 1.2, 1, "center", M.texte);
  const avecPhoto = !!D.images.photo;
  etiquette(D, a.titreType || a.type, W / 2, avecPhoto ? 290 : 310, M.accent, clair ? "#FFFFFF" : M.fond2);

  let y = hb + 40;
  if (avecPhoto) { photo(D, W / 2, hb + 40, 78, M.accent); y = hb + 130; }
  const hT = D.images.photo ? 210 : 260;
  bloc(D, themeTexte(a), (t) => `700 ${t}px ${SERIF}`, m, y, W - 2 * m, hT, 84, 42, 1.12, 4, "center", encre, "milieu");
  y += hT + 8;
  if ((a.verset || "").trim()) y += 10 + bloc(D, a.verset.trim(), (t) => `italic 600 ${t}px ${SERIF}`, m, y, W - 2 * m, 70, 30, 22, 1.2, 2, "center", accentF);

  const hp = 190, yInfos = H - hp - 40 - D.infos.length * 72;
  const hN = yInfos - 20 - y;
  if (hN > 60) noms(D, m, y + 4, W - 2 * m, hN, "center", melange(encre, corps, 0.35), accentF, false);
  // séparateur
  ctx.strokeStyle = M.accent; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(W / 2 - 80, yInfos - 8); ctx.lineTo(W / 2 + 80, yInfos - 8); ctx.stroke();
  lignesInfos(D, m + 60, yInfos, W - 2 * m - 120, encre, M.fond, "#FFFFFF", 72);

  ctx.fillStyle = M.fond; ctx.fillRect(0, H - hp, W, hp);
  ctx.fillStyle = M.accent; ctx.fillRect(0, H - hp - 12, W, 12);
  pied(D, H - 98, H - 46, M.accent, M.texte);
}

/* ---------- 4. Moderne : aligné à gauche, grand bloc date, fond plat ---------- */
function moderne(D) {
  const { ctx, a, M, W, H, m } = D;
  ctx.fillStyle = M.fond; ctx.fillRect(0, 0, W, H);
  // grand triangle décoratif + bande verticale
  ctx.save(); ctx.globalAlpha = 0.12; ctx.fillStyle = M.accent;
  ctx.beginPath(); ctx.moveTo(W, H * 0.45); ctx.lineTo(W, H); ctx.lineTo(W * 0.35, H); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = M.accent; ctx.fillRect(0, 0, 26, H);

  const x = m + 10;
  // bloc date (coin haut droit)
  const dd = d(a.date);
  let bx = W - m;
  if (dd && !isNaN(dd)) {
    const df = d(a.dateFin);
    const jour = df && !isNaN(df) && df > dd && df.getMonth() === dd.getMonth() ? `${dd.getDate()}-${df.getDate()}` : String(dd.getDate());
    const bw = 230, bh = 240; bx = W - m - bw;
    ctx.fillStyle = M.accent; rondRect(ctx, bx, 60, bw, bh, 22); ctx.fill();
    ctx.fillStyle = M.fond2; ctx.textAlign = "center";
    let tj = 120; ctx.font = `700 ${tj}px ${SERIF}`;
    while (tj > 50 && ctx.measureText(jour).width > bw - 30) { tj -= 4; ctx.font = `700 ${tj}px ${SERIF}`; }
    ctx.fillText(jour, bx + bw / 2, 60 + 100 + tj * 0.35);
    const MC = ["JANV.", "FÉVR.", "MARS", "AVRIL", "MAI", "JUIN", "JUIL.", "AOÛT", "SEPT.", "OCT.", "NOV.", "DÉC."];
    ctx.font = `700 34px ${SANS}`; espacement(ctx, 3);
    ctx.fillText(MC[dd.getMonth()] + " " + dd.getFullYear(), bx + bw / 2, 60 + 205, bw - 20);
    espacement(ctx, 0);
  }
  // en-tête à gauche
  const aLogo = logo(D, x + 48, 108, 48, M.accent);
  const tx = aLogo ? x + 120 : x, lw = bx - 30 - tx;
  ctx.textAlign = "left"; ctx.fillStyle = M.accent; ctx.font = `700 30px ${SANS}`; espacement(ctx, 3);
  ctx.fillText("LIFE WORD MISSION", tx, 98, lw); espacement(ctx, 0);
  bloc(D, organisateur(a), (t) => `600 ${t}px ${SANS}`, tx, 110, lw, 70, 28, 20, 1.2, 2, "left", M.texte);

  etiquette(D, a.titreType || a.type, 0, 330, M.accent, M.fond2, "left", x);
  let y = 420;
  y += bloc(D, themeTexte(a), (t) => `700 ${t}px ${SERIF}`, x, y, W - x - m, 330, 96, 46, 1.08, 4, "left", M.texte);
  ctx.fillStyle = M.accent; ctx.fillRect(x, y + 24, 140, 8);
  y += 50;
  if ((a.verset || "").trim()) y += 12 + bloc(D, a.verset.trim(), (t) => `italic 600 ${t}px ${SERIF}`, x, y, W - x - m, 70, 32, 22, 1.2, 2, "left", M.accent);

  const yInfos = H - 190 - D.infos.length * 74;
  if (D.images.photo) {
    const r = Math.max(80, Math.min(130, (yInfos - 40 - y) / 2)), cx = W - m - r, cy = y + 10 + r;
    photo(D, cx, cy, r, M.accent);
    const yn = Math.max(y + 10, cy - 70);
    noms(D, x, yn, cx - r - 30 - x, yInfos - 20 - yn, "left", M.texte, M.accent, true);
  } else {
    noms(D, x, y + 10, W - x - m, yInfos - 30 - y, "left", M.texte, M.accent, true);
  }
  lignesInfos(D, x - 8, yInfos, W - x - m, M.texte, M.accent, M.fond, 74);
  ctx.fillStyle = M.accent; ctx.fillRect(x, H - 160, W - x - m, 3);
  pied(D, H - 92, H - 44, M.accent, M.texte, "left", x);
}

/* ---------- 5. Élégant : fond clair, double cadre, tout centré ---------- */
function elegant(D) {
  const { ctx, a, M, W, H, m } = D;
  const clair = lum(M.fond) > 0.6;
  const fond = clair ? M.fond : melange(M.fond, "#FFFFFF", 0.92);
  const encre = clair ? "#1E2A4A" : melange(M.fond, "#000000", 0.2);
  const or = lum(M.accent) > 0.55 ? melange(M.accent, "#000000", 0.35) : M.accent;
  ctx.fillStyle = fond; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = or; ctx.lineWidth = 4; ctx.strokeRect(34, 34, W - 68, H - 68);
  ctx.lineWidth = 1.5; ctx.strokeRect(50, 50, W - 100, H - 100);
  const losange = (x, y, s) => { ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x + s, y); ctx.lineTo(x, y + s); ctx.lineTo(x - s, y); ctx.closePath(); ctx.fill(); };
  ctx.fillStyle = or;
  [[34, 34], [W - 34, 34], [34, H - 34], [W - 34, H - 34]].forEach(([x, y]) => losange(x, y, 14));
  const filet = (y) => {
    ctx.strokeStyle = or; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(W / 2 - 170, y); ctx.lineTo(W / 2 - 20, y); ctx.moveTo(W / 2 + 20, y); ctx.lineTo(W / 2 + 170, y); ctx.stroke();
    ctx.fillStyle = or; losange(W / 2, y, 9);
  };

  logo(D, W / 2, 140, 62, or);
  ctx.textAlign = "center"; ctx.fillStyle = or; ctx.font = `700 30px ${SANS}`; espacement(ctx, 8);
  ctx.fillText("LIFE WORD MISSION", W / 2, 252, W - 2 * m); espacement(ctx, 0);
  bloc(D, organisateur(a), (t) => `600 ${t}px ${SANS}`, m, 266, W - 2 * m, 40, 28, 20, 1.2, 1, "center", encre);
  filet(330);
  bloc(D, `— ${a.titreType || a.type || "Programme"} —`, (t) => `italic 600 ${t}px ${SERIF}`, m, 352, W - 2 * m, 56, 44, 26, 1.1, 1, "center", or);

  let y = 420;
  const hT = D.images.photo ? 200 : 260;
  bloc(D, themeTexte(a), (t) => `700 ${t}px ${SERIF}`, m + 10, y, W - 2 * m - 20, hT, 86, 42, 1.12, 4, "center", encre, "milieu");
  y += hT + 6;
  if ((a.verset || "").trim()) y += 10 + bloc(D, a.verset.trim(), (t) => `italic 600 ${t}px ${SERIF}`, m, y, W - 2 * m, 70, 30, 22, 1.2, 2, "center", or);

  const yInfos = H - 200 - D.infos.length * 62;
  if (D.images.photo) {
    const r = 95; photo(D, W / 2, y + r + 10, r, or); y += 2 * r + 30;
  }
  const hN = yInfos - 40 - y;
  if (hN > 60) noms(D, m, y, W - 2 * m, hN, "center", melange(encre, fond, 0.35), encre, false);
  filet(yInfos - 22);
  D.infos.forEach(([type, t], i) => {
    const poids = type === "date" ? 700 : 600;
    bloc(D, t, (tt) => `${poids} ${tt}px ${type === "date" ? SERIF : SANS}`, m, yInfos + i * 62, W - 2 * m, 56, type === "date" ? 42 : 34, 22, 1.1, 1, "center", type === "lieu" ? or : encre);
  });
  pied(D, H - 104, H - 62, or, encre);
}

/* Nom de fichier propre : « Affiche - Seminaire - 2026-12-12.png » */
export function nomFichierAffiche(a) {
  const base = [a.titreType || a.type || "Programme", a.date].filter(Boolean).join(" - ");
  return ("Affiche - " + base).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9 ._-]/g, "").trim() + ".png";
}

/* ---------- PDF ----------
 * Affiche en PDF d'une page (largeur A4, format 4:5), sans bibliothèque :
 * l'image JPEG est placée telle quelle dans le PDF. Renvoie une data URL « application/pdf ». */
export function affichePdf(canvas) {
  const jpeg = canvas.toDataURL("image/jpeg", 0.95);
  const bin = atob(jpeg.split(",")[1]);
  const img = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) img[i] = bin.charCodeAt(i);
  const pw = 595.28, ph = +(pw * canvas.height / canvas.width).toFixed(2);
  const enc = new TextEncoder();
  const parts = [], offsets = [];
  let len = 0;
  const add = (x) => { const b = typeof x === "string" ? enc.encode(x) : x; parts.push(b); len += b.length; };
  const obj = (n, body) => { offsets[n] = len; add(`${n} 0 obj\n`); body(); add("\nendobj\n"); };
  add("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
  obj(1, () => add("<< /Type /Catalog /Pages 2 0 R >>"));
  obj(2, () => add("<< /Type /Pages /Kids [3 0 R] /Count 1 >>"));
  obj(3, () => add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`));
  obj(4, () => {
    add(`<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.length} >>\nstream\n`);
    add(img); add("\nendstream");
  });
  const cs = `q ${pw} 0 0 ${ph} 0 0 cm /Im0 Do Q`;
  obj(5, () => add(`<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`));
  const xref = len;
  add(`xref\n0 6\n0000000000 65535 f \n${[1, 2, 3, 4, 5].map((n) => String(offsets[n]).padStart(10, "0") + " 00000 n \n").join("")}`);
  add(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  const all = new Uint8Array(len);
  let o = 0; for (const p of parts) { all.set(p, o); o += p.length; }
  let s = ""; for (let i = 0; i < all.length; i += 0x8000) s += String.fromCharCode.apply(null, all.subarray(i, i + 0x8000));
  return "data:application/pdf;base64," + btoa(s);
}
