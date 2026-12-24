<p align="center">
  <img src="assets/logo.png" alt="Capy Board" width="140" />
</p>

<h1 align="center">Capy Board</h1>

<p align="center">Les règles et les scores de vos jeux de société, en toute zénitude 🦫🍊</p>

Application mobile (Android, iOS) pour lire les règles de ses jeux de société et tenir la feuille de score des parties. Tout reste sur le téléphone : pas de compte, pas de serveur, ça marche hors ligne. Seule exception, facultative : la sauvegarde dans son propre Google Drive.

## Fonctionnalités

- **Bibliothèque de jeux** : on choisit ses jeux dans le catalogue (Skyjo, Capybaraka, Flip 7, Flip 7: With a Vengeance, Odin, 6 qui prend !, Le Baron, Mycelia, Service compris !, Snack Arnaque, Oh My Brain, Canardage, Uno, Uno Boomo, Armadöra, Salade 2 points, Noé, Wizard, 2 sans 3, Crack List, Crack Story, Uno No Mercy, Uno Flip, Mito, Plouf Party, Gang de Castors, Mantis, Mycelia (stratégie), Battle Gum, Silver, Love Letter) et on peut **créer les siens** depuis l'app (fiche, fin de partie, règles).
- **Accueil léger** : favoris et jeux joués récemment en tuiles, recherche dans tous les jeux ; la bibliothèque complète (tri A → Z, plus joués, récents, filtres par nombre de joueurs et durée) a son propre écran.
- **Règles** détaillées par sections, résumées d'après les livrets officiels.
- **Feuille de score** par manche, avec une aide au calcul propre à chaque jeu :
  - Skyjo : grille + « a fini la manche », doublement automatique du finisseur ;
  - Capybaraka : somme des cartes, pastèques et Fiesta, départage officiel des égalités ;
  - Flip 7 : sélection des cartes dans une fenêtre (numéros, bonus, ×2, Sauté), Flip 7 détecté seul ;
  - Flip 7: With a Vengeance : même saisie avec le 13, le Lucky 13, les malus et le ÷2 (The Zero et plancher à 0 gérés) ;
  - Odin : cartes restées en main ;
  - 6 qui prend ! et Le Baron : têtes de bœuf ;
  - Snack Arnaque : collection de chaque joueur dans une fenêtre, majorités et cartes Bonus calculées ;
  - Oh My Brain : cerveaux perdus à chaque manche, fin à 9 ;
  - Uno, Uno Flip et Uno No Mercy : points restés en main, attribués à celui qui a fini (250 par joueur éliminé dans No Mercy) ;
  - Wizard : plis annoncés et gagnés, nombre de manches selon le nombre de joueurs ;
  - 2 sans 3 : couleurs visibles, cartes cachées et bonus (bonus final calculé) ;
  - Noé : gouttes restées en main ; Armadöra : or gagné, départage au plus gros tas ;
  - Crack List et Crack Story : on coche le gagnant de chaque manche, fin à 3 ;
  - Silver : total du village, 0 ou +10 pour celui qui déclenche le décompte ;
  - Mito : cartes restées en main par type ; Gang de Castors : total des 4 cartes (manches selon le nombre de joueurs) ;
  - Mantis : cartes marquées ; Mycelia (stratégie) : points, insectes et jeton de fin, départages officiels ;
  - Love Letter : pion de la manche (partagé à égalité) et pion de l'Espionne, seuil selon le nombre de joueurs ;
  - Salade 2 points : total saisi directement ;
  - Mycelia, Service compris !, Canardage, Uno Boomo, Plouf Party et Battle Gum : jeux sans score, on désigne simplement le ou les gagnants.
