/* Fondations de Clap : données, actions de suivi, outils d'interface, notifications, widget, sauvegardes. */
'use strict';

const CLE = 'clap-v1';
const ETAT_VIDE = () => ({
  version: 1, bienvenue: false,
  series: {}, vus: {}, notesEp: {}, films: {}, journal: [], listes: [],
  reglages: { notifs: true, heure: '18:00', perimetre: 'toutes', nouvSaison: true, rappels: true, theme: 'auto', antiSpoiler: true, sauvegardeAuto: true, tmdb: '' },
  derniereSauvegarde: 0, derniereAlerte: {}
});
let E = charger();
window.E = E;

function charger() {
  try {
    const brut = localStorage.getItem(CLE);
    if (brut) { const d = JSON.parse(brut); const v = ETAT_VIDE(); d.reglages = Object.assign(v.reglages, d.reglages || {}); return Object.assign(v, d); }
  } catch (e) { /* données illisibles : on repart de zéro */ }
  return ETAT_VIDE();
}
let minuteurSauver = null;
function sauver(immediat) {
  try { localStorage.setItem(CLE, JSON.stringify(E)); } catch (e) { toast('Impossible d’enregistrer : la mémoire est pleine'); }
  clearTimeout(minuteurSauver);
  minuteurSauver = setTimeout(() => { planifierNotifications(); majWidget(); }, immediat ? 0 : 800);
}
function remplacerDonnees(d) {
  const v = ETAT_VIDE();
  d.reglages = Object.assign(v.reglages, d.reglages || {});
  E = Object.assign(v, d); window.E = E; sauver(true);
}

const auj = () => L.iso(new Date());
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const pluriel = (n, un, plus) => n + ' ' + (n > 1 ? (plus || un + 's') : un);

/* ---------- Actions de suivi ---------- */
function suivre(d, statut, sansSauver) {
  const ex = E.series[d.id];
  E.series[d.id] = Object.assign({ id: d.id, nom: d.nom, poster: d.poster, genres: d.genres || [], statut: 'suivie', fav: false, ajout: Date.now(), note: 0, com: '', passes: [] }, ex || {}, { nom: d.nom, poster: d.poster, genres: d.genres || [] }, statut ? { statut } : {});
  if (!E.vus[d.id]) E.vus[d.id] = {};
  if (!sansSauver) sauver();
}
function retirer(id) { delete E.series[id]; delete E.vus[id]; sauver(); }
function dureeEp(id, s, e) {
  const d = TMDB.serieEnCache(id);
  if (!d) return 40;
  const sa = (d.saisons || []).find(x => x.n === s);
  const a = sa && (sa.eps || []).find(x => x[0] === e);
  return (a && a[3]) || d.duree || 40;
}
function marquer(id, s, e, t) {
  t = t || Date.now();
  if (!E.vus[id]) E.vus[id] = {};
  const k = L.cle(s, e);
  if (E.vus[id][k]) return;
  E.vus[id][k] = t;
  E.journal.push({ id, s, e, t, min: dureeEp(id, s, e) });
  const se = E.series[id];
  if (se && se.statut === 'pause') se.statut = 'suivie';
}
function demarquer(id, s, e) {
  const k = L.cle(s, e);
  if (!E.vus[id] || !E.vus[id][k]) return;
  delete E.vus[id][k];
  for (let i = E.journal.length - 1; i >= 0; i--) { const j = E.journal[i]; if (j.id === id && j.s === s && j.e === e) { E.journal.splice(i, 1); break; } }
}
function changerDateVu(id, s, e, t) {
  const k = L.cle(s, e);
  if (!E.vus[id] || !E.vus[id][k]) return;
  for (let i = E.journal.length - 1; i >= 0; i--) { const j = E.journal[i]; if (j.id === id && j.s === s && j.e === e && j.t === E.vus[id][k]) { j.t = t; break; } }
  E.vus[id][k] = t;
}
function revoir(id) {
  const se = E.series[id]; if (!se) return;
  se.passes = (se.passes || []).concat([{ fin: Date.now(), vus: Object.keys(E.vus[id] || {}).length }]);
  E.vus[id] = {}; se.statut = 'suivie';
  sauver();
}
function noteEp(id, s, e) { return E.notesEp[id + ':' + L.cle(s, e)] || { note: 0, com: '' }; }
function ajouterFilm(d, statut, sansSauver) {
  const ex = E.films[d.id];
  E.films[d.id] = Object.assign({ id: d.id, titre: d.titre, poster: d.poster, annee: d.annee, duree: d.duree, genres: d.genres || [], sortie: d.sortie || '', statut: 'a_voir', ajout: Date.now(), note: 0, com: '' }, ex || {}, { titre: d.titre, poster: d.poster, duree: d.duree, genres: d.genres || [], sortie: d.sortie || '' });
  if (statut) changerStatutFilm(d.id, statut);
  if (!sansSauver) sauver();
}
function changerStatutFilm(id, statut, t) {
  const f = E.films[id]; if (!f) return;
  if (statut === 'vu' && f.statut !== 'vu') { f.vuLe = t || Date.now(); E.journal.push({ m: id, t: f.vuLe, min: f.duree || 110 }); }
  if (statut !== 'vu' && f.statut === 'vu') { for (let i = E.journal.length - 1; i >= 0; i--) if (E.journal[i].m === id) { E.journal.splice(i, 1); break; } f.vuLe = 0; }
  f.statut = statut;
}

