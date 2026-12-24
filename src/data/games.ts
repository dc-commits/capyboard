export type RuleSection = {
  title: string;
  body?: string;
  /** Liste à puces affichée sous le texte */
  items?: string[];
};

/** Valeurs saisies pour un joueur sur une manche, par clé de champ */
export type RoundDetail = Record<string, number>;

type ScoreFieldBase = {
  key: string;
  label: string;
  icon: string;
  /** Clés des cases à cocher qui, cochées, neutralisent ce champ (valeur 0) */
  disabledWhen?: string[];
  /** Les cases d'un même groupe s'affichent en grille de cartes sous ce titre */
  group?: string;
};

export type ScoreField =
  | (ScoreFieldBase & {
      kind: 'number';
      /** Accepte les valeurs négatives */
      signed: boolean;
      /** Laissé vide, vaut 0 */
      optional?: boolean;
    })
  | (ScoreFieldBase & {
      /** Case à cocher, enregistrée comme 1 ou 0 */
      kind: 'toggle';
      /** Un seul joueur peut la cocher par manche */
      exclusive?: boolean;
    });

export type TieBreaker = {
  label: string;
  icon: string;
  better: 'highest' | 'lowest';
  /** Unité affichée après le total (ex. « pts » quand le champ saisi est un nombre de cartes) */
  unit?: string;
  /** Valeur d'une manche, additionnée sur toute la partie */
  value: (detail: RoundDetail) => number;
};

/** Saisie détaillée : le score de manche est calculé à partir de plusieurs champs */
export type DetailedScoring = {
  fields: ScoreField[];
  /**
   * Score d'un joueur pour la manche. `round` contient la saisie de tous les joueurs
   * (`null` si incomplète) ; renvoyer `null` si le score dépend d'une saisie manquante.
   */
  compute: (detail: RoundDetail, round: (RoundDetail | null)[]) => number | null;
  /** Critères de départage en cas d'égalité, appliqués dans l'ordre */
  tieBreakers: TieBreaker[];
  /** `modal` : une ligne par joueur, la saisie s'ouvre dans une fenêtre (pratique pour beaucoup de champs) */
  entry?: 'inline' | 'modal';
  /** Nombre maximum de cases cochées par groupe */
  groupLimits?: Record<string, number>;
  /** Indication affichée pendant la saisie d'un joueur */
  hint?: (detail: RoundDetail) => string | null;
};

/** Extension d'un jeu, choisie au lancement de chaque partie */
export type Expansion = {
  id: string;
  name: string;
  emoji: string;
  /** Règles ajoutées ou modifiées par l'extension, affichées après celles du jeu de base */
  rules: RuleSection[];
};

/** Quand la partie s'arrête : un joueur atteint un seuil, un nombre fixe de manches, ou quand on le décide */
export type EndCondition = { type: 'threshold'; points: number } | { type: 'rounds'; count: number } | { type: 'manual' };

export type Game = {
  id: string;
  name: string;
  emoji: string;
  minPlayers: number;
  /** Absent : pas de maximum (« 3 joueurs et plus ») */
  maxPlayers?: number;
  durationMinutes: number;
  /** Jeu créé dans l'app (modifiable), par opposition au catalogue intégré */
  custom?: boolean;
  /** Qui gagne : le plus haut total ou le plus bas */
  winner: 'highest' | 'lowest';
  endCondition: EndCondition;
  /** Nombre de manches selon le nombre de joueurs (remplace celui de `endCondition`) */
  roundsByPlayers?: Record<number, number>;
  /** Seuil de points selon le nombre de joueurs (remplace celui de `endCondition`) */
  pointsByPlayers?: Record<number, number>;
  /** Tous ceux qui atteignent le seuil gagnent ensemble, même avec des totaux différents */
  sharedThresholdWin?: boolean;
  /** Remplace la description générée de la fin de partie (jeux sans score, par exemple) */
  endDescription?: string;
  /** Pas de score : en fin de partie, on désigne seulement le ou les gagnants */
  scoreless?: boolean;
  /** Sans ce champ, on saisit directement un score par joueur et par manche */
  scoring?: DetailedScoring;
  expansions?: Expansion[];
  rules: RuleSection[];
};

const FLIP7_NUMBERS = Array.from({ length: 13 }, (_, value) => value);
const FLIP7_BONUSES = [2, 4, 6, 8, 10];

function flip7NumberCount(detail: RoundDetail): number {
  return FLIP7_NUMBERS.filter((value) => detail[`n${value}`]).length;
}

/** Flip 7 : numéros (doublés par le ×2), puis bonus, puis 15 points pour 7 numéros différents */
function flip7Score(detail: RoundDetail): number {
  if (detail.bust) return 0;
  const numbers = FLIP7_NUMBERS.reduce((sum, value) => sum + (detail[`n${value}`] ? value : 0), 0);
  const bonus = FLIP7_BONUSES.reduce((sum, value) => sum + (detail[`b${value}`] ? value : 0), 0);
  return numbers * (detail.double ? 2 : 1) + bonus + (flip7NumberCount(detail) === 7 ? 15 : 0);
}

const VENGEANCE_NUMBERS = Array.from({ length: 14 }, (_, value) => value);
const VENGEANCE_PENALTIES = [2, 4, 6, 8, 10];

/** Numéros du Flip 7, le second 13 permis par le Lucky 13 compris */
function vengeanceNumberCount(detail: RoundDetail): number {
  return VENGEANCE_NUMBERS.filter((value) => detail[`n${value}`]).length + (detail.lucky13 ? 1 : 0);
}

/** Flip 7: With a Vengeance : numéros (÷2 arrondi en dessous), malus, plancher à 0, puis 15 points pour un Flip 7 */
function vengeanceScore(detail: RoundDetail): number {
  if (detail.bust) return 0;
  const flip7 = vengeanceNumberCount(detail) === 7;
  // The Zero : 0 point pour la manche, sauf Flip 7
  if (detail.n0 && !flip7) return 0;
  const numbers = VENGEANCE_NUMBERS.reduce((sum, value) => sum + (detail[`n${value}`] ? value : 0), 0) + (detail.lucky13 ? 13 : 0);
  const halved = detail.half ? Math.floor(numbers / 2) : numbers;
  const penalties = VENGEANCE_PENALTIES.reduce((sum, value) => sum + (detail[`m${value}`] ? value : 0), 0);
  return Math.max(0, halved - penalties) + (flip7 ? 15 : 0);
}

/** Capybaraka : 1, 3, 6, 10, 15 points pour 1 à 5 cartes Fiesta, puis +5 par carte */
export function capybarakaFiestaPoints(cards: number): number {
  const table = [0, 1, 3, 6, 10, 15];
  return cards < table.length ? table[cards] : 15 + (cards - 5) * 5;
}

/** Snack Arnaque : les 9 types de nourriture, avec leur valeur (majorité) et leur cuisine (cartes Bonus) */
const SNACKS = [
  { key: 'cheese', label: 'Fromage (1)', icon: '🧀', points: 1, cuisine: 'france' },
  { key: 'burger', label: 'Burger (2)', icon: '🍔', points: 2, cuisine: 'usa' },
  { key: 'shrimp', label: 'Crevette (3)', icon: '🍤', points: 3, cuisine: 'japan' },
  { key: 'ramen', label: 'Ramen (4)', icon: '🍜', points: 4, cuisine: 'japan' },
  { key: 'croissant', label: 'Croissant (5)', icon: '🥐', points: 5, cuisine: 'france' },
  { key: 'milkshake', label: 'Milkshake (6)', icon: '🥤', points: 6, cuisine: 'usa' },
  { key: 'donut', label: 'Donut (7)', icon: '🍩', points: 7, cuisine: 'usa' },
  { key: 'sushi', label: 'Sushi (8)', icon: '🍣', points: 8, cuisine: 'japan' },
  { key: 'macaron', label: 'Macaron (9)', icon: '🍪', points: 9, cuisine: 'france' },
] as const;
const SNACK_CUISINES = ['france', 'japan', 'usa'] as const;
const SNACK_COLLECTION_SIZE = 9;

function snackCuisineCount(detail: RoundDetail, cuisine: (typeof SNACK_CUISINES)[number]): number {
  return SNACKS.reduce((sum, snack) => sum + (snack.cuisine === cuisine ? detail[snack.key] : 0), 0);
}

/** Cartes de la collection : la nourriture et les cartes Bonus, mais pas les ratons laveurs */
function snackCollectionCount(detail: RoundDetail): number {
  const bonuses = [...SNACK_CUISINES, 'multicolor', 'raccoonBonus'].filter((key) => detail[key]).length;
  return SNACKS.reduce((sum, snack) => sum + detail[snack.key], bonuses);
}

/** Snack Arnaque : majorités (rien en cas d'égalité), puis cartes Bonus */
function snackScore(detail: RoundDetail, round: (RoundDetail | null)[]): number | null {
  const all = round.filter((other) => other !== null);
  // Les majorités dépendent de la collection de tout le monde
  if (all.length < round.length) return null;
  const majorities = SNACKS.reduce((sum, { key, points }) => {
    const alone = all.filter((other) => other[key] >= detail[key]).length === 1;
    return sum + (detail[key] > 0 && alone ? points : 0);
  }, 0);
  const cuisines = SNACK_CUISINES.reduce((sum, cuisine) => sum + (detail[cuisine] ? snackCuisineCount(detail, cuisine) : 0), 0);
  const multicolor = detail.multicolor && SNACK_CUISINES.every((cuisine) => snackCuisineCount(detail, cuisine) > 0) ? 5 : 0;
  return majorities + cuisines + multicolor + (detail.raccoonBonus ? detail.raccoons : 0);
}

/** Uno No Mercy : un joueur éliminé rapporte un forfait, quelles que soient ses cartes */
const NO_MERCY_ELIMINATION_POINTS = 250;

/** Uno : celui qui a fini marque les points restés dans la main de tous les autres */
function unoScore(detail: RoundDetail, round: (RoundDetail | null)[]): number | null {
  const all = round.filter((other) => other !== null);
  if (all.length < round.length || !all.some((other) => other.won)) return null;
  return detail.won ? all.reduce((sum, other) => sum + (other.eliminated ? NO_MERCY_ELIMINATION_POINTS : other.hand), 0) : 0;
}

/** Uno et Uno Flip : la main des autres va à celui qui a fini */
const UNO_SCORING: DetailedScoring = {
  fields: [
    { kind: 'number', key: 'hand', label: 'Points restés en main', icon: '✋', signed: false, disabledWhen: ['won'] },
    { kind: 'toggle', key: 'won', label: 'A fini la manche', icon: '🏁', exclusive: true },
  ],
  compute: unoScore,
  tieBreakers: [],
};

/** Silver : 0 pour celui qui déclenche le décompte avec le plus petit village (même à égalité), sinon 10 de pénalité */
function silverScore({ village, caller }: RoundDetail, round: (RoundDetail | null)[]): number | null {
  if (!caller) return village;
  if (round.some((other) => other === null)) return null;
  return round.every((other) => other !== null && other.village >= village) ? 0 : village + 10;
}

/** 1 point au gagnant de la manche ; rien tant qu'il n'est pas désigné */
const ROUND_WINNER_SCORING: DetailedScoring = {
  fields: [{ kind: 'toggle', key: 'won', label: 'A gagné la manche', icon: '🏆', exclusive: true }],
  compute: ({ won }, round) => (round.some((detail) => detail?.won) ? won : null),
  tieBreakers: [],
};

const TWO_NOT_THREE_BONUSES = [10, 7, 5, 3];

/** 2 sans 3 : bonus final selon le nombre de couleurs encore visibles */
function twoNotThreeFinalBonus({ singles, pairs }: RoundDetail): number {
  const visible = singles + pairs;
  if (visible === 7) return 10;
  return visible === 6 ? 5 : 0;
}

function twoNotThreeScore(detail: RoundDetail): number {
  const bonus = TWO_NOT_THREE_BONUSES.reduce((sum, value) => sum + (detail[`b${value}`] ? value : 0), 0);
  return detail.singles + detail.pairs * 5 - detail.hidden + bonus + twoNotThreeFinalBonus(detail);
}

