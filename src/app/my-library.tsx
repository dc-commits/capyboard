import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { GameRow } from '@/components/GameRow';
import { PlayerChip } from '@/components/PlayerChip';
import { useContentStyle } from '@/hooks/useContentStyle';
import { useFavorites } from '@/store/favorites';
import { useGames } from '@/store/games';
import { useMatches } from '@/store/matches';
import { useOpinions } from '@/store/opinions';
import { usePlayers } from '@/store/players';
import { colors, common } from '@/theme';
import { DURATION_FILTERS, PLAYER_FILTERS, SORT_LABELS, filterAndSortGames, type GameSort } from '@/utils/gameList';
import { rankForPlayers } from '@/utils/opinions';
import { plural } from '@/utils/text';

/** Toute la bibliothèque, avec recherche, tri et filtres */
export default function MyLibraryScreen() {
  const contentStyle = useContentStyle();
  const { matches } = useMatches();
  const { library } = useGames();
  const { isFavorite, toggleFavorite } = useFavorites();
  const { players: profiles } = usePlayers();
  const { getOpinion } = useOpinions();
  // « Qui joue ce soir ? » : les présents fixent le nombre de joueurs et l'ordre des jeux
  const [showTonight, setShowTonight] = useState(false);
  const [presentIds, setPresentIds] = useState<string[]>([]);
  const present = profiles.filter((player) => presentIds.includes(player.id));
  const tonight = present.length > 0;
  const [query, setQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [sort, setSort] = useState<GameSort>('favorites');
  const [players, setPlayers] = useState<number | null>(null);
  const [maxDuration, setMaxDuration] = useState<number | null>(null);

  const activeFilters = Number(!tonight && players !== null) + Number(maxDuration !== null);
  const filtered = filterAndSortGames(library, matches, isFavorite, {
    query,
    sort: tonight ? 'favorites' : sort,
    players: tonight ? present.length : players,
    maxDuration,
  });
  const games = tonight ? rankForPlayers(filtered, presentIds, getOpinion) : filtered;

  const togglePresent = (playerId: string) =>
    setPresentIds((current) => (current.includes(playerId) ? current.filter((id) => id !== playerId) : [...current, playerId]));

  const resetFilters = () => {
    setQuery('');
    setPlayers(null);
    setMaxDuration(null);
    setPresentIds([]);
  };

  return (
    <FlatList
      style={common.screen}
      contentContainerStyle={contentStyle}
      data={games}
      keyExtractor={(game) => game.id}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={
        <View style={styles.header}>
          <View style={styles.search}>
            <TextInput
              style={[common.input, styles.searchInput]}
              placeholder="🔍 Rechercher dans ma bibliothèque"
              placeholderTextColor={colors.muted}
              value={query}
              onChangeText={setQuery}
              autoCorrect={false}
              returnKeyType="search"
            />
            {query !== '' && (
              <Pressable accessibilityRole="button" accessibilityLabel="Effacer la recherche" hitSlop={10} onPress={() => setQuery('')}>
                <Text style={styles.clear}>✕</Text>
              </Pressable>
            )}
          </View>

          {profiles.length > 0 && (
            <View style={[common.card, styles.tonight]}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: showTonight }}
                hitSlop={8}
                onPress={() => setShowTonight((current) => !current)}
                style={styles.tonightHeader}
              >
                <Text style={styles.tonightTitle}>🎲 Qui joue ce soir ?{tonight ? ` (${present.length})` : ''}</Text>
                <Text style={styles.filtersToggle}>{showTonight ? '▴' : '▾'}</Text>
              </Pressable>
              {showTonight && (
                <>
                  <View style={styles.present}>
                    {profiles.map((player) => (
                      <PlayerChip
                        key={player.id}
                        player={player}
                        checked={presentIds.includes(player.id)}
                        onPress={() => togglePresent(player.id)}
                      />
                    ))}
                  </View>
                  <Text style={styles.filterLabel}>
                    {tonight
                      ? `Jeux pour ${plural(present.length, 'joueur')}, ceux qui plaisent le plus en premier.`
                      : 'Coche les présents : les jeux qui leur plaisent passent en tête.'}
                  </Text>
                </>
              )}
            </View>
          )}

          <View style={styles.listHeader}>
            <Text style={common.sectionTitle}>{plural(games.length, 'jeu', 'jeux')}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: showFilters }}
              hitSlop={8}
              onPress={() => setShowFilters((current) => !current)}
            >
              <Text style={styles.filtersToggle}>
                {tonight ? 'Filtrer' : 'Trier et filtrer'}
                {activeFilters > 0 ? ` (${activeFilters})` : ''} {showFilters ? '▴' : '▾'}
              </Text>
            </Pressable>
          </View>
          {showFilters && (
            <View style={[common.card, styles.filters]}>
              {!tonight && (
                <>
                  <Text style={styles.filterLabel}>Trier par</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                    {(Object.keys(SORT_LABELS) as GameSort[]).map((value) => (
                      <Chip key={value} label={SORT_LABELS[value]} selected={sort === value} onPress={() => setSort(value)} />
                    ))}
                  </ScrollView>
                  <Text style={styles.filterLabel}>Nombre de joueurs</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                    <Chip label="Tous" selected={players === null} onPress={() => setPlayers(null)} />
                    {PLAYER_FILTERS.map((value) => (
                      <Chip
                        key={value}
                        label={value === PLAYER_FILTERS[PLAYER_FILTERS.length - 1] ? `${value}+` : String(value)}
                        selected={players === value}
                        onPress={() => setPlayers(value)}
                      />
                    ))}
                  </ScrollView>
                </>
              )}
              <Text style={styles.filterLabel}>Durée</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                <Chip label="Toutes" selected={maxDuration === null} onPress={() => setMaxDuration(null)} />
                {DURATION_FILTERS.map((value) => (
                  <Chip key={value} label={`≤ ${value} min`} selected={maxDuration === value} onPress={() => setMaxDuration(value)} />
                ))}
              </ScrollView>
            </View>
          )}
        </View>
      }
      ListEmptyComponent={
        library.length === 0 ? (
          <Text style={common.subtitle}>Ta bibliothèque est vide : ajoute des jeux depuis le catalogue ou crée les tiens.</Text>
        ) : (
          <View style={styles.empty}>
            <Text style={common.subtitle}>
              {tonight
                ? `Aucun jeu pour ${plural(present.length, 'joueur')} avec cette recherche et ces filtres.`
                : 'Aucun jeu ne correspond à ta recherche ou à tes filtres.'}
            </Text>
            <Button label="Réinitialiser" variant="secondary" onPress={resetFilters} />
          </View>
        )
      }
      ListFooterComponent={
        <View style={styles.footer}>
          <Button label="➕  Ajouter des jeux" variant="secondary" onPress={() => router.push('/library')} />
        </View>
      }
      renderItem={({ item: game }) => (
        <GameRow
          game={game}
          playedCount={matches.filter((match) => match.gameId === game.id).length}
          favorite={isFavorite(game.id)}
          onToggleFavorite={() => toggleFavorite(game.id)}
          opinionPlayers={tonight ? present : undefined}
        />
      )}
    />
  );
}

const styles = StyleSheet.create({
  header: { gap: 8, paddingBottom: 4 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  searchInput: { flex: 1 },
  clear: { fontSize: 18, color: colors.muted, paddingHorizontal: 4 },
  tonight: { gap: 10 },
  tonightHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  tonightTitle: { fontSize: 16, fontWeight: '600', color: colors.text },
  present: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  listHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 8 },
  filtersToggle: { fontSize: 14, fontWeight: '600', color: colors.primary },
  filters: { gap: 8 },
  filterLabel: { fontSize: 12, color: colors.muted },
  chips: { gap: 8 },
  empty: { gap: 12 },
  footer: { gap: 12, paddingTop: 4 },
});
