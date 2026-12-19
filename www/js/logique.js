/* Logique pure de Clap (sans interface ni réseau), testée avec node : progression, épisode suivant,
   calendrier « À venir », statistiques, lecture de l'export TV Time, sauvegardes. */
(function (racine) {
  'use strict';

  const JOUR = 86400000;
  const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  const JOURS_C = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
  const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  const MOIS_L = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

  /* ---------- Dates (chaînes AAAA-MM-JJ, heure locale) ---------- */
  const pad = n => (n < 10 ? '0' : '') + n;
  function iso(d) { d = d || new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function versDate(s) { const [a, m, j] = String(s).split('-').map(Number); return new Date(a, (m || 1) - 1, j || 1); }
  function ecartJours(a, b) { return Math.round((versDate(b) - versDate(a)) / JOUR); }
  function ajouterJours(s, n) { const d = versDate(s); d.setDate(d.getDate() + n); return iso(d); }
  function dateCourte(s) { const d = versDate(s); return d.getDate() + ' ' + MOIS[d.getMonth()]; }
  function dateJour(s) { const d = versDate(s); return JOURS_C[d.getDay()] + ' ' + d.getDate() + ' ' + MOIS[d.getMonth()]; }
  function dateLongue(s) { const d = versDate(s); return d.getDate() + ' ' + MOIS_L[d.getMonth()] + ' ' + d.getFullYear(); }
  function ilYa(t, maintenant) {
    const j = Math.floor(((maintenant || Date.now()) - t) / JOUR);
    if (j <= 0) return "aujourd'hui";
    if (j === 1) return 'hier';
    if (j < 30) return 'il y a ' + j + ' jours';
    const m = Math.floor(j / 30);
    if (m < 12) return 'il y a ' + m + ' mois';
    const a = Math.floor(j / 365);
    return 'il y a ' + a + (a > 1 ? ' ans' : ' an');
  }
  /* Libellé d'un jour à venir : Aujourd'hui, Demain, puis le nom du jour dans la semaine */
  function libelleJour(date, auj) {
    const n = ecartJours(auj, date);
    if (n === 0) return "Aujourd'hui";
    if (n === 1) return 'Demain';
    const j = JOURS[versDate(date).getDay()];
    return j.charAt(0).toUpperCase() + j.slice(1);
  }

  /* ---------- Épisodes ---------- */
  const cle = (s, e) => s + '-' + e;
  const code = (s, e) => 'S' + pad(s) + ' | E' + pad(e);
  const codeCourt = (s, e) => 'S' + pad(s) + 'E' + pad(e);
  // Épisode compact du cache : [numéro, titre, date, durée, image, résumé]
  const ep = a => ({ e: a[0], titre: a[1] || '', date: a[2] || '', duree: a[3] || 0, image: a[4] || '', resume: a[5] || '' });

  /* Liste ordonnée des épisodes (hors épisodes spéciaux de la saison 0) */
  function episodes(d) {
    const out = [];
    if (!d || !d.saisons) return out;
    d.saisons.filter(s => s.n > 0).sort((a, b) => a.n - b.n).forEach(s => {
      (s.eps || []).forEach(a => { const x = ep(a); x.s = s.n; out.push(x); });
    });
    return out;
  }
  const estSorti = (x, auj) => !!x.date && x.date <= auj;
  function sortis(d, auj) { return episodes(d).filter(x => estSorti(x, auj)); }

  /* Prochain épisode à regarder : le premier épisode sorti et pas encore vu */
  function prochain(d, vus, auj) {
    vus = vus || {};
    return sortis(d, auj).find(x => !vus[cle(x.s, x.e)]) || null;
  }
  function restants(d, vus, auj) { vus = vus || {}; return sortis(d, auj).filter(x => !vus[cle(x.s, x.e)]).length; }
  function nbVus(d, vus) { vus = vus || {}; return episodes(d).filter(x => vus[cle(x.s, x.e)]).length; }
  function progression(d, vus, auj) {
    const tot = sortis(d, auj).length;
    const v = sortis(d, auj).filter(x => (vus || {})[cle(x.s, x.e)]).length;
    return { vus: v, total: tot, pct: tot ? Math.round(v / tot * 100) : 0 };
  }
  function dernierVu(vus) { let m = 0; Object.values(vus || {}).forEach(t => { if (t > m) m = t; }); return m; }

  /* État d'une série suivie, pour le classement dans « À regarder » et le profil */
  function etat(serie, d, vus, auj) {
    if (serie.statut === 'pause') return 'pause';
    if (serie.statut === 'abandon') return 'abandon';
    if (!d) return 'en_cours';
    const reste = restants(d, vus, auj);
    const vu = nbVus(d, vus);
    if (reste > 0) return vu === 0 ? 'pas_commencee' : 'en_cours';
    const fini = d.statut === 'Ended' || d.statut === 'Canceled';
    return fini && !d.prochain ? 'terminee' : 'a_jour';
  }

  /* Épisodes à cocher pour « tout jusqu'ici » : tous les épisodes sortis jusqu'à (s, e) inclus */
  function jusqua(d, s, e, auj) {
    return sortis(d, auj).filter(x => x.s < s || (x.s === s && x.e <= e));
  }

  /* Sorties à venir : épisodes futurs des séries suivies et films à voir pas encore sortis */
  function aVenir(entrees, auj, jours) {
    jours = jours || 7;
    const limite = ajouterJours(auj, jours);
    const futures = entrees.filter(x => x.date && x.date >= auj).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : (a.nom || '').localeCompare(b.nom || ''));
    const groupes = [];
    const parJour = {};
    futures.filter(x => x.date < limite).forEach(x => {
      if (!parJour[x.date]) { parJour[x.date] = { date: x.date, titre: libelleJour(x.date, auj), sousTitre: ecartJours(auj, x.date) < 2 ? dateJour(x.date) : dateCourte(x.date), items: [] }; groupes.push(parJour[x.date]); }
      parJour[x.date].items.push(x);
    });
    // Plus tard : une seule ligne par série (la première sortie connue)
    const vu = {};
    const plusTard = futures.filter(x => x.date >= limite).filter(x => { const k = x.type + x.id; if (vu[k]) return false; vu[k] = 1; return true; });
    return { jours: groupes, plusTard };
  }

  /* Regroupe plusieurs épisodes d'une même série sortis le même jour (sortie d'une saison entière) */
  function regrouper(items) {
    const out = []; const idx = {};
    items.forEach(x => {
      if (x.type !== 'tv') { out.push(x); return; }
      const k = x.id + '|' + x.date;
      if (idx[k] == null) { idx[k] = out.length; out.push(Object.assign({ nb: 1, eMax: x.e }, x)); }
      else { const g = out[idx[k]]; g.nb++; g.eMax = Math.max(g.eMax, x.e); g.e = Math.min(g.e, x.e); }
    });
    return out;
  }

  /* ---------- Statistiques (à partir du journal des visionnages) ---------- */
  function stats(journal, annee, infos) {
    infos = infos || {};
    const mois = new Array(12).fill(0);
    const parSerie = {}; const parGenre = {};
    let minutes = 0, episodesVus = 0, filmsVus = 0, minSeries = 0, minFilms = 0;
    (journal || []).forEach(j => {
      const d = new Date(j.t);
      if (annee && d.getFullYear() !== annee) return;
      const m = j.min || 0;
      minutes += m;
      mois[d.getMonth()] += m;
      if (j.m) { filmsVus++; minFilms += m; } else { episodesVus++; minSeries += m; }
      const k = (j.m ? 'm' : 't') + (j.m || j.id);
      parSerie[k] = (parSerie[k] || 0) + m;
      const g = (infos[k] && infos[k].genres) || [];
      g.forEach(n => { parGenre[n] = (parGenre[n] || 0) + m; });
    });
    const totalGenres = Object.values(parGenre).reduce((a, b) => a + b, 0) || 1;
    const genres = Object.entries(parGenre).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([n, v]) => ({ nom: n, pct: Math.round(v / totalGenres * 100) }));
    const top = Object.entries(parSerie).filter(([k]) => k[0] === 't').sort((a, b) => b[1] - a[1])[0];
    return {
      minutes, minSeries, minFilms, heures: Math.round(minutes / 60), episodes: episodesVus, films: filmsVus,
      mois: mois.map(m => Math.round(m / 60)), genres,
      top: top ? { id: Number(top[0].slice(1)), heures: Math.round(top[1] / 60) } : null
    };
  }
  /* Découpe un temps en années, mois (30 jours), jours et heures, comme TV Time */
  function decomposer(min) {
    let h = Math.floor((min || 0) / 60);
    const ans = Math.floor(h / (24 * 365)); h -= ans * 24 * 365;
    const mois = Math.floor(h / (24 * 30)); h -= mois * 24 * 30;
    const jours = Math.floor(h / 24); h -= jours * 24;
    return { ans, mois, jours, heures: h };
  }
  function dureeLisible(min) {
    const h = Math.floor(min / 60);
    const j = Math.floor(h / 24);
    if (j >= 1) return j + (j > 1 ? ' jours' : ' jour') + ' et ' + (h % 24) + ' h';
    return h + ' h ' + pad(min % 60);
  }

  /* ---------- Lecture de l'export TV Time (fichiers CSV, éventuellement dans un zip) ---------- */
  function lireCSV(texte) {
    const lignes = []; let champ = ''; let ligne = []; let guil = false;
    texte = String(texte).replace(/^\uFEFF/, '');
    // Séparateur : virgule, point-virgule ou tabulation selon la première ligne
    const tete = texte.split(/\r?\n/)[0] || '';
    const compte = c => (tete.match(new RegExp('\\' + c, 'g')) || []).length;
    const sep = [',', ';', '\t'].sort((a, b) => compte(b) - compte(a))[0];
    for (let i = 0; i < texte.length; i++) {
      const c = texte[i];
      if (guil) {
        if (c === '"') { if (texte[i + 1] === '"') { champ += '"'; i++; } else guil = false; }
        else champ += c;
      } else if (c === '"') guil = true;
      else if (c === sep) { ligne.push(champ); champ = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && texte[i + 1] === '\n') i++;
        ligne.push(champ); champ = '';
        if (ligne.length > 1 || ligne[0] !== '') lignes.push(ligne);
        ligne = [];
      } else champ += c;
    }
    if (champ !== '' || ligne.length) { ligne.push(champ); lignes.push(ligne); }
    if (!lignes.length) return [];
    const entetes = lignes[0].map(h => h.trim().toLowerCase());
    return lignes.slice(1).map(l => { const o = {}; entetes.forEach((h, i) => { o[h] = (l[i] || '').trim(); }); return o; });
  }

  const premiere = (o, noms) => { for (const n of noms) if (o[n] != null && o[n] !== '') return o[n]; return ''; };
  const numero = v => (/^\d+$/.test(String(v).trim()) ? Number(v) : null);
  function dateTV(v) {
    if (!v) return 0;
    const s = String(v).trim();
    if (/^\d{10}$/.test(s)) return Number(s) * 1000;
    if (/^\d{13}$/.test(s)) return Number(s);
    const t = Date.parse(s.replace(' ', 'T') + (/[zZ]|[+-]\d\d:?\d\d$/.test(s) ? '' : 'Z'));
    return isNaN(t) ? 0 : t;
  }

  /* Analyse tolérante : les colonnes sont reconnues par leur nom, quel que soit le fichier.
     Formats connus : export TV Time en un seul fichier (type, media_type, tmdb_id, imdb_id, tvdb_id, title, year,
     season, episode, watched_at, rating) et ancien export en plusieurs fichiers (followed_tv_show.csv, seen_episode.csv…). */
  function analyserTvTime(fichiers) {
    const series = {}; const episodesVus = {}; const films = {};
    const ajouterSerie = (k, x) => {
      if (!series[k]) series[k] = { tvdb: null, tmdb: null, imdb: '', nom: '', suivie: false, t: 0, premierVu: 0, saisonMax: 0, note: 0 };
      const s = series[k];
      ['tvdb', 'tmdb', 'imdb', 'nom'].forEach(c => { if (!s[c] && x[c]) s[c] = x[c]; });
      if (x.suivie) s.suivie = true;
      if (x.t && (!s.premierVu || x.t < s.premierVu)) s.premierVu = x.t;
      if (x.saison && x.saison > s.saisonMax) s.saisonMax = x.saison;
      if (x.note) s.note = x.note;
      return s;
    };
    Object.keys(fichiers).forEach(nom => {
      if (!/\.csv$/i.test(nom)) return;
      const n = nom.toLowerCase();
      lireCSV(fichiers[nom]).forEach(o => {
        const media = premiere(o, ['media_type', 'entity_type', 'object_type']).toLowerCase();
        const action = premiere(o, ['type', 'action', 'list']).toLowerCase();
        const aVoir = /watchlist|to_watch|want|a_voir/.test(action + ' ' + n);
        const nomFilm = premiere(o, ['movie_name', 'movie_title', 'film_name']);
        const titre = premiere(o, ['title', 'name']);
        const nomSerie = premiere(o, ['tv_show_name', 'show_name', 'series_name', 'serie_name', 'tv_show_title', 'show_title']) || (media === 'episode' || media === 'show' || media === 'tv' || media === 'series' ? titre : '');
        const tmdb = numero(premiere(o, ['tmdb_id', 'tmdb']));
        const imdb = premiere(o, ['imdb_id', 'imdb']);
        const tvdb = numero(premiere(o, ['tvdb_id', 'tvdb']));
        const idSerie = numero(premiere(o, ['tv_show_id', 'show_id', 'series_id', 'serie_id', 's_id', 'tvdb_show_id', 'tvdb_series_id']));
        const idEp = numero(premiere(o, ['episode_id', 'ep_id', 'tvdb_episode_id', 'tvdb_ep_id']));
        const saison = numero(premiere(o, ['episode_season_number', 'season_number', 'season', 'season_num']));
        const num = numero(premiere(o, ['episode_number', 'episode', 'ep_number', 'number', 'episode_num']));
        const t = dateTV(premiere(o, ['watched_at', 'seen_at', 'created_at', 'updated_at', 'date']));
        const brut = Number(premiere(o, ['rating', 'note']));
        const note = brut ? Math.max(1, Math.min(5, Math.round(brut > 5 ? brut / 2 : brut))) : 0;

        // Films
        if (media === 'movie' || media === 'film' || nomFilm || (!media && /movie|film/.test(n))) {
          const titreFilm = nomFilm || titre;
          if (!titreFilm && !tmdb && !imdb) return;
          const k = tmdb ? 't' + tmdb : imdb ? 'i' + imdb : 'n' + titreFilm.toLowerCase() + '|' + premiere(o, ['year']);
          const ex = films[k] || {};
          films[k] = { titre: titreFilm || ex.titre, annee: numero((premiere(o, ['year', 'release_date']) || '').slice(0, 4)) || ex.annee || null, tmdb: tmdb || ex.tmdb || null, imdb: imdb || ex.imdb || '', tvdb: numero(premiere(o, ['tvdb_movie_id', 'movie_id'])) || tvdb || ex.tvdb || null, vu: (!aVoir) || !!ex.vu, t: ex.t && (!t || ex.t < t) ? ex.t : t, note: note || ex.note || 0 };
          return;
        }
        const estEp = media === 'episode' || idEp || (saison != null && num != null);
        const cleS = idSerie ? 'i' + idSerie : (media === 'episode' || !estEp) && (tmdb || tvdb) && !estEp ? (tmdb ? 't' + tmdb : 'v' + tvdb) : nomSerie ? 'n' + nomSerie.toLowerCase() : null;
        // Séries suivies sans épisode
        if (!estEp) {
          if (!cleS) return;
          ajouterSerie(cleS, { tvdb: idSerie || tvdb, tmdb, imdb, nom: nomSerie || titre, suivie: /follow|suivi/.test(n) || !!media, t, note });
          return;
        }
        // Épisodes vus
        if (aVoir) return;
        if (cleS) ajouterSerie(cleS, { tvdb: idSerie, nom: nomSerie, suivie: true, t, saison });
        const k = idEp ? 'e' + idEp : (cleS || '?') + '|' + saison + '|' + num;
        const ex = episodesVus[k];
        if (!ex || (t && t < ex.t)) episodesVus[k] = { tvdb: idEp, serie: cleS, serieTvdb: idSerie, serieNom: nomSerie, s: saison, e: num, t: t || (ex && ex.t) || 0 };
      });
    });
    return {
      series: Object.keys(series).map(k => Object.assign({ cle: k }, series[k])).filter(s => s.suivie || s.tvdb || s.tmdb),
      episodes: Object.values(episodesVus),
      films: Object.values(films).filter(f => f.titre || f.tvdb || f.tmdb || f.imdb)
    };
  }

  /* Choisit le bon résultat de recherche pour une série connue seulement par son titre :
     même titre (sans accents ni casse) de préférence, et déjà diffusée quand l'épisode a été vu */
  const simplifier = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  function meilleurResultat(resultats, titre, premierVu, annee) {
    if (!resultats || !resultats.length) return null;
    const anneeVue = premierVu ? new Date(premierVu).getFullYear() : 9999;
    const possibles = resultats.filter(r => !r.annee || Number(r.annee) <= anneeVue);
    const liste = possibles.length ? possibles : resultats;
    const t = simplifier(titre);
    const exact = liste.filter(r => simplifier(r.nom) === t || simplifier(r.original) === t);
    const parAnnee = l => annee ? (l.find(r => Number(r.annee) === annee) || l.find(r => Math.abs(Number(r.annee) - annee) <= 1)) : null;
    return parAnnee(exact) || exact[0] || parAnnee(liste) || liste[0];
  }

  /* ---------- Sauvegarde ---------- */
  function emballer(donnees, maintenant) { return { app: 'clap', format: 1, exporteLe: new Date(maintenant || Date.now()).toISOString(), donnees }; }
  function deballer(objet) {
    if (!objet || typeof objet !== 'object') throw new Error('Ce fichier n’est pas une sauvegarde Clap');
    const d = objet.app === 'clap' ? objet.donnees : (objet.series && objet.vus ? objet : null);
    if (!d || typeof d.series !== 'object' || typeof d.vus !== 'object') throw new Error('Ce fichier n’est pas une sauvegarde Clap');
    return d;
  }

  const L = {
    iso, versDate, ecartJours, ajouterJours, dateCourte, dateJour, dateLongue, ilYa, libelleJour, pad, MOIS, MOIS_L,
    cle, code, codeCourt, ep, episodes, sortis, prochain, restants, nbVus, progression, dernierVu, etat, jusqua,
    aVenir, regrouper, stats, decomposer, dureeLisible, lireCSV, dateTV, analyserTvTime, meilleurResultat, simplifier, emballer, deballer
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = L;
  else racine.L = L;
})(typeof window !== 'undefined' ? window : globalThis);
