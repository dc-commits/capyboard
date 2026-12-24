import { Stack } from 'expo-router';
import { NavigationBar } from 'expo-navigation-bar';
import { StatusBar } from 'expo-status-bar';
import { SplashGate } from '@/components/SplashGate';
import { WhatsNew } from '@/components/WhatsNew';
import { BackupProvider } from '@/store/backup';
import { FavoritesProvider } from '@/store/favorites';
import { GamesProvider } from '@/store/games';
import { MatchesProvider } from '@/store/matches';
import { OpinionsProvider } from '@/store/opinions';
import { PlayersProvider } from '@/store/players';
import { colors } from '@/theme';

export default function RootLayout() {
  return (
    <GamesProvider>
      <PlayersProvider>
        <MatchesProvider>
          <FavoritesProvider>
            <OpinionsProvider>
              <BackupProvider>
                <SplashGate />
                <WhatsNew />
                <StatusBar style="dark" />
                {/* Boutons du téléphone foncés : ils ressortent sur le fond beige (Android, navigation à 3 boutons) */}
                <NavigationBar style="dark" />
                <Stack
                  screenOptions={{
                    headerStyle: { backgroundColor: colors.background },
                    headerTintColor: colors.primary,
                    headerTitleStyle: { color: colors.text },
                    headerShadowVisible: false,
                    contentStyle: { backgroundColor: colors.background },
                  }}
                >
                  <Stack.Screen name="index" options={{ title: 'Capy Board' }} />
                  <Stack.Screen name="games/[id]/index" options={{ title: '' }} />
                  <Stack.Screen name="games/[id]/rules" options={{ title: 'Règles' }} />
                  <Stack.Screen name="games/[id]/new-match" options={{ title: 'Nouvelle partie', presentation: 'modal' }} />
                  <Stack.Screen name="matches/[matchId]" options={{ title: 'Partie' }} />
                  <Stack.Screen name="players/index" options={{ title: 'Joueurs' }} />
                  <Stack.Screen name="players/new" options={{ title: 'Nouveau joueur', presentation: 'modal' }} />
                  <Stack.Screen name="players/common" options={{ title: 'Goûts en commun' }} />
                  <Stack.Screen name="players/[id]" options={{ title: '' }} />
                  <Stack.Screen name="about" options={{ title: 'À propos' }} />
                  <Stack.Screen name="whats-new" options={{ title: 'Quoi de neuf' }} />
                  <Stack.Screen name="backup" options={{ title: 'Sauvegarde' }} />
                  <Stack.Screen name="tools" options={{ title: 'Boîte à outils' }} />
                  <Stack.Screen name="calendar" options={{ title: 'Calendrier' }} />
                  <Stack.Screen name="my-library" options={{ title: 'Ma bibliothèque' }} />
                  <Stack.Screen name="library" options={{ title: 'Ajouter des jeux' }} />
                  <Stack.Screen name="games/new" options={{ title: 'Créer un jeu', presentation: 'modal' }} />
                  <Stack.Screen name="games/[id]/edit" options={{ title: 'Modifier le jeu', presentation: 'modal' }} />
                </Stack>
              </BackupProvider>
            </OpinionsProvider>
          </FavoritesProvider>
        </MatchesProvider>
      </PlayersProvider>
    </GamesProvider>
  );
}
