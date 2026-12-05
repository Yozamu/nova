# Plan de refonte — Nova Drill Control

> Fork : `Yozamu/nova` (origin) · original : `olanga/nova` (upstream, consulté pour reporter ses changements à la main).
> Statut : **phases 0 à 6 réalisées** et fusionnées dans `main` (5 décembre 2026, PR #1). Reste : l'essai avec le
> robot ([TEST_ROBOT.md](TEST_ROBOT.md)) et les corrections qui en sortiront.

### Écarts par rapport au plan initial

- Les exercices perso ont un seul niveau (le même pour 1/2/3) : c'est ce qui corrige le bug de l'exercice vide.
  Un exercice partagé ou importé garde ses trois niveaux s'il en a.
- Les valeurs exactes des presets d'usine (tr/min, fréquence) sont conservées tant que la balle n'est pas
  modifiée : un exercice d'usine ouvert puis enregistré sans changement reste identique à l'original.
- Le dossier « Custom A/B/C » reste créé par défaut ; on peut en ajouter, renommer, supprimer (vides).
- Les liens de partage ouvrent l'app web ; dans l'app Android on les importe en collant le lien ou en scannant
  le QR code (pas de lien profond, qui demanderait un domaine à soi).

## 1. Objectifs et décisions actées

| Sujet                | Décision                                                                                     |
| -------------------- | -------------------------------------------------------------------------------------------- |
| Cibles               | PWA web (GitHub Pages) + **app Android** (Capacitor). Pas d'iOS, pas d'Electron.             |
| Stack                | React + Vite + TypeScript (strict).                                                          |
| Lien avec l'original | Coupé assumé ; `upstream` sert à voir ses commits et les reporter à la main.                 |
| Protocole robot      | Porté **à l'octet près**, verrouillé par des tests « golden » contre le code d'origine.      |
| Serveur externe      | **Aucun.** Le partage par code (`nova.varandal.de`) est retiré.                              |
| Partage d'exercices  | Lien autonome (exercice compressé dans le `#` de l'URL) + QR code + menu de partage Android. |
| Sauvegarde           | Un fichier JSON versionné, à sections optionnelles (export complet ou partiel).              |
| Synchro cloud        | Non (export/import JSON pour passer d'un appareil à l'autre).                                |

## 2. Stack et librairies

| Besoin          | Choix                                                                                                    | Pourquoi                                                                                                   |
| --------------- | -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| UI              | React 19 + Vite                                                                                          | demandé, écosystème standard                                                                               |
| Langage         | TypeScript `strict`                                                                                      | le protocole et les données gagnent beaucoup à être typés                                                  |
| État            | Zustand                                                                                                  | léger, sans boilerplate, testable hors React                                                               |
| Validation      | zod                                                                                                      | schémas du stockage, de l'import JSON, des liens de partage                                                |
| Stockage        | IndexedDB via `idb`                                                                                      | pas de limite des 5 Mo de localStorage, écritures par domaine ; fonctionne aussi dans la WebView Capacitor |
| Bluetooth       | `@capacitor-community/bluetooth-le`                                                                      | **une seule API** : natif sur Android, Web Bluetooth dans le navigateur                                    |
| Glisser-déposer | `@dnd-kit`                                                                                               | tactile correct (le DnD HTML5 actuel marche mal au doigt)                                                  |
| Styles          | CSS Modules + variables CSS (thèmes actuels portés)                                                      | pas besoin de Tailwind pour une app de cette taille                                                        |
| i18n            | dictionnaire maison typé (FR/EN)                                                                         | 2 langues, pas besoin de `i18next`                                                                         |
| QR              | `qrcode` (génération) ; lecture via l'appareil photo / `BarcodeDetector` puis plugin ML Kit côté Android |                                                                                                            |
| PWA             | `vite-plugin-pwa`                                                                                        | remplace le service worker écrit à la main (gestion des mises à jour)                                      |
| Tests           | Vitest + Testing Library + fake timers                                                                   |                                                                                                            |
| Mobile          | Capacitor 7 + `@capacitor-community/keep-awake`, `@capacitor/share`, `@capacitor/filesystem`             |                                                                                                            |

## 3. Architecture cible

```
src/
  protocol/        # PUR, sans DOM : tout ce qui part vers / vient du robot
    constants.ts   #   UUIDs, SALT, MSG_DONE, commandes (stop, pause, init…)
    handshake.ts   #   machine à états de l'authentification (MD5 + sel)
    packets.ts     #   packBall, buildDrillPacket, buildTestBallPacket
    physics.ts     #   vitesse/effet ↔ tr/min, BPM ↔ fréquence, SPIN_LIMITS
  ble/
    transport.ts   # interface : connect / write / onNotify / onDisconnect
    capacitorBle.ts# implémentation via le plugin (web + Android)
    connection.ts  # orchestre transport + handshake, reconnexion
  domain/
    drill.ts       # types Drill / Step / Ball (objets nommés, plus de tableaux positionnels)
    defaults.ts    # exercices d'usine
    runner.ts      # machine à états d'une séance (décompte, reps/temps, pause, stop) — horloge injectée
    csv.ts         # import/export CSV (anciens formats Freq et BPM, cf. converter.html)
    share.ts       # encodage/décodage des liens de partage
  storage/
    db.ts          # IndexedDB (stores par domaine)
    backup.ts      # format d'export, schémas zod, migrations
  features/        # écrans et composants React (home, drills, editor, run, settings, history…)
  i18n/
legacy/            # code d'origine, gardé pour référence et pour générer les fixtures golden
```

