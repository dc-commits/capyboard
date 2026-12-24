export type Opinion = 'love' | 'like' | 'dislike';

/** Du plus au moins enthousiaste ; l'absence d'avis n'est pas un avis négatif */
export const OPINIONS: { value: Opinion; icon: string; label: string }[] = [
  { value: 'love', icon: '❤️', label: 'J’adore' },
  { value: 'like', icon: '👍', label: 'J’aime bien' },
  { value: 'dislike', icon: '👎', label: 'Pas pour moi' },
];

export type GetOpinion = (playerId: string, gameId: string) => Opinion | undefined;

/**
 * Classe les jeux selon les goûts des joueurs présents : d'abord ceux qui ne déplaisent à personne,
 * puis les plus appréciés (« j'adore » compte double). À égalité, l'ordre reçu est conservé.
 */
export function rankForPlayers<T extends { id: string }>(games: T[], playerIds: string[], getOpinion: GetOpinion): T[] {
  const ranked = games.map((game) => {
    const opinions = playerIds.map((playerId) => getOpinion(playerId, game.id));
    const count = (value: Opinion) => opinions.filter((opinion) => opinion === value).length;
    return { game, dislikes: count('dislike'), appeal: 2 * count('love') + count('like') };
  });
  return ranked.sort((a, b) => a.dislikes - b.dislikes || b.appeal - a.appeal).map(({ game }) => game);
}

export type CommonTastes<T> = Record<Opinion, T[]>;

/**
 * Jeux sur lesquels tous ces joueurs s'accordent, chacun dans une seule liste : adorés par tous,
 * aimés par tous (❤️ ou 👍), ou rejetés par tous. Un seul avis manquant suffit à écarter un jeu.
 */
export function findCommonTastes<T extends { id: string }>(games: T[], playerIds: string[], getOpinion: GetOpinion): CommonTastes<T> {
  const common: CommonTastes<T> = { love: [], like: [], dislike: [] };
  if (playerIds.length === 0) return common;
  for (const game of games) {
    const opinions = playerIds.map((playerId) => getOpinion(playerId, game.id));
    if (opinions.every((opinion) => opinion === 'love')) common.love.push(game);
    else if (opinions.every((opinion) => opinion === 'love' || opinion === 'like')) common.like.push(game);
    else if (opinions.every((opinion) => opinion === 'dislike')) common.dislike.push(game);
  }
  return common;
}
