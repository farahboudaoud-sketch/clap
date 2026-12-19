/* Numéro de version de Clap, calculé à partir de la dernière release publiée.
   - Moins de 3 jours depuis la dernière release : on augmente le 3e chiffre (1.0.4 → 1.0.5).
   - 3 jours ou plus sans release : on passe au chiffre du milieu suivant (1.0.5 → 1.1.0).
   - 30 jours ou plus sans release : on passe au premier chiffre suivant (1.4.2 → 2.0.0).
   Une compilation ratée ne publie rien, donc ne fait sauter aucun numéro.
   Dans le message du commit :
   - « [sans majeure] » applique la règle des 3 jours au lieu de celle du mois ;
   - « [version 1.2.3] » impose un numéro précis. */
const JOUR = 86400000;

function calculer(derniere, publieeLe, maintenant, message) {
  message = message || '';
  const force = message.match(/\[version (\d+\.\d+\.\d+)\]/);
  if (force) return force[1];
  if (!derniere) return '1.0.0';
  const [ma, mi, co] = derniere.replace(/^v/, '').split('.').map(Number);
  const jours = (maintenant - publieeLe) / JOUR;
  if (jours >= 30 && !/\[sans majeure\]/.test(message)) return (ma + 1) + '.0.0';
  if (jours >= 3) return ma + '.' + (mi + 1) + '.0';
  return ma + '.' + mi + '.' + (co + 1);
}

async function principal() {
  const depot = process.env.GITHUB_REPOSITORY;
  const r = await fetch('https://api.github.com/repos/' + depot + '/releases/latest', {
    headers: { Authorization: 'Bearer ' + process.env.GH_TOKEN, Accept: 'application/vnd.github+json' }
  });
  let tag = null, date = 0;
  if (r.ok) { const j = await r.json(); tag = j.tag_name; date = Date.parse(j.published_at); }
  else if (r.status !== 404) throw new Error('Impossible de lire la dernière release : ' + r.status);
  const v = calculer(tag, date, Date.now(), process.env.MESSAGE_COMMIT);
  console.log('Dernière release : ' + (tag || 'aucune') + ' → nouvelle version : ' + v);
  if (process.env.GITHUB_ENV) require('fs').appendFileSync(process.env.GITHUB_ENV, 'APP_VERSION=' + v + '\n');
}

if (require.main === module) principal().catch(e => { console.error(e.message); process.exit(1); });
module.exports = { calculer };
