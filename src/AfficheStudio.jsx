/*
 * ATELIER D'AFFICHE — chaque assemblée ou la coordination saisit (ou reprend)
 * les informations d'un programme et obtient une affiche prête à partager
 * sur WhatsApp, à enregistrer dans la galerie ou à imprimer.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { X, Share2, Download, Image as ImageIcon, Wand2, Trash2 } from "lucide-react";
import { MODELES, DESIGNS, paletteDe, dessinerAffiche, affichePdf, chargerPolices, chargerImage, texteDates, nomFichierAffiche } from "./affiche.js";
import { useRetour, partagerImage, enregistrerImage } from "./natif.js";
import { paysCourant } from "./pays.js";

const PAYS = paysCourant();
const TYPES = [
  "Séminaire", "Formation", "Prière", "Communion", "Retraite", "Convention", "QG National",
  "QG District", "Culte d'ensemble", "CPP", "Casse de béquilles", "Croisade", "Concert", "Culte spécial",
];
const MODELE_PAR_TYPE = { "Prière": "rouge", Retraite: "rouge", Convention: "rouge", Formation: "vert", Communion: "violet" };
const SLOGAN_DEFAUT = "Entrée libre · Venez nombreux !";

const champ = {
  width: "100%", padding: "10px 12px", borderRadius: 9, border: "1px solid var(--border)",
  fontSize: 14.5, background: "#fff", color: "var(--ink)", outline: "none",
};
function Champ({ label, aide, children }) {
  return (
    <label style={{ display: "block", marginBottom: 12 }}>
      <div style={{ fontSize: 12, fontWeight: 700, color: "var(--ink-soft)", marginBottom: 5 }}>{label}</div>
      {children}
      {aide && <div style={{ fontSize: 11, color: "var(--ink-soft)", marginTop: 4 }}>{aide}</div>}
    </label>
  );
}

/* Programme enregistré → champs de l'affiche */
export function afficheDepuisProgramme(s, pastors = [], niveau) {
  if (!s) return {};
  const nom = (id) => (pastors.find((p) => p.id === id) || {}).nom;
  const noms = [
    ...(s.predicateurs || []).map(nom),
    ...(s.formateurs || []).map(nom),
    s.predicateurJour, s.inviteHonneur,
  ].filter(Boolean);
  const coord = niveau === "coordination" || (!s.assemblee && niveau !== "assemblee");
  const type = s.type || "Séminaire";
  return {
    type,
    titreType: type === "Retraite" && s.groupe ? `Retraite des ${s.groupe.toLowerCase()}` : type,
    theme: s.theme || "",
    date: s.date || "",
    dateFin: s.dateFin || "",
    heure: s.heure || "",
    lieu: s.lieu || "",
    orateurs: [...new Set(noms)].join("\n"),
    organisateur: coord ? "Coordination nationale" : (s.assemblee ? `Assemblée de ${s.assemblee}` : ""),
    contact: [s.personneRessourceNom, s.personneRessourceContact].filter(Boolean).join(" · "),
    modele: MODELE_PAR_TYPE[type] || "bleu",
  };
}

function lireImage(file, max = 900) {
  return new Promise((ok, ko) => {
    const r = new FileReader();
    r.onload = () => {
      const img = new Image();
      img.onload = () => {
        const s = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        ok(c.toDataURL("image/jpeg", 0.9));
      };
      img.onerror = ko;
      img.src = r.result;
    };
    r.onerror = ko;
    r.readAsDataURL(file);
  });
}

