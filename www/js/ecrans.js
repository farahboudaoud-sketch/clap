/* Écrans principaux de Clap : Séries (À regarder, À venir), Films, Explorer, Profil. */
'use strict';

const U = { tout: {}, onglet: 'series', sous: 'regarder', pile: [], recherche: '', resultats: null, filtreProfil: 'en_cours', filtreFilms: 'a_voir', saison: {}, annee: new Date().getFullYear(), chargement: 0 };

function entete(titre, droite) {
  return '<header class="entete"><h1>' + esc(titre) + '</h1><div class="entete-droite"><span class="marque">Clap</span>' + (droite || '') + '</div></header>';
}
const boutonRecherche = '<button type="button" class="icone-btn" data-aller="explorer" aria-label="Rechercher">' + I('cherche') + '</button>';

function barreNav() {
  const it = [['series', 'tv', 'Séries'], ['films', 'film', 'Films'], ['explorer', 'explorer', 'Explorer'], ['profil', 'profil', 'Profil']];
  return '<nav class="nav" aria-label="Navigation principale">' + it.map(([k, ic, t]) => '<button type="button" data-onglet="' + k + '"' + (U.onglet === k ? ' aria-current="page" class="actif"' : '') + '>' + I(ic) + '<span>' + t + '</span></button>').join('') + '</nav>';
}
function onglets(liste, actif, attr) {
  return '<div class="onglets" role="tablist">' + liste.map(([k, t]) => '<button type="button" role="tab" aria-selected="' + (k === actif) + '" ' + attr + '="' + k + '">' + t + '</button>').join('') + '</div>';
}
function pastilles(liste, actif, attr) {
  return '<div class="pastilles">' + liste.map(([k, t]) => '<button type="button" class="pastille' + (k === actif ? ' on' : '') + '" aria-pressed="' + (k === actif) + '" ' + attr + '="' + k + '">' + t + '</button>').join('') + '</div>';
}
function bandeauCle() {
  return TMDB.aUneCle() ? '' : '<div class="bandeau">La clé TMDB manque : les séries et les films ne peuvent pas se charger. <button type="button" class="lien" data-page="reglages">Ajouter une clé</button></div>';
}
const ligneEp = (p, anti) => L.code(p.s, p.e) + (p.titre && !anti ? ' · ' + esc(p.titre) : '');

/* ---------- Séries ---------- */
function ecranSeries() {
  let h = entete('Séries', boutonRecherche) + onglets([['regarder', 'À regarder'], ['venir', 'À venir']], U.sous, 'data-sous') + bandeauCle();
  h += U.sous === 'regarder' ? contenuARegarder() : contenuAVenir();
  return h;
}

function carteSerie(x, sousTexte) {
  const anti = E.reglages.antiSpoiler;
  const vignette = x.p.image || x.d.fond;
  return '<div class="glisse" data-id="' + x.se.id + '">' +
    '<div class="glisse-fond vu" aria-hidden="true">' + I('vu') + '<span>Vu</span></div>' +
    '<div class="glisse-fond abandon" aria-hidden="true">' + I('abandon') + '<span>Abandonner</span></div>' +
    '<div class="carte">' +
    '<button type="button" class="carte-ouvrir" data-serie="' + x.se.id + '" aria-label="' + esc(x.d.nom) + '">' + image(vignette, 'w300', 'vignette') + '</button>' +
    '<div class="carte-texte" data-serie="' + x.se.id + '"><p class="titre">' + esc(x.d.nom) + '</p><p class="sous">' + ligneEp(x.p, anti) + '</p>' + sousTexte + '</div>' +
    '<button type="button" class="coche" data-vu="' + x.se.id + '" aria-label="Marquer ' + esc(x.d.nom) + ' ' + L.codeCourt(x.p.s, x.p.e) + ' comme vu">' + I('vu') + '</button>' +
    '</div></div>';
}

