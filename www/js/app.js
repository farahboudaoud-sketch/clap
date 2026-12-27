/* Navigation, gestes et démarrage de Clap. */
'use strict';

const app = () => $('#app');

function pageCourante() { return U.pile[U.pile.length - 1] || null; }
/* Position de défilement de l'écran qu'on quitte (vertical + rangées horizontales), pour y revenir au retour */
function memoriserPosition() {
  return { y: window.scrollY, h: $$('.rangee, .pastilles').map(r => r.scrollLeft) };
}
function restaurerPosition(pos) {
  if (!pos) return;
  const appliquer = () => {
    $$('.rangee, .pastilles').forEach((r, i) => { if (pos.h[i]) r.scrollLeft = pos.h[i]; });
    window.scrollTo(0, pos.y);
  };
  appliquer();
  requestAnimationFrame(appliquer);
  setTimeout(appliquer, 120);
}
function ouvrir(p) { p.depuis = memoriserPosition(); U.pile.push(p); fermerFeuille(); rendre(); window.scrollTo(0, 0); }
function retour() {
  if ($('#feuille')) { fermerFeuille(); return true; }
  if (U.pile.length) { const p = U.pile.pop(); rendre(); restaurerPosition(p.depuis); return true; }
  if (U.onglet !== 'series') { U.onglet = 'series'; rendre(); return true; }
  return false;
}
/* Rafraîchissement en arrière-plan : jamais pendant une saisie (sinon le champ est recréé et le clavier se ferme),
   ni sur Explorer qui met à jour ses rangées tout seul ; on le fait dès que la saisie est finie. */
let rendreEnAttente = false;
function enSaisie() { const a = document.activeElement; return !!(a && app().contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)); }
function rendreFond() {
  if (enSaisie() || $('#feuille')) { rendreEnAttente = true; return; }
  if (!pageCourante() && U.onglet === 'explorer') return;
  rendreEnAttente = false;
  rendre(true);
}
document.addEventListener('focusout', () => setTimeout(() => { if (rendreEnAttente && !enSaisie()) rendreFond(); }, 300));
function rendreSiPage(type, id) { const p = pageCourante(); if (p && p.page === type && p.id === id) { if (enSaisie()) rendreEnAttente = true; else rendre(true); } }

const positions = {};
function rendre(garderDefilement) {
  const p = pageCourante();
  const cleVue = p ? p.page + ':' + (p.id || '') : U.onglet + ':' + U.sous;
  const y = window.scrollY;
  let h;
  if (p) {
    if (p.page === 'serie') h = pageSerie(p.id);
    else if (p.page === 'film') h = pageFilm(p.id);
    else if (p.page === 'stats') h = pageStats();
    else if (p.page === 'reglages') h = pageReglages();
    else if (p.page === 'import') h = pageImport();
    else if (p.page === 'listes') h = pageListes();
    else if (p.page === 'liste') h = pageListe(p.id);
    h = '<main class="page-pleine">' + h + '</main>';
  } else {
    h = U.onglet === 'films' ? ecranFilms() : U.onglet === 'explorer' ? ecranExplorer() : U.onglet === 'profil' ? ecranProfil() : ecranSeries();
    h = '<main>' + h + '</main>' + barreNav();
  }
  app().innerHTML = h;
  const racine = app();
  if (p && p.page === 'serie') lierFicheSerie(racine, p.id);
  if (p && p.page === 'film') lierFicheFilm(racine, p.id);
  if (p && p.page === 'stats') lierStats(racine);
  if (p && p.page === 'reglages') lierReglages(racine);
  if (p && p.page === 'import') lierImport(racine);
  if (p && p.page === 'liste') lierListe(racine, p.id);
  if (!p && U.onglet === 'explorer') {
    const q = $('#q'); q.oninput = () => lancerRecherche(q.value);
    q.onkeydown = e => { if (e.key === 'Enter') q.blur(); };
    if (U.focusRecherche) { q.focus(); U.focusRecherche = false; }
    if (!U.rangees && !U.chargementExplorer) chargerExplorer(); else lierExplorer();
  }
  if (garderDefilement || positions.derniere === cleVue) window.scrollTo(0, y);
  positions.derniere = cleVue;
}

