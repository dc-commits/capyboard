import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { DetailedRoundEntry, formatDetail, parseDetail, type DetailDraft } from '@/components/DetailedRoundEntry';
import { OpinionPrompt } from '@/components/OpinionPrompt';
import { ScoreInput } from '@/components/ScoreInput';
import { WinnerPicker } from '@/components/WinnerPicker';
import { getEndCondition } from '@/data/games';
import { useContentStyle } from '@/hooks/useContentStyle';
import { useGames } from '@/store/games';
import { useOpinions } from '@/store/opinions';
import { usePlayers } from '@/store/players';
import { areScoresHidden, getEndReason, getProgress, getTieBreakerTotals, getTotals, getWinners, useMatches } from '@/store/matches';
import { colors, common } from '@/theme';

export default function MatchScreen() {
  const { getGame } = useGames();
  const contentStyle = useContentStyle();
  const { matchId } = useLocalSearchParams<{ matchId: string }>();
  const { getPlayer } = usePlayers();
  const { loaded: opinionsLoaded } = useOpinions();
  const { matches, createMatch, addRound, removeRound, finishMatch, setWinners, resumeMatch, setHiddenScores, revealScores, deleteMatch } =
    useMatches();
  const match = matches.find((candidate) => candidate.id === matchId);
  const game = match ? getGame(match.gameId) : undefined;
  const [draft, setDraft] = useState<string[]>([]);
  const [detailDraft, setDetailDraft] = useState<DetailDraft>([]);

  if (!match || !game) return <Text style={common.content}>Partie introuvable</Text>;

  const totals = getTotals(match);
  const { leaders, decidedBy } = getWinners(match, game);
  const { scoring } = game;
  const expansions = game.expansions?.filter((expansion) => match.expansionIds?.includes(expansion.id)) ?? [];
  const avatars = match.players.map((_, index) => (match.playerIds ? getPlayer(match.playerIds[index]) : undefined));
  // Scores cachés : manches et totaux masqués jusqu'à la révélation, une fois la partie finie
  const hidden = !game.scoreless && areScoresHidden(match);
  const awaitingReveal = hidden && !!match.finishedAt;

  // Saisie simple : un score par joueur
  const values = match.players.map((_, index) => draft[index] ?? '');
  const parsed = values.map((value) => Number(value.replace(',', '.')));
  const canAddSimple = values.every((value) => value.trim() !== '') && parsed.every((value) => Number.isFinite(value));

  // Saisie détaillée : plusieurs champs par joueur, score calculé
  const details = scoring ? match.players.map((_, index) => parseDetail(scoring, detailDraft[index])) : [];
  const completeDetails = details.every((detail) => detail !== null) ? details.filter((detail) => detail !== null) : null;
  const detailedScores = scoring && completeDetails ? completeDetails.map((detail) => scoring.compute(detail, completeDetails)) : null;
  const computedScores = detailedScores?.every((score) => score !== null) ? detailedScores.filter((score) => score !== null) : null;

  const canAdd = scoring ? computedScores !== null : canAddSimple;

  const submitRound = () => {
    const endCondition = getEndCondition(game, match.players.length);
    if (scoring) {
      if (!completeDetails || !computedScores) return;
      addRound(match.id, { scores: computedScores, details: completeDetails }, endCondition);
      setDetailDraft([]);
    } else {
      addRound(match.id, { scores: parsed }, endCondition);
      setDraft([]);
    }
  };

  // Même jeu, mêmes joueurs, même ordre ; « retour » ramène à la fiche du jeu plutôt qu'à l'ancienne partie
  const rematch = () => {
    const next = createMatch(
      game.id,
      match.players.map((name, index) => ({ name, id: match.playerIds?.[index] })),
      match.expansionIds,
    );
    if (match.hiddenScores) setHiddenScores(next.id, true);
    router.replace({ pathname: '/matches/[matchId]', params: { matchId: next.id } });
  };

  const confirmRemoveRound = (roundIndex: number) =>
    Alert.alert(`Supprimer la manche ${roundIndex + 1} ?`, undefined, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: () => removeRound(match.id, roundIndex) },
    ]);

  const confirmDelete = () =>
    Alert.alert('Supprimer la partie ?', 'Les scores seront perdus.', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: () => {
          router.back();
          deleteMatch(match.id);
        },
      },
    ]);

  return (
    <KeyboardAvoidingView style={common.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen
        options={{
          title: `${game.emoji} ${game.name}`,
          headerRight: () => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Boîte à outils"
              hitSlop={10}
              onPress={() => router.push({ pathname: '/tools', params: { matchId: match.id } })}
            >
              <Text style={styles.toolsButton}>🧰</Text>
            </Pressable>
          ),
        }}
      />
      <ScrollView contentContainerStyle={contentStyle} keyboardShouldPersistTaps="handled">
        {expansions.length > 0 && (
          <Text style={styles.expansions}>Avec {expansions.map((expansion) => `${expansion.emoji} ${expansion.name}`).join(', ')}</Text>
        )}
        {!match.finishedAt && <Text style={styles.progress}>{getProgress(match, game)}</Text>}
        {game.scoreless && !match.finishedAt && (
          <WinnerPicker
            players={match.players}
            avatars={avatars}
            initial={match.winnerIndexes ?? []}
            onConfirm={(winnerIndexes) => setWinners(match.id, winnerIndexes)}
          />
        )}
        {!game.scoreless && !match.finishedAt && (
          <View style={[common.card, styles.hiddenToggle]}>
            <View style={styles.hiddenText}>
              <Text style={styles.hiddenTitle}>🙈 Scores cachés</Text>
              <Text style={common.subtitle}>Les totaux restent secrets jusqu’à la fin de la partie.</Text>
            </View>
            <Switch
              value={hidden}
              onValueChange={(value) => setHiddenScores(match.id, value)}
              trackColor={{ true: colors.primary, false: colors.border }}
              accessibilityLabel="Scores cachés"
            />
          </View>
        )}
        {!game.scoreless && (
          <>
            <View style={common.card}>
              <View style={styles.row}>
                <Text style={[styles.cell, styles.roundCell, styles.head]}>#</Text>
                {match.players.map((player, index) => {
                  const profile = match.playerIds && getPlayer(match.playerIds[index]);
                  return (
                    <View key={index} style={[styles.cell, styles.headCell]}>
                      {profile && <Avatar avatar={profile.avatar} color={profile.color} size={28} />}
                      <Text style={styles.head} numberOfLines={1}>
                        {player}
                      </Text>
                    </View>
                  );
                })}
              </View>

              {match.rounds.map((round, roundIndex) => (
                <View key={roundIndex} style={[styles.row, styles.roundRow]}>
                  <Text style={[styles.cell, styles.roundCell, styles.muted]} onLongPress={() => confirmRemoveRound(roundIndex)}>
                    {roundIndex + 1}
                  </Text>
                  {round.map((score, playerIndex) => {
                    const detail = match.details?.[roundIndex]?.[playerIndex];
                    return (
                      <Text
                        key={playerIndex}
                        style={[styles.cell, hidden && styles.masked]}
                        onLongPress={() => confirmRemoveRound(roundIndex)}
                      >
                        {hidden ? '•••' : score}
                        {!hidden && scoring && detail && <Text style={styles.detail}>{'\n' + formatDetail(scoring, detail)}</Text>}
                      </Text>
                    );
                  })}
                </View>
              ))}

              {!match.finishedAt && !scoring && (
                <View style={[styles.row, styles.roundRow]}>
                  <Text style={[styles.cell, styles.roundCell, styles.muted]}>{match.rounds.length + 1}</Text>
                  {values.map((value, index) => (
                    <ScoreInput
                      key={index}
                      compact
                      signed
                      style={styles.cell}
                      value={value}
                      onChangeText={(text) => setDraft(() => values.map((current, i) => (i === index ? text : current)))}
                      onSubmitEditing={() => canAdd && submitRound()}
                      accessibilityLabel={`Score de ${match.players[index]}`}
                    />
                  ))}
                </View>
              )}

              <View style={[styles.row, styles.totalRow]}>
                <Text style={[styles.cell, styles.roundCell, styles.head]}>Σ</Text>
                {totals.map((total, index) =>
                  hidden ? (
                    <Text key={index} style={[styles.cell, styles.total, styles.masked]}>
                      ?
                    </Text>
                  ) : (
                    <Text key={index} style={[styles.cell, styles.total, leaders.includes(index) && styles.leader]}>
                      {leaders.includes(index) ? '🏆 ' : ''}
                      {total}
                    </Text>
                  ),
                )}
              </View>

              {!hidden && scoring && scoring.tieBreakers.length > 0 && match.details && match.details.length > 0 && (
                <View style={styles.row}>
                  <Text style={[styles.cell, styles.roundCell]} />
                  {match.players.map((_, playerIndex) => (
                    <Text key={playerIndex} style={[styles.cell, styles.detail]}>
                      {scoring.tieBreakers
                        .map(
                          (tieBreaker) =>
                            `${tieBreaker.icon}${getTieBreakerTotals(match, tieBreaker)[playerIndex]}${tieBreaker.unit ?? ''}`,
                        )
                        .join(' ')}
                    </Text>
                  ))}
                </View>
              )}
            </View>

            {scoring && !match.finishedAt && (
              <DetailedRoundEntry
                scoring={scoring}
                players={match.players}
                avatars={avatars}
                roundNumber={match.rounds.length + 1}
                draft={detailDraft}
                onChange={setDetailDraft}
              />
            )}

            {match.rounds.length > 0 && <Text style={styles.hint}>Appui long sur une manche pour la supprimer.</Text>}

            {!match.finishedAt && (
              <>
                <Button label="Valider la manche" disabled={!canAdd} onPress={submitRound} />
                <Button
                  label="Terminer la partie"
                  variant="secondary"
                  disabled={match.rounds.length === 0}
                  onPress={() => finishMatch(match.id)}
                />
              </>
            )}
          </>
        )}
        {awaitingReveal && (
          <View style={[common.card, styles.result, styles.reveal]}>
            <Text style={styles.drumroll}>🥁</Text>
            <Text style={common.title}>Partie terminée !</Text>
            <Text style={common.subtitle}>Tout le monde est prêt pour le verdict ?</Text>
            <View style={styles.revealButton}>
              <Button label="🎉 Révéler les scores" onPress={() => revealScores(match.id)} />
            </View>
          </View>
        )}
        {match.finishedAt && !awaitingReveal && (
          <>
            <View style={[common.card, styles.result]}>
              <Text style={common.title}>
                🏆 {leaders.map((index) => match.players[index]).join(' & ')} {leaders.length > 1 ? 'gagnent' : 'gagne'} !
              </Text>
              {decidedBy && <Text style={common.subtitle}>Égalité départagée par {decidedBy}</Text>}
              <Text style={common.subtitle}>{getEndReason(match, game)}</Text>
            </View>
            {opinionsLoaded && <OpinionPrompt gameId={game.id} players={avatars.filter((player) => player !== undefined)} />}
            <Button label="🔁 Revanche" onPress={rematch} />
            <Button
              label={game.scoreless ? 'Modifier le gagnant' : 'Reprendre la partie'}
              variant="secondary"
              onPress={() => resumeMatch(match.id)}
            />
          </>
        )}
        <Button label="Supprimer la partie" variant="danger" onPress={confirmDelete} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  toolsButton: { fontSize: 22 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  roundRow: { paddingVertical: 6, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  totalRow: { paddingTop: 10, marginTop: 4, borderTopWidth: 2, borderTopColor: colors.text },
  cell: { flex: 1, textAlign: 'center', fontSize: 16, color: colors.text },
  roundCell: { flex: 0, width: 28 },
  head: { fontWeight: '700', paddingBottom: 6, fontSize: 16, color: colors.text },
  headCell: { alignItems: 'center', gap: 4 },
  muted: { color: colors.muted },
  total: { fontWeight: '700', fontSize: 18 },
  detail: { fontSize: 11, fontWeight: '400', color: colors.muted },
  leader: { color: colors.success },
  expansions: { fontSize: 14, fontWeight: '600', color: colors.text, textAlign: 'center' },
  progress: { fontSize: 14, fontWeight: '600', color: colors.primary, textAlign: 'center' },
  hint: { fontSize: 13, color: colors.muted, textAlign: 'center' },
  result: { alignItems: 'center', gap: 4 },
  hiddenToggle: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  hiddenText: { flex: 1, gap: 2 },
  hiddenTitle: { fontSize: 16, fontWeight: '600', color: colors.text },
  masked: { color: colors.muted, letterSpacing: 1 },
  reveal: { paddingVertical: 20, gap: 8 },
  drumroll: { fontSize: 44 },
  revealButton: { alignSelf: 'stretch', marginTop: 8 },
});
