import { Pressable, StyleSheet, Text } from 'react-native';
import { Avatar } from '@/components/Avatar';
import type { Player } from '@/store/players';
import { colors } from '@/theme';

type Props = {
  player: Player;
  checked: boolean;
  onPress: () => void;
};

/** Profil à cocher, avec son avatar */
export function PlayerChip({ player, checked, onPress }: Props) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      onPress={onPress}
      style={[styles.chip, checked && styles.checked]}
    >
      <Avatar avatar={player.avatar} color={player.color} size={26} />
      <Text style={[styles.text, checked && styles.checkedText]}>{player.name}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingLeft: 4,
    paddingRight: 12,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  checked: { backgroundColor: colors.primary, borderColor: colors.primary },
  text: { fontSize: 15, color: colors.text },
  checkedText: { color: colors.primaryText, fontWeight: '600' },
});
