# Clap

Appli Android pour suivre ses séries et ses films, pensée pour remplacer TV Time.

- **À regarder** : le prochain épisode de chaque série, à cocher d'un geste (glisser à gauche = vu, à droite = abandon).
- **À venir** : les sorties jour par jour, puis « Plus tard ».
- Fiches séries et films (TMDB), notes, commentaires, listes perso, statistiques et bilan de l'année.
- Notifications de sortie, alerte nouvelle saison, widget « À regarder ».
- Import de l'export TV Time, sauvegarde automatique et restauration.

Les données des séries et des films viennent de [TMDB](https://www.themoviedb.org). La clé API est fournie au build par le secret `TMDB_API_KEY` du dépôt.

Chaque push sur `main` compile l'APK et publie une release : télécharge le fichier `.apk` depuis la page **Releases**.
