/* Fiches de Clap : série (saisons, épisodes, note), film, épisode, listes. */
'use strict';

const F = { serie: {}, film: {}, extras: {} };

function teteFiche(fond, poster, titre, meta) {
  return '<div class="hero">' + image(fond, 'w780', 'hero-img') + '<button type="button" class="retour" data-retour aria-label="Retour">' + I('retour') + '</button></div>' +
    '<div class="fiche-tete">' + image(poster, 'w342', 'fiche-affiche', '') + '<div><h1>' + esc(titre) + '</h1><p class="sous">' + esc(meta) + '</p></div></div>';
}
function blocsExtras(x, type) {
  if (!x) return '<p class="discret centre">…</p>';
  let h = '';
  const ou = x.ou || {};
  const prov = (t, l) => l && l.length ? '<p class="ou-type">' + t + '</p><div class="logos">' + l.slice(0, 8).map(p => '<span class="logo-prov" title="' + esc(p.nom) + '">' + image(p.logo, 'w92', '', p.nom) + '<span>' + esc(p.nom) + '</span></span>').join('') + '</div>' : '';
  const ouH = prov('En abonnement', ou.abonnement) + prov('Gratuit', ou.gratuit) + prov('À louer', ou.location) + prov('À acheter', ou.achat);
  h += '<section class="bloc"><h2>Où regarder en France</h2>' + (ouH || '<p class="discret">Pas d’offre connue en France pour le moment.</p>') + '<p class="credit">Source : JustWatch via TMDB</p></section>';
  if (x.video) h += '<section class="bloc"><h2>Bande-annonce</h2><a class="btn large" href="https://www.youtube.com/watch?v=' + esc(x.video) + '" target="_blank" rel="noopener">' + I('lecture', 18) + 'Voir sur YouTube</a></section>';
  if (x.casting && x.casting.length) h += '<section class="bloc"><h2>Distribution</h2><div class="rangee casting">' + x.casting.map(p => '<div class="acteur">' + image(p.photo, 'w185', 'photo', p.nom) + '<span class="affiche-nom">' + esc(p.nom) + '</span><span class="affiche-sous">' + esc(p.role) + '</span></div>').join('') + '</div></section>';
  if (x.recos && x.recos.length) h += '<section class="bloc"><h2>Dans le même genre</h2>' + rangee(x.recos) + '</section>';
  return h;
}
function blocNote(note, com, cible) {
  return '<section class="bloc"><h2>Mon avis</h2>' + etoiles(note, 'Ma note').replace('class="etoiles"', 'class="etoiles" data-cible="' + cible + '"') +
    '<label class="cache" for="com-' + cible + '">Mon commentaire</label><textarea id="com-' + cible + '" class="champ" rows="3" placeholder="Un petit mot pour toi…" data-com="' + cible + '">' + esc(com || '') + '</textarea></section>';
}

