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