Règle : `protocol/` et `domain/` ne dépendent ni de React ni du DOM → testables en isolation, et c'est là que vit tout le risque.

## 4. Modèle de données

Aujourd'hui une balle est un tableau positionnel `[top, bot, height, drop, freq, reps, active, speed, spin, type, scatter]`, les exercices perso ont des clés construites à partir du nom (`cust_A_Mon_Drill_1733…`) et les données sont réparties dans 6 clés localStorage.

Nouveau modèle :

```ts
type Ball = {
  speed: number;
  spin: number;
  rotation: 'top' | 'back';
  height: number;
  drop: number;
  bpm: number;
  reps: number;
};
type Step = { active: boolean; scatter: number; variants: Ball[] }; // 1 variante = balle simple
type Drill = {
  id: string /* uuid */;
  name: string;
  folderId: string;
  levels: { 1: Step[]; 2: Step[]; 3: Step[] };
  shuffle: boolean;
  builtIn: boolean;
  createdAt: string;
  updatedAt: string;
};
```

- Les tr/min et la fréquence ne sont plus stockés : ils sont **calculés à l'envoi**. Les tests golden vérifient que les exercices d'usine (définis en tr/min) donnent exactement les mêmes octets ; si un preset ne retombe pas juste, on garde un champ `rpmOverride` pour lui.
- Identifiants UUID : renommer ou déplacer un exercice ne change plus sa clé.
- Les banques Custom A/B/C deviennent des `folders` (A, B, C créés par défaut ; renommables/ajoutables en phase UX).

## 5. Stockage et sauvegarde

**Volumétrie estimée** (une balle ≈ 80 o en JSON) :

| Donnée                            | Hypothèse                             | Taille             |
| --------------------------------- | ------------------------------------- | ------------------ |
| Exercices                         | 300 exercices × 3 niveaux × ~6 balles | ~0,5 Mo (pire cas) |
| Historique                        | 5 exercices/jour × 365 j × ~150 o     | ~0,3 Mo / an       |
| Total sur 10 ans d'usage intensif |                                       | **~3–4 Mo**        |

→ **un fichier unique ne pose pas de problème** (import/export instantané, partage facile). Ce qui poserait problème, c'est de **tout réécrire à chaque modification** : d'où la séparation côté stockage.

- **Stockage interne isolé par domaine** (stores IndexedDB) : `settings`, `drills`, `folders`, `history` (ajout seul, indexé par date), `meta`. Une balle lancée n'écrit qu'un enregistrement d'historique.
- **Les statistiques sont dérivées de l'historique** (plus de compteurs séparés qui peuvent diverger) ; un cache d'agrégats évite de tout recalculer.
- **Fichier d'export** :
  ```json
  { "format": "nova-backup", "app": "2.0.0", "exportedAt": "…",
    "sections": {
      "settings": { "v": 1, "data": { … } },
      "drills":   { "v": 1, "data": [ … ] },
      "history":  { "v": 1, "data": [ … ] } } }
  ```
  - version **par section** → chaque domaine migre indépendamment (`migrations/drills/1-to-2.ts`…).
  - toute section est optionnelle → le même format sert à la sauvegarde complète, à « exporter seulement mes exercices » ou à « seulement l'historique ».
  - import : validation zod, puis choix **remplacer** ou **fusionner** (par `id`).
  - si un jour l'historique devenait énorme, la porte est ouverte à un export historique à part ou à un `.zip`, sans changer le format.

## 6. Phases

Chaque phase se termine par une PR vers la branche `rewrite`, CI verte (lint, typecheck, tests, build).

### Phase 0 — Mise en place

- Branche `rewrite` ; code actuel déplacé dans `legacy/`.
- Scaffold Vite + React + TS, ESLint + Prettier, Vitest.
- CI GitHub Actions : lint, typecheck, tests, build.

### Phase 1 — Protocole (la plus critique)

- Port de `handshake`, `packBall`, `buildPacket`, paquet « test ball », commandes stop/pause, détection `MSG_DONE`.
- **Fixtures golden** : un script exécute les fonctions de `legacy/` (sous jsdom) sur un large jeu d'entrées (tous les exercices d'usine × 3 niveaux, valeurs limites, scatter, variantes) et enregistre les octets. Les tests comparent le nouveau code octet par octet.
- Handshake testé avec des réponses robot simulées.

### Phase 2 — Domaine et stockage

- Types, exercices d'usine, physique, runner (machine à états avec horloge injectée, testé avec fake timers).
- IndexedDB, format de sauvegarde, migrations, import/export CSV (formats `Freq` et `BPM`, ce qui intègre `converter.html`).

### Phase 3 — Interface à parité