/* ---------- Fiche série ---------- */
function pageSerie(id) {
  const d = F.serie[id] || TMDB.serieEnCache(id);
  if (!d) { chargerFicheSerie(id); return '<div class="hero vide"><button type="button" class="retour" data-retour aria-label="Retour">' + I('retour') + '</button></div><p class="discret centre">Chargement…</p>'; }
  if (!F.serie[id]) chargerFicheSerie(id);
  const se = E.series[id]; const vus = E.vus[id] || {}; const a = auj(); const anti = E.reglages.antiSpoiler;
  const meta = [d.premiere.slice(0, 4), d.chaines[0], d.genres.slice(0, 2).join(', ')].filter(Boolean).join(' · ');
  let h = teteFiche(d.fond, d.poster, d.nom, meta);
  const statuts = { suivie: 'Suivie', pause: 'En pause', abandon: 'Abandonnée' };
  h += '<div class="actions">' + (se ? '<button type="button" class="pill plein" data-action="statut">' + statuts[se.statut] + ' ▾</button><button type="button" class="pill' + (se.fav ? ' on' : '') + '" data-action="fav" aria-pressed="' + !!se.fav + '">' + I('etoile', 16) + (se.fav ? 'Favorite' : 'Favori') + '</button>' : '<button type="button" class="pill plein" data-action="suivre">' + I('plus', 16) + 'Suivre</button>') + '<button type="button" class="pill" data-action="liste">' + I('liste', 16) + 'Liste</button></div>';
  if (d.resume) h += '<p class="resume" data-action="resume">' + esc(d.resume) + '</p>';
  const p = L.progression(d, vus, a);
  if (se) h += '<div class="progres"><div class="progres-tete"><span>' + pluriel(p.vus, 'épisode vu', 'épisodes vus') + ' sur ' + p.total + '</span><b>' + p.pct + ' %</b></div><div class="barre grande"><span style="width:' + p.pct + '%"></span></div>' + (d.prochain && d.prochain.date ? '<p class="sous">Prochain épisode : ' + L.codeCourt(d.prochain.s, d.prochain.e) + ' le ' + L.dateCourte(d.prochain.date) + '</p>' : d.statut === 'Ended' ? '<p class="sous">Série terminée</p>' : '') + '</div>';
  const saisons = d.saisons.filter(s => s.n > 0 && s.eps.length).sort((x, y) => x.n - y.n);
  if (!saisons.length) return h + '<p class="discret centre">Aucun épisode annoncé pour l’instant.</p>' + blocsExtras(F.extras['tv' + id], 'tv');
  let sn = U.saison[id];
  if (!saisons.some(s => s.n === sn)) { const pr = L.prochain(d, vus, a); sn = pr ? pr.s : saisons[saisons.length - 1].n; }
  h += '<div class="pastilles saisons">' + saisons.map(s => { const v = s.eps.filter(e => vus[L.cle(s.n, e[0])]).length; return '<button type="button" class="pastille' + (s.n === sn ? ' on' : '') + '" data-saison="' + s.n + '" aria-pressed="' + (s.n === sn) + '">Saison ' + s.n + ' · ' + v + '/' + s.eps.length + '</button>'; }).join('') + '</div>';
  const sa = saisons.find(s => s.n === sn);
  const sortisSaison = sa.eps.filter(x => x[2] && x[2] <= a);
  const vusSaison = sa.eps.filter(x => vus[L.cle(sn, x[0])]).length;
  const saisonVue = sortisSaison.length > 0 && sortisSaison.every(x => vus[L.cle(sn, x[0])]);
  h += '<div class="saison-tete"><div><b>' + esc(sa.nom && !/^(saison|season) \d+$/i.test(sa.nom) ? sa.nom : 'Saison ' + sn) + '</b><span class="sous">' + vusSaison + ' sur ' + sa.eps.length + ' vus</span></div>' +
    (saisonVue ? '<button type="button" class="pill plein" data-action="saison-non-vue" data-n="' + sn + '" aria-label="Saison ' + sn + ' vue, décocher">' + I('vu', 16) + 'Saison vue</button>' :
      sortisSaison.length ? '<button type="button" class="pill" data-action="saison-vue" data-n="' + sn + '">' + I('vu', 16) + 'Toute la saison</button>' : '') + '</div>';
  h += '<div class="episodes">' + sa.eps.map(arr => {
    const x = L.ep(arr); const k = L.cle(sn, x.e); const vu = !!vus[k]; const sorti = x.date && x.date <= a;
    const titre = anti && !vu ? 'Épisode ' + x.e : (x.titre || 'Épisode ' + x.e);
    const droite = sorti ? '<button type="button" class="coche-ep' + (vu ? ' on' : '') + '" data-coche-ep="' + k + '" aria-pressed="' + vu + '" aria-label="' + (vu ? 'Vu, retirer' : 'Marquer comme vu') + ' : ' + L.codeCourt(sn, x.e) + '">' + (vu ? I('vu', 16) : '') + '</button>' : '<span class="date-ep">' + (x.date ? L.dateCourte(x.date) : 'à venir') + '</span>';
    return '<div class="ep' + (vu ? ' vu' : '') + '"><button type="button" class="ep-ouvrir" data-ep="' + k + '"><span class="num">E' + L.pad(x.e) + '</span><span class="nom">' + esc(titre) + '</span></button>' + droite + '</div>';
  }).join('') + '</div>';
  h += '<p class="astuce">Appui long sur une coche : tout marquer jusqu’à cet épisode, sans question.</p>';
  if (se) h += blocNote(se.note || 0, se.com, 'serie');
  h += blocsExtras(F.extras['tv' + id], 'tv');
  if (se) h += '<section class="bloc actions-bas">' + (se.passes && se.passes.length ? '<p class="discret">Déjà vue ' + pluriel(se.passes.length + (p.vus === p.total && p.total ? 1 : 0), 'fois', 'fois') + '</p>' : '') + '<button type="button" class="ligne-lien" data-action="revoir">' + I('revoir') + '<span>Revoir depuis le début</span></button><button type="button" class="ligne-lien danger" data-action="retirer">' + I('poubelle') + '<span>Retirer de mes séries</span></button></section>';
  return h;
}
async function chargerFicheSerie(id) {
  if (F.serie['charge' + id]) return;
  F.serie['charge' + id] = true;
  try {
    const d = await TMDB.serie(id, { age: E.series[id] ? 6 * 3600000 : 24 * 3600000 });
    F.serie[id] = d;
    if (E.series[id]) { const ex = TMDB.serieEnCache(id); if (ex) alerteSiNouvelleSaison(d); }
    rendreSiPage('serie', id);
  } catch (e) { toast(messageErreur(e)); }
  try { F.extras['tv' + id] = await TMDB.extras('tv', id); rendreSiPage('serie', id); } catch (e) { /* les compléments sont facultatifs */ }
}
function alerteSiNouvelleSaison(d) { if (d.prochain && d.prochain.e === 1 && d.prochain.s > 1) alerteNouvelleSaison(d); }