/* ---------- Icônes (traits, 24 × 24) ---------- */
const I = (() => {
  const p = {
    tv: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 3l4 4 4-4"/>',
    film: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 3v18M17 3v18M3 8h4M3 16h4M17 8h4M17 16h4"/>',
    explorer: '<circle cx="12" cy="12" r="9"/><path d="M16 8l-2 6-6 2 2-6z"/>',
    profil: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
    cherche: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
    vu: '<path d="M5 12l5 5L20 7"/>',
    retour: '<path d="M15 18l-6-6 6-6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    reglages: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    cloche: '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    etoile: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
    abandon: '<circle cx="12" cy="12" r="9"/><path d="M6 18L18 6"/>',
    pause: '<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>',
    liste: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
    partage: '<path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/>',
    stats: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    lecture: '<path d="M7 4l13 8-13 8z"/>',
    revoir: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
    poubelle: '<path d="M4 7h16M10 11v6M14 11v6M5 7l1 13h12l1-13M9 7V4h6v3"/>',
    oeil: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    fleche: '<path d="M9 6l6 6-6 6"/>',
    croix: '<path d="M6 6l12 12M18 6L6 18"/>'
  };
  return (n, t) => '<svg class="ic" width="' + (t || 22) + '" height="' + (t || 22) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (p[n] || '') + '</svg>';
})();