/* ---------- Clics (délégation) ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('button, a, [data-serie], [data-film]');
  if (!b || !app().contains(b)) return;
  const d = b.dataset;
  if (d.onglet) { U.onglet = d.onglet; U.pile = []; rendre(); window.scrollTo(0, 0); return; }
  if (d.aller) { U.onglet = d.aller; U.pile = []; if (d.aller === 'explorer') U.focusRecherche = true; rendre(); window.scrollTo(0, 0); return; }
  if (d.sous) { U.sous = d.sous; rendre(); window.scrollTo(0, 0); return; }
  if (d.retour !== undefined) { retour(); return; }
  if (d.page) { const [page, id] = d.page.split(':'); if (page === 'import' && IMP.etape === 'fini') IMP.etape = 'choix'; ouvrir({ page, id }); return; }
  if (d.serie && !b.closest('.glisse.bouge')) { ouvrir({ page: 'serie', id: Number(d.serie) }); return; }
  if (d.film) { ouvrir({ page: 'film', id: Number(d.film) }); return; }
  if (d.vu) { cocherSuivant(Number(d.vu), b.closest('.glisse')); return; }
  if (d.ajouter) { const [t, id] = d.ajouter.split(':'); ajouterDepuisResultat(t, Number(id)); return; }
  if (d.tout) { U.tout[d.tout] = true; rendre(true); return; }
  if (d.filtreProfil) { U.filtreProfil = d.filtreProfil; rendre(); return; }
  if (d.filtreFilms) { U.filtreFilms = d.filtreFilms; rendre(); return; }
});

/* Coche l'épisode suivant d'une série depuis « À regarder », avec une petite animation */
function cocherSuivant(id, carte) {
  const d = TMDB.serieEnCache(id); if (!d) return;
  const p = L.prochain(d, E.vus[id], auj()); if (!p) return;
  marquer(id, p.s, p.e); sauver();
  const annuler = { texte: 'Annuler', f: () => { demarquer(id, p.s, p.e); sauver(); rendre(); } };
  if (carte) { carte.classList.add('coche-ok'); setTimeout(() => rendre(true), 380); } else rendre(true);
  toast(d.nom + ' ' + L.codeCourt(p.s, p.e) + ' vu', annuler);
}
function abandonner(id, carte) {
  const se = E.series[id]; if (!se) return;
  const avant = se.statut; se.statut = 'abandon'; sauver();
  if (carte) { carte.classList.add('sortie-droite'); setTimeout(() => rendre(true), 300); } else rendre(true);
  toast(se.nom + ' abandonnée', { texte: 'Annuler', f: () => { se.statut = avant; sauver(); rendre(true); } });
}

/* ---------- Glisser une carte : à gauche = vu, à droite = abandon ---------- */
(function () {
  let g = null;
  document.addEventListener('pointerdown', e => {
    const c = e.target.closest('.glisse'); if (!c || e.button > 0) return;
    g = { c, carte: $('.carte', c), x: e.clientX, y: e.clientY, dx: 0, actif: false, id: e.pointerId };
  });
  document.addEventListener('pointermove', e => {
    if (!g || e.pointerId !== g.id) return;
    const dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (!g.actif) {
      if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { g = null; return; }
      if (Math.abs(dx) < 12) return;
      g.actif = true; g.c.classList.add('bouge');
      try { g.c.setPointerCapture(e.pointerId); } catch (er) { /* rien */ }
    }
    g.dx = dx;
    g.carte.style.transform = 'translateX(' + dx + 'px)';
    g.c.classList.toggle('vers-gauche', dx < 0);
    g.c.classList.toggle('vers-droite', dx > 0);
    g.c.classList.toggle('pret', Math.abs(dx) > g.c.offsetWidth * 0.33);
  }, { passive: true });
  const fin = e => {
    if (!g || (e && e.pointerId !== g.id)) return;
    const { c, carte, dx, actif } = g; g = null;
    if (!actif) return;
    const seuil = c.offsetWidth * 0.33;
    const id = Number(c.dataset.id);
    carte.style.transition = 'transform .22s ease';
    if (dx < -seuil) { carte.style.transform = 'translateX(-100%)'; if (navigator.vibrate) navigator.vibrate(12); setTimeout(() => cocherSuivant(id, null), 200); }
    else if (dx > seuil) { carte.style.transform = 'translateX(100%)'; if (navigator.vibrate) navigator.vibrate(12); setTimeout(() => abandonner(id, null), 200); }
    else { carte.style.transform = ''; setTimeout(() => { carte.style.transition = ''; c.classList.remove('bouge', 'vers-gauche', 'vers-droite', 'pret'); }, 230); }
  };
  document.addEventListener('pointerup', fin);
  document.addEventListener('pointercancel', fin);
})();