function lierFicheSerie(racine, id) {
  const d = F.serie[id] || TMDB.serieEnCache(id); if (!d) return;
  $$('[data-saison]', racine).forEach(b => b.onclick = () => { U.saison[id] = Number(b.dataset.saison); rendre(); });
  $$('[data-coche-ep]', racine).forEach(b => {
    const [s, e] = b.dataset.cocheEp.split('-').map(Number);
    appuiLong(b, () => {
      if (!E.series[id]) suivre(d);
      const liste = L.jusqua(d, s, e, auj()).filter(x => !(E.vus[id] || {})[L.cle(x.s, x.e)]);
      liste.forEach(x => marquer(id, x.s, x.e));
      sauver(); rendre();
      toast(pluriel(liste.length, 'épisode marqué', 'épisodes marqués') + ' jusqu’à ' + L.codeCourt(s, e), { texte: 'Annuler', f: () => { liste.forEach(x => demarquer(id, x.s, x.e)); sauver(); rendre(); } });
    }, () => {
      if ((E.vus[id] || {})[L.cle(s, e)]) { demarquer(id, s, e); sauver(); rendre(); return; }
      cocherAvecPrecedents(id, d, [{ s, e }], L.codeCourt(s, e));
    });
  });
  $$('[data-ep]', racine).forEach(b => b.onclick = () => { const [s, e] = b.dataset.ep.split('-').map(Number); feuilleEpisode(id, s, e); });
  const act = n => $('[data-action="' + n + '"]', racine);
  if (act('suivre')) act('suivre').onclick = () => { suivre(d); rendre(); toast(d.nom + ' ajoutée à tes séries'); };
  if (act('fav')) act('fav').onclick = () => { E.series[id].fav = !E.series[id].fav; sauver(); rendre(); };
  if (act('statut')) act('statut').onclick = () => feuilleStatut(id);
  if (act('liste')) act('liste').onclick = () => feuilleListe({ type: 'tv', id, nom: d.nom, poster: d.poster }, () => { if (!E.series[id]) suivre(d); });
  if (act('resume')) act('resume').onclick = e => e.currentTarget.classList.toggle('ouvert');
  if (act('saison-vue')) act('saison-vue').onclick = () => {
    const sn = Number(act('saison-vue').dataset.n);
    const sa = d.saisons.find(x => x.n === sn); const a = auj();
    const liste = sa.eps.filter(x => x[2] && x[2] <= a && !(E.vus[id] || {})[L.cle(sn, x[0])]).map(x => ({ s: sn, e: x[0] }));
    cocherAvecPrecedents(id, d, liste, 'la saison ' + sn);
  };
  if (act('saison-non-vue')) act('saison-non-vue').onclick = () => {
    const sn = Number(act('saison-non-vue').dataset.n);
    const sa = d.saisons.find(x => x.n === sn);
    confirmer('Décocher tous les épisodes de la saison ' + sn + ' ?', () => {
      const liste = sa.eps.filter(x => (E.vus[id] || {})[L.cle(sn, x[0])]).map(x => ({ s: sn, e: x[0], t: E.vus[id][L.cle(sn, x[0])] }));
      liste.forEach(x => demarquer(id, x.s, x.e)); sauver(); rendre();
      toast('Saison ' + sn + ' décochée', { texte: 'Annuler', f: () => { liste.forEach(x => marquer(id, x.s, x.e, x.t)); sauver(); rendre(); } });
    }, 'Décocher');
  };
  if (act('revoir')) act('revoir').onclick = () => confirmer('Recommencer ' + d.nom + ' depuis le début ? Tes épisodes cochés repartent à zéro, mais ton historique et tes statistiques sont gardés.', () => { revoir(id); rendre(); toast('Bon revisionnage !'); }, 'Revoir');
  if (act('retirer')) act('retirer').onclick = () => confirmer('Retirer ' + d.nom + ' de tes séries ? Les épisodes cochés seront effacés.', () => { retirer(id); retour(); toast(d.nom + ' retirée'); }, 'Retirer');
  lierNote(racine, 'serie', n => { E.series[id].note = n; }, c => { E.series[id].com = c; });
}
/* Coche des épisodes ; si des épisodes sortis avant ne sont pas vus, propose de les cocher aussi */
function cocherAvecPrecedents(id, d, liste, libelle) {
  if (!liste.length) return;
  const vus = E.vus[id] || {}; const a = auj();
  const premier = liste.reduce((m, x) => (x.s < m.s || (x.s === m.s && x.e < m.e)) ? x : m, liste[0]);
  const avant = L.sortis(d, a).filter(x => (x.s < premier.s || (x.s === premier.s && x.e < premier.e)) && !vus[L.cle(x.s, x.e)]).map(x => ({ s: x.s, e: x.e }));
  const faire = avecPrecedents => {
    if (!E.series[id]) suivre(d, null, true);
    const tout = (avecPrecedents ? avant : []).concat(liste).filter(x => !(E.vus[id] || {})[L.cle(x.s, x.e)]);
    tout.forEach(x => marquer(id, x.s, x.e));
    sauver(); rendre();
    const texte = tout.length === 1 ? L.codeCourt(tout[0].s, tout[0].e) + ' vu' : pluriel(tout.length, 'épisode marqué', 'épisodes marqués') + ' comme vus';
    toast(texte, { texte: 'Annuler', f: () => { tout.forEach(x => demarquer(id, x.s, x.e)); sauver(); rendre(); } });
  };
  if (!avant.length) { faire(false); return; }
  const f = feuille('<p class="question">Tu n’as pas coché ' + (avant.length === 1 ? 'l’épisode précédent (' + L.codeCourt(avant[0].s, avant[0].e) + ')' : 'les ' + avant.length + ' épisodes précédents') + '. Les marquer aussi comme vus ?</p>' +
    '<button type="button" class="btn plein large" id="avec">' + I('vu', 18) + 'Oui, tout jusqu’à ' + esc(libelle) + '</button>' +
    '<button type="button" class="btn large" id="sans">Non, seulement ' + esc(libelle) + '</button>', { titre: 'Épisodes précédents' });
  $('#avec', f).onclick = () => { fermerFeuille(); faire(true); };
  $('#sans', f).onclick = () => { fermerFeuille(); faire(false); };
}
function lierNote(racine, cible, setNote, setCom) {
  $$('.etoiles[data-cible="' + cible + '"] [data-note]', racine).forEach(b => b.onclick = () => {
    const n = Number(b.dataset.note);
    const actuelle = $$('.etoiles[data-cible="' + cible + '"] .on', racine).length;
    setNote(n === actuelle ? 0 : n); sauver(); rendre();
  });
  const t = $('[data-com="' + cible + '"]', racine);
  if (t) t.onchange = () => { setCom(t.value.trim()); sauver(); };
}
function feuilleStatut(id) {
  const se = E.series[id];
  const opts = [['suivie', 'tv', 'En cours', 'Elle apparaît dans « À regarder »'], ['pause', 'pause', 'En pause', 'Masquée de « À regarder » jusqu’au prochain épisode coché'], ['abandon', 'abandon', 'Abandonnée', 'Plus de rappels ni de notifications']];
  const f = feuille(opts.map(([k, ic, t, s]) => '<button type="button" class="choix' + (se.statut === k ? ' on' : '') + '" data-statut="' + k + '">' + I(ic) + '<span><b>' + t + '</b><small>' + s + '</small></span>' + (se.statut === k ? I('vu', 18) : '') + '</button>').join(''), { titre: 'Statut de la série' });
  $$('[data-statut]', f).forEach(b => b.onclick = () => { se.statut = b.dataset.statut; sauver(); fermerFeuille(); rendre(); });
}

