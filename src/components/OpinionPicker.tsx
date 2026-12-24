import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Avatar } from '@/components/Avatar';
import { useOpinions } from '@/store/opinions';
import type { Player } from '@/store/players';
import { colors } from '@/theme';
import { OPINIONS } from '@/utils/opinions';

type Props = {
  gameId: string;
  players: Player[];
};

/** Une ligne par joueur, avec ses trois avis possibles */
export function OpinionPicker({ gameId, players }: Props) {
  const { getOpinion, toggleOpinion } = useOpinions();

  return (
    <View>
      {players.map((player, index) => (
        <View key={player.id} style={[styles.row, index > 0 && styles.separator]}>
          <Avatar avatar={player.avatar} color={player.color} size={32} />
          <Text style={styles.name} numberOfLines={1}>
            {player.name}
          </Text>
          {OPINIONS.map(({ value, icon, label }) => {
            const selected = getOpinion(player.id, gameId) === value;
            return (
              <Pressable
                key={value}
                accessibilityRole="button"
                accessibilityLabel={`${player.name} : ${label}`}
                accessibilityState={{ selected }}
                hitSlop={4}
                onPress={() => toggleOpinion(player.id, gameId, value)}
                style={[styles.choice, selected && styles.selected]}
              >
                <Text style={[styles.icon, !selected && styles.unselectedIcon]}>{icon}</Text>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8 },
  separator: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  name: { flex: 1, fontSize: 16, color: colors.text },
  choice: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selected: { borderWidth: 2, borderColor: colors.primary, backgroundColor: colors.background },
  icon: { fontSize: 18 },
  unselectedIcon: { opacity: 0.45 },
});