export default function AfficheStudio({ initial, programmes = [], pastors = [], regions = [], onClose, showToast }) {
  useRetour(onClose);
  const toast = showToast || ((m) => alert(m));
  const [a, setA] = useState(() => ({
    design: "classique", couleur: "#2E7D32", modele: "bleu", type: "Séminaire", titreType: "Séminaire", theme: "", verset: "",
    organisateur: "", date: "", dateFin: "", heure: "", lieu: "", orateurs: "", roleOrateur: "Avec",
    contact: "", slogan: SLOGAN_DEFAUT, photo: null,
    ...initial,
  }));
  const [source, setSource] = useState("");
  const [pret, setPret] = useState(false);
  const [occupe, setOccupe] = useState(false);
  const [format, setFormat] = useState("image");
  const canvasRef = useRef(null);
  const logoRef = useRef(null);
  const photoRef = useRef(null);
  const maj = (k) => (e) => setA((x) => ({ ...x, [k]: e && e.target ? e.target.value : e }));

  // logo + polices, une seule fois
  useEffect(() => {
    let vivant = true;
    Promise.all([chargerPolices(), chargerImage("/icon-512.png")]).then(([, logo]) => {
      if (!vivant) return;
      logoRef.current = logo; setPret(true);
    });
    return () => { vivant = false; };
  }, []);

  // photo de l'orateur
  useEffect(() => {
    let vivant = true;
    chargerImage(a.photo).then((im) => { if (vivant) { photoRef.current = im; redessiner(); } });
    return () => { vivant = false; };
  }, [a.photo]);

  function redessiner() {
    if (!canvasRef.current) return;
    dessinerAffiche(canvasRef.current, { ...a, pays: PAYS.nom }, { logo: logoRef.current, photo: photoRef.current });
  }
  useEffect(() => { if (pret) redessiner(); });

  const listeSources = useMemo(() => programmes
    .filter((p) => p.s && p.s.theme)
    .sort((x, y) => (y.s.date || "").localeCompare(x.s.date || ""))
    .slice(0, 80), [programmes]);

  function choisirSource(id) {
    setSource(id);
    const p = listeSources.find((x) => `${x.niveau}:${x.s.id}` === id);
    if (p) setA((x) => ({ ...x, ...afficheDepuisProgramme(p.s, pastors, p.niveau), photo: x.photo }));
  }

  function choisirType(t) {
    setA((x) => ({
      ...x, type: t,
      titreType: !x.titreType || x.titreType === x.type ? t : x.titreType,
      modele: x.modele === "perso" ? "perso" : (MODELE_PAR_TYPE[t] || (MODELE_PAR_TYPE[x.type] ? "bleu" : x.modele)),
    }));
  }

  async function ajouterPhoto(e) {
    const f = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!f) return;
    try { const url = await lireImage(f); setA((x) => ({ ...x, photo: url })); }
    catch (err) { alert("Impossible de lire cette photo."); }
  }

  function message() {
    const l = [`📢 *${a.titreType || a.type}*${a.organisateur ? " — " + a.organisateur : ""}`];
    if (a.theme) l.push(`« ${a.theme.trim()} »`);
    const dd = texteDates(a.date, a.dateFin); if (dd) l.push("📅 " + dd);
    if (a.heure) l.push("🕒 " + a.heure);
    if (a.lieu) l.push("📍 " + a.lieu);
    if (a.orateurs) l.push("🎤 " + a.orateurs.split(/\n|,|;/).map((s) => s.trim()).filter(Boolean).join(", "));
    if (a.contact) l.push("📞 " + a.contact);
    if (a.slogan) l.push("", a.slogan);
    l.push("", `_Life Word Mission — ${PAYS.nom}_`);
    return l.join("\n");
  }

  function verifier() {
    if (!a.theme.trim() || !a.date) { alert("Indiquez au moins le thème et la date du programme."); return false; }
    return true;
  }

  // Image (PNG) ou PDF, selon le format choisi
  function fichier() {
    const nom = nomFichierAffiche(a);
    if (format === "pdf") return { url: affichePdf(canvasRef.current), nom: nom.replace(/\.png$/i, ".pdf") };
    return { url: canvasRef.current.toDataURL("image/png"), nom };
  }

  async function partager(whatsapp) {
    if (!verifier() || occupe) return;
    setOccupe(true);
    try {
      redessiner();
      const { url, nom } = fichier();
      const r = await partagerImage(url, nom, message(), whatsapp);
      if (r && r.app === "telechargement") toast(format === "pdf" ? "Affiche PDF téléchargée" : "Affiche téléchargée");
    } catch (e) {
      const m = String((e && e.message) || e || "");
      if (/not implemented|shareImage|shareFile/i.test(m)) alert("Mettez l'application à jour (Menu → Application) pour partager les affiches.");
      else if (!/abort|cancel/i.test(m)) alert("Partage impossible : " + m);
    } finally { setOccupe(false); }
  }

  async function enregistrer() {
    if (!verifier() || occupe) return;
    setOccupe(true);
    try {
      redessiner();
      const { url, nom } = fichier();
      const r = await enregistrerImage(url, nom);
      toast((format === "pdf" ? "PDF enregistré" : "Affiche enregistrée") + (r && r.place ? " : " + r.place : ""));
    } catch (e) {
      const m = String((e && e.message) || e || "");
      if (/not implemented|saveImage|saveFile/i.test(m)) alert("Mettez l'application à jour (Menu → Application) pour enregistrer les affiches.");
      else alert("Enregistrement impossible : " + m);
    } finally { setOccupe(false); }
  }

  const assemblees = regions.flatMap((r) => (r.assemblees || []).map((x) => x.nom));
  const bouton = (fond, coul) => ({
    display: "flex", alignItems: "center", justifyContent: "center", gap: 7, flex: 1,
    background: fond, color: coul, padding: "12px 10px", borderRadius: 10, fontSize: 13.5, fontWeight: 700,
    border: fond === "#fff" ? "1px solid var(--border)" : "none", opacity: occupe ? 0.6 : 1,
  });

  return (
    <div style={{ position: "absolute", inset: 0, background: "rgba(20,22,28,.45)", zIndex: 70, display: "flex", alignItems: "flex-end" }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} style={{
        background: "var(--bg, #F6F4EF)", width: "100%", height: "94%", overflowY: "auto",
        borderRadius: "18px 18px 0 0", padding: "16px 16px 28px",
      }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
          <div style={{ fontFamily: "var(--font-display)", fontSize: 19, fontWeight: 700, color: "var(--primary)", display: "flex", alignItems: "center", gap: 8 }}>
            <ImageIcon size={20} /> Affiche du programme
          </div>
          <button onClick={onClose} style={{ padding: 4 }}><X size={22} color="var(--ink-soft)" /></button>
        </div>

        {/* Aperçu */}
        <div style={{ background: "#fff", borderRadius: 14, padding: 8, border: "1px solid var(--border)", marginBottom: 12 }}>
          <canvas ref={canvasRef} style={{ width: "100%", height: "auto", display: "block", borderRadius: 8, background: "#1E2A4A" }} />
          {!pret && <div style={{ textAlign: "center", fontSize: 12, color: "var(--ink-soft)", padding: 8 }}>Préparation de l'affiche…</div>}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
          <span style={{ fontSize: 12.5, fontWeight: 700, color: "var(--ink-soft)" }}>Format :</span>
          {[["image", "Image"], ["pdf", "PDF"]].map(([k, nom]) => (
            <button key={k} onClick={() => setFormat(k)} style={{
              flex: 1, padding: "8px 10px", borderRadius: 999, fontSize: 13, fontWeight: 700,
              border: format === k ? "2px solid var(--primary)" : "1px solid var(--border)",
              background: format === k ? "var(--primary)" : "#fff", color: format === k ? "#fff" : "var(--ink)",
            }}>{nom}</button>
          ))}
        </div>
        <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
          <button onClick={() => partager(true)} style={bouton("#1F8F4E", "#fff")}><Share2 size={16} /> WhatsApp</button>
          <button onClick={enregistrer} style={bouton("var(--primary)", "#fff")}><Download size={16} /> {format === "pdf" ? "Enregistrer le PDF" : "Enregistrer"}</button>
        </div>
        <button onClick={() => partager(false)} style={{ ...bouton("#fff", "var(--ink)"), width: "100%", marginBottom: 18 }}>
          <Share2 size={15} /> Partager vers une autre application
        </button>

        {/* Design */}
        <Champ label="Design de l'affiche">
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(92px, 1fr))", gap: 8 }}>
            {Object.entries(DESIGNS).map(([k, nom]) => (
              <button key={k} onClick={() => setA((x) => ({ ...x, design: k }))} style={{
                padding: 4, borderRadius: 12, background: "#fff", cursor: "pointer",
                border: (a.design || "classique") === k ? "2px solid var(--primary)" : "1px solid var(--border)",
              }}>
                <MiniDesign design={k} p={paletteDe(a)} />
                <div style={{ fontSize: 11.5, fontWeight: 700, color: "var(--ink)", padding: "4px 0 2px" }}>{nom}</div>
              </button>
            ))}
          </div>
        </Champ>

        {/* Couleurs */}
        <Champ label="Couleurs de l'affiche">
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {Object.entries(MODELES).map(([k, m]) => (
              <button key={k} onClick={() => setA((x) => ({ ...x, modele: k }))} style={{
                display: "flex", alignItems: "center", gap: 6, padding: "6px 11px", borderRadius: 999, fontSize: 12, fontWeight: 700,
                border: a.modele === k ? "2px solid var(--primary)" : "1px solid var(--border)", background: "#fff", color: "var(--ink)",
              }}>
                <span style={{ width: 16, height: 16, borderRadius: 999, background: `linear-gradient(135deg, ${m.fond} 55%, ${m.accent} 55%)`, border: "1px solid rgba(0,0,0,.15)" }} />
                {m.nom}
              </button>
            ))}
            <label style={{
              display: "flex", alignItems: "center", gap: 6, padding: "6px 11px", borderRadius: 999, fontSize: 12, fontWeight: 700, cursor: "pointer",
              border: a.modele === "perso" ? "2px solid var(--primary)" : "1px solid var(--border)", background: "#fff", color: "var(--ink)", position: "relative",
            }}>
              <span style={{ width: 16, height: 16, borderRadius: 999, background: a.couleur || "#2E7D32", border: "1px solid rgba(0,0,0,.15)" }} />
              Ma couleur…
              <input type="color" value={a.couleur || "#2E7D32"}
                onChange={(e) => { const c = e.target.value; setA((x) => ({ ...x, modele: "perso", couleur: c })); }}
                onClick={() => setA((x) => ({ ...x, modele: "perso" }))}
                style={{ position: "absolute", inset: 0, opacity: 0, width: "100%", height: "100%", cursor: "pointer" }} />
            </label>
          </div>
        </Champ>

        {listeSources.length > 0 && (
          <Champ label="Reprendre un programme enregistré (facultatif)" aide="Les champs ci-dessous se remplissent tout seuls ; vous pouvez ensuite les modifier.">
            <select style={champ} value={source} onChange={(e) => choisirSource(e.target.value)}>
              <option value="">— Nouveau programme —</option>
              {listeSources.map((p) => (
                <option key={`${p.niveau}:${p.s.id}`} value={`${p.niveau}:${p.s.id}`}>
                  {(p.s.date || "").split("-").reverse().join("/")} · {p.s.type} · {p.s.theme.slice(0, 40)} · {p.niveau === "coordination" ? "Coordination" : (p.s.assemblee || "Assemblée")}
                </option>
              ))}
            </select>
          </Champ>
        )}

        <Champ label="Organisé par">
          <select style={champ} value={assemblees.map((n) => `Assemblée de ${n}`).includes(a.organisateur) || a.organisateur === "Coordination nationale" || !a.organisateur ? a.organisateur : "__autre"}
            onChange={(e) => setA((x) => ({ ...x, organisateur: e.target.value === "__autre" ? (x.organisateur || " ") : e.target.value }))}>
            <option value="">— Choisir —</option>
            <option value="Coordination nationale">Coordination nationale</option>
            {assemblees.map((n) => <option key={n} value={`Assemblée de ${n}`}>Assemblée de {n}</option>)}
            <option value="__autre">Autre (district, département…)</option>
          </select>
          {a.organisateur && a.organisateur !== "Coordination nationale" && !assemblees.map((n) => `Assemblée de ${n}`).includes(a.organisateur) && (
            <input style={{ ...champ, marginTop: 6 }} value={a.organisateur.trim() ? a.organisateur : ""} onChange={maj("organisateur")} placeholder="Ex : District de Ouagadougou, Département Mission et Formation" />
          )}
        </Champ>

        <Champ label="Type de programme">
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {TYPES.map((t) => (
              <button key={t} onClick={() => choisirType(t)} style={{
                padding: "6px 11px", borderRadius: 999, fontSize: 12, fontWeight: 700,
                background: a.type === t ? "var(--primary)" : "#fff", color: a.type === t ? "#fff" : "var(--ink-soft)", border: "1px solid var(--border)",
              }}>{t}</button>
            ))}
          </div>
        </Champ>
        <Champ label="Titre écrit sur l'étiquette" aide="Ex : Grand séminaire biblique, Nuit de prière, Convention nationale 2027">
          <input style={champ} value={a.titreType} onChange={maj("titreType")} />
        </Champ>
        <Champ label="Thème *">
          <textarea style={{ ...champ, minHeight: 64, resize: "vertical" }} value={a.theme} onChange={maj("theme")} placeholder="Ex : Un peuple fécond et multiplié" />
        </Champ>
        <Champ label="Verset biblique (facultatif)">
          <input style={champ} value={a.verset} onChange={maj("verset")} placeholder="Ex : Exode 1.7" />
        </Champ>

        <div style={{ display: "flex", gap: 8 }}>
          <div style={{ flex: 1 }}><Champ label="Date de début *"><input type="date" style={champ} value={a.date} onChange={maj("date")} /></Champ></div>
          <div style={{ flex: 1 }}><Champ label="Date de fin"><input type="date" style={champ} value={a.dateFin} onChange={maj("dateFin")} /></Champ></div>
        </div>
        <Champ label="Heure" aide="Ex : 18h00, ou 08h00 – 12h00 et 15h00 – 18h00">
          <input style={champ} value={a.heure} onChange={maj("heure")} placeholder="Ex : 18h00" />
        </Champ>
        <Champ label="Lieu">
          <input style={champ} value={a.lieu} onChange={maj("lieu")} placeholder="Ex : Temple de Pissy, Ouagadougou" />
        </Champ>

        <Champ label="Orateurs / prédicateurs" aide="Un nom par ligne. Le premier est mis en avant.">
          <textarea style={{ ...champ, minHeight: 64, resize: "vertical" }} value={a.orateurs} onChange={maj("orateurs")} placeholder={"Ex :\nPasteur Joseph SARÉ\nPasteur Pierre EKON"} />
        </Champ>
        <Champ label="Texte au-dessus des noms">
          <select style={champ} value={a.roleOrateur} onChange={maj("roleOrateur")}>
            {["Avec", "Orateur", "Orateurs", "Prédicateur", "Prédicateurs", "Formateur", "Formateurs", "Invité d'honneur"].map((r) => <option key={r}>{r}</option>)}
          </select>
        </Champ>
        <Champ label="Photo de l'orateur (facultatif)">
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            {a.photo && <img src={a.photo} alt="" style={{ width: 54, height: 54, borderRadius: 999, objectFit: "cover", border: "2px solid var(--accent)" }} />}
            <label style={{ ...bouton("#fff", "var(--ink)"), flex: "none", padding: "10px 14px", cursor: "pointer" }}>
              <ImageIcon size={15} /> {a.photo ? "Changer" : "Choisir une photo"}
              <input type="file" accept="image/*" onChange={ajouterPhoto} style={{ display: "none" }} />
            </label>
            {a.photo && <button onClick={() => setA((x) => ({ ...x, photo: null }))} style={{ padding: 8 }}><Trash2 size={17} color="var(--danger)" /></button>}
          </div>
        </Champ>

        <Champ label="Contact pour les informations">
          <input style={champ} value={a.contact} onChange={maj("contact")} placeholder={`Ex : +${PAYS.indicatif} 70 00 00 00`} />
        </Champ>
        <Champ label="Phrase en bas de l'affiche">
          <input style={champ} value={a.slogan} onChange={maj("slogan")} />
        </Champ>

        <div style={{ display: "flex", gap: 6, alignItems: "flex-start", fontSize: 11.5, color: "var(--ink-soft)", background: "#fff", border: "1px solid var(--border)", borderRadius: 10, padding: 10 }}>
          <Wand2 size={15} style={{ flexShrink: 0, marginTop: 1 }} />
          L'affiche se met à jour à chaque modification. « WhatsApp » envoie l'image avec un message qui reprend les informations ; « Enregistrer » la garde dans la galerie du téléphone pour l'imprimer ou la publier plus tard.
        </div>
      </div>
    </div>
  );
}