- **Extensions** : choisies au lancement de la partie (Mycelia – Prisma), avec leurs règles dans un onglet à part.
- **Fin de partie automatique** (seuil de points ou nombre de manches), reprise et revanche.
- **Scores cachés** (au choix, à tout moment) : manches et totaux masqués jusqu'à la fin, puis révélation d'un coup ; la revanche garde le mode.
- **Parties en cours** sur l'accueil, pour reprendre en un toucher.
- **Profils de joueurs** (avatar, couleur) et **statistiques** : victoires, meilleur score, moyenne par jeu.
- **Avis des joueurs** (❤️ j'adore, 👍 j'aime bien, 👎 pas pour moi), donnés sur la fiche d'un jeu ou en fin de partie. Dans la bibliothèque, « Qui joue ce soir ? » garde les jeux jouables par les présents : d'abord ceux qui ne déplaisent à personne, puis les plus appréciés. Dans l'écran Joueurs, « Goûts en commun » liste les jeux que tous les joueurs cochés adorent, aiment ou rejettent.
- **Classement général** tous jeux confondus (écran Joueurs) et **calendrier** des journées de jeu, avec le meilleur joueur de chaque jour et le champion du mois.
- **Boîte à outils** (🧰 sur l'accueil et dans une partie) : dés d4 à d20, sablier avec alerte de fin, tirage du premier joueur (les joueurs de la partie, ou des profils et invités), pile ou face.
- **Sauvegarde Google Drive** (Android) : connexion au compte Google, sauvegarde automatique quand on quitte l'app si quelque chose a changé, restauration sur un nouveau téléphone.

## Stack

- [Expo](https://docs.expo.dev/) SDK 58, React Native, TypeScript
- [Expo Router](https://docs.expo.dev/router/introduction/) : un fichier par écran dans `src/app/`
- AsyncStorage pour les données (parties, profils, favoris)
- [EAS Build](https://docs.expo.dev/build/introduction/) pour l'APK, [EAS Update](https://docs.expo.dev/eas-update/introduction/) pour les mises à jour à distance

## Démarrer

```bash
npm install
npx expo start
```

Puis scanner le QR code avec **Expo Go** (Android, iOS). Si le téléphone n'atteint pas le Mac (Wi-Fi d'entreprise…), passer par le tunnel Expo (compte Expo requis : `npx expo login`) :

```bash
npx expo start --tunnel
```

Aperçu dans un navigateur : `npx expo start --web`.

Avant de livrer :

```bash
npx tsc --noEmit
npx expo lint
```

## Structure

```
src/
  app/                 Écrans (Expo Router)
    index.tsx          Accueil : recherche, parties en cours, favoris et jeux récents en tuiles
    my-library.tsx     Ma bibliothèque : liste complète, tri et filtres
    library.tsx        Catalogue : ajouter/retirer des jeux, créer un jeu
    games/[id]/        Fiche d'un jeu, règles, nouvelle partie, modification
    games/new.tsx      Création d'un jeu
    matches/[matchId]  Feuille de score d'une partie
    players/           Liste, création et fiche des joueurs, goûts en commun
  components/          Composants partagés (saisie détaillée, avatar…)
  data/games.ts        Catalogue intégré : fiche, règles, calcul des scores
  store/               Données persistées (jeux créés et bibliothèque, parties, joueurs, favoris) et stats
assets/                Icônes, écran de démarrage, logo (source : logo.svg)
```

## Ajouter un jeu

Depuis l'app : « Ajouter des jeux » en bas de l'accueil, puis « Créer un jeu ». Les jeux créés utilisent la saisie simple (un score par joueur et par manche) ; leurs règles se tapent avec « # Titre », « - puce » et « 1. étape ».

Pour un jeu du catalogue avec une aide au calcul, tout se passe dans [`src/data/games.ts`](src/data/games.ts), en ajoutant une entrée à `BUILT_IN_GAMES` :

```ts
{
  id: 'mon-jeu',
  name: 'Mon jeu',
  emoji: '🎲',
  minPlayers: 2,
  maxPlayers: 5,                                    // absent : pas de maximum
  durationMinutes: 30,
  winner: 'highest',                                // ou 'lowest'
  endCondition: { type: 'threshold', points: 100 }, // ou { type: 'rounds', count: 3 }, { type: 'manual' }
  rules: [{ title: 'But du jeu', body: '…', items: ['…', '1. étape numérotée'] }],
}
```

Sans `scoring`, on saisit directement un score par joueur et par manche. Avec `scoring`, la saisie est détaillée et le score calculé :

- `fields` : champs numériques (`kind: 'number'`) ou cases à cocher (`kind: 'toggle'`). Une case peut être `exclusive` (un seul joueur par manche), neutraliser d'autres champs (`disabledWhen`) ou former une grille de cartes (`group`, avec `groupLimits`).
- `compute(detail, round)` : le score d'un joueur, à partir de sa saisie et de celle de toute la manche.
- `tieBreakers` : critères de départage en cas d'égalité.
- `entry: 'modal'` : une ligne par joueur, la saisie s'ouvre dans une fenêtre.

Autres options d'un jeu :

- `scoreless: true` : pas de score, la partie se termine en désignant le ou les gagnants (avec `endDescription` pour décrire la fin).
- `expansions` : extensions choisies au lancement de la partie, chacune avec ses règles en plus.

Les règles sont des résumés rédigés, pas des copies des livrets.

## Build et mises à jour

L'APK Android se construit dans le cloud avec EAS (projet [@tazmaniack/capyboard](https://expo.dev/accounts/tazmaniack/projects/capyboard)) :

```bash
npx eas-cli@latest build -p android --profile preview
```

L'APK écoute le canal `preview` d'EAS Update. Pour envoyer une évolution sans rebuild (écrans, règles, scores, nouveaux jeux) :

```bash
npm run update:preview -- --message "Description de la nouveauté"
```

Avant de publier une nouveauté visible, ajouter une entrée en tête de [`src/data/changelog.ts`](src/data/changelog.ts) (identifiant unique, date, titre, une ligne par nouveauté) : la fenêtre « Quoi de neuf » s'affiche alors une fois au lancement suivant. Une première installation ne la voit pas, et l'historique complet reste accessible depuis « À propos ».

Sur le téléphone, l'app télécharge la mise à jour au lancement et affiche un bandeau « Nouvelle version prête » sur l'accueil : un toucher l'installe. L'écran « À propos » permet aussi de vérifier à la main.

Un **nouveau build** reste nécessaire pour une librairie native, l'icône ou l'écran de démarrage, avec `android.versionCode` augmenté dans `app.json`. Pour une **librairie native**, augmenter aussi `version` : le runtime suit la version, ce qui évite d'envoyer une mise à jour à un APK incompatible. Un changement d'icône ou d'écran de démarrage ne touche pas au code et garde la même `version`.

## Sauvegarde Google Drive

L'écran « Sauvegarde » (en bas de l'accueil) range toutes les données (clés AsyncStorage `capyboard/…`) dans un fichier `Capy Board - sauvegarde.json` du Drive de l'utilisateur. Le code est dans [`src/backup/`](src/backup) et [`src/store/backup.tsx`](src/store/backup.tsx) :

- connexion avec [`@react-native-google-signin/google-signin`](https://react-native-google-signin.github.io/) (API « Original », gratuite), scope `drive.file` : l'app ne voit que les fichiers qu'elle a créés ;
- appels directs à l'API REST Google Drive v3 avec le jeton d'accès ;
- sauvegarde automatique quand l'app passe en arrière-plan, seulement si les données ont changé, et seulement une fois ce téléphone lié à la sauvegarde (première sauvegarde ou restauration), pour ne jamais écraser la sauvegarde d'un autre téléphone sans le demander ;
- une restauration remplace les données puis relance l'app.

Configuration Google Cloud (une fois, projet sans Firebase) :

1. Créer un projet sur [console.cloud.google.com](https://console.cloud.google.com/) et activer **Google Drive API**.
2. Google Auth Platform :
   - **Branding** : nom, e-mail d'assistance, page d'accueil `https://dc-commits.github.io/capyboard/`, règles de confidentialité `https://dc-commits.github.io/capyboard/privacy.html`, domaine autorisé `dc-commits.github.io`. Pas de logo : il imposerait une validation de la marque par Google ;
   - **Accès aux données** : scope `.../auth/drive.file` ;
   - **Audience** : type « Externe », puis **publier l'app** (« En production »). En mode « Test », l'accès expire au bout de 7 jours. `drive.file` n'est pas un scope sensible : pas de validation Google à demander.
3. Identifiants → **ID client OAuth de type Android** : paquet `com.dccommits.capyboard` et empreinte **SHA-1** de la clé de signature EAS (`npx eas-cli@latest credentials -p android`, ou page Credentials du projet sur expo.dev). Rien à recopier dans le code : Google reconnaît l'app à son paquet et à sa signature.

Le plugin Expo de la librairie n'est pas déclaré dans `app.json` : sans Firebase il ne configure que iOS, et exige un `iosUrlScheme`. Pour une version iOS, il faudra un ID client iOS et ajouter le plugin avec cet `iosUrlScheme`.

Ces deux pages sont dans [`docs/`](docs), publiées par GitHub Pages (branche `main`, dossier `/docs`).

## Logo et icônes

Le logo source est [`assets/brand/capyboard-logo-source.webp`](assets/brand/capyboard-logo-source.webp) (1254 × 1254, fond transparent). Les images de l'app en sont dérivées :

- `logo.png` : le logo complet, recadré sur son contenu et réduit en 640 px (palette de couleurs, environ 150 Ko) : il s'affiche au plus en 210 px ;
- `splash-icon.png` : le même logo avec une marge transparente, pour qu'il tienne entier dans le cercle où Android 12+ découpe l'icône de démarrage (les 2/3 centraux de l'image) ;
- `icon.png` : le buste du capybara (sans le texte, illisible en petit) sur le jaune du soleil `#FDD447` ;
- `android-icon-foreground.png` : le même buste, réduit pour tenir dans le cercle de l'icône adaptative Android (fond `#FDD447`) ;
- `favicon.png` : le buste en 48 px.

## Avatars

Les 20 avatars capybara viennent de la planche [`assets/brand/avatars-source.webp`](assets/brand/avatars-source.webp) (5 × 4). Son fond en damier faisait partie de l'image : chaque avatar a été détouré (fond retiré depuis les bords, arrêté par le contour noir du dessin), recadré et réduit en 256 × 256 dans [`assets/avatars/`](assets/avatars). Un profil enregistre `capy:<nom>` pour un avatar illustré, ou directement un emoji.