/* ---------- Feuille d'un épisode ---------- */
function feuilleEpisode(id, s, e) {
  const d = F.serie[id] || TMDB.serieEnCache(id); if (!d) return;
  const sa = d.saisons.find(x => x.n === s); const arr = sa && sa.eps.find(x => x[0] === e); if (!arr) return;
  const x = L.ep(arr); const k = L.cle(s, e); const t = (E.vus[id] || {})[k];
  const cache = E.reglages.antiSpoiler && !t;
  const n = noteEp(id, s, e);
  const dateLoc = t ? new Date(t - new Date(t).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '';
  const sorti = x.date && x.date <= auj();
  let h = (x.image ? '<div class="ep-image">' + image(x.image, 'w780', '') + '</div>' : '') +
    '<p class="sous">' + esc(d.nom) + ' · ' + L.code(s, e) + (x.date ? ' · ' + L.dateLongue(x.date) : '') + (x.duree ? ' · ' + x.duree + ' min' : '') + '</p>' +
    '<h3 class="ep-titre' + (cache ? ' masque' : '') + '">' + esc(x.titre || 'Épisode ' + e) + '</h3>' +
    (x.resume ? '<p class="ep-resume' + (cache ? ' masque' : '') + '">' + esc(x.resume) + '</p>' : '') +
    (cache && (x.titre || x.resume) ? '<button type="button" class="lien" id="devoiler">' + I('oeil', 16) + ' Afficher le titre et le résumé</button>' : '');
  if (sorti) h += '<button type="button" class="btn ' + (t ? '' : 'plein ') + 'large" id="basculer">' + (t ? 'Retirer des épisodes vus' : I('vu', 18) + 'Marquer comme vu') + '</button>';
  if (t) h += '<label class="etiquette" for="quand">Vu le</label><input id="quand" type="datetime-local" class="champ" value="' + dateLoc + '">';
  if (sorti) h += '<button type="button" class="lien-jaune" id="jusqua">Marquer tout jusqu’à cet épisode</button>';
  if (t) h += '<p class="etiquette">Ma note</p>' + etoiles(n.note, 'Note de l’épisode') + '<label class="etiquette" for="com-ep">Commentaire</label><textarea id="com-ep" class="champ" rows="2" placeholder="Ce que tu en as pensé…">' + esc(n.com) + '</textarea>';
  const f = feuille(h, { titre: L.codeCourt(s, e) });
  const dv = $('#devoiler', f); if (dv) dv.onclick = () => { $$('.masque', f).forEach(m => m.classList.remove('masque')); dv.remove(); };
  const bb = $('#basculer', f); if (bb) bb.onclick = () => { if (t) { demarquer(id, s, e); sauver(); rendre(); feuilleEpisode(id, s, e); return; } fermerFeuille(); cocherAvecPrecedents(id, d, [{ s, e }], L.codeCourt(s, e)); };
  const q = $('#quand', f); if (q) q.onchange = () => { const v = Date.parse(q.value); if (!isNaN(v)) { changerDateVu(id, s, e, v); sauver(); toast('Date modifiée'); } };
  const j = $('#jusqua', f); if (j) j.onclick = () => { if (!E.series[id]) suivre(d); const l = L.jusqua(d, s, e, auj()); l.forEach(x2 => marquer(id, x2.s, x2.e)); sauver(); fermerFeuille(); rendre(); toast('Tout est coché jusqu’à ' + L.codeCourt(s, e)); };
  $$('[data-note]', f).forEach(b => b.onclick = () => { const kk = id + ':' + k; const v = Number(b.dataset.note); const cur = (E.notesEp[kk] || {}).note || 0; E.notesEp[kk] = Object.assign({ note: 0, com: '' }, E.notesEp[kk], { note: v === cur ? 0 : v }); sauver(); feuilleEpisode(id, s, e); });
  const c = $('#com-ep', f); if (c) c.onchange = () => { const kk = id + ':' + k; E.notesEp[kk] = Object.assign({ note: 0, com: '' }, E.notesEp[kk], { com: c.value.trim() }); sauver(); };
}

/* ---------- Fiche film ---------- */
function pageFilm(id) {
  const d = F.film[id] || TMDB.filmEnCache(id);
  if (!d) { chargerFicheFilm(id); return '<div class="hero vide"><button type="button" class="retour" data-retour aria-label="Retour">' + I('retour') + '</button></div><p class="discret centre">Chargement…</p>'; }
  if (!F.film[id]) chargerFicheFilm(id);
  const f = E.films[id];
  const meta = [d.annee, d.duree ? Math.floor(d.duree / 60) + ' h ' + L.pad(d.duree % 60) : '', d.genres.slice(0, 2).join(', ')].filter(Boolean).join(' · ');
  let h = teteFiche(d.fond, d.poster, d.titre, meta);
  h += '<div class="actions"><button type="button" class="pill' + (f && f.statut === 'a_voir' ? ' plein' : '') + '" data-action="a_voir" aria-pressed="' + !!(f && f.statut === 'a_voir') + '">À voir</button><button type="button" class="pill' + (f && f.statut === 'vu' ? ' plein' : '') + '" data-action="vu" aria-pressed="' + !!(f && f.statut === 'vu') + '">' + I('vu', 16) + 'Vu</button><button type="button" class="pill" data-action="liste">' + I('liste', 16) + 'Liste</button></div>';
  if (d.sortie && d.sortie > auj()) h += '<p class="sous centre">Sortie en France le ' + L.dateLongue(d.sortie) + '</p>';
  if (d.resume) h += '<p class="resume" data-action="resume">' + esc(d.resume) + '</p>';
  if (f && f.statut === 'vu') {
    const t = f.vuLe || Date.now();
    h += '<section class="bloc"><label class="etiquette" for="quand-film">Vu le</label><input id="quand-film" type="datetime-local" class="champ" value="' + new Date(t - new Date(t).getTimezoneOffset() * 60000).toISOString().slice(0, 16) + '"></section>';
    h += blocNote(f.note || 0, f.com, 'film');
  }
  h += blocsExtras(F.extras['movie' + id], 'movie');
  if (f) h += '<section class="bloc actions-bas"><button type="button" class="ligne-lien danger" data-action="retirer">' + I('poubelle') + '<span>Retirer de mes films</span></button></section>';
  return h;
}
async function chargerFicheFilm(id) {
  if (F.film['charge' + id]) return;
  F.film['charge' + id] = true;
  try { F.film[id] = await TMDB.film(id); rendreSiPage('film', id); } catch (e) { toast(messageErreur(e)); }
  try { F.extras['movie' + id] = await TMDB.extras('movie', id); rendreSiPage('film', id); } catch (e) { /* facultatif */ }
}
function lierFicheFilm(racine, id) {
  const d = F.film[id] || TMDB.filmEnCache(id); if (!d) return;
  const act = n => $('[data-action="' + n + '"]', racine);
  ['a_voir', 'vu'].forEach(st => { if (act(st)) act(st).onclick = () => { if (!E.films[id]) ajouterFilm(d); changerStatutFilm(id, st); sauver(); rendre(); if (st === 'vu') toast(d.titre + ' marqué comme vu'); }; });
  if (act('liste')) act('liste').onclick = () => feuilleListe({ type: 'movie', id, nom: d.titre, poster: d.poster }, () => { if (!E.films[id]) ajouterFilm(d); });
  if (act('resume')) act('resume').onclick = e => e.currentTarget.classList.toggle('ouvert');
  if (act('retirer')) act('retirer').onclick = () => confirmer('Retirer ' + d.titre + ' de tes films ?', () => { changerStatutFilm(id, 'a_voir'); delete E.films[id]; sauver(); retour(); }, 'Retirer');
  const q = $('#quand-film', racine); if (q) q.onchange = () => { const v = Date.parse(q.value); if (isNaN(v)) return; const f = E.films[id]; const j = E.journal.find(x => x.m === id && x.t === f.vuLe); if (j) j.t = v; f.vuLe = v; sauver(); toast('Date modifiée'); };
  if (E.films[id]) lierNote(racine, 'film', n => { E.films[id].note = n; }, c => { E.films[id].com = c; });
}

/* ---------- Listes perso ---------- */
function feuilleListe(item, avant) {
  const dans = l => l.items.some(i => i.type === item.type && i.id === item.id);
  const f = feuille((E.listes.length ? E.listes.map(l => '<button type="button" class="choix' + (dans(l) ? ' on' : '') + '" data-liste="' + l.id + '">' + I('liste') + '<span><b>' + esc(l.nom) + '</b><small>' + pluriel(l.items.length, 'titre') + '</small></span>' + (dans(l) ? I('vu', 18) : '') + '</button>').join('') : '<p class="discret">Aucune liste pour l’instant.</p>') +
    '<div class="nouvelle-liste"><label class="cache" for="nl">Nom de la nouvelle liste</label><input id="nl" class="champ" placeholder="Nouvelle liste (ex. À voir à Noël)"><button type="button" class="btn plein" id="creer">Créer</button></div>', { titre: 'Ajouter à une liste' });
  $$('[data-liste]', f).forEach(b => b.onclick = () => {
    const l = E.listes.find(x => x.id === b.dataset.liste);
    if (dans(l)) l.items = l.items.filter(i => !(i.type === item.type && i.id === item.id));
    else { avant && avant(); l.items.unshift(Object.assign({}, item)); }
    sauver(); feuilleListe(item, avant);
  });
  $('#creer', f).onclick = () => { const n = $('#nl', f).value.trim(); if (!n) { $('#nl', f).focus(); return; } avant && avant(); E.listes.push({ id: uid(), nom: n, items: [Object.assign({}, item)] }); sauver(); fermerFeuille(); toast('Ajouté à « ' + n + ' »'); };
}
function pageListes() {
  let h = '<header class="entete page"><button type="button" class="icone-btn" data-retour aria-label="Retour">' + I('retour') + '</button><h1>Mes listes</h1></header><div class="contenu">';
  if (!E.listes.length) h += '<div class="vide-msg"><p class="grand">Aucune liste</p><p>Depuis la fiche d’une série ou d’un film, touche « Liste » pour en créer une.</p></div>';
  h += E.listes.map(l => '<button type="button" class="ligne-lien" data-page="liste:' + l.id + '">' + I('liste') + '<span>' + esc(l.nom) + ' <small class="discret">· ' + pluriel(l.items.length, 'titre') + '</small></span>' + I('fleche', 18) + '</button>').join('');
  return h + '</div>';
}
function pageListe(lid) {
  const l = E.listes.find(x => x.id === lid);
  if (!l) return pageListes();
  let h = '<header class="entete page"><button type="button" class="icone-btn" data-retour aria-label="Retour">' + I('retour') + '</button><h1>' + esc(l.nom) + '</h1><button type="button" class="icone-btn" id="menu-liste" aria-label="Modifier la liste">' + I('reglages') + '</button></header><div class="contenu">';
  if (!l.items.length) h += '<p class="discret centre">Cette liste est vide.</p>';
  h += '<div class="grille">' + l.items.map((i, n) => '<div class="affiche-cont"><button type="button" class="affiche-btn" ' + (i.type === 'tv' ? 'data-serie' : 'data-film') + '="' + i.id + '">' + image(i.poster, 'w342', 'affiche', i.nom) + '<span class="affiche-nom">' + esc(i.nom) + '</span><span class="affiche-sous">' + (i.type === 'tv' ? 'Série' : 'Film') + '</span></button><button type="button" class="retirer-item" data-retirer-item="' + n + '" aria-label="Retirer ' + esc(i.nom) + ' de la liste">' + I('croix', 14) + '</button></div>').join('') + '</div>';
  return h + '</div>';
}
function lierListe(racine, lid) {
  const l = E.listes.find(x => x.id === lid); if (!l) return;
  $$('[data-retirer-item]', racine).forEach(b => b.onclick = () => { const i = l.items.splice(Number(b.dataset.retirerItem), 1)[0]; sauver(); rendre(); toast(i.nom + ' retiré', { texte: 'Annuler', f: () => { l.items.splice(Number(b.dataset.retirerItem), 0, i); sauver(); rendre(); } }); });
  const m = $('#menu-liste', racine);
  if (m) m.onclick = () => {
    const f = feuille('<label class="etiquette" for="nom-liste">Nom</label><input id="nom-liste" class="champ" value="' + esc(l.nom) + '"><div class="boutons"><button type="button" class="btn danger" id="suppr">Supprimer la liste</button><button type="button" class="btn plein" id="ok">Enregistrer</button></div>', { titre: 'Modifier la liste' });
    $('#ok', f).onclick = () => { const n = $('#nom-liste', f).value.trim(); if (n) l.nom = n; sauver(); fermerFeuille(); rendre(); };
    $('#suppr', f).onclick = () => { fermerFeuille(); confirmer('Supprimer la liste « ' + l.nom + ' » ? Les séries et films restent dans l’appli.', () => { E.listes = E.listes.filter(x => x !== l); sauver(); retour(); }, 'Supprimer'); };
  };
}