function contenuARegarder() {
  const ids = Object.keys(E.series);
  if (!ids.length) return accueilVide();
  const liste = listeARegarder();
  const enCours = liste.filter(x => L.nbVus(x.d, E.vus[x.se.id]) > 0 && Date.now() - x.der < 60 * 86400000);
  const oubliees = liste.filter(x => L.nbVus(x.d, E.vus[x.se.id]) > 0 && Date.now() - x.der >= 60 * 86400000);
  const pasCommencees = liste.filter(x => L.nbVus(x.d, E.vus[x.se.id]) === 0);
  const manquantes = ids.filter(id => !TMDB.serieEnCache(id)).length;
  let h = '<div class="contenu">';
  if (enCours.length) h += '<p class="section">En cours · ' + pluriel(enCours.length, 'série') + '</p><div class="cartes">' + enCours.map(x => carteSerie(x, '<p class="reste">' + pluriel(x.reste, 'épisode restant', 'épisodes restants') + '</p>')).join('') + '</div>';
  const limiter = (liste, cle) => U.tout[cle] ? liste : liste.slice(0, 8);
  const plus = (liste, cle) => liste.length > 8 && !U.tout[cle] ? '<button type="button" class="btn large" data-tout="' + cle + '">Afficher les ' + (liste.length - 8) + ' autres</button>' : '';
  if (oubliees.length) h += '<p class="section">Pas vu depuis longtemps · ' + oubliees.length + '</p><div class="cartes">' + limiter(oubliees, 'oubliees').map(x => carteSerie(x, '<p class="sous">Vu ' + L.ilYa(x.der) + '</p>')).join('') + '</div>' + plus(oubliees, 'oubliees');
  if (pasCommencees.length) h += '<p class="section">Pas encore commencées · ' + pasCommencees.length + '</p><div class="cartes">' + limiter(pasCommencees, 'pas').map(x => carteSerie(x, '<p class="reste">' + pluriel(x.reste, 'épisode') + '</p>')).join('') + '</div>' + plus(pasCommencees, 'pas');
  if (!liste.length && !manquantes) h += '<div class="vide-msg"><p class="grand">Tu es à jour</p><p>Aucun épisode en attente. Les prochaines sorties sont dans « À venir ».</p><button type="button" class="btn" data-sous="venir">Voir ce qui arrive</button></div>';
  if (manquantes) h += '<p class="discret centre">' + (TMDB.aUneCle() ? 'Chargement de ' + pluriel(manquantes, 'série') + '…' : pluriel(manquantes, 'série') + ' en attente de la clé TMDB') + '</p>';
  if (liste.length) h += '<p class="astuce">Glisse une carte vers la gauche pour marquer l’épisode vu, vers la droite pour abandonner la série.</p>';
  return h + '</div>';
}

function accueilVide() {
  return '<div class="contenu accueil"><img src="img/logo.png" alt="" class="accueil-logo"><h2>Bienvenue sur Clap</h2><p>Suis tes séries et tes films, coche les épisodes vus et ne rate plus aucune sortie.</p>' +
    '<button type="button" class="btn plein large" data-page="import">Importer mes données TV Time</button>' +
    '<button type="button" class="btn large" data-aller="explorer">Chercher une série ou un film</button></div>';
}

function contenuAVenir() {
  const a = auj();
  const anti = E.reglages.antiSpoiler;
  const sorties = sortiesConnues(a);
  if (!Object.keys(E.series).length && !Object.keys(E.films).length) return accueilVide();
  const r = L.aVenir(sorties, a, 7);
  let h = '<div class="contenu">';
  if (!r.jours.length && !r.plusTard.length) return h + '<div class="vide-msg"><p class="grand">Rien d’annoncé</p><p>Aucune sortie connue pour tes séries et films à voir.</p></div></div>';
  r.jours.forEach(j => {
    h += '<div class="jour"><h2' + (j.titre === "Aujourd'hui" ? ' class="auj"' : '') + '>' + esc(j.titre) + '</h2><span>' + esc(j.sousTitre) + '</span></div>';
    L.regrouper(j.items).forEach(x => { h += ligneSortie(x, anti); });
  });
  if (r.plusTard.length) {
    h += '<h2 class="plus-tard">Plus tard</h2><div class="liste-plus-tard">';
    r.plusTard.forEach(x => {
      const lien = x.type === 'tv' ? 'data-serie="' + x.id + '"' : 'data-film="' + x.id + '"';
      h += '<button type="button" class="ligne-tard" ' + lien + '><span class="date">' + esc(L.dateCourte(x.date)) + '</span><span class="nom">' + esc(x.nom) + (x.type === 'tv' && x.e === 1 ? ' <span class="discret">· nouvelle saison</span>' : '') + '</span><span class="code">' + (x.type === 'tv' ? L.codeCourt(x.s, x.e) : 'Film') + '</span></button>';
    });
    h += '</div>';
  }
  return h + '</div>';
}
function ligneSortie(x, anti) {
  if (x.type === 'movie') {
    return '<button type="button" class="carte sortie" data-film="' + x.id + '">' + image(x.image, 'w154', 'mini-affiche') + '<div class="carte-texte"><p class="titre">' + esc(x.nom) + '</p><p class="sous">Film · sortie</p></div></button>';
  }
  const badge = x.e === 1 ? ' <span class="badge">' + (x.s === 1 ? 'NOUVELLE SÉRIE' : 'NOUVELLE SAISON') + '</span>' : '';
  const sous = x.nb > 1 ? 'S' + L.pad(x.s) + ' · ' + x.nb + ' épisodes d’un coup' : ligneEp(x, anti);
  return '<button type="button" class="carte sortie" data-serie="' + x.id + '">' + image(x.image, 'w185', 'mini-vignette') + '<div class="carte-texte"><p class="titre">' + esc(x.nom) + badge + '</p><p class="sous">' + sous + '</p></div><span class="chaine">' + esc(x.chaine || '') + '</span></button>';
}

