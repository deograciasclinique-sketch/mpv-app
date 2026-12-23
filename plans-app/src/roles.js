// Rôles dans l'assemblée, d'après le Document cadre d'Africa Life Word Mission
// (résumé repris de l'application Life Word Mission, src/organisation.js).
const PORTE_PAROLE = [
  "Appliquer les instructions du Pasteur principal, avec l'appui technique du délégué de district.",
  "Soumettre au Comité Directeur un projet d'activités annuel avec un budget prévisionnel.",
  "Réaliser ce projet et en faire le rapport avec le Pasteur principal.",
];
const NOMME = "Porte-parole du département, nommé par le Pasteur principal avec le délégué de district.";
const dep = (resume, missions) => ({ titre: "Porte-parole de département", nomme: NOMME, resume, missions, commun: PORTE_PAROLE });
const groupe = (qui) => ({ titre: `Responsable du groupe ${qui}`, nomme: "Le document cadre confie les quatre groupes d'action au Département Développement Socioéconomique et Famille.",
  resume: "Le groupe fait vivre l'Église comme une famille.",
  missions: [`Animer le groupe ${qui} avec le chef du DDSEF.`, "Porter avec lui les projets économiques et sociaux du groupe.", "Prendre part à la casse de béquilles : inviter des âmes aux séminaires bibliques.", "Rendre compte de l'activité du groupe au chef du DDSEF."] });

export const ROLES = {
  general: {
    titre: "Pasteur principal", nomme: "Nommé par le Coordonnateur national. Il dirige l'assemblée et son Comité Directeur.",
    resume: "Garder l'unité, conduire l'assemblée et rendre compte au district.",
    missions: [
      "Garder l'unité avec le district et entre les membres de l'assemblée.",
      "Représenter l'assemblée auprès des autorités locales, et veiller à l'éthique, à la sécurité et au bien-être des membres.",
      "Mettre en place le Comité Directeur et nommer les porte-parole avec les délégués de district.",
      "Présider le Comité Directeur au moins une fois par mois, et la communion des pasteurs et prédicateurs (CPPA).",
      "Proposer le calendrier des séminaires, décider des thèmes et assigner les prédicateurs avec le porte-parole Mission et Formation.",
      "Ordonner les dépenses en signant chaque pièce.",
      "Envoyer au district le rapport d'activités et le journal de caisse de l'assemblée.",
    ],
    adjoint: ["Assister le Pasteur principal dans son travail.", "Le remplacer en cas d'empêchement ou d'absence."],
  },
  dmf: dep("Coordonner les missions évangéliques et les formations.", [
    "Enseigner les nouveaux sauvés : bases de la marche chrétienne et points doctrinaux.",
    "Former les sauvés appelés à devenir prédicateurs ou pasteurs (École des prédicateurs).",
    "Mettre à niveau et recycler ceux qui sont déjà sur le terrain.",
    "Assigner, avec le Pasteur principal, les prédicateurs et les thèmes des séminaires."]),
  dc: dep("Assurer la communication et l'information au sein de l'Église.", [
    "Diffuser les informations, les programmes et les décisions.",
    "Relayer les enseignements (QG, conventions) sur les réseaux autorisés."]),
  dac: dep("Mettre l'art, la culture et la louange au service de l'Évangile.", [
    "Organiser la louange, les chorales et les groupes musicaux.",
    "Valoriser les talents artistiques des membres."]),
  df: { ...dep("Répondre du budget, de la gestion financière et de la comptabilité.", [
    "Élaborer et suivre le budget de toutes les entités de l'assemblée.",
    "Tenir les comptes, la caisse et le journal de caisse.",
    "Payer les factures et le soutien des pasteurs, avec la signature du Pasteur principal.",
    "Vérifier le financement des projets présentés au Comité Directeur.",
    "Rédiger les rapports financiers pour le Comité Directeur."]),
    nomme: "Agent comptable, porte-parole des Finances, désigné par le Pasteur principal. Le trésorier tient la caisse unique." },
  dp: dep("Assurer le protocole et la sécurité.", [
    "Assurer l'accueil et la bienséance pendant les cérémonies.",
    "Veiller à la sécurité des membres pendant les rencontres."]),
  ddsef: dep("Porter les activités économiques et l'épanouissement de l'Église en tant que famille.", [
    "Animer les quatre groupes d'action : Hommes, Femmes, Jeunes et Plus jeunes.",
    "Porter les projets à caractère économique et social."]),
  dpli: dep("Organiser et gérer le patrimoine, la logistique et les investissements.", [
    "Inventorier et entretenir les biens : terrains, bâtiments, matériel.",
    "Organiser la logistique des activités et suivre les investissements."]),
  dajr: dep("Veiller à la conformité juridique et administrative de l'Église.", [
    "Préparer et suivre les documents officiels déposés auprès des autorités.",
    "Conseiller l'assemblée sur les règles et la réglementation en vigueur."]),
  hommes: groupe("des Hommes"), femmes: groupe("des Femmes"), jeunes: groupe("des Jeunes"), plusjeunes: groupe("des Plus jeunes"),
};
const toutes = (id) => [...ROLES[id].missions, ...(ROLES[id].commun || [])];
// un point du rôle par semaine, à tour de rôle (lundi = date du lundi)
export function pointDeLaSemaine(id, lundi) {
  const l = toutes(id), n = Math.round((Date.UTC(lundi.getFullYear(), lundi.getMonth(), lundi.getDate()) - Date.UTC(2026, 11, 21)) / 6048e5);
  return l[((n % l.length) + l.length) % l.length];
}
