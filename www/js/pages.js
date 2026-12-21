/* Pages secondaires de Clap : statistiques et bilan, réglages, import TV Time, sauvegardes. */
'use strict';

function entetePage(titre, droite) { return '<header class="entete page"><button type="button" class="icone-btn" data-retour aria-label="Retour">' + I('retour') + '</button><h1>' + esc(titre) + '</h1>' + (droite || '') + '</header>'; }
function infosStats() {
  const infos = {};
  Object.values(E.series).forEach(s => { infos['t' + s.id] = { genres: s.genres || [] }; });
  Object.values(E.films).forEach(f => { infos['m' + f.id] = { genres: f.genres || [] }; });
  return infos;
}

/* ---------- Statistiques ---------- */
function pageStats() {
  const annees = Array.from(new Set(E.journal.map(j => new Date(j.t).getFullYear()).concat([new Date().getFullYear()]))).sort((a, b) => b - a);
  const st = L.stats(E.journal, U.annee, infosStats());
  let h = entetePage('Statistiques', '<button type="button" class="icone-btn" id="bilan" aria-label="Partager mon bilan">' + I('partage') + '</button>') + '<div class="contenu">';
  h += pastilles(annees.slice(0, 4).map(a => [String(a), String(a)]).concat([['0', 'Depuis le début']]), String(U.annee), 'data-annee');
  h += vignetteTemps('Temps passé devant des séries', 'tv', st.minSeries, pluriel(st.episodes, 'épisode')) + vignetteTemps('Temps passé devant des films', 'film', st.minFilms, pluriel(st.films, 'film'));
  const max = Math.max(1, ...st.mois);
  h += '<div class="panneau"><p class="sous">Temps total devant l’écran</p><p class="gros-chiffre">' + st.heures + ' h</p><p class="sous">soit ' + L.dureeLisible(st.minutes) + ' · ' + pluriel(st.episodes, 'épisode') + ' · ' + pluriel(st.films, 'film') + '</p>';
  if (U.annee) h += '<div class="barres" role="img" aria-label="Heures regardées par mois">' + st.mois.map((v, i) => '<div class="col"><div class="b' + (v === max && v > 0 ? ' max' : '') + '" style="height:' + Math.round(v / max * 100) + '%"></div><span>' + 'JFMAMJJASOND'[i] + '</span></div>').join('') + '</div>';
  h += '</div>';
  if (st.genres.length) h += '<div class="panneau"><h2>Genres préférés</h2>' + st.genres.map(g => '<div class="genre"><div class="genre-tete"><span>' + esc(g.nom) + '</span><span class="sous">' + g.pct + ' %</span></div><div class="barre"><span style="width:' + g.pct + '%"></span></div></div>').join('') + '</div>';
  if (st.top && E.series[st.top.id]) { const s = E.series[st.top.id]; h += '<button type="button" class="panneau top" data-serie="' + s.id + '">' + image(s.poster, 'w154', 'mini-affiche') + '<div><p class="sous">Série la plus regardée</p><p class="titre">' + esc(s.nom) + ' · ' + st.top.heures + ' h</p></div></button>'; }
  const notes = Object.values(E.series).filter(s => s.note >= 4).concat(Object.values(E.films).filter(f => f.note >= 4)).slice(0, 12);
  if (notes.length) h += '<h2 class="titre-rangee">Tes coups de cœur</h2><div class="rangee">' + notes.map(x => '<button type="button" class="tuile" ' + (x.titre ? 'data-film' : 'data-serie') + '="' + x.id + '">' + image(x.poster, 'w342', 'affiche', x.nom || x.titre) + '<span class="affiche-nom">' + esc(x.nom || x.titre) + '</span><span class="affiche-sous">' + '★'.repeat(x.note) + '</span></button>').join('') + '</div>';
  if (!E.journal.length) h += '<p class="discret centre">Les statistiques se remplissent au fil des épisodes cochés.</p>';
  return h + '</div>';
}
function lierStats(racine) {
  $$('[data-annee]', racine).forEach(b => b.onclick = () => { U.annee = Number(b.dataset.annee); rendre(); });
  const b = $('#bilan', racine); if (b) b.onclick = partagerBilan;
}
async function partagerBilan() {
  const annee = U.annee || new Date().getFullYear();
  const st = L.stats(E.journal, U.annee ? annee : 0, infosStats());
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1350;
  const x = c.getContext('2d');
  await document.fonts.ready;
  x.fillStyle = '#141518'; x.fillRect(0, 0, 1080, 1350);
  // Bande de clap
  x.save(); x.beginPath(); x.rect(0, 0, 1080, 90); x.clip();
  x.fillStyle = '#F5F0E6'; x.fillRect(0, 0, 1080, 90); x.fillStyle = '#141518';
  for (let i = -2; i < 16; i++) { x.beginPath(); x.moveTo(i * 90, 90); x.lineTo(i * 90 + 45, 90); x.lineTo(i * 90 + 105, 0); x.lineTo(i * 90 + 60, 0); x.fill(); }
  x.restore();
  x.fillStyle = '#F5C518'; x.font = 'italic 400 72px Fraunces, serif'; x.fillText('Clap', 80, 230);
  x.fillStyle = '#F1F2F3'; x.font = '600 64px "Inter Tight", sans-serif'; x.fillText(U.annee ? 'Mon année ' + annee : 'Mon bilan', 80, 330);
  x.fillStyle = '#F5C518'; x.font = '700 220px "Inter Tight", sans-serif'; x.fillText(st.heures + ' h', 80, 590);
  x.fillStyle = '#9AA0A6'; x.font = '500 40px "Inter Tight", sans-serif'; x.fillText('devant l’écran, soit ' + L.dureeLisible(st.minutes), 80, 660);
  const ligne = (y, grand, petit) => { x.fillStyle = '#1E2024'; x.beginPath(); x.roundRect ? x.roundRect(80, y, 920, 150, 28) : x.rect(80, y, 920, 150); x.fill(); x.fillStyle = '#F1F2F3'; x.font = '700 64px "Inter Tight", sans-serif'; x.fillText(grand, 120, y + 95); x.fillStyle = '#9AA0A6'; x.font = '500 34px "Inter Tight", sans-serif'; x.fillText(petit, 120 + x.measureText(grand).width * 0 + 360, y + 92); };
  ligne(720, String(st.episodes), 'épisodes');
  ligne(890, String(st.films), 'films');
  const top = st.top && E.series[st.top.id] ? E.series[st.top.id].nom : '';
  x.fillStyle = '#9AA0A6'; x.font = '500 34px "Inter Tight", sans-serif';
  if (top) { x.fillText('Série la plus regardée', 80, 1110); x.fillStyle = '#F1F2F3'; x.font = '600 52px "Inter Tight", sans-serif'; x.fillText(top.length > 30 ? top.slice(0, 29) + '…' : top, 80, 1175); }
  if (st.genres[0]) { x.fillStyle = '#9AA0A6'; x.font = '500 34px "Inter Tight", sans-serif'; x.fillText('Genre préféré : ' + st.genres[0].nom, 80, 1260); }
  const b64 = c.toDataURL('image/png').split(',')[1];
  try { await partagerFichier('clap-bilan-' + annee + '.png', b64, 'Mon bilan Clap', true); } catch (e) { toast('Partage impossible'); }
}

