import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { GameTiles } from '@/components/GameTile';
import { PlayerChip } from '@/components/PlayerChip';
import { useContentStyle } from '@/hooks/useContentStyle';
import { useGames } from '@/store/games';
import { useOpinions } from '@/store/opinions';
import { usePlayers } from '@/store/players';
import { common } from '@/theme';
import { findCommonTastes, type Opinion } from '@/utils/opinions';

const SECTIONS: { opinion: Opinion; title: string }[] = [
  { opinion: 'love', title: '❤️ Vous adorez tous' },
  { opinion: 'like', title: '👍 Vous aimez tous' },
  { opinion: 'dislike', title: '👎 À éviter ensemble' },
];

/** Jeux sur lesquels les joueurs cochés ont le même avis */
export default function CommonTastesScreen() {
  const contentStyle = useContentStyle();
  const { games } = useGames();
  const { players } = usePlayers();
  const { getOpinion } = useOpinions();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const enough = selectedIds.length >= 2;
  const sorted = [...games].sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  const tastes = findCommonTastes(sorted, selectedIds, getOpinion);
  const sections = SECTIONS.filter(({ opinion }) => tastes[opinion].length > 0);

  const toggle = (playerId: string) =>
    setSelectedIds((current) => (current.includes(playerId) ? current.filter((id) => id !== playerId) : [...current, playerId]));

  return (
    <ScrollView style={common.screen} contentContainerStyle={contentStyle}>
      <View style={styles.players}>
        {players.map((player) => (
          <PlayerChip key={player.id} player={player} checked={selectedIds.includes(player.id)} onPress={() => toggle(player.id)} />
        ))}
      </View>
      {!enough && <Text style={common.subtitle}>Coche au moins deux joueurs pour voir les jeux sur lesquels ils sont d’accord.</Text>}
      {enough && sections.length === 0 && (
        <Text style={common.subtitle}>
          Aucun goût en commun pour l’instant. Un jeu apparaît ici quand tous les joueurs cochés ont donné leur avis dessus et sont
          d’accord.
        </Text>
      )}
      {enough &&
        sections.map(({ opinion, title }) => (
          <View key={opinion} style={styles.section}>
            <Text style={common.sectionTitle}>{title}</Text>
            <GameTiles games={tastes[opinion]} />
          </View>
        ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  players: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  section: { gap: 10 },
});