// Les règles sont des résumés rédigés d'après les livrets officiels, pas des copies.
export const BUILT_IN_GAMES: Game[] = [
  {
    id: 'skyjo',
    name: 'Skyjo',
    emoji: '🃏',
    minPlayers: 2,
    maxPlayers: 8,
    durationMinutes: 30,
    winner: 'lowest',
    endCondition: { type: 'threshold', points: 100 },
    scoring: {
      fields: [
        { kind: 'number', key: 'grid', label: 'Grille', icon: '🃏', signed: true },
        { kind: 'toggle', key: 'finished', label: 'A fini la manche', icon: '🏁', exclusive: true },
      ],
      compute: ({ grid, finished }, round) => {
        // Seul le joueur qui a fini peut être doublé, et seulement si son score est positif
        if (!finished || grid <= 0) return grid;
        if (round.some((detail) => detail === null)) return null;
        const atOrBelow = round.filter((detail) => detail !== null && detail.grid <= grid).length;
        return atOrBelow === 1 ? grid : grid * 2;
      },
      tieBreakers: [],
    },
    rules: [
      {
        title: 'But du jeu',
        body: 'Avoir le moins de points possible. La partie se joue en plusieurs manches et s’arrête à la fin de la manche où un joueur atteint ou dépasse 100 points. Le plus petit total gagne.',
      },
      {
        title: 'Matériel',
        body: '150 cartes de −2 à 12 :',
        items: ['5 cartes −2', '10 cartes −1', '15 cartes 0', '10 cartes de chaque valeur de 1 à 12'],
      },
      {
        title: 'Mise en place',
        items: [
          'Mélanger et distribuer 12 cartes face cachée à chaque joueur.',
          'Chacun pose ses cartes en grille de 3 lignes × 4 colonnes, sans les regarder.',
          'Le reste forme la pioche ; retourner la première carte pour lancer la défausse.',
          'Chaque joueur retourne 2 cartes de son choix.',
          'Première manche : celui dont les 2 cartes font le plus gros total commence. Ensuite, c’est celui qui a terminé la manche précédente.',
        ],
      },
      {
        title: 'Tour de jeu',
        body: 'On joue dans le sens horaire. À son tour, on choisit une option :',
        items: [
          'Prendre la carte du dessus de la défausse et l’échanger avec une carte de sa grille (visible ou cachée). La carte remplacée part face visible sur la défausse.',
          'Piocher une carte, la regarder, puis soit l’échanger avec une carte de sa grille, soit la défausser et retourner une de ses cartes cachées.',
        ],
      },
      {
        title: 'Colonnes',
        body: 'Dès que les 3 cartes d’une colonne sont visibles et identiques, on les défausse : elles ne comptent plus et la grille rétrécit.',
      },
      {
        title: 'Fin de manche',
        items: [
          'Quand un joueur a retourné toutes ses cartes, chacun des autres joue encore un dernier tour.',
          'Tout le monde retourne alors ses cartes cachées et additionne sa grille.',
          'Si le joueur qui a terminé n’a pas strictement le plus petit score de la manche, son score est doublé (seulement s’il est positif).',
        ],
      },
      {
        title: 'Fin de partie',
        body: 'On additionne les manches. Dès qu’un joueur atteint 100 points en fin de manche, la partie s’arrête : le plus petit total l’emporte.',
      },
    ],
  },
  {
    id: 'capybaraka',
    name: 'Capybaraka',
    emoji: '🍉',
    minPlayers: 2,
    maxPlayers: 6,
    durationMinutes: 20,
    winner: 'highest',
    endCondition: { type: 'rounds', count: 2 },
    scoring: {
      fields: [
        { kind: 'number', key: 'sum', label: 'Somme', icon: '🧘', signed: true },
        { kind: 'number', key: 'watermelons', label: 'Pastèques', icon: '🍉', signed: false },
        { kind: 'number', key: 'fiesta', label: 'Fiesta', icon: '🎉', signed: false },
      ],
      compute: ({ sum, watermelons, fiesta }) => watermelons + capybarakaFiestaPoints(fiesta) - Math.abs(sum),
      tieBreakers: [
        { label: 'le plus petit écart à zéro', icon: '🧘', better: 'lowest', value: ({ sum }) => Math.abs(sum) },
        { label: 'le plus de pastèques', icon: '🍉', better: 'highest', value: ({ watermelons }) => watermelons },
        {
          label: 'le plus de points Fiesta',
          icon: '🎉',
          better: 'highest',
          unit: 'pts',
          value: ({ fiesta }) => capybarakaFiestaPoints(fiesta),
        },
      ],
    },
    rules: [
      {
        title: 'But du jeu',
        body: 'Marquer le plus de points en deux manches. Il y a trois façons de scorer :',
        items: [
          'Récolter des pastèques (1 point chacune).',
          'Faire une collection de cartes Fiesta (plus on en a, plus ça rapporte).',
          'Garder la somme de ses cartes la plus proche de zéro (l’écart coûte des points).',
        ],
      },
      {
        title: 'Matériel',
        items: [
          '72 cartes Zen, en paquets de 12 d’une même couleur, valeurs de −6 à +6. Certaines montrent 1 à 3 pastèques.',
          '72 cartes Capybara : 6 paquets de 12 cartes numérotées de 1 à 72. Chaque numéro est unique, donc jamais d’égalité.',
          '12 cartes Fiesta, valeurs de −6 à +6.',
          '1 carte mémo pour le décompte des Fiesta.',
        ],
      },
      {
        title: 'Mise en place',
        items: [
          'Mélanger autant de paquets Zen que de joueurs (3 joueurs = 3 couleurs…), y ajouter les cartes Fiesta et poser la pioche face cachée.',
          'À 2 joueurs, retirer les Fiesta −2, −1, +1 et +2. À 3 joueurs, retirer les Fiesta −1 et +1.',
          'Chaque joueur prend un paquet Capybara, le mélange, le pose face cachée devant lui et pioche 3 cartes : c’est sa main.',
        ],
      },
      {
        title: 'Déroulement d’un tour',
        body: 'Pas de premier joueur : tout le monde joue en même temps. Une manche dure 12 tours.',
        items: [
          '1. Révéler au centre autant de cartes de la pioche qu’il y a de joueurs.',
          '2. Chacun choisit secrètement une de ses 3 cartes Capybara et la pose face cachée.',
          '3. On révèle toutes les Capybara ensemble. Du plus grand numéro au plus petit, chaque joueur prend une carte au centre et la pose face visible devant lui (pas dans sa main).',
          '4. Chacun pose sa Capybara jouée sur sa défausse personnelle, annonce sa nouvelle somme, puis pioche la carte du dessus de son propre paquet Capybara pour revenir à 3 cartes.',
        ],
      },
      {
        title: 'Cartes Fiesta',
        body: 'Elles ont aussi une valeur de −6 à +6 qui compte dans la somme. Bonus selon le nombre de Fiesta :',
        items: [
          '1 carte : 1 point',
          '2 cartes : 3 points',
          '3 cartes : 6 points',
          '4 cartes : 10 points',
          '5 cartes : 15 points',
          'Puis +5 points par carte supplémentaire',
        ],
      },
      {
        title: 'Score de manche',
        body: 'Après 12 tours, chaque joueur calcule :',
        items: [
          'Somme de ses cartes : on perd autant de points que l’écart à 0 (+5 ou −3 → on perd 5 ou 3 points).',
          '+1 point par pastèque.',
          '+ le bonus de sa collection Fiesta.',
          'Astuce : ranger ses cartes en une colonne positive et une colonne négative pour suivre sa somme.',
        ],
      },
      {
        title: 'Deuxième manche',
        items: [
          'On échange les paquets Capybara : le meilleur score de la manche échange avec le moins bon, le 2e avec l’avant-dernier, etc. En nombre impair, le joueur du milieu garde son paquet.',
          'On remélange toutes les cartes Zen et Fiesta pour refaire la pioche.',
        ],
      },
      {
        title: 'Fin de partie',
        body: 'On additionne les deux manches : le plus haut total gagne. En cas d’égalité, on départage dans l’ordre par :',
        items: ['le plus petit écart à zéro', 'le plus de pastèques', 'le plus de points de collection Fiesta'],
      },
    ],
  },
  {
    id: 'flip7',
    name: 'Flip 7',
    emoji: '7️⃣',
    minPlayers: 3,
    durationMinutes: 20,
    winner: 'highest',
    endCondition: { type: 'threshold', points: 200 },
    scoring: {
      entry: 'modal',
      fields: [
        ...FLIP7_NUMBERS.map((value): ScoreField => ({
          kind: 'toggle',
          key: `n${value}`,
          label: String(value),
          icon: String(value),
          group: 'Numéros',
          disabledWhen: ['bust'],
        })),
        ...FLIP7_BONUSES.map((value): ScoreField => ({
          kind: 'toggle',
          key: `b${value}`,
          label: `+${value}`,
          icon: `+${value}`,
          group: 'Bonus',
          disabledWhen: ['bust'],
        })),
        { kind: 'toggle', key: 'double', label: '×2', icon: '×2', group: 'Bonus', disabledWhen: ['bust'] },
        { kind: 'toggle', key: 'bust', label: 'Sauté', icon: '💥' },
      ],
      groupLimits: { Numéros: 7 },
      compute: (detail) => flip7Score(detail),
      hint: (detail) => {
        if (detail.bust) return 'Sauté : 0 point pour cette manche';
        const count = flip7NumberCount(detail);
        return count === 7 ? 'Flip 7 ! +15 points' : `${count}/7 numéros`;
      },
      tieBreakers: [],
    },
    rules: [
      {
        title: 'But du jeu',
        body: 'Jeu de « stop ou encore » : être le premier à atteindre 200 points. À chaque manche, on retourne des cartes pour cumuler des points, mais un numéro en double fait tout perdre.',
      },
      {
        title: 'Matériel',
        body: '94 cartes :',
        items: [
          'Cartes numéro de 0 à 12 : autant d’exemplaires que leur valeur (douze 12, onze 11… un 1) et un seul 0.',
          'Cartes action : Freeze, Flip Three, Second Chance.',
          'Cartes bonus : +2, +4, +6, +8, +10 et ×2.',
          'Au-delà de 18 joueurs, ajouter un second paquet.',
        ],
      },
      {
        title: 'Mise en place',
        items: [
          'Bien mélanger et désigner un donneur.',
          'Le donneur distribue une carte face visible à chacun, lui compris. Si une carte action sort, on s’arrête pour la résoudre, puis on reprend.',
          'Après la donne, certains peuvent avoir plusieurs cartes, d’autres aucune.',
        ],
      },
      {
        title: 'Tour de jeu',
        body: 'Le donneur propose à chaque joueur actif, dans l’ordre :',
        items: [
          'Hit (encore) : recevoir une carte de plus. Les numéros vont en ligne, les bonus au-dessus.',
          'Stay (stop) : sortir de la manche en encaissant ses points (possible dès qu’on a une carte devant soi).',
          'Si on reçoit un numéro qu’on a déjà : on saute (bust), on sort de la manche et on marque 0.',
        ],
      },
      {
        title: 'Flip 7',
        body: 'Avoir 7 numéros différents devant soi termine immédiatement la manche pour tout le monde et rapporte 15 points de bonus. Les cartes action et bonus ne comptent pas dans les 7 ; le 0 compte.',
      },
      {
        title: 'Cartes action',
        body: 'Elles se jouent sur n’importe quel joueur actif, soi-même compris (obligatoirement soi-même si on est le seul actif).',
        items: [
          'Freeze : le joueur ciblé encaisse ses points et sort de la manche.',
          'Flip Three : le joueur ciblé doit accepter les 3 cartes suivantes, une par une. On s’arrête plus tôt s’il saute ou réussit un Flip 7. Une Freeze ou Flip Three tirée pendant ce temps se résout après les 3 cartes (s’il n’a pas sauté).',
          'Second Chance : à garder. Si on reçoit un doublon, on défausse le doublon et la Second Chance. Une seule à la fois : une deuxième se donne à un autre joueur actif (ou se défausse). Les Second Chance non utilisées sont défaussées en fin de manche.',
        ],
      },
      {
        title: 'Cartes bonus',
        body: 'Ce ne sont pas des numéros : on ne peut pas sauter dessus et elles ne comptent pas pour le Flip 7.',
        items: [
          '+2 à +10 : s’ajoutent à la somme des numéros. On marque ces points même sans numéro.',
          '×2 : double la somme des numéros (pas les autres bonus).',
        ],
      },
      {
        title: 'Fin de manche et score',
        body: 'La manche s’arrête quand plus personne n’est actif, ou dès qu’un joueur réussit un Flip 7. Calcul du score :',
        items: [
          '1. Additionner ses numéros.',
          '2. Doubler si on a le ×2.',
          '3. Ajouter les bonus +2 à +10.',
          '4. Ajouter 15 points en cas de Flip 7.',
          'Un joueur qui a sauté marque 0.',
        ],
      },
      {
        title: 'Manche suivante',
        items: [
          'Mettre de côté les cartes jouées, sans les remélanger.',
          'Le paquet passe au joueur de gauche, qui devient donneur.',
          'Quand la pioche est vide, mélanger les cartes mises de côté. En cours de manche, on laisse les cartes devant les joueurs.',
        ],
      },
      {
        title: 'Fin de partie',
        body: 'À la fin de la manche où au moins un joueur atteint 200 points, le plus haut total gagne.',
      },
    ],
  },
  {
    id: 'flip7-vengeance',
    name: 'Flip 7: With a Vengeance',
    emoji: '😈',
    minPlayers: 3,
    durationMinutes: 20,
    winner: 'highest',
    endCondition: { type: 'threshold', points: 200 },
    scoring: {
      entry: 'modal',
      fields: [
        ...VENGEANCE_NUMBERS.map((value): ScoreField => ({
          kind: 'toggle',
          key: `n${value}`,
          label: String(value),
          icon: String(value),
          group: 'Numéros',
          disabledWhen: ['bust'],
        })),
        { kind: 'toggle', key: 'lucky13', label: '🍀13', icon: '🍀', group: 'Numéros', disabledWhen: ['bust'] },
        ...VENGEANCE_PENALTIES.map((value): ScoreField => ({
          kind: 'toggle',
          key: `m${value}`,
          label: `−${value}`,
          icon: `−${value}`,
          group: 'Malus',
          disabledWhen: ['bust'],
        })),
        { kind: 'toggle', key: 'half', label: '÷2', icon: '÷2', group: 'Malus', disabledWhen: ['bust'] },
        { kind: 'toggle', key: 'bust', label: 'Sauté', icon: '💥' },
      ],
      groupLimits: { Numéros: 7 },
      compute: (detail) => vengeanceScore(detail),
      hint: (detail) => {
        if (detail.bust) return 'Sauté : 0 point pour cette manche';
        const count = vengeanceNumberCount(detail);
        if (count === 7) return 'Flip 7 ! +15 points';
        if (detail.n0) return `${count}/7 numéros · The Zero : 0 point sans Flip 7`;
        return `${count}/7 numéros`;
      },
      tieBreakers: [],
    },
    rules: [
      {
        title: 'But du jeu',
        body: 'La suite de Flip 7, plus méchante : mêmes « stop ou encore » et objectif de 200 points, mais les bonus deviennent des malus et les cartes action servent surtout à embêter les autres.',
      },
      {
        title: 'Matériel',
        body: '108 cartes :',
        items: [
          'Cartes numéro de 0 à 13 : autant d’exemplaires que leur valeur (treize 13, douze 12… un 1) et un seul 0.',
          'Numéros spéciaux : The Zero (le 0), Unlucky 7 (un des 7) et Lucky 13 (un des 13).',
          'Cartes action, deux de chaque : Just One More!, Flip Four!, Swap, Steal, Discard.',
          'Cartes malus : −2, −4, −6, −8, −10 et ÷2.',
          'Au-delà de 18 joueurs, ajouter un second paquet.',
        ],
      },
      {
        title: 'Mise en place et tour de jeu',
        items: [
          'Comme Flip 7 : le donneur distribue une carte face visible à chacun ; les cartes action et malus se résolvent aussitôt.',
          'À son tour, on choisit Hit (encore une carte) ou Stay (on s’arrête pour la manche).',
          'Recevoir un numéro qu’on a déjà fait sauter : 0 point pour la manche.',
          'Un joueur qui s’est arrêté reste une cible pour les cartes action et malus, tant qu’il n’a pas sauté.',
        ],
      },
      {
        title: 'Flip 7',
        body: 'Avoir 7 numéros devant soi termine immédiatement la manche pour tout le monde et rapporte 15 points de bonus. Le 0 compte, le Lucky 13 permet de compter deux 13, les malus ne comptent pas.',
      },
      {
        title: 'Numéros spéciaux',
        items: [
          'The Zero : compte pour le Flip 7, mais on marque 0 pour la manche sauf si on réussit le Flip 7. On ne peut plus s’arrêter tant qu’on l’a.',
          'Unlucky 7 : en le recevant, on défausse tous ses autres numéros et malus pour ne garder que lui. On ne peut pas sauter dessus ; un 7 suivant fait sauter.',
          'Lucky 13 : permet de garder un second 13 sans sauter (les deux comptent). Un troisième 13 fait sauter.',
          'Leur effet suit la carte si elle est volée ou échangée.',
        ],
      },
      {
        title: 'Cartes action',
        body: 'Obligatoires dès qu’une cible valable existe ; on peut se viser soi-même (obligatoirement si on est le seul encore en jeu).',
        items: [
          'Just One More! : le joueur ciblé prend la carte suivante, puis s’arrête.',
          'Flip Four! : le joueur ciblé prend les 4 cartes suivantes, une par une. On s’arrête plus tôt s’il saute ou réussit un Flip 7. Les cartes action et malus tirées se résolvent après les 4 cartes.',
          'Swap : échanger deux cartes visibles entre deux joueurs. Un doublon ainsi créé fait sauter.',
          'Steal : prendre une carte visible d’un autre joueur et la placer devant soi. Un doublon fait sauter.',
          'Discard : faire défausser une carte à un joueur.',
        ],
      },
      {
        title: 'Cartes malus',
        body: 'Elles se donnent à n’importe quel joueur qui n’a pas sauté. Ce ne sont pas des numéros : elles ne font pas sauter et ne comptent pas pour le Flip 7.',
      },
      {
        title: 'Fin de manche et score',
        body: 'La manche s’arrête quand plus personne n’est actif, ou dès qu’un joueur réussit un Flip 7. Calcul du score :',
        items: [
          '1. Additionner ses numéros.',
          '2. Diviser par deux (arrondi en dessous) si on a le ÷2.',
          '3. Retirer les malus −2 à −10. Le score de manche ne descend pas sous 0.',
          '4. Ajouter 15 points en cas de Flip 7.',
          'Un joueur qui a sauté, ou qui a The Zero sans Flip 7, marque 0.',
        ],
      },
      {
        title: 'Fin de partie',
        body: 'À la fin de la manche où au moins un joueur atteint 200 points, le plus haut total gagne.',
      },
      {
        title: 'Variante Brutal',
        body: 'Le score de manche peut devenir négatif, les malus peuvent viser un joueur qui a sauté, et un Flip 7 permet de retirer 15 points à un adversaire au lieu de les gagner. Non gérée par le calcul automatique.',
      },
    ],
  },
  {
    id: 'odin',
    name: 'Odin',
    emoji: '🛡️',
    minPlayers: 2,
    maxPlayers: 6,
    durationMinutes: 20,
    winner: 'lowest',
    endCondition: { type: 'threshold', points: 15 },
    scoring: {
      fields: [{ kind: 'number', key: 'cards', label: 'Cartes en main', icon: '✋', signed: false }],
      compute: ({ cards }) => cards,
      tieBreakers: [],
    },
    rules: [
      {
        title: 'But du jeu',
        body: 'Se débarrasser de ses cartes le plus vite possible. Chaque carte restée en main en fin de manche coûte 1 point ; la partie s’arrête dès qu’un joueur atteint 15 points, et le plus petit total gagne.',
      },
      {
        title: 'Matériel',
        body: '54 cartes numérotées de 1 à 9, en 6 couleurs.',
      },
      {
        title: 'Mise en place',
        items: [
          'Mélanger et distribuer 9 cartes à chaque joueur ; le reste est mis de côté pour la manche.',
          'Le premier joueur est tiré au sort, puis on joue dans le sens horaire.',
        ],
      },
      {
        title: 'Combinaisons',
        body: 'Plusieurs cartes posées ensemble doivent avoir la même valeur ou la même couleur. On lit leur valeur en accolant les chiffres du plus grand au plus petit :',
        items: ['2 et 8 → 82', '2, 4 et 9 → 942', 'trois 5 → 555'],
      },
      {
        title: 'Tour de jeu',
        body: 'Celui qui lance le tour pose obligatoirement une seule carte, jamais plusieurs (sauf départ groupé, qui termine la manche). Ensuite, chacun à son tour :',
        items: [
          'Joue : pose autant de cartes qu’au centre, ou une de plus (jamais moins, jamais deux de plus), avec une valeur strictement supérieure.',
          'Puis reprend en main une des cartes qui étaient au centre ; les autres sont défaussées.',
          'Ou passe : il pourra rejouer à son prochain passage si le tour continue.',
        ],
      },
      {
        title: 'Fin d’un tour',
        body: 'Quand tous les joueurs sauf un ont passé d’affilée, on défausse le centre. Le dernier à avoir posé lance le tour suivant avec la carte de son choix (une seule).',
      },
      {
        title: 'Fin de manche',
        items: [
          'Main vide : poser sa dernière carte arrête la manche aussitôt, sans reprendre de carte au centre.',
          'Départ groupé : en lançant un tour, si toutes ses cartes restantes ont la même valeur ou la même couleur, on les pose d’un coup et la manche s’arrête.',
        ],
      },
      {
        title: 'Décompte',
        body: 'Chaque joueur marque 1 point par carte restée en main (0 pour celui qui a fini). On redistribue 9 cartes ; le joueur à gauche de celui qui avait commencé lance la manche suivante.',
      },
      {
        title: 'Fin de partie',
        body: 'Dès qu’un joueur atteint ou dépasse 15 points, la partie s’arrête : le plus petit total gagne. En cas d’égalité, les vainqueurs se partagent la victoire.',
        items: [
          'Partie courte : 10 points',
          'Partie longue : 20 points ou plus',
          'Partie express : une seule manche, le moins de cartes en main gagne',
        ],
      },
    ],
  },
  {
    id: 'six-qui-prend',
    name: '6 qui prend !',
    emoji: '🐮',
    minPlayers: 2,
    maxPlayers: 10,
    durationMinutes: 45,
    winner: 'lowest',
    // La partie s'arrête quand un joueur dépasse 66 têtes, donc à 67 ou plus
    endCondition: { type: 'threshold', points: 67 },
    scoring: {
      fields: [{ kind: 'number', key: 'heads', label: 'Têtes de bœuf', icon: '🐮', signed: false }],
      compute: ({ heads }) => heads,
      tieBreakers: [],
    },
    rules: [
      {
        title: 'But du jeu',
        body: 'Ramasser le moins de têtes de bœuf possible. On joue plusieurs manches jusqu’à ce qu’un joueur dépasse 66 têtes ; le plus petit total gagne.',
      },
      {
        title: 'Matériel',
        body: '104 cartes numérotées de 1 à 104. Chacune porte de 1 à 7 têtes de bœuf, qui sont des points de pénalité :',
        items: [
          'la plupart des cartes : 1 tête',
          'finissant par 5 (5, 15, 25…) : 2 têtes',
          'finissant par 0 (10, 20, 30…) : 3 têtes',
          'doublets (11, 22, 33…) : 5 têtes',
          '55 (doublet et finissant par 5) : 7 têtes',
        ],
      },
      {
        title: 'Mise en place',
        items: [
          'Distribuer 10 cartes à chaque joueur, qui les range par ordre croissant.',
          'Poser 4 cartes face visible l’une sous l’autre : chacune commence une rangée. Le reste ne sert pas pour la manche.',
        ],
      },
      {
        title: 'Tour de jeu',
        items: [
          '1. Chacun choisit une carte et la pose face cachée.',
          '2. On révèle tout en même temps.',
          '3. Du plus petit numéro au plus grand, chacun place sa carte au bout d’une rangée.',
        ],
      },
      {
        title: 'Où placer sa carte',
        items: [
          'Valeurs croissantes : une carte va toujours après une carte plus petite.',
          'Plus petite différence : parmi les rangées possibles, on doit choisir celle dont la dernière carte est la plus proche (en dessous).',
          'Le choix n’est donc jamais libre : chaque carte n’a qu’une seule place.',
        ],
      },
      {
        title: 'Ramasser une rangée',
        items: [
          'Sixième carte : une rangée compte au plus 5 cartes. Celui qui doit poser la 6e ramasse les 5 cartes, et sa carte commence la nouvelle rangée.',
          'Carte trop faible : si une carte est plus petite que la fin de toutes les rangées, son joueur ramasse la rangée de son choix (en général la moins chargée en têtes), et sa carte la remplace.',
          'Les cartes ramassées forment une pile de pénalités devant soi, jamais dans la main.',
        ],
      },
      {
        title: 'Fin de manche et de partie',
        body: 'Une manche s’arrête quand les 10 cartes sont jouées : chacun compte les têtes de sa pile. On enchaîne les manches jusqu’à ce qu’un joueur dépasse 66 têtes ; le plus petit total gagne. On peut aussi convenir d’un autre seuil ou d’un nombre de manches.',
      },
      {
        title: 'Variantes pour tacticiens',
        items: [
          'Toutes les cartes connues : on ne garde que les cartes de 1 à (joueurs × 10 + 4), par exemple 1 à 44 à 4 joueurs.',
          'Draft : les cartes sont étalées face visible et chacun choisit les siennes à tour de rôle jusqu’à en avoir 10.',
        ],
      },
    ],
  },
  {
    id: 'le-baron',
    name: '6 qui prend ! Le Baron',
    emoji: '🎩',
    minPlayers: 2,
    maxPlayers: 10,
    durationMinutes: 30,
    winner: 'lowest',
    // Une seule partie par défaut ; « Reprendre la partie » permet d'en enchaîner d'autres
    endCondition: { type: 'rounds', count: 1 },
    scoring: {
      fields: [{ kind: 'number', key: 'heads', label: 'Têtes de bœuf', icon: '🐮', signed: false }],
      compute: ({ heads }) => heads,
      tieBreakers: [],
    },
    rules: [
      {
        title: 'But du jeu',
        body: 'La version « couleurs » de 6 qui prend : on place ses cartes selon la couleur des têtes de bœuf, pas selon leur numéro. Le moins de points négatifs à la fin gagne.',
      },
      {
        title: 'Matériel',
        body: '110 cartes numérotées de 1 à 110, avec des têtes de bœuf de 6 couleurs : bleu, jaune, vert, rouge, noir et blanc. Le nombre en rouge sur chaque carte indique ses points négatifs.',
      },
      {
        title: 'Mise en place',
        items: [
          'Distribuer face cachée, selon le nombre de joueurs : 24 cartes à 2, 20 à 3, 16 de 4 à 6, 12 à 7 ou 8, 8 à 9 ou 10.',
          'Sans les regarder, chacun en fait sa pioche personnelle et en tire 4 : c’est sa main.',
          'Retourner 5 cartes en colonne au centre : chacune commence une rangée. Le reste retourne dans la boîte.',
        ],
      },
      {
        title: 'Tour de jeu',
        items: [
          '1. Chacun choisit une carte de sa main et la pose face cachée.',
          '2. On révèle tout en même temps.',
          '3. Du plus petit numéro au plus grand, chacun ajoute sa carte au bout d’une rangée.',
          'On ne repioche 4 cartes que lorsque ses 4 cartes en main ont toutes été jouées.',
        ],
      },
      {
        title: 'Où placer sa carte',
        items: [
          'Couleur avec couleur : la dernière carte de la rangée doit montrer au moins une tête de la même couleur qu’une tête de sa carte.',
          'S’il y a plusieurs rangées possibles, on choisit librement (ou celle qui embête le plus les autres).',
          'Les numéros ne servent qu’à fixer l’ordre de jeu, pas les rangées.',
          'Le Baron (cartes 52 et 104) a les 6 couleurs : il va dans n’importe quelle rangée.',
        ],
      },
      {
        title: 'Ramasser une rangée',
        items: [
          'Sixième carte : celui qui pose la 6e carte d’une rangée ramasse les 5 premières ; sa carte commence la rangée.',
          'Six têtes d’une couleur : si la rangée compte alors 6 têtes ou plus d’une même couleur, on ramasse toutes les cartes à gauche de la sienne ; sa carte devient la première.',
          'Aucune couleur commune : on ramasse la rangée de son choix et sa carte la remplace.',
          'Les cartes ramassées forment une pile de points négatifs devant soi, jamais dans la main ni la pioche.',
        ],
      },
      {
        title: 'Fin de partie',
        body: 'Quand toutes les cartes ont été jouées, chacun compte ses points négatifs (6 pour un Baron). Le plus petit total gagne ; en cas d’égalité, on partage la victoire. On peut aussi convenir à l’avance de plusieurs parties et additionner les scores.',
      },
      {
        title: 'Variantes',
        items: [
          'La couleur prime : on supprime la règle de la sixième carte ; on ne ramasse qu’avec six têtes d’une couleur ou sans couleur commune.',
          'Points positifs : les têtes ramassées rapportent des points. Une carte qu’on ne peut poser nulle part repart sous sa pioche ; la partie s’arrête à la fin du tour où quelqu’un a posé sa dernière carte, et les têtes restées en main ou en pioche comptent en négatif.',
        ],
      },
    ],
  },
  {
    id: 'mycelia',
    name: 'Mycelia',
    emoji: '🍄',
    minPlayers: 1,
    maxPlayers: 4,
    durationMinutes: 45,
    // Course : le premier à vider son plateau gagne, il n'y a pas de score à noter
    winner: 'highest',
    scoreless: true,
    endCondition: { type: 'manual' },
    endDescription: 'quand un joueur a retiré toutes ses gouttes (on finit le tour)',
    rules: [
      {
        title: 'But du jeu',
        body: 'Un jeu de deck-building dans une forêt de champignons : chacun améliore son paquet de cartes pour retirer le plus vite possible les gouttes de rosée de son plateau. Le premier à vider son plateau gagne.',
      },
      {
        title: 'Mise en place',
        items: [
          'Chaque joueur prend un plateau, ses cartes action a et b, et place 20 gouttes de rosée selon la carte de mise en place.',
          'Il mélange ses 6 cartes de départ et en pioche 3 : c’est sa main.',
          'Le sanctuaire va au centre, avec le dé de réserve sur l’emplacement correspondant au nombre de joueurs. On tire une carte de réserve au hasard.',
          'On mélange les 40 cartes et on en révèle 5 : c’est la vitrine. Les feuilles (la monnaie) forment une réserve commune.',
        ],
      },
      {
        title: 'Tour de jeu',
        items: [
          '1. Jouer ses 3 cartes une par une, en appliquant chaque effet avant la suivante : déplacer, retirer des gouttes, gagner des feuilles…',
          '2. À tout moment, acheter des cartes de la vitrine avec ses feuilles (de 2 à 8).',
          '3. Utiliser au plus une fois chacune les actions de base : a (1 feuille) renouvelle la vitrine, b (3 feuilles) déplace une goutte d’une case.',
          '4. Défausser les cartes jouées, compléter la vitrine à 5 cartes et repiocher 3 cartes.',
        ],
      },
      {
        title: 'Gouttes et sanctuaire',
        items: [
          'Une goutte qui atteint la case sanctuaire de son plateau, ou qu’un effet retire, est déposée dans le sanctuaire à la fin du tour.',
          'Quand le sanctuaire est plein (20 gouttes à 4 joueurs, 15 à 3, 10 à 2), on le fait tourner : la carte de réserve indique combien de gouttes (1 ou 2) chacun remet sur son plateau. Le reste quitte la partie et la carte de réserve est retournée.',
        ],
      },
      {
        title: 'Fin de partie',
        items: [
          'Quand un joueur retire sa dernière goutte, on termine le tour pour que tout le monde ait joué autant de fois. Si cette dernière goutte remplit le sanctuaire, on ne le fait pas tourner.',
          'Gagne celui qui n’a plus de gouttes sur son plateau.',
          'Si plusieurs joueurs ont vidé leur plateau, celui qui a le plus de feuilles l’emporte ; en cas d’égalité, ils partagent la victoire.',
        ],
      },
      {
        title: 'Mode solo',
        body: 'On affronte Gwidyon, un adversaire virtuel avec ses propres cartes et 20 gouttes. Le sanctuaire tourne dès 10 gouttes, mais Gwidyon ne reçoit jamais de nouvelles gouttes. Le premier à vider son plateau gagne. Pour corser la partie, donner 21 à 25 gouttes à Gwidyon.',
      },
    ],
    expansions: [
      {
        id: 'prisma',
        name: 'Prisma',
        emoji: '🌈',
        rules: [
          {
            title: 'Ce qui change',
            body: 'Toutes les règles du jeu de base s’appliquent. Prisma ajoute des gouttes prismatiques, des faveurs et des cartes cadeaux de la déesse de la forêt.',
          },
          {
            title: 'Mise en place',
            items: [
              'Mélanger les 40 cartes de base, les 30 cartes d’extension de la boîte de base et les 20 cartes Prisma en une seule pioche.',
              'Placer la barre des faveurs sur le sanctuaire, et sur chaque plateau 12 gouttes de rosée et 10 gouttes prismatiques selon la nouvelle carte de mise en place.',
              'Chacun reçoit une zone cadeaux, un champignon (posé sur la case 0 de la barre) et une septième carte de départ à sa rune. À 3 joueurs, un champignon inutilisé bloque la case I ; à 2, deux bloquent les cases I et II.',
              'Former trois piles de cartes cadeaux face visible : verte, ambre et violette.',
            ],
          },
          {
            title: 'Faveurs et cadeaux',
            items: [
              'Une goutte prismatique se déplace et se retire comme une goutte de rosée. Chaque goutte prismatique retirée rapporte une faveur : on avance son champignon d’une case libre sur la barre.',
              'On dépense ses faveurs pour acheter une carte cadeau de la couleur atteinte (ou moins chère) : le champignon revient à 0, sans rendu de monnaie. La carte va sur sa pioche.',
              'Une carte cadeau piochée se pose aussitôt dans sa zone cadeaux et fait piocher autant de cartes que son chiffre (0 à 3). Son effet dure tout le tour, puis elle est défaussée.',
              'Quand le sanctuaire déborde, seules des gouttes de rosée reviennent, jamais de gouttes prismatiques.',
            ],
          },
          {
            title: 'Fin de partie',
            body: 'Comme dans le jeu de base, avec un départage de plus : si plusieurs joueurs ont vidé leur plateau, celui qui a le plus de feuilles gagne, puis, en cas d’égalité, celui qui a le plus de faveurs restantes.',
          },
        ],
      },
    ],
  },
  {
    id: 'service-compris',
    name: 'Service compris !',
    emoji: '🍽️',
    minPlayers: 3,
    maxPlayers: 6,
    durationMinutes: 45,
    // Jeu d'élimination : le dernier peuple encore en jeu gagne, il n'y a pas de score
    winner: 'highest',
    scoreless: true,
    endCondition: { type: 'manual' },
    endDescription: 'quand il ne reste plus qu’un peuple (ou aucun)',
    rules: [
      {
        title: 'But du jeu',
        body: 'Chaque joueur est le chef d’une tribu capturée par un géant affamé. Livrez les personnages adverses au géant et sauvez les vôtres : le dernier peuple qui n’a pas été entièrement dévoré gagne.',
      },
      {
        title: 'Matériel',
        items: [
          'Un plateau : la table du géant, avec son assiette et sa poubelle.',
          '6 peuples de 9 cartes (un chef et 8 membres) : Citrouilles, Dryades, Gobelins, Orcs, Sorcières et Trolls.',
          '56 cartes action : attaque (rouges), sauvegarde (vertes) et contre (bleues).',
        ],
      },
      {
        title: 'Mise en place',
        items: [
          'Chacun choisit un peuple et pose ses 9 personnages face visible devant lui.',
          'Le donneur distribue 5 cartes action à chacun ; le reste forme la pioche.',
        ],
      },
      {
        title: 'Tour de jeu',
        items: [
          'Le donneur commence, puis on joue dans le sens horaire.',
          '1. Piocher une carte action.',
          '2. En jouer une (attaque ou sauvegarde), avec ou sans effet ; elle est défaussée.',
          'Un personnage livré au géant va sur sa table : le premier au plus près de l’assiette, les suivants derrière.',
          'Une carte contre se joue pendant le tour d’un adversaire, une seule par action ; son joueur repioche aussitôt et le jeu reprend avec lui. On a toujours 5 cartes en main.',
        ],
      },
      {
        title: 'Le gueuleton',
        items: [
          'Le géant passe à table quand il y a plus de 5 personnages sur sa table, quand il reste moins de 7 personnages en jeu, ou quand on joue « Hors d’œuvre », « Goinfrerie » ou « Buffet à volonté ».',
          'Dès le tour suivant, au début de chaque tour, il dévore le personnage le plus près de l’assiette (deux par tour après « Goinfrerie » ou « Buffet à volonté »).',
          'Le repas s’arrête dès que sa table est vide. Les personnages dévorés vont à la poubelle et quittent la partie.',
        ],
      },
      {
        title: 'Cartes action',
        items: [
          'Attaque : livrer des personnages adverses au géant (« À table ! », « Plat du jour » au plus près de l’assiette, « Fromage et dessert » pour deux, « Panier garni » un chez chaque adversaire, « Choucroute melba » qui fait dévorer toute la table…).',
          'Sauvegarde : reprendre des personnages sur la table du géant (« Retour en cuisine », « Vénéneux »), en échanger, réorganiser la table (« Chaud devant ») ou arrêter le repas.',
          'Contre : annuler ou réduire une action adverse (« Surprise du chef », « Trop salé », « Le chef est parti », « Garde-manger »).',
        ],
      },
      {
        title: 'Fin de partie',
        body: 'Un joueur est éliminé dès que son dernier personnage est dévoré, et ses cartes action sont défaussées. La partie s’arrête quand il ne reste plus qu’un peuple en jeu : il gagne. Si aucun ne survit, personne ne gagne.',
      },
    ],
  },
  {
    id: 'snack-arnaque',
    name: 'Snack Arnaque',
    emoji: '🦝',
    minPlayers: 2,
    maxPlayers: 5,
    durationMinutes: 15,
    winner: 'highest',
    endCondition: { type: 'rounds', count: 1 },
    scoring: {
      entry: 'modal',
      fields: [
        ...SNACKS.map(({ key, label, icon }): ScoreField => ({ kind: 'number', key, label, icon, signed: false, optional: true })),
        { kind: 'number', key: 'raccoons', label: 'Ratons laveurs', icon: '🦝', signed: false, optional: true },
        { kind: 'toggle', key: 'france', label: 'Bonus France', icon: '🇫🇷', exclusive: true },
        { kind: 'toggle', key: 'japan', label: 'Bonus Japon', icon: '🇯🇵', exclusive: true },
        { kind: 'toggle', key: 'usa', label: 'Bonus États-Unis', icon: '🇺🇸', exclusive: true },
        { kind: 'toggle', key: 'multicolor', label: 'Bonus Multicolore', icon: '🌈', exclusive: true },
        { kind: 'toggle', key: 'raccoonBonus', label: 'Bonus Raton laveur', icon: '🎭', exclusive: true },
      ],
      compute: snackScore,
      tieBreakers: [],
      hint: (detail) => {
        const count = snackCollectionCount(detail);
        if (count === 0) return null;
        return `${count > SNACK_COLLECTION_SIZE ? '⚠️ ' : ''}${count} / ${SNACK_COLLECTION_SIZE} cartes (sans les ratons laveurs)`;
      },
    },
    rules: [
      {
        title: 'But du jeu',
        body: 'Des ratons laveurs gourmands remplissent leur collection de 9 cartes. On marque des points en ayant la majorité dans chaque type de nourriture, et grâce aux cartes Bonus. Le plus haut score gagne.',
      },
      {
        title: 'Matériel',
        body: '60 cartes : 45 Nourriture, 10 Ratons laveurs et 5 Bonus. Chaque type de nourriture a une valeur et une cuisine :',
        items: [
          'France : fromage (1), croissant (5), macaron (9)',
          'Japon : beignet de crevette (3), ramen (4), sushi (8)',
          'États-Unis : burger (2), milkshake (6), donut (7)',
        ],
      },
      {
        title: 'Mise en place',
        body: 'Mélanger toutes les cartes en une pioche face cachée. Le joueur le plus gourmand commence, puis on joue dans le sens horaire.',
      },
      {
        title: 'Tour de jeu',
        items: [
          '1. Piocher face visible de quoi arriver à 9 cartes en comptant sa collection : 9 cartes au premier tour, 5 si l’on en a déjà 4…',
          '2. Choisir une seule des trois options ci-dessous.',
          '3. Défausser les cartes piochées qu’on ne garde pas. Si la pioche est vide, mélanger la défausse.',
          'Un joueur qui a déjà 9 cartes passe son tour.',
        ],
      },
      {
        title: 'Les trois options',
        items: [
          'Nourriture : prendre toutes les cartes piochées d’un même type.',
          'Bonus : prendre une seule carte Bonus. Elle occupe une des 9 places de la collection.',
          'Ratons laveurs : prendre tous ceux qu’on a piochés et les poser face cachée à côté de sa collection (ils ne comptent pas dans les 9). Chacun vole une carte au choix chez un adversaire, le même ou des différents.',
          'Au-delà de 9 cartes dans la collection, on défausse le surplus.',
          'Un joueur volé repiochera à son prochain tour pour revenir à 9.',
        ],
      },
      {
        title: 'Fin de partie',
        body: 'La partie s’arrête dès que tous les joueurs ont 9 cartes. Ceux qui n’ont pas fini continuent à jouer jusque-là.',
      },
      {
        title: 'Majorités',
        body: 'Pour chaque type de nourriture, le joueur qui en a le plus marque sa valeur, une seule fois (5 donuts rapportent 7 points, pas 35). En cas d’égalité, personne ne marque ce type.',
      },
      {
        title: 'Cartes Bonus',
        items: [
          'France, Japon, États-Unis : 1 point par carte Nourriture de cette cuisine dans sa collection.',
          'Multicolore : 5 points si l’on a au moins une carte de chacune des trois cuisines.',
          'Raton laveur : 1 point par Raton laveur récupéré pendant la partie. Sans ce Bonus, ils ne rapportent rien.',
        ],
      },
      {
        title: 'Vainqueur',
        body: 'Le plus haut total gagne. En cas d’égalité, on partage la victoire.',
      },
    ],
  },
  {
    id: 'oh-my-brain',
    name: 'Oh My Brain',
    emoji: '🧠',
    minPlayers: 2,
    maxPlayers: 5,
    durationMinutes: 20,
    // On note les cerveaux perdus : 9 perdus, c'est la fin, et le moins de pertes donne le plus de cerveaux restants
    winner: 'lowest',
    endCondition: { type: 'threshold', points: 9 },
    endDescription: 'dès qu’un joueur a perdu ses 9 cerveaux',
    scoring: {
      // Négatif si l'on a gagné ou volé plus de cerveaux qu'on n'en a perdu
      fields: [{ kind: 'number', key: 'lost', label: 'Cerveaux perdus', icon: '🧠', signed: true }],
      compute: ({ lost }) => lost,
      tieBreakers: [],
    },
    rules: [
      {
        title: 'But du jeu',
        body: 'Se débarrasser de ses cartes Zomb’animaux avant les autres pour garder ses cerveaux. La partie s’arrête dès qu’un joueur perd son dernier cerveau : celui qui en a le plus gagne.',
      },
      {
        title: 'Noter les scores',
        body: 'Dans l’app, on note les cerveaux perdus par chacun pendant la manche. Chaque joueur en a 9 au départ : à 9 perdus, la partie s’arrête, et le plus petit total gagne.',
        items: [
          'Compter toutes les pertes : cartes restantes, tours sans jouer et cerveaux volés.',
          'Déduire les cerveaux gagnés ou volés : le résultat peut être négatif.',
        ],
      },
      {
        title: 'Mise en place',
        items: [
          'Chaque joueur reçoit 9 cerveaux, une seule fois en début de partie.',
          'Mélanger les 50 cartes. Distribuer 3 cartes à chacun : il en garde 2 en main et en place 1 dans son cimetière (son chevalet, qu’il est seul à voir). Recommencer deux fois, pour finir avec 6 cartes en main et 3 au cimetière.',
          'Le reste forme la réserve. Au centre, on construira la horde.',
          'À partir de la deuxième manche, celui qui a le moins de cerveaux commence.',
        ],
      },
      {
        title: 'Tour de jeu',
        items: [
          '1. Jouer une carte de sa main, strictement plus forte que celle du dessus de la horde (n’importe laquelle si la horde est vide).',
          'On peut jouer plusieurs cartes identiques : une reste sur la horde, les autres vont dans les cimetières adverses de son choix.',
          '2. Avec moins de 3 cartes en main, reprendre des cartes au choix dans son cimetière pour revenir à 3, tant qu’il en reste.',
          'En cas d’oubli, si le joueur suivant a commencé, il faut attendre la fin de son prochain tour.',
        ],
      },
      {
        title: 'Si l’on ne peut pas (ou ne veut pas) jouer',
        items: [
          '1. Défausser toute la horde.',
          '2. Perdre 1 cerveau. Si c’était le dernier, la partie s’arrête aussitôt.',
          '3. Piocher 2 cartes dans la réserve : une en main, l’autre au cimetière. Si la réserve est vide, mélanger la défausse.',
          '4. Jouer son tour normalement, sur une nouvelle horde.',
        ],
      },
      {
        title: 'Zomb’animaux taquins',
        body: 'Leur pouvoir ne s’applique qu’une fois, même si l’on en joue plusieurs identiques.',
        items: [
          'Moustique (0) : se joue sur n’importe quelle carte.',
          'Araignée (8) : le joueur suivant doit jouer une carte strictement inférieure à 8.',
          'Souris (11) : défausser la horde et rejouer, après être revenu à 3 cartes en main si besoin.',
        ],
      },
      {
        title: 'Cartes Marshmallow',
        body: 'Une carte avec un cube rose fait lancer le dé Marshmallow. On applique son effet, puis on complète sa main :',
        items: [
          'Mettre une carte de sa main dans le cimetière d’un adversaire.',
          'Chaque joueur, soi compris, ajoute une carte de la réserve à son cimetière.',
          'Voler 1 cerveau à un adversaire.',
          'Gagner 1 cerveau.',
          'Échanger sa main ou son cimetière avec celui d’un adversaire (jamais son cimetière contre un cimetière vide).',
          'Rejouer.',
        ],
      },
      {
        title: 'Fin de manche',
        body: 'La manche s’arrête dès qu’un joueur termine son tour sans aucune carte en main ni au cimetière. Si sa dernière carte est un Marshmallow, on applique d’abord le dé. Chaque adversaire perd alors 1 cerveau par carte restante, en main et au cimetière. S’il reste des cerveaux à tous, on redistribue pour une nouvelle manche.',
      },
      {
        title: 'Fin de partie',
        body: 'La partie s’arrête immédiatement quand un joueur perd son dernier cerveau, même en cours de manche (on ne compte alors pas les cartes restantes). Le joueur qui a le plus de cerveaux gagne ; en cas d’égalité, on partage la victoire.',
      },
    ],
  },
  {
    id: 'canardage',
    name: 'Canardage',
    emoji: '🦆',
    minPlayers: 3,
    maxPlayers: 6,
    durationMinutes: 20,
    // Jeu d'élimination : pas de score
    winner: 'highest',
    scoreless: true,
    endCondition: { type: 'manual' },
    endDescription: 'quand il ne reste les canards que d’un seul joueur',
    rules: [
      {
        title: 'But du jeu',
        body: 'Les canards de tout le monde défilent sur la ligne de tir. Le dernier joueur à avoir au moins un canard vivant gagne.',
      },
      {
        title: 'Matériel',
        items: [
          'Un plateau : la ligne de tir et ses 6 emplacements, avec 6 cibles.',
          '36 canards (6 par couleur) et 5 cartes Eau.',
          '54 cartes Action.',
        ],
      },
      {
        title: 'Mise en place',
        items: [
          'Chacun choisit une couleur et pose un de ses canards devant lui : il rappelle sa couleur et ne joue pas.',
          'Mélanger les 5 autres canards de chaque joueur avec des cartes Eau : 5 à 6 joueurs, 4 à 5, 3 à 4, 2 à 3.',
          'Révéler 6 cartes sur la ligne de tir et distribuer 3 cartes Action à chacun.',
          'Le propriétaire du canard en tête de ligne commence, puis on joue dans le sens horaire.',
        ],
      },
      {
        title: 'Tour de jeu',
        items: [
          '1. Jouer une carte Action : c’est obligatoire, même si elle nous dessert.',
          '2. Appliquer son effet.',
          '3. Repiocher pour revenir à 3 cartes.',
          'On ne défausse une carte sans effet que si les trois sont injouables.',
          'Quand un canard est touché, la ligne avance et une nouvelle carte arrive au bout. Les cibles restent sur leur emplacement, elles ne suivent pas les canards.',
        ],
      },
      {
        title: 'Cartes : viser et tirer',
        items: [
          'En joue : placer une cible. 2 pour le prix d’un : deux cibles côte à côte.',
          'Pan ! : tirer sur une carte visée, puis retirer la cible. Sur une carte Eau, seule la cible part.',
          'Ducky Luke : tirer sur n’importe quelle carte, visée ou non.',
          'Oups ! : tirer sur la voisine d’une carte visée.',
          'Canards enchaînés : tirer sur deux cartes voisines, toutes les deux visées.',
          'Rectifier le tir : décaler une cible d’un emplacement.',
          'Peace & Love : retirer toutes les cibles.',
        ],
      },
      {
        title: 'Cartes : bouger et se cacher',
        items: [
          'En avant marche : la première carte passe sous la pile et la ligne avance.',
          'Canard blasé, Canard pressé : échanger son canard avec la carte de derrière, ou de devant.',
          'Fulguro coin : son canard passe en première position.',
          'Canarchie : réorganiser la ligne comme on veut.',
          'Danse des canards : remélanger la ligne et révéler 6 nouvelles cartes.',
          'Planqué : cacher son canard sous un canard voisin.',
          'À couvert ! : protéger un emplacement jusqu’à son prochain tour.',
          'Walking Duck : remettre un canard touché sous la pile.',
        ],
      },
      {
        title: 'Fin de partie',
        body: 'Un joueur dont les 6 canards sont devant lui ne peut plus gagner, mais il continue à jouer ses cartes. La partie s’arrête quand un seul joueur a encore des canards vivants : il gagne.',
      },
    ],
  },
  {
    id: 'uno',
    name: 'Uno',
    emoji: '🌈',
    minPlayers: 2,
    maxPlayers: 10,
    durationMinutes: 15,
    winner: 'highest',
    endCondition: { type: 'threshold', points: 500 },
    scoring: UNO_SCORING,
    rules: [
      {
        title: 'But du jeu',
        body: 'Être le premier à se débarrasser de toutes ses cartes. Celui qui finit une manche marque les points restés dans la main des autres ; le premier à 500 points gagne.',
      },
      {
        title: 'Matériel',
        body: 'Des cartes de 4 couleurs (bleu, vert, rouge, jaune), numérotées de 0 à 9, et des cartes spéciales : +2, Inversion, Passe ton tour, Joker et Super Joker +4. Selon l’édition, il y a aussi des cartes à personnaliser et une carte pour mélanger ou échanger les mains.',
      },
      {
        title: 'Mise en place',
        items: [
          'Distribuer 7 cartes à chacun. Le reste forme la pioche.',
          'Retourner la première carte de la pioche pour commencer le talon ; si c’est un Super Joker +4, en retourner une autre.',
          'Le joueur à gauche du donneur commence.',
        ],
      },
      {
        title: 'Tour de jeu',
        items: [
          'Poser une carte de la même couleur, du même chiffre ou du même symbole que celle du talon, ou un Joker.',
          'Sinon, piocher une carte. Si elle est jouable, on peut la poser aussitôt ; sinon, le tour est fini.',
          'On peut choisir de ne pas jouer : on pioche alors une carte, et on ne peut poser que celle-là.',
          'Pioche vide : mélanger le talon pour en refaire une.',
        ],
      },
      {
        title: 'Cartes spéciales',
        items: [
          '+2 : le joueur suivant pioche 2 cartes et passe son tour.',
          'Inversion : le sens du jeu change.',
          'Passe ton tour : le joueur suivant est sauté.',
          'Joker : se joue toujours, et on choisit la couleur.',
          'Super Joker +4 : on choisit la couleur, le suivant pioche 4 cartes et passe son tour. On ne peut le jouer que si l’on n’a aucune carte de la couleur demandée.',
          'Mélanger les mains (selon l’édition) : ramasser toutes les mains, mélanger et redistribuer, puis choisir la couleur.',
        ],
      },
      {
        title: 'Contester un +4',
        body: 'Celui qui doit piocher peut contester. L’autre lui montre sa main : s’il avait une carte de la couleur demandée, c’est lui qui pioche 4 cartes. Sinon, celui qui a contesté en pioche 6.',
      },
      {
        title: 'Dire « Uno ! »',
        body: 'On l’annonce en posant son avant-dernière carte. Un joueur pris en faute avant que le suivant ait joué pioche 2 cartes.',
      },
      {
        title: 'Fin de manche',
        body: 'La manche s’arrête quand un joueur pose sa dernière carte. Si c’est un +2 ou un +4, le suivant pioche quand même, et ces cartes comptent. Chacun additionne les cartes qu’il lui reste :',
        items: [
          'Cartes 0 à 9 : leur valeur',
          '+2, Inversion, Passe ton tour : 20 points',
          'Mélanger les mains, carte à personnaliser : 40 points',
          'Joker, Super Joker +4 : 50 points',
          'Dans l’app, coche le joueur qui a fini et saisis la main des autres : il marque le total.',
        ],
      },
      {
        title: 'À 2 joueurs',
        items: ['Inversion se joue comme Passe ton tour : on rejoue aussitôt.', 'Après un +2 ou un +4, l’adversaire pioche et on rejoue.'],
      },
      {
        title: 'Variantes',
        items: [
          'Chacun pour soi : chaque joueur garde les points de sa propre main. Quand l’un atteint 500, le plus petit total gagne (l’app ne compte pas cette variante).',
          'Cumul : on peut répondre à un +2 par un +2, ou à un +4 par un +4 ; le suivant pioche le tout. Ce n’est pas dans la règle de base.',
          'Sept-zéro : sur un 7, échanger sa main avec un joueur ; sur un 0, tout le monde passe sa main au suivant.',
        ],
      },
    ],
  },
  {
    id: 'uno-boomo',
    name: 'Uno Boomo',
    emoji: '💣',
    minPlayers: 2,
    maxPlayers: 6,
    durationMinutes: 20,
    // Jeu d'élimination : le dernier joueur avec une bombe active gagne
    winner: 'highest',
    scoreless: true,
    endCondition: { type: 'manual' },
    endDescription: 'quand un seul joueur a encore une bombe active',
    rules: [
      {
        title: 'But du jeu',
        body: 'Chacun ajoute du temps à la minuterie sans jamais dépasser 60. Le dernier joueur à avoir encore une bombe active gagne.',
      },
      {
        title: 'Mise en place',
        items: [
          'Chaque joueur pose 3 cartes Bombe à retardement devant lui, côté bombe : ce sont ses vies.',
          'Mélanger les autres cartes et en distribuer 7 à chacun. Le reste forme la pioche.',
          'La minuterie commence à 0. Le joueur à gauche du donneur commence.',
        ],
      },
      {
        title: 'Tour de jeu',
        items: [
          'Jouer une carte : un 5 ou un 10, qu’on ajoute à la minuterie en annonçant le total, ou une carte action.',
          'On ne repioche pas après avoir joué.',
          '60 pile, tout va bien. Au-dessus de 60, la bombe explose.',
        ],
      },
      {
        title: 'Cartes action',
        body: 'Elles ne changent pas la minuterie, sauf les cartes Minuterie et le Boom.',
        items: [
          'Minuterie :0, :30 ou :60 : la minuterie passe à cette valeur.',
          'Piochez tous 1 ou 2 cartes : tous les autres piochent.',
          'Inversion : le sens du jeu change. Passer : le joueur suivant est sauté.',
          'Jouez double : le suivant doit jouer deux cartes, la première étant un 5, un 10 ou une Minuterie. S’il ne peut pas, il perd une bombe.',
          'Échange : échanger sa main avec un joueur.',
          'Boom : tous les autres doivent jouer un Désamorçage ou perdre une bombe. Si tous désamorcent, c’est celui qui a joué le Boom qui en perd une. La minuterie revient à 0.',
          'Désamorçage : protège d’un Boom.',
        ],
      },
      {
        title: 'Perdre une bombe',
        body: 'La manche s’arrête et on retourne une bombe côté explosion :',
        items: [
          'Un joueur dépasse 60 : il en perd une.',
          'Un joueur pose sa dernière carte : tous les autres en perdent une.',
          'Un Boom est joué : ceux qui n’ont pas de Désamorçage en perdent une.',
          'Un joueur ne peut pas répondre à Jouez double : il en perd une.',
          'Ensuite, chacun complète sa main à 7 cartes et la minuterie repart de 0.',
        ],
      },
      {
        title: 'Fin de partie',
        body: 'Un joueur dont les 3 bombes ont explosé est éliminé. Le dernier avec une bombe active gagne.',
      },
      {
        title: 'Variante courte',
        body: 'La partie s’arrête dès qu’un joueur est éliminé : celui qui a le plus de bombes actives gagne. En cas d’égalité, le plus petit total de cartes en main l’emporte (les cartes action valent 1 point).',
      },
    ],
  },
  {
    id: 'armadora',
    name: 'Armadöra',
    emoji: '🏰',
    minPlayers: 2,
    maxPlayers: 4,
    durationMinutes: 30,
    winner: 'highest',
    endCondition: { type: 'rounds', count: 1 },
    scoring: {
      fields: [
        { kind: 'number', key: 'gold', label: 'Or gagné', icon: '🪙', signed: false },
        { kind: 'number', key: 'pile', label: 'Plus gros tas', icon: '⛰️', signed: false, optional: true },
      ],
      compute: ({ gold }) => gold,
      tieBreakers: [{ label: 'le plus gros tas d’or', icon: '⛰️', better: 'highest', value: ({ pile }) => pile }],
    },
    rules: [
      {
        title: 'But du jeu',
        body: 'Orcs, Gobelins, Elfes et Mages se disputent l’or des nains. On place ses guerriers face cachée et on dresse des palissades pour découper le plateau en territoires. Le plus fort de chaque territoire prend son or ; le plus riche gagne.',
      },
      {
        title: 'Mise en place',
        items: [
          'Répartir les 40 cubes d’or en 8 tas (3, 4, 4, 5, 5, 6, 6 et 7), placés au hasard sur les 8 mines.',
          'Chacun choisit un peuple et cache ses guerriers derrière son écran : 16 à 2 joueurs, 11 à 3, 8 à 4.',
          'À 2 joueurs : 11 guerriers de force 1, 2 de force 2, puis un 3, un 4 et un 5.',
          'À 3 joueurs : 7 de force 1, 2 de force 2, un 3 et un 4.',
          'À 4 joueurs : 5 de force 1, un 2, un 3 et un 4. Les joueurs face à face font équipe.',
        ],
      },
      {
        title: 'Tour de jeu',
        body: 'À son tour, on choisit une action :',
        items: [
          'Placer un guerrier face cachée sur une case libre.',
          'Ou placer une ou deux palissades entre des cases, jamais sur le bord du plateau. Un territoire doit toujours compter au moins 4 cases.',
          'Convenir au départ si l’on peut revoir ses guerriers déjà posés.',
        ],
      },
      {
        title: 'Fin de partie',
        body: 'Celui qui ne peut plus ou ne veut plus jouer passe, et ne rejoue plus. La partie s’arrête quand tout le monde a passé. On révèle alors tous les guerriers.',
      },
      {
        title: 'Partager l’or',
        items: [
          'Dans chaque territoire, chacun additionne la force de ses guerriers. Le plus fort prend tout l’or.',
          'En cas d’égalité, les plus forts partagent à parts égales ; le reste est perdu.',
          'Garder un tas d’or séparé par territoire : ils servent à départager.',
        ],
      },
      {
        title: 'Vainqueur',
        items: [
          'Le plus d’or gagne. En cas d’égalité, on compare le plus gros tas de chacun, puis le deuxième, etc.',
          'Dans l’app, le champ « Plus gros tas » sert seulement à départager : on peut le laisser vide.',
          'À 4 joueurs, on additionne l’or de l’équipe : saisir le même total pour les deux partenaires, qui gagnent ensemble.',
        ],
      },
      {
        title: 'Règle avancée',
        body: 'Les peuples sont tirés au sort. Une fois par tour, avant son action, on peut utiliser un de ses pouvoirs (deux pour le Mage et l’Elfe, un pour l’Orc et le Gobelin) :',
        items: [
          'Mage : regarder en secret un guerrier adverse.',
          'Elfe : une flèche enlève 1 de force à un guerrier adverse, dans un territoire où l’on a un Elfe et qui n’est pas plein.',
          'Gobelin : placer un guerrier de plus, face visible.',
          'Orc : placer une palissade de plus.',
          'Renfort : chacun en a un. Il se place à la place de l’action normale et donne +1 à un guerrier d’un territoire plein (un seul par territoire). En cas d’égalité dans ce territoire, celui qui l’a posé prend tout.',
        ],
      },
    ],
  },
  {
    id: 'salade-2-points',
    name: 'Salade 2 points',
    emoji: '🥗',
    minPlayers: 2,
    maxPlayers: 6,
    durationMinutes: 20,
    winner: 'highest',
    // Une seule manche par défaut ; « Reprendre la partie » permet d'en enchaîner d'autres
    endCondition: { type: 'rounds', count: 1 },
    rules: [
      {
        title: 'But du jeu',
        body: 'Ramasser des légumes et des cartes Point qui disent combien ils rapportent. Le plus haut score gagne.',
      },
      {
        title: 'Matériel',
        body: '108 cartes recto verso : un objectif côté Point, un légume de l’autre côté. Il y a 18 cartes de chaque légume : laitue, tomate, carotte, oignon, chou et poivron.',
      },
      {
        title: 'Mise en place',
        items: [
          'Retirer au hasard des cartes de chaque légume : 12 à 2 joueurs, 9 à 3, 6 à 4, 3 à 5, aucune à 6.',
          'Mélanger et former 3 piles à peu près égales, côté Point visible.',
          'Retourner 2 cartes de chaque pile en dessous : ces 6 légumes forment le marché.',
          'Le dernier à avoir mangé de la salade commence.',
        ],
      },
      {
        title: 'Tour de jeu',
        items: [
          'Prendre une carte Point sur une des piles, ou 2 cartes Légume au marché.',
          'Une fois par tour, on peut retourner une de ses cartes Point côté Légume, jamais l’inverse.',
          'Compléter le marché avec la pile de la même colonne. Si une pile est vide, couper la plus grosse en deux.',
        ],
      },
      {
        title: 'Décompte',
        body: 'La partie s’arrête quand il ne reste plus de cartes. On additionne ses cartes Point :',
        items: [
          'Chaque carte compte autant de fois que sa condition est remplie.',
          'Un même légume peut servir à plusieurs cartes Point.',
          'Certaines cartes font perdre des points pour certains légumes.',
          'Cartes « le plus de… » : en cas d’égalité, on marque quand même les points.',
        ],
      },
      {
        title: 'Exemple',
        body: 'Avec 3 oignons, 1 chou, 5 carottes, 3 laitues et 2 tomates :',
        items: [
          '8 points par trio tomate, laitue et carotte : 16',
          '5 points par paire de carottes : 10',
          '3 points par carotte, −2 par oignon : 9',
          '10 points pour le plus d’oignons : 10',
          '5 points par légume possédé au moins 3 fois : 15',
          'Total : 60 points',
        ],
      },
      {
        title: 'Vainqueur',
        body: 'Le plus haut score gagne. En cas d’égalité, c’est celui qui a joué en dernier.',
        items: ['En plusieurs manches : on conseille 3 manches à 2 joueurs et 2 manches à 3 joueurs, en additionnant les points.'],
      },
    ],
  },
  {
    id: 'noe',
    name: 'Noé',
    emoji: '🚢',
    minPlayers: 2,
    maxPlayers: 5,
    durationMinutes: 30,
    winner: 'lowest',
    endCondition: { type: 'rounds', count: 3 },
    scoring: {
      fields: [{ kind: 'number', key: 'drops', label: 'Gouttes en main', icon: '💧', signed: false }],
      compute: ({ drops }) => drops,
      tieBreakers: [],
    },
    rules: [
      {
        title: 'But du jeu',
        body: 'Faire monter ses animaux dans les embarcations avant le déluge. Les animaux restés en main coûtent des gouttes d’eau : le plus petit total après 3 manches gagne.',
      },
      {
        title: 'Mise en place',
        items: [
          'Retirer les animaux marqués 4+ et 5+ à 2 ou 3 joueurs, et seulement les 5+ à 4 joueurs.',
          'Placer 5 embarcations autour du plateau, 3 en réserve au centre, et Noé sur l’une des 5.',
          'Poser un animal au hasard sur chacune des 5, puis distribuer 8 animaux à chacun.',
          'Le plus petit joueur commence la première manche ; ensuite, c’est celui qui a le plus de points.',
        ],
      },
      {
        title: 'Tour de jeu',
        items: [
          '1. Faire monter un animal de sa main dans l’embarcation où se trouve Noé.',
          '2. Déplacer Noé : après un mâle, vers une embarcation d’en face ; après une femelle, vers celle juste à gauche ou à droite.',
        ],
      },
      {
        title: 'Faire monter un animal',
        items: [
          'Sexe : soit tous les animaux de l’embarcation sont du même sexe, soit mâles et femelles alternent. Le deuxième animal fixe la règle.',
          'Poids : le total de l’embarcation ne dépasse jamais 21.',
          'Si l’on ne peut pas : reprendre en main tous les animaux de l’embarcation, puis y poser l’animal de son choix.',
        ],
      },
      {
        title: 'Astuces',
        items: [
          'Paire : poser la même espèce que le dernier animal de l’embarcation permet de rejouer après avoir déplacé Noé.',
          '21 pile : l’embarcation s’en va et une autre la remplace. On donne des animaux de sa main aux adversaires de son choix : 1 au premier départ, 2 au deuxième, puis 3 et 4.',
        ],
      },
      {
        title: 'Pouvoirs des animaux',
        items: [
          'Escargot : on choisit son sexe en le jouant.',
          'Girafe : regarder la main d’un adversaire.',
          'Âne : Noé ne bouge pas.',
          'Lion : piocher une carte chez un adversaire, puis lui en rendre une.',
          'Pivert : la limite de l’embarcation passe de 21 à 13.',
        ],
      },
      {
        title: 'Fin de manche',
        body: 'La manche s’arrête quand un joueur n’a plus d’animaux, ou quand une embarcation part sans pouvoir être remplacée. Chacun marque les gouttes d’eau de ses animaux restants (0 si sa main est vide).',
      },
      {
        title: 'Fin de partie',
        body: 'Après 3 manches, le plus petit total gagne.',
        items: ['Variante : jouer jusqu’à ce qu’un joueur atteigne 26 points, au lieu de 3 manches.'],
      },
    ],
  },
  {
    id: 'wizard',
    name: 'Wizard',
    emoji: '🧙',
    minPlayers: 3,
    maxPlayers: 6,
    durationMinutes: 45,
    winner: 'highest',
    endCondition: { type: 'rounds', count: 20 },
    // Une carte de plus à chaque manche, jusqu'à distribuer les 60
    roundsByPlayers: { 3: 20, 4: 15, 5: 12, 6: 10 },
    endDescription: 'après 20 manches à 3 joueurs, 15 à 4, 12 à 5 ou 10 à 6',
    scoring: {
      fields: [
        { kind: 'number', key: 'bid', label: 'Plis annoncés', icon: '🔮', signed: false },
        { kind: 'number', key: 'tricks', label: 'Plis gagnés', icon: '🃏', signed: false },
      ],
      compute: ({ bid, tricks }) => (bid === tricks ? 20 + 10 * tricks : -10 * Math.abs(bid - tricks)),
      tieBreakers: [],
    },
    rules: [
      {
        title: 'But du jeu',
        body: 'Prédire exactement combien de plis on va gagner à chaque manche. Une prédiction juste rapporte des points, une erreur en coûte. Le plus haut total gagne.',
      },
      {
        title: 'Matériel',
        body: '60 cartes : 4 couleurs (jaune, rouge, vert, bleu) de 1 à 13, 4 Wizards et 4 Fous.',
      },
      {
        title: 'Manches',
        body: 'On distribue une carte chacun à la première manche, deux à la deuxième, etc., jusqu’à distribuer tout le paquet :',
        items: ['3 joueurs : 20 manches', '4 joueurs : 15 manches', '5 joueurs : 12 manches', '6 joueurs : 10 manches'],
      },
      {
        title: 'Atout',
        body: 'Après la distribution, retourner la carte suivante : sa couleur est l’atout.',
        items: ['Un Wizard : le donneur regarde sa main et choisit l’atout.', 'Un Fou, ou la dernière manche : pas d’atout.'],
      },
      {
        title: 'Prédictions',
        body: 'En commençant à gauche du donneur, chacun annonce combien de plis il pense gagner. On le note avant de jouer.',
      },
      {
        title: 'Jouer les plis',
        items: [
          'Le joueur à gauche du donneur entame le premier pli ; ensuite, c’est le gagnant du pli précédent.',
          'Il faut fournir la couleur demandée si on le peut. Sinon, on joue ce qu’on veut : couper n’est pas obligatoire.',
          'Un Wizard ou un Fou peut toujours se jouer, même si l’on a la couleur demandée.',
          'Si le pli commence par un Wizard, chacun joue ce qu’il veut. S’il commence par un Fou, c’est la première carte numérotée qui fixe la couleur.',
        ],
      },
      {
        title: 'Qui gagne le pli ?',
        items: [
          'Le premier Wizard joué.',
          'Sinon, le plus fort atout.',
          'Sinon, la plus forte carte de la couleur demandée.',
          'Un Fou perd toujours, sauf si tout le monde a joué un Fou : le premier gagne.',
        ],
      },
      {
        title: 'Score de manche',
        items: [
          'Prédiction exacte : 20 points, plus 10 par pli gagné (0 annoncé et 0 gagné rapporte 20).',
          'Prédiction fausse : −10 points par pli d’écart, en plus ou en moins.',
          'Le total peut être négatif.',
        ],
      },
      {
        title: 'Fin de partie',
        body: 'Après la dernière manche, le plus haut total gagne. En cas d’égalité, on partage la victoire.',
      },
      {
        title: 'Variante « Plus ou moins un »',
        body: 'Le dernier à annoncer doit choisir un nombre qui empêche le total des prédictions d’être égal au nombre de plis : quelqu’un se trompera forcément.',
      },
    ],
  },
  {
    id: 'deux-sans-trois',
    name: '2 sans 3',
    emoji: '✌️',
    minPlayers: 2,
    maxPlayers: 4,
    durationMinutes: 25,
    winner: 'highest',
    endCondition: { type: 'rounds', count: 1 },
    scoring: {
      entry: 'modal',
      fields: [
        { kind: 'number', key: 'singles', label: 'Couleurs à 1', icon: '1️⃣', signed: false, optional: true },
        { kind: 'number', key: 'pairs', label: 'Couleurs à 2', icon: '2️⃣', signed: false, optional: true },
        { kind: 'number', key: 'hidden', label: 'Face cachée', icon: '🙈', signed: false, optional: true },
        ...TWO_NOT_THREE_BONUSES.map((value): ScoreField => ({
          kind: 'toggle',
          key: `b${value}`,
          label: String(value),
          icon: `⭐${value}`,
          group: 'Bonus intermédiaire',
          exclusive: true,
        })),
      ],
      groupLimits: { 'Bonus intermédiaire': 1 },
      compute: twoNotThreeScore,
      tieBreakers: [],
      hint: (detail) => {
        const visible = detail.singles + detail.pairs;
        if (visible > 7) return '⚠️ Il n’y a que 7 couleurs';
        if (detail.hidden % 3 !== 0) return '⚠️ Les cartes face cachée vont par trois';
        const bonus = twoNotThreeFinalBonus(detail);
        return bonus > 0 ? `🎨 ${visible} couleurs visibles : bonus final +${bonus}` : null;
      },
    },
    rules: [
      {
        title: 'But du jeu',
        body: 'Récupérer une ou deux cartes de chaque couleur, mais jamais trois. Le plus haut score gagne.',
      },
      {
        title: 'Matériel',
        items: [
          '3 cartes Départ : 0, 30 et 60.',
          '84 cartes de 7 couleurs et 3 cartes sans couleur (15, 45 et 75).',
          '4 Bonus intermédiaires (10, 7, 5 et 3) et 4 Bonus finaux.',
        ],
      },
      {
        title: 'Mise en place',
        items: [
          'Poser les cartes 0, 30 et 60 en colonne : chacune commence une rangée.',
          'Ajouter 3 cartes au hasard dans leur rangée : 1 à 29 avec le 0, 31 à 59 avec le 30, 61 à 89 avec le 60.',
          'Distribuer 20 cartes à chacun : c’est sa pioche personnelle, dont il tire 8 cartes.',
          'Empiler les Bonus intermédiaires, le 10 au-dessus. Le plus jeune commence.',
        ],
      },
      {
        title: 'Tour de jeu',
        items: [
          'Poser une carte dans sa rangée, toujours en ordre croissant.',
          'Une rangée compte au plus 4 cartes, carte Départ comprise. Si la sienne est la cinquième, on doit en récupérer.',
          'Si sa carte est la plus forte de la rangée : prendre celle juste après la carte Départ.',
          'Sinon : prendre toutes les cartes plus fortes que la sienne.',
          'Quand il ne reste que 2 cartes en main, en piocher 6.',
        ],
      },
      {
        title: 'Sa collection',
        items: [
          'Les cartes récupérées se posent devant soi, triées par couleur.',
          'Troisième carte d’une couleur : retourner les trois face cachée. La couleur repart de zéro.',
          'Les cartes 15, 45 et 75 retournent dans la boîte.',
          'Dès qu’on a les 7 couleurs visibles, prendre le premier Bonus intermédiaire de la pile (une fois par partie).',
        ],
      },
      {
        title: 'Fin de partie et score',
        body: 'La partie s’arrête quand chacun n’a plus que 2 cartes en main et une pioche vide. Ces 2 cartes ne comptent pas.',
        items: [
          'Couleur avec 1 carte visible : 1 point',
          'Couleur avec 2 cartes visibles : 5 points',
          'Carte face cachée : −1 point chacune',
          'Bonus intermédiaire : 10, 7, 5 ou 3 points',
          'Bonus final : 5 points pour 6 couleurs visibles, 10 points pour 7 (calculé par l’app)',
        ],
      },
      {
        title: 'Vainqueur',
        body: 'Le plus haut score gagne. En cas d’égalité, on partage la victoire.',
      },
    ],
  },
  {
    id: 'crack-list',
    name: 'Crack List',
    emoji: '🔠',
    minPlayers: 2,
    maxPlayers: 8,
    durationMinutes: 30,
    winner: 'highest',
    endCondition: { type: 'threshold', points: 3 },
    endDescription: 'dès qu’un joueur a gagné 3 manches',
    scoring: ROUND_WINNER_SCORING,
    rules: [
      {
        title: 'But du jeu',
        body: 'Se débarrasser de ses cartes en trouvant des mots qui correspondent à la liste et commencent par ses lettres. Le premier à gagner 3 manches l’emporte.',
      },
      {
        title: 'Mise en place',
        items: [
          'Le plus jeune tire une carte Liste (bleue) et choisit une de ses 3 listes. Ensuite, c’est le gagnant de la manche précédente.',
          'Distribuer 8 cartes rouges (Lettres et Actions) à chacun. Le reste forme la pioche.',
        ],
      },
      {
        title: 'Tour de jeu',
        items: [
          'On a 20 secondes pour jouer une carte Lettre, en donnant une réponse qui commence par cette lettre, ou une carte Action.',
          'Réponse fausse ou déjà donnée : reprendre sa carte et en piocher une.',
          'Trop lent : piocher une carte. Les autres peuvent décompter les 5 dernières secondes.',
          'En cas de doute, on vérifie sur internet ou on vote à main levée.',
        ],
      },
      {
        title: 'Lettres bonus',
        body: 'Les lettres difficiles portent un +1, un +2 ou un +3 : on fait piocher autant de cartes aux adversaires de son choix, en les répartissant comme on veut.',
      },
      {
        title: 'Cartes Action',
        items: [
          'Switch : le sens du jeu change.',
          'Stop : le joueur suivant passe son tour.',
          'Swap : échanger toute sa main avec un adversaire.',
          'Crack List : tirer une nouvelle carte Liste et choisir la nouvelle liste.',
        ],
      },
      {
        title: 'Fin de manche',
        items: [
          'Avec une seule carte en main, on n’a plus que 10 secondes pour jouer.',
          'On ne peut pas finir sur une carte Action.',
          'Le premier à poser sa dernière carte Lettre gagne la manche.',
        ],
      },
      {
        title: 'Fin de partie',
        body: 'Le premier à gagner 3 manches l’emporte. Dans l’app, coche le gagnant de chaque manche.',
      },
      {
        title: 'Variantes',
        items: [
          'Aux points : fixer un nombre de manches ; le gagnant de chacune marque 1 point par carte restée dans les mains adverses (l’app ne compte pas cette variante).',
          'En équipes de 2 ou 3 joueurs qui s’entraident.',
        ],
      },
    ],
  },
  {
    id: 'crack-story',
    name: 'Crack Story',
    emoji: '📖',
    minPlayers: 2,
    maxPlayers: 8,
    durationMinutes: 30,
    winner: 'highest',
    endCondition: { type: 'threshold', points: 3 },
    endDescription: 'dès qu’un joueur a gagné 3 manches',
    scoring: ROUND_WINNER_SCORING,
    rules: [
      {
        title: 'But du jeu',
        body: 'On invente une histoire tous ensemble, un mot à la fois, en la répétant depuis le début à chaque tour. Le premier à se débarrasser de ses cartes gagne la manche ; il en faut 3 pour gagner la partie.',
      },
      {
        title: 'Mise en place',
        items: [
          'Distribuer 8 cartes à chacun. Le reste forme la pioche.',
          'Le donneur pose une carte et dit le premier mot de l’histoire, qui commence par la lettre de sa carte. On joue dans le sens horaire.',
        ],
      },
      {
        title: 'Tour de jeu',
        items: [
          'Répéter toute l’histoire sans erreur, puis ajouter un mot qui commence par la lettre de sa carte.',
          'Erreur, ou mot qui ne va pas dans la phrase : reprendre sa carte et en piocher une. En cas de doute, on vote à main levée.',
          'Trop lent : les autres décomptent à partir de 5, puis on pioche une carte et on passe.',
          'Avec une apostrophe, c’est la lettre d’avant qui compte (« s’emmêlent » commence par S).',
          'Si tout le monde pioche à la suite, l’histoire est abandonnée : le premier à avoir pioché en commence une nouvelle.',
        ],
      },
      {
        title: 'Cartes Lettre',
        items: [
          'Simple : ajouter un mot.',
          'Rejouer : ajouter un mot, puis jouer une autre carte si l’on veut.',
          'Cachée : ajouter un mot, puis retourner la carte face cachée.',
          '+1 : ajouter un mot et faire piocher une carte au joueur de son choix.',
          'Joker : la lettre de son choix.',
        ],
      },
      {
        title: 'Autres cartes',
        items: [
          'Story : après une répétition parfaite, elle termine l’histoire. On répartit 3 cartes de la pioche entre 1, 2 ou 3 joueurs, et le suivant commence une nouvelle histoire.',
          'Inverse : le sens du jeu change.',
          'Échange : échanger sa main avec un adversaire. Si c’est sa dernière carte, on offre la victoire au joueur de son choix.',
        ],
      },
      {
        title: 'Fin de manche et de partie',
        body: 'Le premier à poser sa dernière carte gagne la manche et commence la première histoire de la suivante. Le premier à gagner 3 manches l’emporte. Dans l’app, coche le gagnant de chaque manche.',
      },
    ],
  },
  {
    id: 'uno-no-mercy',
    name: 'Uno No Mercy',
    emoji: '🔥',
    minPlayers: 2,
    maxPlayers: 6,
    durationMinutes: 45,
    winner: 'highest',
    endCondition: { type: 'threshold', points: 1000 },
    scoring: {
      fields: [
        { kind: 'number', key: 'hand', label: 'Points restés en main', icon: '✋', signed: false, disabledWhen: ['won', 'eliminated'] },
        { kind: 'toggle', key: 'won', label: 'A gagné la manche', icon: '🏁', exclusive: true },
        { kind: 'toggle', key: 'eliminated', label: 'Éliminé', icon: '💀', disabledWhen: ['won'] },
      ],
      compute: unoScore,
      tieBreakers: [],
    },
    rules: [
      {
        title: 'But du jeu',
        body: 'Le Uno sans pitié : se débarrasser de toutes ses cartes, ou être le dernier joueur encore en jeu quand les autres sont éliminés.',
      },
      {
        title: 'Une manche ou des points ?',
        body: 'La règle de base se joue en une seule manche, sans points. L’app suit la version aux points, en option dans la règle : le premier à 1000 points gagne. Pour une seule manche, saisis-la puis touche « Terminer la partie ».',
      },
      {
        title: 'Mise en place',
        body: 'Distribuer 7 cartes à chacun. Retourner la première carte de la pioche ; si c’est une carte action, en retourner une autre. Le joueur à gauche du donneur commence.',
      },
      {
        title: 'Tour de jeu',
        items: [
          'Poser une carte de la même couleur, du même chiffre ou du même symbole, ou un Joker.',
          'Si l’on ne peut pas jouer, piocher jusqu’à trouver une carte jouable.',
          'Dire « Uno ! » à une carte restante. Un joueur pris en faute avant le tour suivant pioche 2 cartes.',
        ],
      },
      {
        title: 'Règles sans pitié',
        items: [
          'Cumul : on peut répondre à une carte + par une carte + de valeur égale ou supérieure. Les pénalités s’additionnent, et le premier qui ne peut pas répondre pioche tout.',
          'Pitié : un joueur qui a 25 cartes ou plus en main est éliminé.',
          '7 : échanger obligatoirement sa main avec le joueur de son choix.',
          '0 : tout le monde passe sa main au suivant, dans le sens du jeu.',
        ],
      },
      {
        title: 'Cartes action de couleur',
        items: [
          '+2 et +4 : le joueur suivant pioche et passe son tour.',
          'Passer : le joueur suivant est sauté. Inverser : le sens du jeu change.',
          'Poser tout : se défausser de toutes ses cartes de cette couleur.',
          'Passer tout le monde : on rejoue aussitôt.',
        ],
      },
      {
        title: 'Jokers',
        items: [
          'Inverser +4 : le sens change, puis le nouveau suivant pioche 4 cartes et passe son tour.',
          '+6 et +10 : le joueur suivant pioche et passe son tour.',
          'Roulette des couleurs : le suivant annonce une couleur et pioche jusqu’à en trouver une carte. Il garde tout et passe son tour.',
        ],
      },
      {
        title: 'À 2 joueurs',
        items: [
          'Inverser : on rejoue.',
          'Inverser +4 : l’adversaire est sauté et c’est celui qui l’a joué qui pioche 4 cartes, sauf s’il répond par une autre carte +.',
        ],
      },
      {
        title: 'Score de manche',
        body: 'Le gagnant marque les cartes restées chez les autres :',
        items: [
          'Cartes 0 à 9 : leur valeur',
          'Cartes action de couleur : 20 points',
          'Jokers : 50 points',
          'Joueur éliminé pendant la manche : 250 points, sans compter ses cartes',
        ],
      },
    ],
  },
  {
    id: 'uno-flip',
    name: 'Uno Flip',
    emoji: '🔄',
    minPlayers: 2,
    maxPlayers: 10,
    durationMinutes: 30,
    winner: 'highest',
    endCondition: { type: 'threshold', points: 500 },
    scoring: UNO_SCORING,
    rules: [
      {
        title: 'But du jeu',
        body: 'Un Uno avec des cartes recto verso : un côté clair, et un côté sombre plus méchant. Celui qui finit une manche marque les points restés chez les autres ; le premier à 500 gagne.',
      },
      {
        title: 'Mise en place',
        items: [
          'Orienter toutes les cartes dans le même sens et distribuer 7 cartes à chacun, côté clair vers soi.',
          'Poser la pioche côté clair caché, puis retourner la première carte pour commencer le talon.',
          'Le joueur à gauche du donneur commence.',
        ],
      },
      {
        title: 'Tour de jeu',
        items: [
          'Poser une carte de la même couleur, du même chiffre ou du même symbole, ou un Joker.',
          'Sinon, piocher une carte : si elle est jouable, on peut la poser aussitôt.',
          'Dire « Uno ! » en posant son avant-dernière carte, sous peine de piocher 2 cartes.',
        ],
      },
      {
        title: 'La carte Flip',
        body: 'Tout se retourne : le talon, la pioche et la main de chacun. On joue alors de l’autre côté, jusqu’à la prochaine carte Flip.',
      },
      {
        title: 'Côté clair',
        items: [
          '+1 : le joueur suivant pioche une carte et passe son tour.',
          'Inversion : le sens change. Passer : le suivant est sauté.',
          'Joker : choisir la couleur.',
          'Joker +2 : choisir la couleur ; le suivant pioche 2 cartes et passe son tour. Jouable seulement si l’on n’a pas la couleur demandée.',
        ],
      },
      {
        title: 'Côté sombre',
        items: [
          '+5 : le joueur suivant pioche 5 cartes et passe son tour.',
          'Inversion : le sens change.',
          'Passer tous un tour : on rejoue aussitôt.',
          'Joker : choisir la couleur.',
          'Joker Pioche couleur : le suivant pioche jusqu’à trouver la couleur choisie, et passe son tour. Jouable seulement si l’on n’a pas la couleur demandée.',
        ],
      },
      {
        title: 'Contester un Joker',
        body: 'Celui qui doit piocher à cause d’un Joker +2 ou Pioche couleur peut contester. Si l’autre avait la couleur demandée, c’est lui qui pioche. Sinon, celui qui a contesté pioche 2 cartes de plus.',
      },
      {
        title: 'Score de manche',
        body: 'Si la dernière carte fait piocher, le suivant pioche avant le décompte. On compte les cartes du côté où l’on jouait (la règle ne le précise pas, c’est l’usage).',
        items: [
          'Chiffres : leur valeur',
          '+1 : 10 points',
          '+5, Inversion, Passer, Flip : 20 points',
          'Passer tous un tour : 30 points',
          'Joker : 40 points',
          'Joker +2 : 50 points',
          'Joker Pioche couleur : 60 points',
        ],
      },
      {
        title: 'Variante',
        body: 'Chacun garde les points de sa propre main. Quand un joueur atteint 500, le plus petit total gagne (l’app ne compte pas cette variante).',
      },
    ],
  },
  {
    id: 'mito',
    name: 'Mito',
    emoji: '🕷️',
    minPlayers: 3,
    maxPlayers: 5,
    durationMinutes: 20,
    winner: 'lowest',
    endCondition: { type: 'rounds', count: 4 },
    roundsByPlayers: { 3: 3, 4: 4, 5: 5 },
    endDescription: 'après autant de manches que de joueurs',
    scoring: {
      entry: 'modal',
      fields: [
        { kind: 'number', key: 'numbers', label: 'Nombre (1)', icon: '🔢', signed: false, optional: true },
        { kind: 'number', key: 'actions', label: 'Action (5)', icon: '🕷️', signed: false, optional: true },
        { kind: 'number', key: 'mitos', label: 'Mito (10)', icon: '🤥', signed: false, optional: true },
      ],
      compute: ({ numbers, actions, mitos }) => numbers + 5 * actions + 10 * mitos,
      tieBreakers: [],
    },
    rules: [
      {
        title: 'But du jeu',
        body: 'Se débarrasser de ses cartes… en trichant ! Les cartes restées en main coûtent des points : le plus petit total gagne.',
      },
      {
        title: 'Matériel',
        body: '72 cartes : 43 cartes Nombre, 20 cartes Action, 8 cartes Mito et la Gardienne punaise.',
      },
      {
        title: 'Mise en place',
        items: [
          'Le plus âgé prend la Gardienne punaise et la pose devant lui.',
          'Distribuer 8 cartes à chacun. Le reste forme la pioche ; retourner une carte pour commencer la défausse.',
        ],
      },
      {
        title: 'Tour de jeu',
        items: [
          'Celui qui a la Gardienne commence, puis on joue dans le sens horaire.',
          'Poser une carte qui vaut exactement 1 de plus ou de moins que celle de la défausse. Les valeurs tournent de 1 à 5 : on peut passer de 5 à 1.',
          'Si l’on ne peut pas, piocher une carte.',
        ],
      },
      {
        title: 'Tricher',
        items: [
          'Tout le monde, sauf la Gardienne, peut faire disparaître des cartes : sous la table, dans une manche, par-dessus l’épaule…',
          'Une carte à la fois, en gardant sa main au-dessus de la table, et jamais sa dernière carte.',
          'On ne dénonce pas les autres à la Gardienne.',
        ],
      },
      {
        title: 'La Gardienne punaise',
        items: [
          'Elle joue normalement, mais n’a pas le droit de tricher. Elle dit « Vu ! » quand elle surprend un tricheur.',
          'Bien vu : le tricheur reprend sa carte, en reçoit une de la Gardienne et prend sa place.',
          'Raté : la Gardienne pioche une carte et garde son rôle.',
        ],
      },
      {
        title: 'Cartes spéciales',
        items: [
          'Mito : elle ne se joue pas et ne se donne pas, il faut la faire disparaître. Seule la Gardienne peut la poser.',
          'Araignée : donner une de ses cartes au joueur de son choix.',
          'Moustique : tous les autres tapent sur la carte. Le plus lent reçoit une carte de chacun.',
          'Cafard : les autres se dépêchent de poser une carte de même valeur. Seule la plus rapide reste.',
          'Fourmi : tous les autres piochent une carte.',
        ],
      },
      {
        title: 'Fin de manche',
        body: 'La manche s’arrête dès qu’un joueur n’a plus de cartes. Chacun compte celles qu’il lui reste :',
        items: ['Carte Nombre : 1 point', 'Carte Action : 5 points', 'Carte Mito : 10 points'],
      },
      {
        title: 'Fin de partie',
        body: 'On joue autant de manches que de joueurs. À chaque manche, la Gardienne passe au joueur à gauche de celui qui avait commencé. Le plus petit total gagne.',
      },
    ],
  },
  {
    id: 'plouf-party',
    name: 'Plouf Party',
    emoji: '🏊',
    minPlayers: 2,
    maxPlayers: 6,
    durationMinutes: 15,
    // Jeu d'élimination : pas de score
    winner: 'highest',
    scoreless: true,
    endCondition: { type: 'manual' },
    endDescription: 'quand il ne reste que 2 couleurs autour de la piscine',
    rules: [
      {
        title: 'But du jeu',
        body: 'Pousser les autres à l’eau sans dévoiler sa couleur, et rester au bord de la piscine le plus longtemps possible.',
      },
      {
        title: 'Mise en place',
        items: [
          'Placer les 18 pions au hasard autour de la piscine, sans regarder le numéro caché dessous (1, 2 ou 3).',
          'Chacun tire en secret un jeton qui lui donne sa couleur : 3 pions sont à lui. Les jetons en trop restent face cachée.',
          'Le dernier à avoir nagé dans une piscine commence.',
        ],
      },
      {
        title: 'Tour de jeu',
        items: [
          '1. Choisir n’importe quel pion au bord et montrer son numéro à tous.',
          '2. Le déplacer d’autant de cases, dans un sens ou dans l’autre.',
          '3. S’il arrive sur une case occupée, le pion qui s’y trouvait tombe à l’eau.',
          'On ne peut pas annuler le déplacement du joueur précédent.',
        ],
      },
      {
        title: 'Le plongeoir',
        body: 'Si le pion déplacé passe par le plongeoir ou s’y arrête, on peut deviner la couleur d’un adversaire :',
        items: ['Bonne réponse : tous ses pions tombent à l’eau, il est éliminé.', 'Mauvaise réponse : c’est ce qui nous arrive.'],
      },
      {
        title: 'Élimination',
        body: 'Quand son troisième pion tombe à l’eau, un joueur révèle sa couleur et quitte la partie.',
      },
      {
        title: 'Fin de partie',
        items: [
          'La partie s’arrête quand il ne reste que 2 couleurs autour de la piscine : le pion le plus proche du plongeoir gagne.',
          'En cas d’égalité, c’est le pion avec le plus grand numéro.',
          'À moins de 6, le dernier joueur encore en jeu gagne aussitôt.',
          'À 2 joueurs, la partie s’arrête quand il reste 3 couleurs.',
        ],
      },
    ],
  },
  {
    id: 'gang-de-castors',
    name: 'Gang de Castors',
    emoji: '🦫',
    minPlayers: 2,
    maxPlayers: 6,
    durationMinutes: 20,
    winner: 'lowest',
    endCondition: { type: 'rounds', count: 4 },
    roundsByPlayers: { 2: 4, 3: 3, 4: 4, 5: 5, 6: 6 },
    endDescription: 'après autant de manches que de joueurs (4 à 2 joueurs)',
    scoring: {
      fields: [{ kind: 'number', key: 'sum', label: 'Total des 4 cartes', icon: '🦫', signed: false }],
      compute: ({ sum }) => sum,
      tieBreakers: [],
    },
    rules: [
      {
        title: 'But du jeu',
        body: 'Avoir le plus petit total avec ses 4 cartes, sans les connaître toutes. Le plus petit score à la fin gagne.',
      },
      {
        title: 'Mise en place',
        items: [
          'Chacun aligne 4 cartes face cachée devant lui. Le reste forme la pioche ; retourner une carte pour commencer la défausse.',
          'Chacun regarde en secret, une seule fois, les deux cartes aux extrémités de sa rangée.',
          'Le joueur à gauche du donneur commence.',
        ],
      },
      {
        title: 'Tour de jeu',
        body: 'À son tour, on choisit une option :',
        items: [
          'Prendre la carte de la défausse et l’échanger avec une des siennes, sans la regarder avant. Impossible si c’est une carte action.',
          'Ou piocher. Une carte chiffre s’échange avec une des siennes, ou se défausse. Une carte action se joue, ou se défausse sans effet.',
        ],
      },
      {
        title: 'Cartes action',
        items: [
          'Échange : échanger une de ses cartes avec celle d’un adversaire, sans les regarder.',
          'Regarder : regarder une de ses 4 cartes en secret.',
          'Piocher : piocher une carte. Si elle ne plaît pas, la défausser et en piocher une seconde, qu’il faut utiliser.',
        ],
      },
      {
        title: 'Fin de manche',
        items: [
          'Une fois que chacun a joué au moins un tour, un joueur peut taper sur la table à la fin du sien et annoncer « dernier tour ». Les autres jouent encore une fois.',
          'On révèle ses cartes et on additionne leurs valeurs (0 à 9).',
          'Une carte action est remplacée par la première carte de la pioche, jusqu’à obtenir un chiffre.',
          'Il n’y a ni bonus ni pénalité pour celui qui a annoncé la fin.',
        ],
      },
      {
        title: 'Fin de partie',
        body: 'On joue autant de manches que de joueurs, ou 4 manches à 2 joueurs. Le plus petit total gagne.',
      },
    ],
  },
  {
    id: 'mantis',
    name: 'Mantis',
    emoji: '🦐',
    minPlayers: 2,
    maxPlayers: 6,
    durationMinutes: 10,
    winner: 'highest',
    endCondition: { type: 'rounds', count: 1 },
    endDescription: 'dès qu’un joueur a 10 cartes marquées (15 à 2 joueurs)',
    scoring: {
      fields: [
        { kind: 'number', key: 'pile', label: 'Cartes marquées', icon: '🦐', signed: false },
        { kind: 'number', key: 'tank', label: 'Zone de jeu', icon: '🌊', signed: false, optional: true },
      ],
      compute: ({ pile }) => pile,
      tieBreakers: [{ label: 'le plus de cartes dans la zone de jeu', icon: '🌊', better: 'highest', value: ({ tank }) => tank }],
    },
    rules: [
      {
        title: 'But du jeu',
        body: 'Réunir des crevettes-mantes de la même couleur pour les marquer, ou les voler aux autres. Le premier à 10 cartes marquées gagne.',
      },
      {
        title: 'Mise en place',
        body: 'Distribuer 4 cartes face visible à chacun : c’est sa zone de jeu, triée par couleur. Le reste forme la pioche. Le dos d’une carte montre 3 couleurs, dont la sienne.',
      },
      {
        title: 'Tour de jeu',
        body: 'Regarder le dos de la première carte de la pioche, puis choisir avant de la retourner :',
        items: [
          'Marquer : la retourner dans sa zone de jeu. Si l’on a déjà sa couleur, toutes les cartes de cette couleur, la nouvelle comprise, vont dans sa pile de score. Sinon, elle reste dans la zone.',
          'Voler : la retourner chez un adversaire. S’il a déjà sa couleur, on prend toutes ses cartes de cette couleur et on les pose dans sa propre zone de jeu. Sinon, il garde la carte.',
        ],
      },
      {
        title: 'À savoir',
        items: [
          'Les cartes volées ne sont pas marquées : elles vont dans sa zone de jeu, où les autres peuvent les reprendre.',
          'La pile de score est face cachée, mais on doit dire combien de cartes elle contient si on nous le demande.',
        ],
      },
      {
        title: 'Fin de partie',
        items: [
          'Le premier à avoir 10 cartes ou plus dans sa pile de score gagne aussitôt.',
          'Si la pioche se vide avant, c’est celui qui en a le plus. En cas d’égalité, on compare les cartes de la zone de jeu.',
          'Dans l’app, saisis les cartes marquées de chacun à la fin. « Zone de jeu » sert seulement à départager.',
        ],
      },
      {
        title: 'À 2 joueurs',
        body: 'On joue jusqu’à 15 cartes, et on rejoue après chaque vol réussi.',
      },
      {
        title: 'Cartes à icône',
        body: 'Certaines éditions ont des icônes au dos de quelques cartes. Elles s’appliquent quand la carte permet de réussir un vol, sauf à 2 joueurs :',
        items: [
          'Rejouer un tour complet.',
          'Prendre une carte dans la pile de score d’un joueur.',
          'Mettre directement les cartes volées dans sa pile de score.',
        ],
      },
    ],
  },
  {
    id: 'mycelia-strategie',
    name: 'Mycelia (stratégie)',
    emoji: '🍃',
    minPlayers: 1,
    maxPlayers: 4,
    durationMinutes: 75,
    winner: 'highest',
    endCondition: { type: 'rounds', count: 1 },
    endDescription: 'dès qu’un joueur a un champignon décomposé sous chacun de ses 5 tapis',
    scoring: {
      fields: [
        { kind: 'number', key: 'points', label: 'Points', icon: '💎', signed: false },
        { kind: 'number', key: 'insects', label: 'Insectes', icon: '🐞', signed: false },
        { kind: 'number', key: 'grown', label: 'Champignons', icon: '🍄', signed: false, optional: true },
        { kind: 'toggle', key: 'end', label: 'Jeton de fin (+5)', icon: '🏁', exclusive: true },
      ],
      compute: ({ points, insects, end }) => points + Math.floor(insects / 2) + (end ? 5 : 0),
      tieBreakers: [
        { label: 'le plus de champignons', icon: '🍄', better: 'highest', value: ({ grown }) => grown },
        { label: 'le plus d’insectes', icon: '🐞', better: 'highest', value: ({ insects }) => insects },
      ],
    },
    rules: [
      {
        title: 'But du jeu',
        body: '« Un jeu de stratégie champignonnesque » : répandre ses spores dans la forêt, y faire pousser des champignons, puis les laisser se décomposer pour gagner leurs pouvoirs. Le plus haut score gagne.',
      },
      {
        title: 'Matériel',
        body: 'Des tuiles triangulaires de 4 couleurs et des noires (joker), 69 cartes Champignon, un dé de vent, des jetons Insecte et, pour chacun, 5 tapis, 30 spores et un champignon mère.',
      },
      {
        title: 'Mise en place',
        items: [
          'Former une étoile avec 12 tuiles et poser un insecte sur celles qui en montrent un.',
          'Chacun reçoit 1 insecte, 3 cartes et 5 tapis. À 2 joueurs, le second reçoit une carte de plus.',
          'Dans l’ordre inverse du tour, placer son champignon mère sur une des 6 tuiles du centre (pas une noire, une seule mère par tuile).',
          'Révéler 3 cartes : c’est le marché.',
        ],
      },
      {
        title: 'Tour de jeu',
        body: 'Faire 2 actions différentes parmi 6 :',
        items: [
          'Se déplacer : la mère avance de 1 ou 2 tuiles et ramasse les insectes sur son passage.',
          'Explorer : ajouter une tuile à la forêt.',
          'Sporuler : choisir sa mère (2 spores) ou un champignon (le nombre de sa carte, deux fois au plus), puis lancer le dé de vent.',
          'Fructifier : dépenser des spores reliées, sur les bonnes couleurs, pour poser une carte sur un tapis libre.',
          'Décomposer : glisser sous son tapis un champignon qui a sporulé deux fois, et appliquer son pouvoir.',
          'Découvrir : prendre une carte du marché ou de la pioche.',
        ],
      },
      {
        title: 'À tout moment de son tour',
        items: [
          '1 insecte : renouveler le marché.',
          '2 insectes : déplacer la mère d’un adversaire.',
          '3 cartes de sa main : gagner 1 insecte.',
        ],
      },
      {
        title: 'Fin de partie',
        body: 'Dès qu’un joueur a au moins une carte décomposée sous chacun de ses 5 tapis, la partie s’arrête aussitôt et il prend le jeton de fin.',
      },
      {
        title: 'Score',
        items: [
          'Points : la valeur (losange doré) de tous ses champignons, sur les tapis et dessous.',
          'Insectes : 1 point pour 2 insectes restants (calculé par l’app).',
          'Jeton de fin : 5 points.',
          'Égalité : le plus de champignons, puis le plus d’insectes. Le champ « Champignons » sert seulement à départager.',
        ],
      },
      {
        title: 'Partie courte et solo',
        items: [
          'Partie courte : on joue avec 3 ou 4 tapis, et le jeton de fin vaut 3 ou 4 points. Dans l’app, ajoute-les aux points sans cocher la case.',
          'Solo : on affronte l’Automate. Il marque 5 points par champignon, plus ses insectes, sans jamais prendre le jeton de fin.',
        ],
      },
    ],
  },
  {
    id: 'battle-gum',
    name: 'Battle Gum',
    emoji: '🍬',
    minPlayers: 2,
    maxPlayers: 4,
    durationMinutes: 15,
    // Le premier à vider son jeu gagne, sans score
    winner: 'highest',
    scoreless: true,
    endCondition: { type: 'manual' },
    endDescription: 'dès qu’un joueur n’a plus de cartes',
    rules: [
      {
        title: 'But du jeu',
        body: 'Être le premier à se débarrasser de toutes ses cartes : celles de sa main et celles posées devant soi.',
      },
      {
        title: 'Mise en place',
        items: [
          'Chacun reçoit 9 cartes : 3 face cachée devant lui, 3 face visible par-dessus et 3 en main. Le reste forme la pioche.',
          'Avant de commencer, on peut échanger des cartes de sa main avec ses cartes visibles, sans regarder les cachées.',
        ],
      },
      {
        title: 'Tour de jeu',
        items: [
          'Le joueur à gauche du donneur pose 1, 2 ou 3 cartes de même valeur.',
          'Le suivant doit poser au moins une carte de valeur égale ou supérieure.',
          'Après avoir joué, repiocher pour revenir à 3 cartes.',
          'Si l’on ne peut pas jouer, ramasser toute la pile. Le dernier à avoir posé une carte relance.',
          'Quand la pioche est vide, on prend ses cartes visibles, puis ses cartes cachées.',
        ],
      },
      {
        title: 'Cartes spéciales',
        items: [
          '00 (Ninja) : se joue à tout moment, sans valeur.',
          '1 : la plus faible. Elle se joue seulement pour lancer, ou pour contrer un 13.',
          '6 : le joueur suivant peut jouer une ou plusieurs cartes de valeur 6 ou moins.',
          '8 : le joueur suivant passe son tour (autant de joueurs que de 8 posés).',
          '9 : la pile quitte définitivement la partie.',
          '13 : donner la pile au joueur de son choix, qui ne peut la contrer qu’avec un 13 ou un 1.',
        ],
      },
      {
        title: 'Fin de partie',
        body: 'Le premier à n’avoir plus aucune carte, en main ou devant lui, gagne.',
      },
      {
        title: 'Variantes',
        items: [
          'Quatre cartes de même valeur à la suite : la pile quitte la partie.',
          'Si deux cartes identiques viennent d’être posées, celui qui a les deux autres peut les jouer, même hors de son tour, et la pile quitte la partie (sauf avec des 6).',
        ],
      },
    ],
  },
  {
    id: 'silver',
    name: 'Silver : L’Amulette',
    emoji: '🐺',
    minPlayers: 2,
    maxPlayers: 4,
    durationMinutes: 45,
    winner: 'lowest',
    endCondition: { type: 'rounds', count: 4 },
    scoring: {
      fields: [
        { kind: 'number', key: 'village', label: 'Total du village', icon: '🏘️', signed: false },
        { kind: 'toggle', key: 'caller', label: 'A déclenché le décompte', icon: '📣', exclusive: true },
      ],
      compute: silverScore,
      tieBreakers: [],
    },
    rules: [
      {
        title: 'But du jeu',
        body: 'Avoir le village le moins dangereux : le plus petit total de cartes. Après 4 manches, le plus petit score gagne.',
      },
      {
        title: 'Matériel',
        body: '52 cartes Personnage de 0 à 13 et l’Amulette d’argent : deux 0, deux 13 et quatre cartes de chaque autre valeur.',
      },
      {
        title: 'Mise en place',
        items: [
          'Retirer des cartes au hasard sans les regarder : 5 à 3 joueurs, 10 à 2 joueurs.',
          'Chacun aligne 5 cartes face cachée, son village, et en regarde 2 en secret. On ne change jamais l’ordre des cartes.',
          'Retourner une carte pour commencer la défausse. Le plus jeune commence ; ensuite, c’est celui qui a marqué le moins de points.',
        ],
      },
      {
        title: 'Tour de jeu',
        body: 'À son tour, on choisit une action :',
        items: [
          'Piocher une carte, puis la défausser (en utilisant son pouvoir si elle en a un) ou l’échanger, face cachée, avec une ou plusieurs cartes de son village.',
          'Prendre la carte de la défausse et l’échanger, face visible, avec une ou plusieurs cartes de son village.',
          'Déclencher le décompte, seulement avec 4 cartes ou moins dans son village.',
        ],
      },
      {
        title: 'Échanger plusieurs cartes',
        items: [
          'Elles doivent toutes avoir la même valeur : c’est ainsi que le village rétrécit.',
          'En cas d’erreur, on les garde toutes face visible et on ajoute la nouvelle carte à son village.',
          'Si l’on avait annoncé 3 cartes ou plus, on prend aussi une carte de pénalité face cachée.',
        ],
      },
      {
        title: 'Pouvoirs : face visible dans un village',
        items: [
          '0 : la manche s’arrête quand les deux 0 sont visibles.',
          '1 : révéler une carte de la pioche ; on peut la prendre au lieu de piocher.',
          '2 : à son tour, regarder une de ses cartes cachées.',
          '3 : protège une autre de ses cartes contre les adversaires.',
          '4 : piocher une carte de plus et en choisir une.',
        ],
      },
      {
        title: 'Pouvoirs : en défaussant la carte piochée',
        items: [
          '5 : retourner face visible une de ses cartes.',
          '6 : retourner face visible une carte de n’importe quel village.',
          '7 : regarder jusqu’à 2 de ses cartes.',
          '8 : regarder une carte d’un adversaire.',
          '9 : regarder une carte cachée de n’importe quel village.',
          '10 (le Maître) : prendre une carte au choix dans la défausse et l’échanger, face visible.',
          '11 : regarder la première carte de la pioche et l’échanger avec une carte d’un autre village, ou des siennes.',
          '12 : échanger une de ses cartes avec celle d’un adversaire, puis regarder la carte reçue.',
          '13 : pas de pouvoir en la défaussant, mais elle sert de joker dans un échange de plusieurs cartes.',
        ],
      },
      {
        title: 'Fin de manche',
        items: [
          'Après un décompte déclenché, chaque adversaire joue un dernier tour.',
          'La manche s’arrête aussi quand la pioche est vide, ou quand les deux 0 sont visibles.',
        ],
      },
      {
        title: 'Score de manche',
        items: [
          'Chacun marque le total de son village.',
          'Celui qui a déclenché le décompte marque 0 s’il a le plus petit total, même à égalité, et prend l’amulette.',
          'Sinon, il marque son total plus 10 points.',
          'Dans l’app, saisis les totaux et coche celui qui a déclenché le décompte.',
        ],
      },
      {
        title: 'L’Amulette d’argent',
        body: 'À la manche suivante, celui qui l’a gagnée peut la poser une fois sur une de ses cartes. Plus personne, lui compris, ne peut regarder, prendre ou échanger cette carte jusqu’à la fin de la manche.',
      },
      {
        title: 'Fin de partie',
        body: 'Après 4 manches, le plus petit total gagne. En cas d’égalité, c’est celui qui a l’amulette ; sinon, on partage la victoire. L’app ne connaît pas le porteur de l’amulette : elle affiche une égalité.',
      },
    ],
  },
  {
    id: 'love-letter',
    name: 'Love Letter',
    emoji: '💌',
    minPlayers: 2,
    maxPlayers: 6,
    durationMinutes: 20,
    winner: 'highest',
    endCondition: { type: 'threshold', points: 4 },
    pointsByPlayers: { 2: 6, 3: 5, 4: 4, 5: 3, 6: 3 },
    sharedThresholdWin: true,
    endDescription: 'à 6 pions Faveur à 2 joueurs, 5 à 3, 4 à 4, 3 à 5 ou 6',
    scoring: {
      fields: [
        // Pas exclusif : à égalité, tous les gagnants reçoivent un pion
        { kind: 'toggle', key: 'won', label: 'A gagné la manche', icon: '💌' },
        { kind: 'toggle', key: 'spy', label: 'Espionne', icon: '🕵️', exclusive: true },
      ],
      compute: ({ won, spy }, round) => (round.some((detail) => detail?.won) ? won + spy : null),
      tieBreakers: [],
    },
    rules: [
      {
        title: 'But du jeu',
        body: 'Faire parvenir sa lettre à la Princesse : être le dernier en jeu, ou avoir la carte la plus forte quand la pioche est vide. Chaque manche gagnée rapporte un pion Faveur.',
      },
      {
        title: 'Matériel',
        body: '21 cartes Personnage de 0 à 9, 6 cartes de référence et 13 pions Faveur.',
      },
      {
        title: 'Mise en place',
        items: [
          'Mélanger les cartes et en écarter une face cachée, sans la regarder. À 2 joueurs, en écarter 3 de plus, face visible.',
          'Distribuer une carte à chacun. Le reste forme la pioche.',
          'Le dernier à avoir écrit une lettre à la main commence. Ensuite, c’est le gagnant de la manche précédente.',
        ],
      },
      {
        title: 'Tour de jeu',
        items: [
          'Piocher une carte, puis jouer une de ses deux cartes face visible devant soi et appliquer son effet.',
          'Un joueur éliminé défausse sa main face visible, sans appliquer son effet, et attend la manche suivante.',
          'Les cartes jouées restent visibles : elles aident à deviner celles des autres.',
        ],
      },
      {
        title: 'Les personnages',
        items: [
          '0 · Espionne (×2) : à la fin de la manche, si l’on est le seul joueur encore en jeu à en avoir joué ou défaussé une, on gagne un pion.',
          '1 · Garde (×6) : nommer un personnage, sauf le Garde. Si le joueur visé l’a en main, il est éliminé.',
          '2 · Prêtre (×2) : regarder la main d’un autre joueur.',
          '3 · Baron (×2) : comparer sa main avec celle d’un autre joueur. La plus faible est éliminée ; à égalité, rien ne se passe.',
          '4 · Servante (×2) : personne ne peut nous viser jusqu’à notre prochain tour.',
          '5 · Prince (×2) : un joueur, soi-même compris, défausse sa main et repioche. Si la pioche est vide, il prend la carte écartée.',
          '6 · Chancelier (×2) : piocher 2 cartes, en garder une sur les trois et remettre les autres sous la pioche.',
          '7 · Roi (×1) : échanger sa main avec celle d’un autre joueur.',
          '8 · Comtesse (×1) : on doit la jouer si l’on a aussi le Roi ou un Prince en main.',
          '9 · Princesse (×1) : la jouer ou la défausser élimine aussitôt.',
        ],
      },
      {
        title: 'Si tout le monde est protégé',
        body: 'Quand tous les autres ont joué une Servante, le Garde, le Prêtre, le Baron et le Roi n’ont pas d’effet. Le Prince se joue alors sur soi-même.',
      },
      {
        title: 'Fin de manche',
        items: [
          'S’il ne reste qu’un joueur, il gagne un pion.',
          'Si la pioche est vide à la fin d’un tour, la carte la plus forte gagne un pion. À égalité, tous les gagnants en reçoivent un.',
          'L’Espionne rapporte un pion en plus, même à un joueur qui n’a pas gagné la manche.',
        ],
      },
      {
        title: 'Fin de partie',
        body: 'La partie s’arrête dès qu’un joueur a assez de pions. Si plusieurs y arrivent en même temps, ils gagnent ensemble.',
        items: ['2 joueurs : 6 pions', '3 joueurs : 5 pions', '4 joueurs : 4 pions', '5 ou 6 joueurs : 3 pions'],
      },
      {
        title: 'Version classique',
        body: 'De 2 à 4 joueurs, on peut jouer avec 16 cartes : retirer un Garde, les 2 Chanceliers et les 2 Espionnes. Le reste ne change pas.',
      },
    ],
  },
];