/* ---------- Films ---------- */
function ecranFilms() {
  const tous = Object.values(E.films);
  const liste = tous.filter(f => f.statut === U.filtreFilms).sort((a, b) => U.filtreFilms === 'vu' ? (b.vuLe || 0) - (a.vuLe || 0) : (b.ajout || 0) - (a.ajout || 0));
  let h = entete('Films', boutonRecherche) + onglets([['a_voir', 'À voir · ' + tous.filter(f => f.statut === 'a_voir').length], ['vu', 'Vus · ' + tous.filter(f => f.statut === 'vu').length]], U.filtreFilms, 'data-filtre-films') + bandeauCle() + '<div class="contenu">';
  if (!liste.length) h += '<div class="vide-msg"><p class="grand">' + (U.filtreFilms === 'vu' ? 'Aucun film vu' : 'Aucun film à voir') + '</p><p>Ajoute des films depuis Explorer.</p><button type="button" class="btn" data-aller="explorer">Chercher un film</button></div>';
  else h += '<div class="grille">' + liste.map(f => '<button type="button" class="affiche-btn" data-film="' + f.id + '">' + image(f.poster, 'w342', 'affiche', f.titre) + '<span class="affiche-nom">' + esc(f.titre) + '</span><span class="affiche-sous">' + (f.statut === 'vu' && f.vuLe ? 'Vu ' + L.ilYa(f.vuLe) : esc(f.annee || '')) + (f.note ? ' · ' + f.note + '/5' : '') + '</span></button>').join('') + '</div>';
  return h + '</div>';
}

