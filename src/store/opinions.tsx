import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { GetOpinion, Opinion } from '@/utils/opinions';

/** Joueur → jeu → avis */
type OpinionsByPlayer = Record<string, Record<string, Opinion>>;

type OpinionsContextValue = {
  loaded: boolean;
  getOpinion: GetOpinion;
  /** Redonner le même avis l'efface */
  toggleOpinion: (playerId: string, gameId: string, opinion: Opinion) => void;
  removePlayerOpinions: (playerId: string) => void;
  removeGameOpinions: (gameId: string) => void;
};

const STORAGE_KEY = 'capyboard/opinions/v1';

const OpinionsContext = createContext<OpinionsContextValue | null>(null);

function withoutKey<T>(record: Record<string, T>, key: string): Record<string, T> {
  return Object.fromEntries(Object.entries(record).filter(([current]) => current !== key));
}

export function OpinionsProvider({ children }: { children: ReactNode }) {
  const [opinions, setOpinions] = useState<OpinionsByPlayer>({});
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (raw) setOpinions(JSON.parse(raw) as OpinionsByPlayer);
      })
      .finally(() => setLoaded(true));
  }, []);

  useEffect(() => {
    if (loaded) void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(opinions));
  }, [opinions, loaded]);

  const value = useMemo<OpinionsContextValue>(
    () => ({
      loaded,
      getOpinion: (playerId, gameId) => opinions[playerId]?.[gameId],
      toggleOpinion: (playerId, gameId, opinion) =>
        setOpinions((current) => {
          const mine = current[playerId] ?? {};
          return { ...current, [playerId]: mine[gameId] === opinion ? withoutKey(mine, gameId) : { ...mine, [gameId]: opinion } };
        }),
      removePlayerOpinions: (playerId) => setOpinions((current) => withoutKey(current, playerId)),
      removeGameOpinions: (gameId) =>
        setOpinions((current) =>
          Object.fromEntries(Object.entries(current).map(([playerId, mine]) => [playerId, withoutKey(mine, gameId)])),
        ),
    }),
    [opinions, loaded],
  );

  return <OpinionsContext.Provider value={value}>{children}</OpinionsContext.Provider>;
}

export function useOpinions(): OpinionsContextValue {
  const context = useContext(OpinionsContext);
  if (!context) throw new Error('useOpinions must be used inside OpinionsProvider');
  return context;
}
