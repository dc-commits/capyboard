import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { OpinionPicker } from '@/components/OpinionPicker';
import { OpinionSummary } from '@/components/OpinionSummary';
import { useOpinions } from '@/store/opinions';
import { usePlayers } from '@/store/players';
import { colors, common } from '@/theme';
import { OPINIONS } from '@/utils/opinions';

/** Section « Qui aime ? » de la fiche d'un jeu */
export function GameOpinions({ gameId }: { gameId: string }) {
  const { players } = usePlayers();
  const { getOpinion } = useOpinions();
  const [editing, setEditing] = useState(false);
  const hasOpinions = players.some((player) => getOpinion(player.id, gameId));

  return (
    <>
      <View style={styles.header}>
        <Text style={common.sectionTitle}>Qui aime ?</Text>
        {players.length > 0 && (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: editing }}
            hitSlop={10}
            onPress={() => setEditing((current) => !current)}
          >
            <Text style={styles.edit}>{editing ? 'Terminé' : 'Donner un avis'}</Text>
          </Pressable>
        )}
      </View>
      {players.length === 0 ? (
        <Text style={common.subtitle}>Crée des profils de joueurs pour noter qui aime ce jeu.</Text>
      ) : editing ? (
        <View style={[common.card, styles.card]}>
          <OpinionPicker gameId={gameId} players={players} />
          <Text style={styles.legend}>{OPINIONS.map(({ icon, label }) => `${icon} ${label}`).join('  ·  ')}</Text>
        </View>
      ) : hasOpinions ? (
        <View style={common.card}>
          <OpinionSummary gameId={gameId} players={players} size={30} />
        </View>
      ) : (
        <Text style={common.subtitle}>Personne n’a encore donné son avis.</Text>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  edit: { fontSize: 14, fontWeight: '600', color: colors.primary },
  card: { paddingVertical: 8 },
  legend: { fontSize: 12, color: colors.muted, textAlign: 'center', paddingVertical: 6 },
});