/* ---------- Explorer ---------- */
function ecranExplorer() {
  let h = entete('Explorer', '') + bandeauCle() + '<div class="recherche"><label for="q" class="cache">Rechercher une série ou un film</label>' + I('cherche', 20) + '<input id="q" type="search" placeholder="Une série, un film…" value="' + esc(U.recherche) + '" autocomplete="off" enterkeyhint="search"></div><div class="contenu" id="explorer-corps">';
  h += corpsExplorer();
  return h + '</div>';
}
function corpsExplorer() {
  if (U.recherche.trim()) {
    if (!U.resultats) return '<p class="discret centre">Recherche…</p>';
    if (!U.resultats.length) return '<p class="discret centre">Aucun résultat pour « ' + esc(U.recherche) + ' »</p>';
    return U.resultats.map(ligneResultat).join('');
  }
  let h = '';
  (U.rangees || []).forEach(r => { if (r && r.liste.length) h += '<h2 class="titre-rangee">' + esc(r.titre) + '</h2>' + rangee(r.liste); });
  if (!h) h = '<p class="discret centre">' + (TMDB.aUneCle() ? 'Chargement des idées…' : 'Ajoute une clé TMDB pour explorer') + '</p>';
  else if (!U.chargementExplorer) h += '<button type="button" class="btn large" id="autres-idees">Autres idées</button>';
  return h + '<p class="credit">Données fournies par TMDB. Ce produit utilise l’API TMDB sans être approuvé ni certifié par TMDB.</p>';
}
function etatAjout(r) {
  if (r.type === 'tv') return E.series[r.id] ? 'suivi' : '';
  const f = E.films[r.id]; return f ? f.statut : '';
}
function ligneResultat(r) {
  const st = etatAjout(r);
  const btn = st === 'suivi' ? '<span class="pill on">' + I('vu', 14) + 'Suivie</span>' : st === 'vu' ? '<span class="pill on">' + I('vu', 14) + 'Vu</span>' : st === 'a_voir' ? '<span class="pill on">À voir</span>' :
    '<button type="button" class="pill" data-ajouter="' + r.type + ':' + r.id + '">Ajouter</button>';
  return '<div class="carte resultat"><button type="button" class="res-ouvrir" ' + (r.type === 'tv' ? 'data-serie' : 'data-film') + '="' + r.id + '">' + image(r.poster, 'w154', 'mini-affiche') + '<div class="carte-texte"><p class="titre">' + esc(r.nom) + '</p><p class="sous">' + (r.type === 'tv' ? 'Série' : 'Film') + (r.annee ? ' · ' + r.annee : '') + '</p></div></button>' + btn + '</div>';
}
function rangee(liste) {
  return '<div class="rangee">' + liste.map(r => '<button type="button" class="tuile" ' + (r.type === 'tv' ? 'data-serie' : 'data-film') + '="' + r.id + '">' + image(r.poster, 'w342', 'affiche', r.nom) + '<span class="affiche-nom">' + esc(r.nom) + '</span></button>').join('') + '</div>';
}
/* Rangées de l'onglet Explorer : tendances, recommandations personnelles, genres préférés, pépites, nouveautés.
   Le tirage change à chaque chargement pour varier les idées. */