/* ---------- Réglages ---------- */
function interrupteur(id, on, nom) { return '<button type="button" role="switch" aria-checked="' + on + '" aria-label="' + esc(nom) + '" class="inter' + (on ? ' on' : '') + '" data-inter="' + id + '"><span></span></button>'; }
function ligneReg(gauche, droite, sous) { return '<div class="reg"><div><p>' + gauche + '</p>' + (sous ? '<small>' + sous + '</small>' : '') + '</div>' + droite + '</div>'; }
function pageReglages() {
  const R = E.reglages;
  const derniere = E.derniereSauvegarde ? 'Documents/Clap · ' + L.ilYa(E.derniereSauvegarde) : 'Pas encore faite';
  let h = entetePage('Réglages') + '<div class="contenu">';
  h += '<h2 class="reg-titre">Notifications</h2><div class="groupe">' +
    ligneReg('Nouvel épisode', interrupteur('notifs', R.notifs, 'Notifications de nouvel épisode')) +
    ligneReg('<label for="heure">Heure de la notification</label>', '<input id="heure" type="time" class="champ-court" value="' + esc(R.heure) + '">') +
    ligneReg('<label for="perimetre">Pour quelles séries</label>', '<select id="perimetre" class="champ-court"><option value="toutes"' + (R.perimetre === 'toutes' ? ' selected' : '') + '>Toutes</option><option value="favorites"' + (R.perimetre === 'favorites' ? ' selected' : '') + '>Favorites</option></select>') +
    ligneReg('Nouvelle saison annoncée', interrupteur('nouvSaison', R.nouvSaison, 'Alerte nouvelle saison')) +
    ligneReg('Rappel des séries oubliées', interrupteur('rappels', R.rappels, 'Rappel des séries oubliées'), 'Un petit mot le dimanche après un mois sans épisode') + '</div>';
  h += '<h2 class="reg-titre">Affichage</h2><div class="groupe">' +
    ligneReg('<label for="theme">Thème</label>', '<select id="theme" class="champ-court"><option value="auto"' + (R.theme === 'auto' ? ' selected' : '') + '>Selon le téléphone</option><option value="sombre"' + (R.theme === 'sombre' ? ' selected' : '') + '>Sombre</option><option value="clair"' + (R.theme === 'clair' ? ' selected' : '') + '>Clair</option></select>') +
    ligneReg('Anti-spoiler', interrupteur('antiSpoiler', R.antiSpoiler, 'Anti-spoiler'), 'Masque les titres et résumés des épisodes pas encore vus') + '</div>';
  h += '<h2 class="reg-titre">Mes données</h2><div class="groupe">' +
    '<button type="button" class="reg lien-reg" data-page="import"><div><p>Importer depuis TV Time</p><small>Fichier .zip ou .csv de ton export</small></div>' + I('fleche', 18) + '</button>' +
    ligneReg('Sauvegarde automatique', interrupteur('sauvegardeAuto', R.sauvegardeAuto, 'Sauvegarde automatique'), 'Une fois par jour · ' + derniere) +
    '<button type="button" class="reg lien-reg" id="exporter"><div><p>Exporter une sauvegarde</p><small>Vers Google Drive, un mail, tes fichiers…</small></div>' + I('partage', 18) + '</button>' +
    '<button type="button" class="reg lien-reg" id="restaurer"><div><p>Restaurer une sauvegarde</p><small>Remplace les données de l’appli</small></div>' + I('fleche', 18) + '</button></div>';
  h += '<h2 class="reg-titre">TMDB</h2><div class="groupe"><div class="reg colonne"><label for="cle-tmdb"><p>Clé API personnelle</p><small>' + ((window.CLAP_CONFIG || {}).tmdb ? 'Une clé est déjà intégrée à l’appli : ce champ est facultatif.' : 'Aucune clé intégrée : colle ici ta clé API ou ton jeton d’accès TMDB.') + '</small></label><input id="cle-tmdb" class="champ" value="' + esc(R.tmdb) + '" placeholder="Clé API TMDB" autocomplete="off" spellcheck="false"></div></div>';
  h += '<p class="credit">Clap ' + esc(window.CLAP_VERSION || '') + ' · Données fournies par TMDB. Ce produit utilise l’API TMDB sans être approuvé ni certifié par TMDB.</p>';
  return h + '</div>';
}
function lierReglages(racine) {
  const R = E.reglages;
  $$('[data-inter]', racine).forEach(b => b.onclick = async () => {
    const k = b.dataset.inter; R[k] = !R[k];
    if ((k === 'notifs' || k === 'rappels' || k === 'nouvSaison') && R[k]) { const ok = await demanderNotifications(); if (!ok) toast('Autorise les notifications de Clap dans les réglages du téléphone'); }
    sauver(); if (k === 'sauvegardeAuto' && R[k]) await sauvegardeAuto(true); rendre();
  });
  $('#heure', racine).onchange = e => { if (e.target.value) { R.heure = e.target.value; sauver(); toast('Notifications à ' + R.heure); } };
  $('#perimetre', racine).onchange = e => { R.perimetre = e.target.value; sauver(); };
  $('#theme', racine).onchange = e => { R.theme = e.target.value; sauver(); appliquerTheme(); };
  $('#cle-tmdb', racine).onchange = e => { R.tmdb = e.target.value.trim(); sauver(); toast(R.tmdb ? 'Clé enregistrée' : 'Clé retirée'); rafraichirTout(true); };
  $('#exporter', racine).onclick = async () => { try { await partagerFichier('clap-sauvegarde-' + auj() + '.json', texteSauvegarde(), 'Sauvegarde Clap'); } catch (e) { toast('Export impossible'); } };
  $('#restaurer', racine).onclick = async () => {
    const [f] = await choisirFichier('.json,application/json');
    if (!f) return;
    try {
      const d = L.deballer(JSON.parse(await f.text()));
      confirmer('Remplacer tes données par cette sauvegarde (' + pluriel(Object.keys(d.series || {}).length, 'série') + ', ' + pluriel(Object.keys(d.films || {}).length, 'film') + ') ?', () => { remplacerDonnees(d); rafraichirTout(false); U.pile = []; U.onglet = 'series'; rendre(); toast('Sauvegarde restaurée'); }, 'Restaurer');
    } catch (e) { toast(e.message || 'Fichier illisible'); }
  };
}

