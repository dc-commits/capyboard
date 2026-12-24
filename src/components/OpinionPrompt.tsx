import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { OpinionPicker } from '@/components/OpinionPicker';
import { useOpinions } from '@/store/opinions';
import type { Player } from '@/store/players';
import { common } from '@/theme';

type Props = {
  gameId: string;
  players: Player[];
};

/** Fin de partie : demande leur avis aux joueurs présents qui ne l'ont pas encore donné */
export function OpinionPrompt({ gameId, players }: Props) {
  const { getOpinion } = useOpinions();
  // Liste figée à l'affichage : un joueur qui vient de répondre peut encore changer d'avis
  const [askedIds] = useState(() => players.filter((player) => !getOpinion(player.id, gameId)).map((player) => player.id));
  const asked = players.filter((player) => askedIds.includes(player.id));

  if (asked.length === 0) return null;

  return (
    <View style={[common.card, styles.card]}>
      <Text style={styles.title}>Alors, ce jeu ?</Text>
      <OpinionPicker gameId={gameId} players={asked} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { paddingVertical: 12 },
  title: { ...common.subtitle, fontWeight: '600' },
});
