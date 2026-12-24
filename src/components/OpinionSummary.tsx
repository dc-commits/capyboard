import { StyleSheet, Text, View } from 'react-native';
import { Avatar } from '@/components/Avatar';
import { useOpinions } from '@/store/opinions';
import type { Player } from '@/store/players';
import { OPINIONS } from '@/utils/opinions';

type Props = {
  gameId: string;
  players: Player[];
  size?: number;
};

/** Avatars regroupés par avis ; rien si personne ne s'est prononcé */
export function OpinionSummary({ gameId, players, size = 22 }: Props) {
  const { getOpinion } = useOpinions();
  const groups = OPINIONS.map((opinion) => ({
    ...opinion,
    players: players.filter((player) => getOpinion(player.id, gameId) === opinion.value),
  })).filter((group) => group.players.length > 0);

  if (groups.length === 0) return null;

  return (
    <View style={styles.groups}>
      {groups.map((group) => (
        <View
          key={group.value}
          accessible
          accessibilityLabel={`${group.label} : ${group.players.map((player) => player.name).join(', ')}`}
          style={styles.group}
        >
          <Text style={{ fontSize: size * 0.75 }}>{group.icon}</Text>
          {group.players.map((player) => (
            <Avatar key={player.id} avatar={player.avatar} color={player.color} size={size} />
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  groups: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 6 },
  group: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4 },
});
