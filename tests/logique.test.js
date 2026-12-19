/* Tests de la logique de Clap : node tests/logique.test.js */
const assert = require('assert');
const L = require('../www/js/logique.js');
let n = 0;
const test = (nom, f) => { f(); n++; console.log('ok - ' + nom); };

const serie = {
  statut: 'Returning Series', prochain: { s: 2, e: 3, date: '2026-12-22' },
  saisons: [
    { n: 0, eps: [[1, 'Spécial', '2026-01-01', 10]] },
    { n: 1, eps: [[1, 'Un', '2026-01-01', 50], [2, 'Deux', '2026-01-08', 50]] },
    { n: 2, eps: [[1, 'Trois', '2026-12-01', 45], [2, 'Quatre', '2026-12-15', 45], [3, 'Cinq', '2026-12-22', 45]] }
  ]
};
const auj = '2026-12-19';

test('épisodes ordonnés sans la saison 0', () => {
  assert.deepStrictEqual(L.episodes(serie).map(x => L.cle(x.s, x.e)), ['1-1', '1-2', '2-1', '2-2', '2-3']);
});
test('prochain épisode sorti et pas vu', () => {
  assert.strictEqual(L.cle(L.prochain(serie, { '1-1': 1 }, auj).s, L.prochain(serie, { '1-1': 1 }, auj).e), '1-2');
  assert.strictEqual(L.prochain(serie, { '1-1': 1, '1-2': 1, '2-1': 1, '2-2': 1 }, auj), null);
});
test('épisodes restants et progression', () => {
  assert.strictEqual(L.restants(serie, { '1-1': 1 }, auj), 3);
  assert.deepStrictEqual(L.progression(serie, { '1-1': 1 }, auj), { vus: 1, total: 4, pct: 25 });
});
test('états des séries', () => {
  assert.strictEqual(L.etat({}, serie, {}, auj), 'pas_commencee');
  assert.strictEqual(L.etat({}, serie, { '1-1': 1 }, auj), 'en_cours');
  assert.strictEqual(L.etat({}, serie, { '1-1': 1, '1-2': 1, '2-1': 1, '2-2': 1 }, auj), 'a_jour');
  assert.strictEqual(L.etat({ statut: 'abandon' }, serie, {}, auj), 'abandon');
  const finie = Object.assign({}, serie, { statut: 'Ended', prochain: null });
  assert.strictEqual(L.etat({}, finie, { '1-1': 1, '1-2': 1, '2-1': 1, '2-2': 1 }, '2026-12-19'), 'terminee');
});
test('tout jusqu’ici', () => {
  assert.deepStrictEqual(L.jusqua(serie, 2, 1, auj).map(x => L.cle(x.s, x.e)), ['1-1', '1-2', '2-1']);
});
test('à venir jour par jour puis plus tard', () => {
  const r = L.aVenir([
    { type: 'tv', id: 1, nom: 'A', date: '2026-12-19' },
    { type: 'tv', id: 2, nom: 'B', date: '2026-12-20' },
    { type: 'tv', id: 3, nom: 'C', date: '2026-12-22' },
    { type: 'tv', id: 4, nom: 'D', date: '2027-01-08' },
    { type: 'tv', id: 4, nom: 'D', date: '2027-01-15' },
    { type: 'tv', id: 5, nom: 'E', date: '2026-12-10' }
  ], auj, 7);
  assert.deepStrictEqual(r.jours.map(j => j.titre), ["Aujourd'hui", 'Demain', 'Mardi']);
  assert.strictEqual(r.plusTard.length, 1);
  assert.strictEqual(r.plusTard[0].date, '2027-01-08');
});
test('regroupement d’une saison sortie d’un coup', () => {
  const g = L.regrouper([{ type: 'tv', id: 1, date: 'x', s: 4, e: 1 }, { type: 'tv', id: 1, date: 'x', s: 4, e: 2 }, { type: 'tv', id: 1, date: 'x', s: 4, e: 3 }]);
  assert.strictEqual(g.length, 1); assert.strictEqual(g[0].nb, 3); assert.strictEqual(g[0].eMax, 3);
});
test('statistiques par année', () => {
  const t = Date.UTC(2026, 3, 10, 12);
  const s = L.stats([{ id: 1, s: 1, e: 1, t, min: 60 }, { id: 1, s: 1, e: 2, t, min: 60 }, { m: 9, t, min: 120 }, { id: 2, t: Date.UTC(2025, 1, 1), min: 30 }], 2026, { t1: { genres: ['Drame'] }, m9: { genres: ['Drame', 'Comédie'] } });
  assert.strictEqual(s.heures, 4); assert.strictEqual(s.episodes, 2); assert.strictEqual(s.films, 1);
  assert.strictEqual(s.mois[3], 4); assert.strictEqual(s.top.id, 1); assert.strictEqual(s.genres[0].nom, 'Drame');
});
test('lecture CSV avec guillemets', () => {
  const r = L.lireCSV('a,b\n"x, y","il dit ""oui"""\n1,2\n');
  assert.deepStrictEqual(r, [{ a: 'x, y', b: 'il dit "oui"' }, { a: '1', b: '2' }]);
});
test('analyse de l’export TV Time', () => {
  const r = L.analyserTvTime({
    'followed_tv_show.csv': 'tv_show_id,tv_show_name,created_at\n371980,Severance,2022-03-01 10:00:00\n',
    'seen_episode.csv': 'episode_id,tv_show_id,tv_show_name,episode_season_number,episode_number,created_at\n8786123,371980,Severance,1,1,2022-03-02 20:00:00\n8786124,371980,Severance,1,2,2022-03-03 20:00:00\n',
    'watched_movies.csv': 'movie_name,release_date,created_at\nDune,2021-09-15,2021-10-01 21:00:00\n'
  });
  assert.strictEqual(r.series.length, 1); assert.strictEqual(r.series[0].tvdb, 371980);
  assert.strictEqual(r.episodes.length, 2); assert.strictEqual(r.episodes[0].s, 1);
  assert.ok(r.episodes[0].t > 0);
  assert.strictEqual(r.films.length, 1); assert.strictEqual(r.films[0].titre, 'Dune'); assert.strictEqual(r.films[0].vu, true);
});
test('export TV Time en un seul fichier (titre, saison, épisode)', () => {
  const r = L.analyserTvTime({ 'tv-time-export.csv': 'type,media_type,tmdb_id,imdb_id,tvdb_id,title,year,season,episode,watched_at,rating,review\nwatch,episode,,,,Elite,,3,6,2020-04-07T13:22:19Z,,\nwatch,episode,,,,Elite,,1,1,2020-04-07T08:04:55Z,,\nwatch,episode,,,,Elite,,1,1,2020-04-08T08:04:55Z,,\nwatch,movie,,tt0810900,,High School Musical 2,2008,,,2023-03-14T11:08:19Z,8,\n' });
  assert.strictEqual(r.series.length, 1); assert.strictEqual(r.series[0].nom, 'Elite'); assert.strictEqual(r.series[0].saisonMax, 3);
  assert.strictEqual(r.episodes.length, 2);
  assert.strictEqual(r.episodes.find(x => x.s === 1).t, Date.parse('2020-04-07T08:04:55Z'));
  assert.strictEqual(r.films.length, 1); assert.strictEqual(r.films[0].imdb, 'tt0810900'); assert.strictEqual(r.films[0].annee, 2008); assert.strictEqual(r.films[0].note, 4);
});
test('choix du bon résultat de recherche', () => {
  const res = [{ id: 1, nom: 'Élite', annee: '2018' }, { id: 2, nom: 'Elite Squad', annee: '2007' }, { id: 3, nom: 'Elite', annee: '2024' }];
  assert.strictEqual(L.meilleurResultat(res, 'Elite', Date.parse('2020-04-07')).id, 1);
  assert.strictEqual(L.meilleurResultat([{ id: 5, nom: 'Aladdin', annee: '2019' }, { id: 6, nom: 'Aladdin', annee: '1992' }], 'Aladdin', 0, 1993).id, 6);
});
test('sauvegarde : emballer puis déballer', () => {
  const d = { series: {}, vus: {}, films: {} };
  assert.deepStrictEqual(L.deballer(L.emballer(d)), d);
  assert.throws(() => L.deballer({ foo: 1 }));
});
test('libellés de dates en français', () => {
  assert.strictEqual(L.dateCourte('2027-01-08'), '8 janv.');
  assert.strictEqual(L.dateJour('2026-12-19'), 'sam. 19 déc.');
  assert.strictEqual(L.code(2, 4), 'S02 | E04');
});
test('numéro de version', () => {
  const { calculer } = require('../scripts/version.js');
  assert.strictEqual(calculer(null, 0, 0, ''), '1.0.0');
  assert.strictEqual(calculer('v1.0.4', 0, 86400000, ''), '1.0.5');
});
test('temps en années, mois, jours, heures', () => {
  assert.deepStrictEqual(L.decomposer((365 * 24 + 2 * 30 * 24 + 5 * 24 + 3) * 60), { ans: 1, mois: 2, jours: 5, heures: 3 });
  assert.deepStrictEqual(L.decomposer(90), { ans: 0, mois: 0, jours: 0, heures: 1 });
});
console.log(n + ' tests réussis');
