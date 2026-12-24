export type ChangelogEntry = {
  /** Identifiant unique, jamais réutilisé : la date de publication, avec un suffixe si besoin */
  id: string;
  /** Date affichée, AAAA-MM-JJ */
  date: string;
  title: string;
  /** Une ligne par nouveauté, qui commence par un emoji */
  items: string[];
};

/**
 * Nouveautés, la plus récente en premier. À chaque mise à jour visible pour les joueurs,
 * ajouter une entrée en tête : la fenêtre « Quoi de neuf » s'affichera au lancement suivant.
 */
export const CHANGELOG: ChangelogEntry[] = [
  {
    id: '2026-12-24-f',
    date: '2026-12-24',
    title: 'Goûts en commun',
    items: ['💞 Dans Joueurs, coche deux joueurs ou plus pour voir les jeux qu’ils aiment tous, et ceux à éviter'],
  },
  {
    id: '2026-12-24-e',
    date: '2026-12-24',
    title: 'Qui aime quoi ?',
    items: [
      '❤️ Chaque joueur peut donner son avis sur un jeu, depuis sa fiche ou en fin de partie',
      '🎲 « Qui joue ce soir ? » dans la bibliothèque : coche les présents, les jeux qui leur plaisent passent en tête',
    ],
  },
  {
    id: '2026-12-24-d',
    date: '2026-12-24',
    title: 'Un nouveau jeu',
    items: ['💌 Love Letter, avec le nombre de pions à atteindre selon le nombre de joueurs'],
  },
  {
    id: '2026-12-24-c',
    date: '2026-12-24',
    title: 'Encore neuf jeux',
    items: [
      '🔥 Uno No Mercy et Uno Flip',
      '🐺 Silver, Mantis, Mito et Gang de Castors',
      '🏊 Plouf Party, Battle Gum et l’autre Mycelia, le jeu de stratégie',
    ],
  },
  {
    id: '2026-12-24-b',
    date: '2026-12-24',
    title: 'Dix jeux de plus',
    items: [
      '🃏 Uno, Uno Boomo, Wizard, 2 sans 3, Noé et Salade 2 points',
      '🎉 Canardage, Armadöra, Crack List et Crack Story',
      '🧮 Calcul des scores intégré : annonces de Wizard, mains du Uno, couleurs de 2 sans 3…',
    ],
  },
  {
    id: '2026-12-24',
    date: '2026-12-24',
    title: 'Deux nouveaux jeux',
    items: [
      '🦝 Snack Arnaque : saisis les collections, les majorités et les Bonus se calculent tout seuls',
      '🧠 Oh My Brain : note les cerveaux perdus, la partie s’arrête à 9',
    ],
  },
  {
    id: '2026-11-23-e',
    date: '2026-11-23',
    title: 'Boutons du téléphone bien visibles',
    items: ['📱 Les boutons retour, accueil et applis du téléphone passent en foncé : ils ressortent sur le fond de l’app'],
  },
  {
    id: '2026-11-23-d',
    date: '2026-11-23',
    title: 'Un accueil plus léger',
    items: [
      '⭐ L’accueil montre tes favoris et tes jeux récents en tuiles compactes',
      '📚 Toute la bibliothèque, avec tri et filtres, est à un toucher : « Toute ma bibliothèque »',
      '🔍 La recherche cherche toujours dans tous les jeux',
    ],
  },
  {
    id: '2026-11-23-b',
    date: '2026-11-23',
    title: 'Règles et scores plus pratiques',
    items: [
      '📖 Sommaire en haut des règles longues : un toucher pour aller à la bonne section',
      '⬆️ Bouton pour remonter en haut des règles',
      '➖ Bouton ± à côté des scores qui peuvent être négatifs (Skyjo, Capybaraka, jeux créés)',
    ],
  },
  {
    id: '2026-11-23',
    date: '2026-11-23',
    title: 'Vengeance et démarrage éclair',
    items: [
      '😈 Nouveau jeu : Flip 7: With a Vengeance, avec son calcul des scores',
      '⚡ L’app démarre directement sur un accueil complet, sans écran vide',
      '🎁 Cette fenêtre « Quoi de neuf », pour ne plus rater les nouveautés',
    ],
  },
  {
    id: '2026-11-09-b',
    date: '2026-11-09',
    title: 'Suspense et boîte à outils',
    items: [
      '🙈 Scores cachés : les totaux restent secrets jusqu’à la révélation finale',
      '🧰 Boîte à outils : dés, sablier, tirage du premier joueur, pile ou face',
    ],
  },
  {
    id: '2026-11-09',
    date: '2026-11-09',
    title: 'Sauvegarde et classements',
    items: [
      '☁️ Sauvegarde dans ton Google Drive, automatique quand tu quittes l’app',
      '🏅 Classement général tous jeux confondus, par mois, par année ou depuis toujours',
      '📅 Calendrier des journées de jeu, avec le champion de chaque jour',
    ],
  },
];

/** Nouveautés pas encore vues : celles publiées après `lastSeenId` (toutes si l'identifiant est inconnu) */
export function unseenEntries(lastSeenId: string | null): ChangelogEntry[] {
  const index = CHANGELOG.findIndex((entry) => entry.id === lastSeenId);
  return index === -1 ? CHANGELOG : CHANGELOG.slice(0, index);
}

export function formatChangelogDate(date: string): string {
  return new Date(`${date}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
}
