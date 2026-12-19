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
    let minutes = 0, episodesVus = 0, filmsVus = 0;
    (journal || []).forEach(j => {
      const d = new Date(j.t);
      if (annee && d.getFullYear() !== annee) return;
      const m = j.min || 0;
      minutes += m;
      mois[d.getMonth()] += m;
      if (j.m) filmsVus++; else episodesVus++;
      const k = (j.m ? 'm' : 't') + (j.m || j.id);
      parSerie[k] = (parSerie[k] || 0) + m;
      const g = (infos[k] && infos[k].genres) || [];
      g.forEach(n => { parGenre[n] = (parGenre[n] || 0) + m; });
    });
    const totalGenres = Object.values(parGenre).reduce((a, b) => a + b, 0) || 1;
    const genres = Object.entries(parGenre).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([n, v]) => ({ nom: n, pct: Math.round(v / totalGenres * 100) }));
    const top = Object.entries(parSerie).filter(([k]) => k[0] === 't').sort((a, b) => b[1] - a[1])[0];
    return {
      minutes, heures: Math.round(minutes / 60), episodes: episodesVus, films: filmsVus,
      mois: mois.map(m => Math.round(m / 60)), genres,
      top: top ? { id: Number(top[0].slice(1)), heures: Math.round(top[1] / 60) } : null
    };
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

  /* Analyse tolérante : les colonnes sont reconnues par leur nom, quel que soit le fichier */
  function analyserTvTime(fichiers) {
    const series = {}; const episodesVus = {}; const films = {};
    Object.keys(fichiers).forEach(nom => {
      if (!/\.csv$/i.test(nom)) return;
      const n = nom.toLowerCase();
      const lignes = lireCSV(fichiers[nom]);
      lignes.forEach(o => {
        const type = premiere(o, ['entity_type', 'type', 'object_type']).toLowerCase();
        const nomFilm = premiere(o, ['movie_name', 'movie_title', 'film_name']);
        const idSerie = numero(premiere(o, ['tv_show_id', 'show_id', 'series_id', 'serie_id', 's_id', 'tvdb_show_id', 'tvdb_series_id']));
        const nomSerie = premiere(o, ['tv_show_name', 'show_name', 'series_name', 'serie_name', 'tv_show_title']);
        const idEp = numero(premiere(o, ['episode_id', 'ep_id', 'tvdb_episode_id', 'tvdb_ep_id']));
        const saison = numero(premiere(o, ['episode_season_number', 'season_number', 'season', 'season_num']));
        const num = numero(premiere(o, ['episode_number', 'ep_number', 'number', 'episode_num']));
        const t = dateTV(premiere(o, ['watched_at', 'seen_at', 'created_at', 'updated_at', 'date']));
        if (type === 'movie' || nomFilm || /movie|film/.test(n)) {
          const titre = nomFilm || premiere(o, ['name', 'title']);
          if (!titre && !numero(premiere(o, ['movie_id', 'tvdb_movie_id', 'tmdb_id']))) return;
          const k = (titre || '').toLowerCase() || premiere(o, ['movie_id']);
          const vu = !/watchlist|to_watch|a_voir/.test(n) && !/watchlist|to_watch|want/.test(type);
          const ex = films[k];
          films[k] = { titre: titre, annee: numero((premiere(o, ['release_date', 'year']) || '').slice(0, 4)), tvdb: numero(premiere(o, ['tvdb_movie_id', 'movie_id'])), tmdb: numero(premiere(o, ['tmdb_id'])), vu: vu || (ex && ex.vu), t: t || (ex && ex.t) || 0 };
          return;
        }
        if (idSerie || nomSerie) {
          const k = idSerie ? 'i' + idSerie : 'n' + nomSerie.toLowerCase();
          if (!series[k]) series[k] = { tvdb: idSerie, nom: nomSerie, suivie: false, t: 0 };
          if (!series[k].nom && nomSerie) series[k].nom = nomSerie;
          if (/follow|suivi/.test(n) && !idEp) { series[k].suivie = true; series[k].t = series[k].t || t; }
        }
        if (idEp || (saison != null && num != null && (idSerie || nomSerie))) {
          if (/watchlist|to_watch/.test(n)) return;
          const k = idEp ? 'e' + idEp : (idSerie || nomSerie.toLowerCase()) + '|' + saison + '|' + num;
          const ex = episodesVus[k];
          if (!ex || (t && t < ex.t)) episodesVus[k] = { tvdb: idEp, serieTvdb: idSerie, serieNom: nomSerie, s: saison, e: num, t: t || (ex && ex.t) || 0 };
        }
      });
    });
    // Toute série avec un épisode vu est suivie
    Object.values(episodesVus).forEach(x => {
      const k = x.serieTvdb ? 'i' + x.serieTvdb : (x.serieNom ? 'n' + x.serieNom.toLowerCase() : null);
      if (k && !series[k]) series[k] = { tvdb: x.serieTvdb, nom: x.serieNom, suivie: true, t: 0 };
      else if (k) series[k].suivie = true;
    });
    return {
      series: Object.values(series).filter(s => s.suivie || s.tvdb),
      episodes: Object.values(episodesVus),
      films: Object.values(films).filter(f => f.titre || f.tvdb || f.tmdb)
    };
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
    aVenir, regrouper, stats, dureeLisible, lireCSV, dateTV, analyserTvTime, emballer, deballer
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = L;
  else racine.L = L;
})(typeof window !== 'undefined' ? window : globalThis);
