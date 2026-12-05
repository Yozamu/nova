# Checklist de test avec le robot

Les tests automatiques vérifient que les octets envoyés sont identiques à ceux de l'app d'origine, mais rien ne
remplace un essai réel. Pour le premier essai, utiliser des balles à **vitesse faible**.

Version web : https://yozamu.github.io/nova/ (Chrome Android). Version Android : APK de la release `latest`.

## Connexion

- [ ] « Connecter le robot » ouvre la liste des appareils, le robot y apparaît, l'état passe à **Connecté**
- [ ] Journal de débogage (menu) : on voit `Handshake started` puis `Ready`
- [ ] App Android : fermer et rouvrir l'app → reconnexion automatique au dernier robot
- [ ] Éteindre le robot en pleine séance → message « Connexion perdue », résumé de séance, l'app Android
      retente la connexion quand le robot revient

## Exercices

- [ ] Push(B) niveau 1, 3 répétitions : 3 balles coupées côté revers, puis fin avec bip
- [ ] Même exercice aux niveaux 2 et 3 : vitesse/cadence plus élevées
- [ ] Mode durée 30 s : l'exercice s'arrête seul au bout de 30 s
- [ ] Pause pendant un exercice : le robot s'arrête ; Reprendre : il repart
- [ ] Stop : le robot s'arrête immédiatement
- [ ] Pause entre passages à 2 s : le délai est respecté
- [ ] Décompte : bips (et voix si activée), toucher l'anneau démarre tout de suite
- [ ] Exercice aléatoire (All Random) : l'ordre des balles change
- [ ] L'écran reste allumé pendant tout l'exercice

## Éditeur

- [ ] « Tester » sur une balle : le robot envoie une seule balle
- [ ] « Tester » (bas de l'éditeur) : l'exercice tourne en boucle jusqu'à Stop
- [ ] Variantes : le robot alterne au hasard entre les variantes d'une balle
- [ ] Dispersion : le point de chute varie autour de la valeur réglée
- [ ] Balle désactivée : elle n'est pas envoyée
- [ ] Exercice perso joué avec le niveau 3 sélectionné dans Basic : il se joue normalement (bug de l'original)

## Séance et programmes

- [ ] Intensité +20 % en pleine séance : les balles suivantes sont plus rapides ; 0 % : retour à l'identique
- [ ] Calibrage (menu) : hauteur +5 et placement +1 décalent bien toutes les balles ; remettre à 0 ensuite
- [ ] Programme de 2 exercices avec 20 s de repos : enchaînement, écran de repos, « Passer le repos »
- [ ] Bouton retour Android pendant un exercice : met en pause (ne quitte pas)
- [ ] « Maintenir pour arrêter » : un toucher court ne fait rien, un appui maintenu arrête le robot
- [ ] Exercice aléatoire : « Ce passage » montre bien l'ordre des balles lancées
- [ ] Éditeur, « Test auto » activé : le robot envoie la balle environ 1 s après chaque réglage

## Données

- [ ] Historique : chaque exercice joué apparaît avec ses balles et son temps
- [ ] Sauvegarde complète JSON puis restauration (remplacer) : tout revient à l'identique
- [ ] Export CSV puis import dans l'app d'origine (https://olanga.github.io/nova/) : mêmes exercices
- [ ] Partage : QR code scanné depuis un autre téléphone → l'exercice s'importe

Noter tout écart (balle différente, robot qui ne répond pas, etc.) avec le journal de débogage.
