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
};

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
export function dessinerAffiche(canvas, a, images = {}) {
  const W = AFFICHE_L, H = AFFICHE_H;
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d");
  const M = MODELES[a.modele] || MODELES.bleu;
  const marge = 70;

  /* fond */
  const g = ctx.createLinearGradient(0, 0, W * 0.4, H);
  g.addColorStop(0, M.fond); g.addColorStop(1, M.fond2);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

  // rayons de lumière derrière le thème
  ctx.save();
  ctx.globalAlpha = a.modele === "clair" ? 0.10 : 0.07;
  ctx.fillStyle = M.accent;
  const ox = W / 2, oy = 470;
  for (let i = 0; i < 18; i++) {
    const ang = (i / 18) * Math.PI * 2;
    ctx.beginPath(); ctx.moveTo(ox, oy);
    ctx.arc(ox, oy, 1100, ang, ang + Math.PI / 36);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  // cercles décoratifs
  ctx.save();
  ctx.strokeStyle = M.accent; ctx.globalAlpha = 0.18; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(W + 40, -40, 260, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(-80, H + 60, 300, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  // filet doré tout autour
  ctx.strokeStyle = M.accent; ctx.lineWidth = 4;
  rondRect(ctx, 24, 24, W - 48, H - 48, 28); ctx.stroke();

  /* en-tête : logo + nom de l'Église + organisateur */
  const logoT = 118, ly = 58;
  if (images.logo) {
    ctx.save();
    ctx.beginPath(); ctx.arc(marge + logoT / 2, ly + logoT / 2, logoT / 2, 0, Math.PI * 2); ctx.closePath();
    ctx.fillStyle = "#fff"; ctx.fill(); ctx.clip();
    ctx.drawImage(images.logo, marge - 6, ly - 6, logoT + 12, logoT + 12);
    ctx.restore();
    ctx.strokeStyle = M.accent; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(marge + logoT / 2, ly + logoT / 2, logoT / 2, 0, Math.PI * 2); ctx.stroke();
  }
  const tx = images.logo ? marge + logoT + 26 : marge;
  const larT = W - tx - marge;
  ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
  ctx.fillStyle = M.accent;
  ctx.font = `700 40px ${SANS}`;
  if ("letterSpacing" in ctx) ctx.letterSpacing = "4px";
  ctx.fillText("LIFE WORD MISSION", tx, ly + 48, larT);
  if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
  ctx.fillStyle = M.texte;
  const org = [a.organisateur, a.pays].filter(Boolean).join(" — ");
  const o = ajuster(ctx, org, (t) => `600 ${t}px ${SANS}`, larT, 80, 32, 22, 1.25, 2);
  ctx.font = `600 ${o.t}px ${SANS}`;
  o.lignes.forEach((l, i) => ctx.fillText(l, tx, ly + 92 + i * o.t * 1.2, larT));

  /* étiquette du type de programme */
  const badge = String(a.titreType || a.type || "Programme").toUpperCase();
  ctx.font = `700 34px ${SANS}`;
  if ("letterSpacing" in ctx) ctx.letterSpacing = "3px";
  const bw = Math.min(W - 2 * marge, ctx.measureText(badge).width + 80);
  const by = 236;
  ctx.fillStyle = M.accent;
  rondRect(ctx, (W - bw) / 2, by, bw, 66, 33); ctx.fill();
  ctx.fillStyle = M.fond2; ctx.textAlign = "center";
  ctx.fillText(badge, W / 2, by + 45, bw - 40);
  if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";

  /* thème */
  const avecPhoto = !!images.photo;
  const themeTxt = a.theme ? `« ${a.theme.trim()} »` : "";
  const zoneTheme = avecPhoto ? { y: 330, h: 230, max: 3 } : { y: 330, h: 300, max: 4 };
  ctx.fillStyle = M.texte; ctx.textAlign = "center";
  const th = ajuster(ctx, themeTxt, (t) => `700 ${t}px ${SERIF}`, W - 2 * marge - 20, zoneTheme.h, 92, 44, 1.12, zoneTheme.max);
  ctx.font = `700 ${th.t}px ${SERIF}`;
  const hTheme = th.lignes.length * th.t * 1.12;
  let y = zoneTheme.y + (zoneTheme.h - hTheme) / 2 + th.t * 0.9;
  th.lignes.forEach((l) => { ctx.fillText(l, W / 2, y); y += th.t * 1.12; });

  /* verset */
  let yApres = zoneTheme.y + zoneTheme.h + 10;
  if (a.verset && a.verset.trim()) {
    ctx.fillStyle = M.accent;
    const v = ajuster(ctx, a.verset.trim(), (t) => `italic 600 ${t}px ${SERIF}`, W - 2 * marge - 60, 80, 32, 24, 1.2, 2);
    ctx.font = `italic 600 ${v.t}px ${SERIF}`;
    v.lignes.forEach((l, i) => ctx.fillText(l, W / 2, yApres + v.t + i * v.t * 1.2));
    yApres += v.lignes.length * v.t * 1.2 + 16;
  }

  /* orateurs */
  const orateurs = String(a.orateurs || "").split(/\n|,|;/).map((s) => s.trim()).filter(Boolean);
  const role = (a.roleOrateur || "").trim() || (orateurs.length > 1 ? "Avec" : "Avec");
  const lignes = [
    ["date", texteDates(a.date, a.dateFin)],
    ["heure", (a.heure || "").trim()],
    ["lieu", (a.lieu || "").trim()],
  ].filter(([, t]) => t);
  const ph = 64 + lignes.length * 78;
  const py = lignes.length ? Math.min(900, H - 170 - ph) : H - 190;
  if (avecPhoto) {
    const r = Math.min(140, Math.max(90, (py - 24 - yApres) / 2)), cx = marge + r + 10, cy = Math.min(Math.max(yApres + r + 10, 745), py - 24 - r);
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.closePath(); ctx.clip();
    const im = images.photo, s = Math.max((2 * r) / im.width, (2 * r) / im.height);
    ctx.drawImage(im, cx - (im.width * s) / 2, cy - (im.height * s) / 2, im.width * s, im.height * s);
    ctx.restore();
    ctx.strokeStyle = M.accent; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    const x0 = cx + r + 40, lw = W - marge - x0;
    ctx.textAlign = "left";
    ctx.fillStyle = M.texte; ctx.font = `600 28px ${SANS}`;
    ctx.fillText(role, x0, cy - 60, lw);
    let yy = cy - 12;
    orateurs.slice(0, 4).forEach((n, i) => {
      const tl = i === 0 ? 44 : 32;
      const f = ajuster(ctx, n, (t) => `700 ${t}px ${SERIF}`, lw, tl * 1.2, tl, 22, 1.1, 1);
      ctx.font = `700 ${f.t}px ${SERIF}`; ctx.fillStyle = i === 0 ? M.accent : M.texte;
      ctx.fillText(f.lignes[0] || "", x0, yy, lw);
      yy += f.t * 1.25;
    });
  } else if (orateurs.length) {
    ctx.textAlign = "center";
    ctx.fillStyle = M.texte; ctx.font = `600 28px ${SANS}`;
    const yo = Math.max(yApres + 30, 690);
    ctx.fillText(role, W / 2, yo);
    ctx.fillStyle = M.accent;
    // les noms ne sont jamais coupés : on les regroupe par ligne, séparés par « • »
    const larg = W - 2 * marge;
    let f = null;
    for (let t = 46; t >= 24; t -= 2) {
      ctx.font = `700 ${t}px ${SERIF}`;
      const lignes = []; let l = "";
      for (const n of orateurs) {
        const essai = l ? l + "  •  " + n : n;
        if (!l || ctx.measureText(essai).width <= larg) l = essai; else { lignes.push(l); l = n; }
      }
      if (l) lignes.push(l);
      const ok = lignes.length <= 3 && lignes.every((x) => ctx.measureText(x).width <= larg)
        && 14 + lignes.length * t * 1.2 <= py - 18 - yo;
      f = { t, lignes };
      if (ok) break;
    }
    ctx.font = `700 ${f.t}px ${SERIF}`;
    f.lignes.slice(0, 3).forEach((l, i) => ctx.fillText(l, W / 2, yo + 14 + f.t + i * f.t * 1.2, larg));
  }

  /* panneau des informations pratiques */
  if (lignes.length) {
    ctx.fillStyle = M.panneau;
    ctx.shadowColor = "rgba(0,0,0,.25)"; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8;
    rondRect(ctx, marge - 10, py, W - 2 * marge + 20, ph, 26); ctx.fill();
    ctx.shadowColor = "transparent"; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    ctx.textAlign = "left";
    lignes.forEach(([type, t], i) => {
      const cy = py + 32 + 39 + i * 78;
      icone(ctx, type, marge + 44, cy, M.accent, M.panneau);
      const x0 = marge + 96, lw = W - marge - 30 - x0;
      ctx.fillStyle = M.texteP;
      const f = ajuster(ctx, t, (tt) => `${type === "date" ? 700 : 600} ${tt}px ${SANS}`, lw, 70, 38, 22, 1.15, 2);
      ctx.font = `${type === "date" ? 700 : 600} ${f.t}px ${SANS}`;
      const hh = f.lignes.length * f.t * 1.15;
      f.lignes.forEach((l, j) => ctx.fillText(l, x0, cy - hh / 2 + f.t * 0.85 + j * f.t * 1.15));
    });
  }

  /* pied : slogan + contact */
  ctx.textAlign = "center";
  const slogan = (a.slogan || "").trim();
  if (slogan) {
    ctx.fillStyle = M.accent;
    const f = ajuster(ctx, slogan, (t) => `700 ${t}px ${SERIF}`, W - 2 * marge, 60, 46, 26, 1.1, 1);
    ctx.font = `700 ${f.t}px ${SERIF}`;
    ctx.fillText(f.lignes[0] || "", W / 2, H - 100);
  }
  const contact = (a.contact || "").trim();
  if (contact) {
    ctx.fillStyle = M.texte;
    const f = ajuster(ctx, "Infos : " + contact, (t) => `600 ${t}px ${SANS}`, W - 2 * marge, 40, 28, 18, 1.1, 1);
    ctx.font = `600 ${f.t}px ${SANS}`;
    ctx.fillText(f.lignes[0] || "", W / 2, H - 52);
  }
  return canvas;
}

/* Nom de fichier propre : « Affiche - Seminaire - 2026-12-12.png » */
export function nomFichierAffiche(a) {
  const base = [a.titreType || a.type || "Programme", a.date].filter(Boolean).join(" - ");
  return ("Affiche - " + base).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9 ._-]/g, "").trim() + ".png";
}