/* Appui long (500 ms) sur un bouton, sinon simple clic */
function appuiLong(el, long, court) {
  let t = null, declenche = false;
  el.addEventListener('pointerdown', () => { declenche = false; t = setTimeout(() => { declenche = true; if (navigator.vibrate) navigator.vibrate(20); long(); }, 500); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => el.addEventListener(ev, () => clearTimeout(t)));
  el.addEventListener('click', e => { e.stopPropagation(); if (declenche) return; court(); });
  el.addEventListener('contextmenu', e => e.preventDefault());
}

/* ---------- Mise à jour des séries depuis TMDB ---------- */
let rafraichissement = null;
async function chargerCaches() {
  await Promise.all(Object.keys(E.series).map(id => TMDB.lireSerieCache(id)));
  await Promise.all(Object.keys(E.films).map(id => TMDB.lireCache('mv:' + id)));
}
function rafraichirTout(force) {
  if (rafraichissement) return rafraichissement;
  rafraichissement = (async () => {
    if (!TMDB.aUneCle()) return;
    const ids = Object.keys(E.series).map(Number);
    let i = 0; let change = false; let dernierRendu = Date.now();
    const travail = async () => {
      while (i < ids.length) {
        const id = ids[i++]; const se = E.series[id]; if (!se) continue;
        const avant = TMDB.serieEnCache(id);
        const actif = se.statut !== 'abandon' && (!avant || avant.statut !== 'Ended' || avant.prochain);
        try {
          const d = await TMDB.serie(id, { force, age: actif ? 12 * 3600000 : 7 * 24 * 3600000 });
          if (d !== avant) {
            change = true;
            if (avant && d.prochain && d.prochain.e === 1 && (!avant.prochain || avant.prochain.s !== d.prochain.s) && se.statut !== 'abandon') alerteNouvelleSaison(d);
            if (d.poster !== se.poster || d.nom !== se.nom) { se.poster = d.poster; se.nom = d.nom; se.genres = d.genres; }
          }
        } catch (e) { /* hors ligne : on garde le cache */ }
        if (change && Date.now() - dernierRendu > 1500 && !pageCourante()) { dernierRendu = Date.now(); rendreFond(); }
      }
    };
    await Promise.all([travail(), travail(), travail(), travail()]);
    if (change) { sauver(); if (!(pageCourante() && pageCourante().page === 'import')) rendreFond(); }
  })().finally(() => { rafraichissement = null; });
  return rafraichissement;
}

/* ---------- Démarrage ---------- */
async function reprise() {
  const W = natif() && plugin('ClapWidget');
  if (W && W.tab) { try { const t = await W.tab(); if (t.tab === 'venir') { U.pile = []; fermerFeuille(); U.onglet = 'series'; U.sous = 'venir'; rendre(); } } catch (e) { /* rien */ } }
  const w = await recupererWidget();
  if (w && !pageCourante()) rendreFond();
  rafraichirTout(false).then(() => { majWidget(); planifierNotifications(); sauvegardeAuto(false); });
}
async function demarrer() {
  appliquerTheme();
  await chargerCaches();
  rendre();
  const intro = $('#intro'); if (intro) { intro.classList.add('fini'); setTimeout(() => intro.remove(), 500); }
  reprise();
  if (natif()) {
    const A = plugin('App');
    if (A) {
      A.addListener('backButton', () => { if (!retour()) A.exitApp(); });
      A.addListener('resume', reprise);
      A.getInfo && A.getInfo().then(i => { window.CLAP_VERSION = i.version; }).catch(() => {});
    }
    const LN = plugin('LocalNotifications');
    if (LN) LN.addListener('localNotificationActionPerformed', a => { const x = (a.notification || {}).extra || {}; if (x.id) { U.pile = []; ouvrir({ page: 'serie', id: Number(x.id) }); } });
    if (!E.bienvenue && Object.keys(E.series).length === 0) { E.bienvenue = true; sauver(); demanderNotifications(); }
  }
}
document.addEventListener('DOMContentLoaded', demarrer);