/** Condition de fin d'une partie, une fois le nombre de joueurs connu */
export function getEndCondition(
  game: Pick<Game, 'endCondition' | 'roundsByPlayers' | 'pointsByPlayers'>,
  playerCount: number,
): EndCondition {
  const count = game.roundsByPlayers?.[playerCount];
  if (count !== undefined) return { type: 'rounds', count };
  const points = game.pointsByPlayers?.[playerCount];
  return points === undefined ? game.endCondition : { type: 'threshold', points };
}

export function formatPlayers(game: Pick<Game, 'minPlayers' | 'maxPlayers'>): string {
  if (game.maxPlayers === undefined) return `${game.minPlayers} joueurs et plus`;
  if (game.maxPlayers === game.minPlayers) return `${game.minPlayers} joueurs`;
  return `${game.minPlayers} à ${game.maxPlayers} joueurs`;
}

export function formatDuration(game: Pick<Game, 'durationMinutes'>): string {
  return `${game.durationMinutes} min`;
}

/** « dès qu'un joueur atteint 100 points », « après 2 manches »… */
export function describeEnd(endCondition: EndCondition): string {
  if (endCondition.type === 'rounds') return `après ${endCondition.count} manche${endCondition.count > 1 ? 's' : ''}`;
  if (endCondition.type === 'threshold') return `dès qu’un joueur atteint ${endCondition.points} points`;
  return 'quand vous le décidez';
}

/** Un nombre de joueurs donné peut-il jouer à ce jeu ? */
export function acceptsPlayers(game: Pick<Game, 'minPlayers' | 'maxPlayers'>, count: number): boolean {
  return count >= game.minPlayers && (game.maxPlayers === undefined || count <= game.maxPlayers);
}
