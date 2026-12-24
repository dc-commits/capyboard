import { StyleSheet, Text, View } from 'react-native';
import type { Game } from '@/data/games';
import { useOpinions } from '@/store/opinions';
import { colors, common } from '@/theme';
import { OPINIONS } from '@/utils/opinions';

/** Section « Ses goûts » de la fiche d'un joueur */
export function PlayerTastes({ playerId, games }: { playerId: string; games: Game[] }) {
  const { getOpinion } = useOpinions();
  const groups = OPINIONS.map((opinion) => ({
    ...opinion,
    games: games.filter((game) => getOpinion(playerId, game.id) === opinion.value).sort((a, b) => a.name.localeCompare(b.name, 'fr')),
  })).filter((group) => group.games.length > 0);

  return (
    <>
      <Text style={common.sectionTitle}>Ses goûts</Text>
      {groups.length === 0 ? (
        <Text style={common.subtitle}>Aucun avis pour l’instant : ils se donnent sur la fiche d’un jeu ou en fin de partie.</Text>
      ) : (
        <View style={[common.card, styles.card]}>
          {groups.map((group) => (
            <View key={group.value} style={styles.group}>
              <Text style={styles.label}>
                {group.icon} {group.label}
              </Text>
              <Text style={styles.games}>{group.games.map((game) => `${game.emoji}\u00a0${game.name}`).join(', ')}</Text>
            </View>
          ))}
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12 },
  group: { gap: 2 },
  label: { fontSize: 13, fontWeight: '600', color: colors.muted },
  games: { fontSize: 15, lineHeight: 22, color: colors.text },
});