/* ---------- Outils d'interface ---------- */
let minuteurToast = null;
function toast(texte, action) {
  let t = $('#toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.innerHTML = '<span>' + esc(texte) + '</span>' + (action ? '<button type="button" class="toast-btn">' + esc(action.texte) + '</button>' : '');
  t.className = 'visible';
  if (action) $('.toast-btn', t).onclick = () => { t.className = ''; action.f(); };
  clearTimeout(minuteurToast);
  minuteurToast = setTimeout(() => { t.className = ''; }, action ? 5000 : 2600);
}
function feuille(html, options) {
  fermerFeuille();
  const f = document.createElement('div');
  f.id = 'feuille';
  f.innerHTML = '<div class="voile"></div><div class="feuille" role="dialog" aria-modal="true">' + (options && options.titre ? '<div class="feuille-tete"><h2>' + esc(options.titre) + '</h2><button type="button" class="icone-btn" data-fermer aria-label="Fermer">' + I('croix') + '</button></div>' : '') + '<div class="feuille-corps">' + html + '</div></div>';
  document.body.appendChild(f);
  requestAnimationFrame(() => f.classList.add('ouverte'));
  $('.voile', f).onclick = fermerFeuille;
  $$('[data-fermer]', f).forEach(b => b.onclick = fermerFeuille);
  return $('.feuille', f);
}
function fermerFeuille() { const f = $('#feuille'); if (f) f.remove(); }
function confirmer(question, oui, texteOui) {
  const f = feuille('<p class="question">' + esc(question) + '</p><div class="boutons"><button type="button" class="btn" data-fermer>Annuler</button><button type="button" class="btn plein" id="oui">' + esc(texteOui || 'Confirmer') + '</button></div>');
  $('#oui', f).onclick = () => { fermerFeuille(); oui(); };
}
function etoiles(n, nom) {
  let h = '<div class="etoiles" role="radiogroup" aria-label="' + esc(nom || 'Note') + '">';
  for (let i = 1; i <= 5; i++) h += '<button type="button" role="radio" aria-checked="' + (i === n) + '" aria-label="' + i + ' sur 5" data-note="' + i + '" class="' + (i <= n ? 'on' : '') + '">' + I('etoile', 26) + '</button>';
  return h + '</div>';
}
function image(chemin, taille, classe, alt) {
  return chemin ? '<img class="' + (classe || '') + '" src="' + TMDB.img(chemin, taille) + '" alt="' + esc(alt || '') + '" loading="lazy" decoding="async" onerror="this.classList.add(\'vide\');this.removeAttribute(\'src\')">' : '<div class="' + (classe || '') + ' vide" aria-hidden="true"></div>';
}

/* ---------- Capacitor : notifications, widget, fichiers ---------- */
const natif = () => !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
const plugin = nom => { const C = window.Capacitor; if (!C) return null; return (C.Plugins && C.Plugins[nom]) || (C.registerPlugin ? (plugin[nom] = plugin[nom] || C.registerPlugin(nom)) : null); };

/* Toutes les sorties connues des séries suivies et des films à voir, pour « À venir », les notifications et le widget */
function sortiesConnues(depuis) {
  const out = [];
  Object.values(E.series).forEach(se => {
    if (se.statut === 'abandon') return;
    const d = TMDB.serieEnCache(se.id); if (!d) return;
    L.episodes(d).forEach(x => { if (x.date && x.date >= depuis) out.push({ type: 'tv', id: se.id, nom: d.nom, s: x.s, e: x.e, titre: x.titre, date: x.date, image: x.image || d.fond, chaine: d.chaines[0] || '', pause: se.statut === 'pause' }); });
    if (d.prochain && d.prochain.date >= depuis && !out.some(o => o.id === se.id && o.s === d.prochain.s && o.e === d.prochain.e)) out.push({ type: 'tv', id: se.id, nom: d.nom, s: d.prochain.s, e: d.prochain.e, titre: '', date: d.prochain.date, image: d.fond, chaine: d.chaines[0] || '' });
  });
  Object.values(E.films).forEach(f => { if (f.statut === 'a_voir' && f.sortie && f.sortie >= depuis) out.push({ type: 'movie', id: f.id, nom: f.titre, date: f.sortie, image: f.poster }); });
  return out;
}

async function demanderNotifications() {
  const LN = natif() && plugin('LocalNotifications');
  if (!LN) return true;
  try { const p = await LN.checkPermissions(); if (p.display === 'granted') return true; const r = await LN.requestPermissions(); return r.display === 'granted'; } catch (e) { return false; }
}
let planifEnCours = false;
async function planifierNotifications() {
  const LN = natif() && plugin('LocalNotifications');
  if (!LN || planifEnCours) return;
  planifEnCours = true;
  try {
    const attente = await LN.getPending();
    const anciennes = (attente.notifications || []).filter(n => n.id >= 1000 && n.id < 3000).map(n => ({ id: n.id }));
    if (anciennes.length) await LN.cancel({ notifications: anciennes });
    const R = E.reglages;
    if (!R.notifs && !R.rappels) return;
    const [h, m] = (R.heure || '18:00').split(':').map(Number);
    const a = auj();
    const liste = [];
    if (R.notifs) {
      const sorties = L.regrouper(sortiesConnues(a).filter(x => x.type === 'tv' && !x.pause && x.date <= L.ajouterJours(a, 14) && (R.perimetre !== 'favorites' || (E.series[x.id] || {}).fav)));
      sorties.forEach((x, i) => {
        const quand = L.versDate(x.date); quand.setHours(h, m || 0, 0, 0);
        if (quand <= new Date()) return;
        const ep = x.nb > 1 ? 'Saison ' + x.s + ' · ' + x.nb + ' épisodes disponibles' : L.codeCourt(x.s, x.e) + (x.titre && !R.antiSpoiler ? ' · ' + x.titre : '') + ' est disponible';
        liste.push({ id: 1000 + i, title: x.nom, body: ep, schedule: { at: quand, allowWhileIdle: true }, extra: { id: x.id, type: 'tv' } });
      });
    }
    if (R.rappels) {
      const oubliee = Object.values(E.series).filter(se => se.statut === 'suivie').map(se => {
        const d = TMDB.serieEnCache(se.id); if (!d) return null;
        const reste = L.restants(d, E.vus[se.id], a); const der = L.dernierVu(E.vus[se.id]);
        return reste > 0 && der && Date.now() - der > 30 * 86400000 ? { se, d, reste, der } : null;
      }).filter(Boolean).sort((x, y) => x.der - y.der)[0];
      if (oubliee) {
        const quand = new Date(); quand.setDate(quand.getDate() + ((7 - quand.getDay()) % 7 || 7)); quand.setHours(h, m || 0, 0, 0);
        liste.push({ id: 2000, title: 'Ça fait un moment…', body: 'Il te reste ' + pluriel(oubliee.reste, 'épisode') + ' de ' + oubliee.d.nom + '.', schedule: { at: quand, allowWhileIdle: true }, extra: { id: oubliee.se.id, type: 'tv' } });
      }
    }
    if (liste.length) await LN.schedule({ notifications: liste.slice(0, 60) });
  } catch (e) { /* les notifications ne doivent jamais bloquer l'appli */ }
  finally { planifEnCours = false; }
}
async function alerteNouvelleSaison(d) {
  const LN = natif() && plugin('LocalNotifications');
  if (!E.reglages.nouvSaison || !d.prochain || d.prochain.e !== 1) return;
  const k = d.id + ':' + d.prochain.s;
  if (E.derniereAlerte[k]) return;
  E.derniereAlerte[k] = Date.now(); sauver();
  if (!LN) return;
  try { await LN.schedule({ notifications: [{ id: 3000 + (d.id % 900), title: 'Nouvelle saison annoncée', body: d.nom + ' · saison ' + d.prochain.s + (d.prochain.date ? ' le ' + L.dateCourte(d.prochain.date) : ''), extra: { id: d.id, type: 'tv' } }] }); } catch (e) { /* rien */ }
}

function listeARegarder() {
  const a = auj();
  return Object.values(E.series).filter(se => se.statut === 'suivie').map(se => {
    const d = TMDB.serieEnCache(se.id); if (!d) return null;
    const p = L.prochain(d, E.vus[se.id], a); if (!p) return null;
    return { se, d, p, reste: L.restants(d, E.vus[se.id], a), der: L.dernierVu(E.vus[se.id]) || se.ajout || 0 };
  }).filter(Boolean).sort((x, y) => y.der - x.der);
}
async function majWidget() {
  const W = natif() && plugin('ClapWidget'); if (!W) return;
  try {
    const anti = E.reglages.antiSpoiler;
    const liste = listeARegarder().filter(x => L.nbVus(x.d, E.vus[x.se.id]) > 0).slice(0, 40).map(x => ({ id: String(x.se.id), name: x.d.nom, key: L.cle(x.p.s, x.p.e), ep: L.code(x.p.s, x.p.e) + (x.p.titre && !anti ? ' · ' + x.p.titre : '') + (x.reste > 1 ? ' · ' + x.reste + ' restants' : '') }));
    const a = auj();
    const sorties = sortiesConnues(a).filter(x => !x.pause);
    const s = L.regrouper(sorties.filter(x => x.type === 'tv')).sort((x, y) => x.date < y.date ? -1 : 1)[0];
    const next = s ? 'Prochaine sortie : ' + (L.ecartJours(a, s.date) < 2 ? L.libelleJour(s.date, a).toLowerCase() : L.dateJour(s.date)) + ' · ' + s.nom + ' ' + L.codeCourt(s.s, s.e) : '';
    // Widget « À venir » : jours de la semaine puis « Plus tard »
    const r = L.aVenir(sorties, a, 7);
    const venir = [];
    let nbSemaine = 0;
    const ligne = x => x.type === 'movie' ? { type: 'ep', name: x.nom, ep: 'Film · sortie', cote: '' } :
      { type: 'ep', name: x.nom, ep: x.nb > 1 ? 'S' + L.pad(x.s) + ' · ' + x.nb + ' épisodes' : L.code(x.s, x.e) + (x.titre && !anti ? ' · ' + x.titre : '') + (x.e === 1 ? ' · nouvelle saison' : ''), cote: x.chaine || '' };
    r.jours.forEach(j => {
      venir.push({ type: 'jour', titre: j.titre, date: j.sousTitre, auj: j.titre === "Aujourd'hui" });
      L.regrouper(j.items).forEach(x => { venir.push(ligne(x)); nbSemaine++; });
    });
    if (r.plusTard.length) {
      venir.push({ type: 'jour', titre: 'Plus tard', date: '' });
      r.plusTard.slice(0, 25).forEach(x => venir.push(Object.assign(ligne(x), { cote: L.dateCourte(x.date) })));
    }
    const venirResume = nbSemaine ? pluriel(nbSemaine, 'sortie') + ' cette semaine' : r.plusTard.length ? 'Rien cette semaine' : 'Rien d’annoncé';
    await W.update({ list: liste, next, venir: venir.slice(0, 80), venirResume });
  } catch (e) { /* rien */ }
}
async function recupererWidget() {
  const W = natif() && plugin('ClapWidget'); if (!W) return false;
  try {
    const r = await W.consume();
    const faits = r.done || [];
    faits.forEach(f => {
      const id = Number(f.id); const d = TMDB.serieEnCache(id);
      if (!d) return;
      const p = L.prochain(d, E.vus[id], auj());
      const [s, e] = (f.key || '').split('-').map(Number);
      if (s && e) marquer(id, s, e, f.t); else if (p) marquer(id, p.s, p.e, f.t);
    });
    if (faits.length) { sauver(); return true; }
  } catch (e) { /* rien */ }
  return false;
}

/* ---------- Sauvegardes ---------- */
function texteSauvegarde() { return JSON.stringify(L.emballer(E)); }
async function ecrireFichier(nom, contenu, dossier, base64) {
  const F = plugin('Filesystem');
  const opts = { path: nom, data: contenu, directory: dossier || 'CACHE', recursive: true };
  if (!base64) opts.encoding = 'utf8';
  const r = await F.writeFile(opts);
  return r.uri;
}
async function partagerFichier(nom, contenu, titre, base64) {
  if (natif()) {
    const uri = await ecrireFichier(nom, contenu, 'CACHE', base64);
    await plugin('Share').share({ title: titre, files: [uri], dialogTitle: titre });
    return;
  }
  const a = document.createElement('a');
  a.href = base64 ? 'data:image/png;base64,' + contenu : URL.createObjectURL(new Blob([contenu], { type: 'application/json' }));
  a.download = nom; document.body.appendChild(a); a.click(); a.remove();
}
async function sauvegardeAuto(forcer) {
  if (!E.reglages.sauvegardeAuto && !forcer) return false;
  if (!forcer && Date.now() - (E.derniereSauvegarde || 0) < 20 * 3600000) return false;
  if (!Object.keys(E.series).length && !Object.keys(E.films).length) return false;
  if (!natif()) return false;
  try {
    await ecrireFichier('Clap/clap-sauvegarde.json', texteSauvegarde(), 'DOCUMENTS');
    E.derniereSauvegarde = Date.now();
    try { localStorage.setItem(CLE, JSON.stringify(E)); } catch (e) { /* rien */ }
    return true;
  } catch (e) { return false; }
}
function choisirFichier(accept, multiple) {
  return new Promise(ok => {
    const i = document.createElement('input');
    i.type = 'file'; i.accept = accept; i.multiple = !!multiple; i.style.display = 'none';
    i.onchange = () => { ok(Array.from(i.files || [])); i.remove(); };
    document.body.appendChild(i); i.click();
  });
}

/* ---------- Thème ---------- */
function themeSombre() { const t = E.reglages.theme || 'auto'; return t === 'sombre' || (t === 'auto' && !(window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches)); }
function appliquerTheme() {
  const s = themeSombre();
  document.documentElement.classList.toggle('clair', !s);
  const m = $('meta[name=theme-color]'); if (m) m.content = s ? '#141518' : '#F3F4F6';
  try { localStorage.setItem('clap-theme', s ? 'sombre' : 'clair'); } catch (e) { /* rien */ }
  const B = natif() && plugin('SystemBars');
  if (B && B.setStyle) B.setStyle({ style: s ? 'DARK' : 'LIGHT' }).catch(() => {});
}
if (window.matchMedia) matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => appliquerTheme());