const hasard = l => l.map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
async function chargerExplorer() {
  if (!TMDB.aUneCle()) return;
  U.chargementExplorer = true;
  const taches = [];
  const ajouter = (titre, f) => taches.push({ titre, f });
  const page = () => String(1 + Math.floor(Math.random() * 3));

  ajouter('Séries tendance cette semaine', () => TMDB.liste('/trending/tv/week', {}, 'tv'));
  ajouter('Films tendance cette semaine', () => TMDB.liste('/trending/movie/week', {}, 'movie'));
  // Recommandations à partir de séries regardées récemment (tirées au hasard parmi les 10 dernières)
  const recentes = Object.values(E.series).filter(s => s.statut !== 'abandon').map(s => ({ s, t: L.dernierVu(E.vus[s.id]) || s.ajout || 0 })).sort((a, b) => b.t - a.t).slice(0, 10);
  hasard(recentes).slice(0, 3).forEach(({ s }) => ajouter('Parce que tu regardes ' + s.nom, async () => (await TMDB.extras('tv', s.id)).recos));
  // … et de titres bien notés
  const aimes = Object.values(E.series).filter(s => s.note >= 4).map(s => ({ type: 'tv', id: s.id, nom: s.nom })).concat(Object.values(E.films).filter(f => f.note >= 4).map(f => ({ type: 'movie', id: f.id, nom: f.titre })));
  hasard(aimes).slice(0, 2).forEach(x => ajouter('Parce que tu as aimé ' + x.nom, async () => (await TMDB.extras(x.type, x.id)).recos));
  // Genres préférés : pépites bien notées
  const st = L.stats(E.journal, 0, infosStats());
  const genresPref = st.genres.slice(0, 3).map(g => g.nom);
  hasard(genresPref).slice(0, 2).forEach((g, i) => ajouter((i ? 'Films' : 'Séries') + ' · ' + g, async () => {
    const type = i ? 'movie' : 'tv';
    const map = await TMDB.genres(type);
    const id = map[g] || map[Object.keys(map).find(n => n.split(' & ')[0] === g.split(' & ')[0])];
    if (!id) return [];
    return TMDB.liste('/discover/' + type, { with_genres: String(id), sort_by: 'vote_average.desc', 'vote_count.gte': '300', page: page() }, type, 48);
  }));
  ajouter('Séries les mieux notées', () => TMDB.liste('/tv/top_rated', { page: page() }, 'tv', 48));
  ajouter('Pépites méconnues', () => TMDB.liste('/discover/tv', { sort_by: 'vote_average.desc', 'vote_count.gte': '80', 'vote_count.lte': '1500', 'vote_average.gte': '7.8', without_genres: '10764,10767,10763', page: page() }, 'tv', 48));
  ajouter('Nouveautés en cours de diffusion', () => TMDB.liste('/tv/on_the_air', { page: '1' }, 'tv'));
  ajouter('Bientôt au cinéma', () => TMDB.liste('/movie/upcoming', { region: 'FR' }, 'movie'));
  ajouter('Films populaires en France', () => TMDB.liste('/movie/popular', { region: 'FR', page: page() }, 'movie'));
  ajouter('Films cultes', () => TMDB.liste('/movie/top_rated', { page: page() }, 'movie', 48));

  U.rangees = new Array(taches.length).fill(null);
  let minuteur = null;
  const afficher = () => { clearTimeout(minuteur); minuteur = setTimeout(() => { if (U.onglet === 'explorer' && !U.pile.length && !U.recherche.trim()) { const c = $('#explorer-corps'); if (c) { c.innerHTML = corpsExplorer(); lierExplorer(); } } }, 120); };
  await Promise.all(taches.map(async (t, i) => {
    try { U.rangees[i] = { titre: t.titre, liste: await t.f() }; } catch (e) { U.rangees[i] = null; }
    // Pas de doublons d'une rangée à l'autre, ni de titres déjà suivis
    const vu = {};
    Object.keys(E.series).forEach(id => { vu['tv' + id] = 1; });
    Object.keys(E.films).forEach(id => { vu['movie' + id] = 1; });
    U.rangees.forEach(r => { if (!r) return; r.liste = r.liste.filter(x => { const k = x.type + x.id; if (vu[k]) return false; vu[k] = 1; return true; }); });
    afficher();
  }));
  U.rangees = U.rangees.map(r => r && r.liste.length >= 3 ? r : null);
  U.chargementExplorer = false;
  afficher();
}
function lierExplorer() {
  const b = $('#autres-idees'); if (b) b.onclick = () => { U.rangees = null; const c = $('#explorer-corps'); if (c) c.innerHTML = corpsExplorer(); chargerExplorer(); window.scrollTo(0, 0); };
}
let minuteurRecherche = null; let numRecherche = 0;
function lancerRecherche(q) {
  U.recherche = q; U.resultats = null;
  clearTimeout(minuteurRecherche);
  const c = $('#explorer-corps'); if (c) c.innerHTML = corpsExplorer();
  if (!q.trim()) return;
  const n = ++numRecherche;
  minuteurRecherche = setTimeout(async () => {
    try { const r = await TMDB.chercher(q.trim()); if (n !== numRecherche) return; U.resultats = r; }
    catch (e) { if (n !== numRecherche) return; U.resultats = []; toast(messageErreur(e)); }
    const c2 = $('#explorer-corps'); if (c2) c2.innerHTML = corpsExplorer();
  }, 350);
}
function messageErreur(e) {
  const m = (e && e.message) || '';
  if (m === 'CLE') return 'Ajoute une clé TMDB dans les réglages';
  if (m === 'CLE_INVALIDE') return 'La clé TMDB est refusée : vérifie-la dans les réglages';
  return 'Pas de connexion à TMDB pour le moment';
}
async function ajouterDepuisResultat(type, id) {
  try {
    if (type === 'tv') { const d = await TMDB.serie(id); suivre(d); toast(d.nom + ' ajoutée à tes séries', { texte: 'Ouvrir', f: () => ouvrir({ page: 'serie', id }) }); }
    else { const d = await TMDB.film(id); ajouterFilm(d); toast(d.titre + ' ajouté aux films à voir'); }
    rendre();
  } catch (e) { toast(messageErreur(e)); }
}