Toutes les fonctionnalités de la §7, même ergonomie générale, thèmes portés. L'app est utilisable dans le navigateur du PC avec un robot simulé (transport factice) pour développer sans le robot.

### Phase 4 — Mise en ligne et test réel

- Déploiement GitHub Pages automatique (`/nova/`), PWA installable.
- **Test avec le robot** (checklist §9). Une fois validé : `rewrite` fusionnée dans `main`.

### Phase 5 — Améliorations UX

Ordre indicatif, à reprioriser ensemble :

1. Interface FR/EN.
2. Sauvegarde/restauration JSON.
3. Partage par lien + QR code.
4. Historique des séances (liste, détail, totaux par jour/semaine).
5. Décompte sonore / vocal, vibrations.
6. Reconnexion automatique, résumé de séance aussi en cas de coupure.
7. Dossiers d'exercices renommables, plus de limite artificielle de 100.
8. Dialogues intégrés à la place de `prompt()` / `confirm()`.

### Phase 6 — App Android (Capacitor)

- Projet Android, permissions Bluetooth (Android 12+ : `BLUETOOTH_SCAN`/`CONNECT` ; plus ancien : localisation).
- Écran allumé (keep-awake), partage natif, export de fichier, lecture de QR.
- Reconnexion automatique au dernier robot sans sélecteur.
- APK signé construit par la CI et attaché aux Releases GitHub (clé de signature dans les secrets GitHub). Installation directe, gratuite.
- (Optionnel plus tard : Play Store, 25 $ une fois.)

## 7. Fonctionnalités à conserver (inventaire de l'existant)

**Connexion** : sélection du robot, handshake, état connecté/déconnecté, journal de debug affichable.
**Réglages de séance** : niveau 1/2/3, mode répétitions ou durée, nombre/temps, pause entre répétitions (0–5 s, pas 0,1).
**Exercices** : onglets Basic / Combined / Complex / Custom A·B·C ; marqueur « R » (aléatoire) ; surlignage du dernier joué ; réordonnancement par glisser ; déplacement d'un exercice perso vers une autre banque ; création ; appui long = éditeur.
**Lecture** : décompte configurable 0–5 s (touche pour passer), anneau de progression, pause/reprise, stop, écran maintenu allumé, ordre aléatoire des balles, variantes tirées au hasard, dispersion (scatter) du point de chute.
**Éditeur** : vitesse, effet (plafonné selon la vitesse), top/back, hauteur, point de chute, BPM, reps ; activer/désactiver une balle ; variantes ; dupliquer/ajouter/supprimer/permuter les balles ; tester une balle ; tester l'exercice en boucle ; enregistrer, enregistrer sous, renommer, supprimer.
**Données** : import/export CSV, réinitialisation usine, remise à zéro des stats, thèmes (4), stats cumulées (balles, exercices, temps), résumé de séance.
**Retiré** : partage par code via serveur externe (remplacé en phase 5).

## 8. Bugs et fragilités repérés dans l'original (à corriger, à confirmer au test)

- Les exercices perso sont joués au niveau sélectionné alors que le sélecteur de niveau est masqué sur ces onglets : avec le niveau 2 ou 3 actif, un exercice perso créé au niveau 1 est vide (« no active balls to play »).
- L'export CSV des exercices perso ne contient que le niveau 1.
- Le résumé de séance ne s'affiche que sur déconnexion manuelle, pas si le robot coupe.
- Noms limités à l'ASCII (« Revers coupé » refusé) et longueur max incohérente (25 à la création, 40 dans « enregistrer sous »).
- Import CSV : séparateur `,` possible, donc un nom contenant une virgule casse la ligne.
- Glisser-déposer HTML5 peu fiable au doigt.

## 9. Stratégie de test

- **Automatique** : golden du protocole, runner (fake timers), physique, CSV, migrations, encodage des liens, parcours UI clés avec un transport BLE factice.
- **Manuel avec le robot** (je ne peux pas le faire, c'est toi) — checklist à chaque jalon : connexion + handshake, exercice en mode reps, en mode durée, pause/reprise, stop, test balle, test exercice en boucle, exercice aléatoire, variantes, scatter, coupure du robot en pleine séance, écran qui reste allumé, appli en arrière-plan.

## 10. Risques

| Risque                                                           | Parade                                                                                      |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Une erreur d'octet fait mal tirer le robot                       | golden tests exhaustifs + premier essai réel à faible vitesse                               |
| L'implémentation web du plugin BLE diffère du Web Bluetooth brut | interface `transport` : on peut brancher une implémentation Web Bluetooth directe si besoin |
| Minuteurs ralentis écran éteint / appli en arrière-plan          | keep-awake natif ; la cadence reste pilotée par les notifications du robot (`MSG_DONE`)     |
| Permissions Bluetooth Android variables selon la version         | gérées par le plugin, testées sur ton téléphone                                             |

## 11. Coûts

Tout est gratuit : GitHub (repo public, Pages, Actions), APK installé directement. Seul coût optionnel : Play Store (25 $ une fois) si un jour tu veux le publier — avec l'accord d'olanga vu l'absence de licence.
