// Icônes au trait (Lucide, licence ISC), intégrées à l'application : aucune connexion nécessaire.
import church from "lucide-static/icons/church.svg?raw";
import bird from "lucide-static/icons/bird.svg?raw";
import megaphone from "lucide-static/icons/megaphone.svg?raw";
import music from "lucide-static/icons/music.svg?raw";
import wallet from "lucide-static/icons/wallet.svg?raw";
import handshake from "lucide-static/icons/handshake.svg?raw";
import houseHeart from "lucide-static/icons/house-heart.svg?raw";
import wrench from "lucide-static/icons/wrench.svg?raw";
import scale from "lucide-static/icons/scale.svg?raw";
import user from "lucide-static/icons/user.svg?raw";
import heart from "lucide-static/icons/heart.svg?raw";
import graduation from "lucide-static/icons/graduation-cap.svg?raw";
import baby from "lucide-static/icons/baby.svg?raw";
import liste from "lucide-static/icons/list-checks.svg?raw";
import presse from "lucide-static/icons/clipboard-list.svg?raw";
import calendrier from "lucide-static/icons/calendar-days.svg?raw";
import livre from "lucide-static/icons/book-open.svg?raw";
import telecharger from "lucide-static/icons/download.svg?raw";
import changer from "lucide-static/icons/refresh-cw.svg?raw";
import crayon from "lucide-static/icons/pencil.svg?raw";
import partager from "lucide-static/icons/share-2.svg?raw";
import sauver from "lucide-static/icons/save.svg?raw";
import restaurer from "lucide-static/icons/archive-restore.svg?raw";
import fermer from "lucide-static/icons/x.svg?raw";
import jouer from "lucide-static/icons/play.svg?raw";
import menu from "lucide-static/icons/menu.svg?raw";
import retour from "lucide-static/icons/arrow-left.svg?raw";
import oeil from "lucide-static/icons/eye.svg?raw";
import cadenas from "lucide-static/icons/lock-keyhole.svg?raw";
import suivi from "lucide-static/icons/chart-no-axes-column.svg?raw";
import adjoint from "lucide-static/icons/user-plus.svg?raw";
import cloche from "lucide-static/icons/bell.svg?raw";
import plus from "lucide-static/icons/plus.svg?raw";
import role from "lucide-static/icons/badge-check.svg?raw";
import confier from "lucide-static/icons/message-square-lock.svg?raw";
import boite from "lucide-static/icons/inbox.svg?raw";

const net = (s) => s.replace(/<!--[\s\S]*?-->/g, "").replace(/\s+/g, " ").replace("<svg", '<svg aria-hidden="true"').trim();
const brut = {
  general: church, dmf: bird, dc: megaphone, dac: music, df: wallet, dp: handshake, ddsef: houseHeart, dpli: wrench, dajr: scale,
  hommes: user, femmes: heart, jeunes: graduation, plusjeunes: baby,
  liste, presse, calendrier, livre, telecharger, changer, crayon, partager, sauver, restaurer, fermer, jouer, menu, retour, oeil, cadenas, suivi, adjoint, cloche, plus, role, confier, boite,
};
export const ICONES = Object.fromEntries(Object.entries(brut).map(([k, v]) => [k, net(v)]));
