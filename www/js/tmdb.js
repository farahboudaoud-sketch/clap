/* Accès à TMDB avec un cache local (IndexedDB) pour que l'appli reste rapide et utilisable hors connexion. */
'use strict';

const TMDB = (() => {
  const BASE = 'https://api.themoviedb.org/3';
  const IMG = 'https://image.tmdb.org/t/p/';
  const HEURE = 3600000;

  /* ---------- Petit magasin clé → valeur dans IndexedDB ---------- */
  let dbp = null;
  function db() {
    if (dbp) return dbp;
    dbp = new Promise((ok, ko) => {
      if (!window.indexedDB) return ko(new Error('pas d’IndexedDB'));
      const r = indexedDB.open('clap-cache', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => ok(r.result);
      r.onerror = () => ko(r.error);
    });
    return dbp;
  }
  const memoire = {};
  async function lireCache(k) {
    if (memoire[k]) return memoire[k];
    try {
      const d = await db();
      return await new Promise(ok => { const r = d.transaction('kv').objectStore('kv').get(k); r.onsuccess = () => { if (r.result) memoire[k] = r.result; ok(r.result || null); }; r.onerror = () => ok(null); });
    } catch (e) { return null; }
  }
  async function ecrireCache(k, v) {
    memoire[k] = v;
    try { const d = await db(); d.transaction('kv', 'readwrite').objectStore('kv').put(v, k); } catch (e) { /* le cache mémoire suffit */ }
  }
  const enMemoire = k => memoire[k] || null;

  /* ---------- Requêtes ---------- */
  function cle() { return ((window.E && E.reglages && E.reglages.tmdb) || (window.CLAP_CONFIG || {}).tmdb || '').trim(); }
  const aUneCle = () => !!cle();
  let enVol = 0; const file = [];
  function limiter(f) {
    return new Promise((ok, ko) => {
      const lancer = () => { enVol++; f().then(ok, ko).finally(() => { enVol--; if (file.length) file.shift()(); }); };
      if (enVol < 6) lancer(); else file.push(lancer);
    });
  }
  async function get(chemin, params) {
    const k = cle();
    if (!k) throw new Error('CLE');
    const p = new URLSearchParams(Object.assign({ language: 'fr-FR' }, params || {}));
    const entetes = { Accept: 'application/json' };
    if (k.startsWith('eyJ')) entetes.Authorization = 'Bearer ' + k; else p.set('api_key', k);
    return limiter(async () => {
      for (let essai = 0; essai < 3; essai++) {
        const r = await fetch(BASE + chemin + '?' + p.toString(), { headers: entetes });
        if (r.status === 429) { await new Promise(s => setTimeout(s, 1200 * (essai + 1))); continue; }
        if (r.status === 401) throw new Error('CLE_INVALIDE');
        if (!r.ok) throw new Error('TMDB ' + r.status);
        return r.json();
      }
      throw new Error('TMDB occupé');
    });
  }

  const img = (chemin, taille) => chemin ? IMG + (taille || 'w342') + chemin : '';

  /* ---------- Séries : détails compacts avec tous les épisodes ---------- */
  function compacterSerie(j, saisons) {
    const prochain = j.next_episode_to_air ? { s: j.next_episode_to_air.season_number, e: j.next_episode_to_air.episode_number, date: j.next_episode_to_air.air_date || '' } : null;
    const dureeType = (j.episode_run_time && j.episode_run_time[0]) || 40;
    return {
      id: j.id, nom: j.name || j.original_name, original: j.original_name, poster: j.poster_path || '', fond: j.backdrop_path || '',
      resume: j.overview || '', genres: (j.genres || []).map(g => g.name), chaines: (j.networks || []).map(n => n.name),
      statut: j.status || '', premiere: j.first_air_date || '', duree: dureeType, prochain,
      nbSaisons: j.number_of_seasons || 0, tvdb: (j.external_ids && j.external_ids.tvdb_id) || null,
      saisons: saisons.map(s => ({
        n: s.season_number, nom: s.name || ('Saison ' + s.season_number), poster: s.poster_path || '',
        eps: (s.episodes || []).map(e => [e.episode_number, e.name || '', e.air_date || '', e.runtime || dureeType, e.still_path || '', e.overview || ''])
      })),
      maj: Date.now()
    };
  }
  async function telechargerSerie(id) {
    const base = await get('/tv/' + id, { append_to_response: 'external_ids' });
    const nums = (base.seasons || []).map(s => s.season_number);
    const saisons = [];
    for (let i = 0; i < nums.length; i += 20) {
      const lot = nums.slice(i, i + 20);
      const j = await get('/tv/' + id, { append_to_response: lot.map(n => 'season/' + n).join(',') });
      lot.forEach(n => { if (j['season/' + n]) saisons.push(j['season/' + n]); });
    }
    return compacterSerie(base, saisons);
  }
  /* Détails d'une série : depuis le cache si assez récent, sinon depuis TMDB (le cache sert de secours hors ligne) */
  async function serie(id, options) {
    options = options || {};
    const k = 'tv:' + id;
    const c = await lireCache(k);
    const age = options.age == null ? 24 * HEURE : options.age;
    if (c && !options.force && Date.now() - c.maj < age) return c;
    try { const d = await telechargerSerie(id); await ecrireCache(k, d); return d; }
    catch (e) { if (c) return c; throw e; }
  }
  const serieEnCache = id => enMemoire('tv:' + id);
  const lireSerieCache = id => lireCache('tv:' + id);

  /* Compléments d'une fiche (distribution, bande-annonce, où regarder, recommandations), gardés une journée */
  async function extras(type, id) {
    const k = 'x:' + type + ':' + id;
    const c = await lireCache(k);
    if (c && Date.now() - c.maj < 24 * HEURE) return c;
    try {
      const j = await get('/' + type + '/' + id, { append_to_response: (type === 'tv' ? 'aggregate_credits' : 'credits') + ',videos,watch/providers,recommendations', include_video_language: 'fr,en,null' });
      const credits = j.aggregate_credits || j.credits || {};
      const fr = ((j['watch/providers'] || {}).results || {}).FR || {};
      const prov = l => (l || []).map(p => ({ nom: p.provider_name, logo: p.logo_path }));
      const videos = ((j.videos || {}).results || []).filter(v => v.site === 'YouTube' && (v.type === 'Trailer' || v.type === 'Teaser'));
      videos.sort((a, b) => (b.iso_639_1 === 'fr') - (a.iso_639_1 === 'fr') || (b.type === 'Trailer') - (a.type === 'Trailer'));
      const x = {
        casting: (credits.cast || []).slice(0, 12).map(p => ({ nom: p.name, role: p.character || ((p.roles || [])[0] || {}).character || '', photo: p.profile_path || '' })),
        video: videos[0] ? videos[0].key : '',
        ou: { abonnement: prov(fr.flatrate), location: prov(fr.rent), achat: prov(fr.buy), gratuit: prov((fr.free || []).concat(fr.ads || [])), lien: fr.link || '' },
        recos: ((j.recommendations || {}).results || []).slice(0, 12).map(r => resultat(r, type)),
        maj: Date.now()
      };
      await ecrireCache(k, x);
      return x;
    } catch (e) { if (c) return c; throw e; }
  }

  /* ---------- Films ---------- */
  async function film(id, options) {
    options = options || {};
    const k = 'mv:' + id;
    const c = await lireCache(k);
    if (c && !options.force && Date.now() - c.maj < 7 * 24 * HEURE) return c;
    try {
      const j = await get('/movie/' + id, { append_to_response: 'release_dates' });
      const frs = ((j.release_dates || {}).results || []).find(r => r.iso_3166_1 === 'FR');
      const sortieFR = frs ? (frs.release_dates.map(r => (r.release_date || '').slice(0, 10)).sort()[0] || '') : '';
      const d = { id: j.id, titre: j.title || j.original_title, poster: j.poster_path || '', fond: j.backdrop_path || '', resume: j.overview || '', genres: (j.genres || []).map(g => g.name), duree: j.runtime || 0, sortie: sortieFR || j.release_date || '', annee: (j.release_date || '').slice(0, 4), maj: Date.now() };
      await ecrireCache(k, d);
      return d;
    } catch (e) { if (c) return c; throw e; }
  }
  const filmEnCache = id => enMemoire('mv:' + id);

  /* ---------- Recherche, tendances, correspondances TV Time ---------- */
  function resultat(r, type) {
    type = r.media_type || type;
    return { type, id: r.id, nom: r.name || r.title || r.original_name || r.original_title, original: r.original_name || r.original_title || '', annee: (r.first_air_date || r.release_date || '').slice(0, 4), poster: r.poster_path || '', fond: r.backdrop_path || '', resume: r.overview || '' };
  }
  async function chercher(q, type) {
    const j = await get('/search/' + (type || 'multi'), { query: q, include_adult: 'false' });
    return (j.results || []).filter(r => (r.media_type || type) === 'tv' || (r.media_type || type) === 'movie').map(r => resultat(r, type));
  }
  async function tendances() {
    const k = 'tendances';
    const c = await lireCache(k);
    if (c && Date.now() - c.maj < 12 * HEURE) return c.liste;
    try {
      const j = await get('/trending/all/week');
      const liste = (j.results || []).filter(r => r.media_type === 'tv' || r.media_type === 'movie').map(r => resultat(r));
      await ecrireCache(k, { maj: Date.now(), liste });
      return liste;
    } catch (e) { if (c) return c.liste; throw e; }
  }
  /* Liste générique (tendances, découverte, mieux notées…) gardée quelques heures en cache */
  async function liste(chemin, params, type, heures) {
    const k = 'l:' + chemin + '?' + new URLSearchParams(params || {}).toString();
    const c = await lireCache(k);
    if (c && Date.now() - c.maj < (heures || 12) * HEURE) return c.liste;
    try {
      const j = await get(chemin, params);
      const l = (j.results || []).filter(r => (r.media_type || type) === 'tv' || (r.media_type || type) === 'movie').map(r => resultat(r, type));
      await ecrireCache(k, { maj: Date.now(), liste: l });
      return l;
    } catch (e) { if (c) return c.liste; throw e; }
  }
  /* Correspondance nom de genre → identifiant TMDB (séries et films) */
  async function genres(type) {
    const k = 'genres:' + type;
    const c = await lireCache(k);
    if (c && Date.now() - c.maj < 30 * 24 * HEURE) return c.map;
    const j = await get('/genre/' + type + '/list');
    const map = {}; (j.genres || []).forEach(g => { map[g.name] = g.id; });
    await ecrireCache(k, { maj: Date.now(), map });
    return map;
  }
  async function trouverTvdb(id) { return trouver(id, 'tvdb_id'); }
  async function trouver(id, source) { return get('/find/' + id, { external_source: source }); }

  return { get, img, serie, serieEnCache, lireSerieCache, extras, film, filmEnCache, chercher, tendances, liste, genres, trouverTvdb, trouver, aUneCle, lireCache, ecrireCache };
})();