/* ---------- Profil ---------- */
/* Vignette « temps passé » pour les statistiques : séries ou films, en années, mois, jours et heures */
function vignetteTemps(titre, icone, minutes, compte) {
  const t = L.decomposer(minutes);
  const cases = [[t.ans, t.ans > 1 ? 'ans' : 'an'], [t.mois, 'mois'], [t.jours, t.jours > 1 ? 'jours' : 'jour'], [t.heures, t.heures > 1 ? 'heures' : 'heure']].slice(t.ans ? 0 : 1);
  return '<div class="panneau vignette-temps"><div class="vt-tete">' + I(icone, 20) + '<h2>' + esc(titre) + '</h2><span class="sous">' + esc(compte) + '</span></div>' +
    '<div class="temps-cases">' + cases.map(([n, u]) => '<span class="temps-case"><b>' + n + '</b><small>' + u + '</small></span>').join('') + '</div></div>';
}
function blocTemps(titre, minutes) {
  const t = L.decomposer(minutes);
  const cases = [[t.ans, t.ans > 1 ? 'ans' : 'an'], [t.mois, 'mois'], [t.jours, t.jours > 1 ? 'jours' : 'jour'], [t.heures, t.heures > 1 ? 'heures' : 'heure']];
  const debut = t.ans ? 0 : 1; // les années n'apparaissent qu'à partir d'un an
  return '<p class="temps-titre">' + titre + '</p><div class="temps-cases">' + cases.slice(debut).map(([n, u]) => '<span class="temps-case"><b>' + n + '</b><small>' + u + '</small></span>').join('') + '</div>';
}
function ecranProfil() {
  const a = auj();
  const st = L.stats(E.journal, new Date().getFullYear());
  const tot = L.stats(E.journal, 0);
  let h = entete('Profil', '<button type="button" class="icone-btn" data-page="reglages" aria-label="Réglages">' + I('reglages') + '</button>');
  h += '<div class="contenu"><div class="chiffres">' +
    '<button type="button" class="chiffre" data-page="stats"><b class="jaune">' + st.heures + ' h</b><span>regardées en ' + new Date().getFullYear() + '</span></button>' +
    '<button type="button" class="chiffre" data-page="stats"><b>' + tot.episodes + '</b><span>épisodes</span></button>' +
    '<button type="button" class="chiffre" data-page="stats"><b>' + tot.films + '</b><span>films</span></button></div>';
  h += '<button type="button" class="panneau temps" data-page="stats"><h2>Temps de visionnage</h2>' + blocTemps('Séries', tot.minSeries) + blocTemps('Films', tot.minFilms) + '</button>';
  const etats = {};
  Object.values(E.series).forEach(se => { const d = TMDB.serieEnCache(se.id); const et = L.etat(se, d, E.vus[se.id], a); (etats[et] = etats[et] || []).push({ se, d }); });
  const filtres = [['en_cours', 'En cours'], ['a_jour', 'À jour'], ['pas_commencee', 'Pas commencées'], ['terminee', 'Terminées'], ['pause', 'En pause'], ['abandon', 'Abandonnées']].filter(([k]) => (etats[k] || []).length || k === U.filtreProfil || k === 'en_cours');
  h += pastilles(filtres.map(([k, t]) => [k, t + ' · ' + (etats[k] || []).length]), U.filtreProfil, 'data-filtre-profil');
  const liste = (etats[U.filtreProfil] || []).sort((x, y) => (L.dernierVu(E.vus[y.se.id]) || y.se.ajout || 0) - (L.dernierVu(E.vus[x.se.id]) || x.se.ajout || 0));
  if (!liste.length) h += '<p class="discret centre">Aucune série ici pour l’instant.</p>';
  else h += '<div class="grille">' + liste.map(({ se, d }) => {
    const p = d ? L.progression(d, E.vus[se.id], a) : { vus: 0, total: 0, pct: 0 };
    return '<button type="button" class="affiche-btn" data-serie="' + se.id + '">' + image(se.poster, 'w342', 'affiche', se.nom) + '<span class="barre"><span style="width:' + p.pct + '%"></span></span><span class="affiche-nom">' + (se.fav ? '★ ' : '') + esc(se.nom) + '</span><span class="affiche-sous">' + p.vus + '/' + p.total + '</span></button>';
  }).join('') + '</div>';
  h += '<div class="liens-profil"><button type="button" class="ligne-lien" data-page="stats">' + I('stats') + '<span>Statistiques</span>' + I('fleche', 18) + '</button><button type="button" class="ligne-lien" data-page="listes">' + I('liste') + '<span>Mes listes</span>' + I('fleche', 18) + '</button><button type="button" class="ligne-lien" data-page="reglages">' + I('reglages') + '<span>Réglages</span>' + I('fleche', 18) + '</button></div>';
  return h + '</div>';
}