/* ---------- Import TV Time ---------- */
const IMP = { etape: 'choix', analyse: null, fait: 0, total: 0, rapport: null };
function pageImport() {
  let h = entetePage('Importer depuis TV Time') + '<div class="contenu">';
  if (IMP.etape === 'choix') {
    h += '<div class="panneau"><p>Choisis le fichier de ton export TV Time : le <b>.zip</b> reçu, ou les fichiers <b>.csv</b> qu’il contient (tu peux en sélectionner plusieurs).</p><p class="sous">Clap retrouve chaque série, épisode et film sur TMDB. Pour un gros historique (plusieurs centaines de séries), compte 5 à 10 minutes : garde l’appli ouverte et l’écran allumé.</p></div><button type="button" class="btn plein large" id="choisir">Choisir le fichier</button>';
    if (!TMDB.aUneCle()) h += '<p class="bandeau">Il faut une clé TMDB pour importer.</p>';
  } else if (IMP.etape === 'apercu') {
    const a = IMP.analyse;
    h += '<div class="panneau"><h2>Trouvé dans ton export</h2><p class="gros-chiffre petit">' + pluriel(a.series.length, 'série') + '</p><p class="sous">' + pluriel(a.episodes.length, 'épisode vu', 'épisodes vus') + ' · ' + pluriel(a.films.length, 'film') + '</p></div>';
    h += (a.series.length || a.films.length ? '<button type="button" class="btn plein large" id="lancer">Lancer l’import</button>' : '<p class="discret">Rien de reconnu dans ces fichiers. Envoie-les-moi pour que j’adapte l’import.</p>') + '<button type="button" class="btn large" id="autre">Choisir un autre fichier</button>';
  } else if (IMP.etape === 'encours') {
    const pct = IMP.total ? Math.round(IMP.fait / IMP.total * 100) : 0;
    h += '<div class="panneau"><h2>Import en cours…</h2><p class="sous" id="imp-texte">' + esc(IMP.texte || '') + '</p><div class="barre grande"><span id="imp-barre" style="width:' + pct + '%"></span></div><p class="sous">Garde l’appli ouverte.</p></div>';
  } else if (IMP.etape === 'fini') {
    const r = IMP.rapport;
    h += '<div class="panneau"><h2>Import terminé</h2><p>' + pluriel(r.series, 'série') + ' · ' + pluriel(r.episodes, 'épisode coché', 'épisodes cochés') + ' · ' + pluriel(r.films, 'film') + '</p></div>';
    if (r.decales && r.decales.length) h += '<div class="panneau"><h2>À vérifier (' + r.decales.length + ')</h2><p class="sous">Pour ces séries, des épisodes vus n’existent pas sur TMDB (numérotation différente, ou mauvaise série retrouvée). Ouvre leur fiche pour vérifier.</p><ul class="manques">' + r.decales.slice(0, 80).map(m => '<li>' + esc(m) + '</li>').join('') + '</ul></div>';
    if (r.manques.length) h += '<div class="panneau"><h2>Pas retrouvé sur TMDB (' + r.manques.length + ')</h2><p class="sous">Tu peux les ajouter à la main depuis Explorer.</p><ul class="manques">' + r.manques.slice(0, 80).map(m => '<li>' + esc(m) + '</li>').join('') + '</ul></div>';
    h += '<button type="button" class="btn plein large" id="terminer">Voir mes séries</button>';
  }
  return h + '</div>';
}
function lierImport(racine) {
  const ch = $('#choisir', racine) || $('#autre', racine);
  if (ch) ch.onclick = async () => {
    const fichiers = await choisirFichier('.zip,.csv,application/zip,text/csv', true);
    if (!fichiers.length) return;
    try {
      const textes = {};
      for (const f of fichiers) {
        if (/\.zip$/i.test(f.name)) {
          const zip = await JSZip.loadAsync(await f.arrayBuffer());
          for (const nom of Object.keys(zip.files)) if (/\.csv$/i.test(nom) && !zip.files[nom].dir) textes[nom.split('/').pop()] = await zip.files[nom].async('string');
        } else textes[f.name] = await f.text();
      }
      IMP.analyse = L.analyserTvTime(textes); IMP.etape = 'apercu'; rendre();
    } catch (e) { toast('Impossible de lire ce fichier'); }
  };
  const l = $('#lancer', racine); if (l) l.onclick = () => importer();
  const t = $('#terminer', racine); if (t) t.onclick = () => { IMP.etape = 'choix'; U.pile = []; U.onglet = 'series'; U.sous = 'regarder'; rendre(); };
}
function progresImport(texte) {
  IMP.texte = texte;
  const b = $('#imp-barre'); if (b) b.style.width = (IMP.total ? Math.round(IMP.fait / IMP.total * 100) : 0) + '%';
  const tx = $('#imp-texte'); if (tx) tx.textContent = texte;
}
async function importer() {
  const a = IMP.analyse; IMP.etape = 'encours'; IMP.fait = 0;
  const epsSansNum = a.episodes.filter(x => !(x.s != null && x.e != null) && x.tvdb);
  IMP.total = a.series.length * 2 + epsSansNum.length + a.films.length;
  rendre();
  const rapport = { series: 0, episodes: 0, films: 0, manques: [] };
  const correspondance = {}; // clé de série dans l'export → id TMDB
  const enParallele = async (liste, f) => { let i = 0; await Promise.all(new Array(5).fill(0).map(async () => { while (i < liste.length) { const x = liste[i++]; try { await f(x); } catch (e) { if (e && /CLE/.test(e.message)) throw e; } IMP.fait++; } })); };

  try {
    // 1. Retrouver chaque série sur TMDB (identifiant si présent, sinon recherche par titre)
    progresImport('Recherche des séries…');
    await enParallele(a.series, async s => {
      let id = s.tmdb || null;
      if (!id && s.tvdb) { const j = await TMDB.trouver(s.tvdb, 'tvdb_id'); if (j.tv_results && j.tv_results[0]) id = j.tv_results[0].id; }
      if (!id && s.imdb) { const j = await TMDB.trouver(s.imdb, 'imdb_id'); if (j.tv_results && j.tv_results[0]) id = j.tv_results[0].id; }
      if (!id && s.nom) { const r = L.meilleurResultat(await TMDB.chercher(s.nom, 'tv'), s.nom, s.premierVu); if (r) id = r.id; }
      if (id) correspondance[s.cle] = { id, note: s.note }; else rapport.manques.push(s.nom || ('Série ' + (s.tvdb || s.imdb)));
      progresImport('Recherche des séries… ' + Object.keys(correspondance).length + '/' + a.series.length);
    });
    // 2. Télécharger leurs épisodes
    const ids = Array.from(new Set(Object.values(correspondance).map(c => c.id)));
    let n = 0;
    await enParallele(ids, async id => {
      const d = await TMDB.serie(id);
      if (!E.series[id]) { suivre(d, null, true); rapport.series++; }
      progresImport('Chargement des épisodes… ' + (++n) + '/' + ids.length + ' · ' + d.nom);
    });
    Object.values(correspondance).forEach(c => { if (c.note && E.series[c.id] && !E.series[c.id].note) E.series[c.id].note = c.note; });
    // 3. Retrouver les épisodes donnés par leur seul identifiant
    const eps = a.episodes.filter(x => x.s != null && x.e != null).map(x => Object.assign({}, x));
    await enParallele(epsSansNum, async x => {
      const j = await TMDB.trouver(x.tvdb, 'tvdb_id');
      const r = j.tv_episode_results && j.tv_episode_results[0];
      if (r) eps.push(Object.assign({}, x, { tmdbSerie: r.show_id, s: r.season_number, e: r.episode_number }));
      progresImport('Épisodes vus… ' + IMP.fait + '/' + IMP.total);
    });
    // 4. Cocher les épisodes vus
    progresImport('On coche tes ' + eps.length + ' épisodes…');
    const absents = {};
    eps.forEach(x => {
      const c = correspondance[x.serie]; const id = x.tmdbSerie || (c && c.id);
      if (!id || !x.s) return;
      if (!E.series[id]) { const d = TMDB.serieEnCache(id); if (d) { suivre(d, null, true); rapport.series++; } else return; }
      const d = TMDB.serieEnCache(id);
      const existe = d && d.saisons.some(sa => sa.n === x.s && sa.eps.some(e => e[0] === x.e));
      if (!existe) { absents[id] = (absents[id] || 0) + 1; }
      if (!(E.vus[id] || {})[L.cle(x.s, x.e)]) { marquer(id, x.s, x.e, x.t || Date.now()); rapport.episodes++; }
    });
    rapport.decales = Object.keys(absents).filter(id => absents[id] > 2).map(id => (TMDB.serieEnCache(id) || {}).nom).filter(Boolean);
    // 5. Films
    progresImport('Recherche des films…');
    await enParallele(a.films, async f => {
      let id = f.tmdb || null;
      if (!id && f.imdb) { const j = await TMDB.trouver(f.imdb, 'imdb_id'); if (j.movie_results && j.movie_results[0]) id = j.movie_results[0].id; }
      if (!id && f.tvdb) { const j = await TMDB.trouver(f.tvdb, 'tvdb_id'); if (j.movie_results && j.movie_results[0]) id = j.movie_results[0].id; }
      if (!id && f.titre) { const r = L.meilleurResultat(await TMDB.chercher(f.titre, 'movie'), f.titre, 0, f.annee); if (r) id = r.id; }
      if (!id) { rapport.manques.push(f.titre || 'Film'); return; }
      const d = await TMDB.film(id);
      if (!E.films[id]) rapport.films++;
      ajouterFilm(d, null, true);
      if (f.vu) changerStatutFilm(id, 'vu', f.t || Date.now());
      if (f.note && !E.films[id].note) E.films[id].note = f.note;
      progresImport('Recherche des films… ' + rapport.films + '/' + a.films.length);
    });
  } catch (e) {
    toast(messageErreur(e));
  }
  E.journal.sort((x, y) => x.t - y.t);
  E.bienvenue = true;
  sauver(true);
  IMP.rapport = rapport; IMP.etape = 'fini'; rendre();
}