/* Petit aperçu schématique de chaque design, dans la couleur choisie */
function MiniDesign({ design, p }) {
  const box = { width: "100%", aspectRatio: "4 / 5", borderRadius: 8, overflow: "hidden", position: "relative", display: "block" };
  const barre = (top, w, h, c, extra = {}) => <span style={{ position: "absolute", top, left: `${(100 - w) / 2}%`, width: `${w}%`, height: h, background: c, borderRadius: 3, ...extra }} />;
  if (design === "bandeau") {
    const corps = "#F4F4F4";
    return (<span style={{ ...box, background: corps }}>
      <span style={{ position: "absolute", top: 0, left: 0, right: 0, height: "32%", background: p.fond, borderBottom: `3px solid ${p.accent}` }} />
      {barre("12%", 40, 5, p.accent)}{barre("42%", 74, 9, p.fond)}{barre("55%", 56, 7, p.fond)}
      {barre("70%", 50, 4, "#999")}
      <span style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: "14%", background: p.fond, borderTop: `3px solid ${p.accent}` }} />
    </span>);
  }
  if (design === "moderne") {
    return (<span style={{ ...box, background: p.fond }}>
      <span style={{ position: "absolute", top: 0, bottom: 0, left: 0, width: 4, background: p.accent }} />
      <span style={{ position: "absolute", top: "6%", right: "8%", width: "26%", height: "20%", background: p.accent, borderRadius: 4 }} />
      {barre("34%", 36, 6, p.accent, { left: "12%" })}{barre("46%", 72, 9, p.texte, { left: "12%" })}{barre("58%", 54, 9, p.texte, { left: "12%" })}
      {barre("80%", 46, 4, p.texte, { left: "12%", opacity: .6 })}
      <span style={{ position: "absolute", right: 0, bottom: 0, width: 0, height: 0, borderLeft: "50px solid transparent", borderBottom: `56px solid ${p.accent}`, opacity: .25 }} />
    </span>);
  }
  if (design === "elegant") {
    const fond = "#FBF8F1";
    return (<span style={{ ...box, background: fond }}>
      <span style={{ position: "absolute", inset: 5, border: `2px solid ${p.accent}` }} />
      <span style={{ position: "absolute", inset: 9, border: `1px solid ${p.accent}` }} />
      {barre("18%", 30, 4, p.accent)}{barre("36%", 64, 8, p.fond)}{barre("48%", 50, 8, p.fond)}
      {barre("68%", 40, 2, p.accent)}{barre("76%", 50, 4, p.fond)}
    </span>);
  }
  const uni = design === "uni";
  return (<span style={{ ...box, background: uni ? p.fond : `linear-gradient(160deg, ${p.fond}, ${p.fond2})` }}>
    <span style={{ position: "absolute", inset: 5, border: `${uni ? 1 : 2}px solid ${p.accent}`, borderRadius: uni ? 0 : 6 }} />
    {barre("16%", 36, 7, p.accent, { borderRadius: 9 })}{barre("32%", 70, 9, p.texte)}{barre("44%", 52, 9, p.texte)}
    <span style={{ position: "absolute", left: "12%", right: "12%", top: "64%", height: "22%", background: p.panneau, borderRadius: uni ? 2 : 5 }} />
  </span>);
}
