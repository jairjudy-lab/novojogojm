import React, {createContext, useCallback, useContext, useEffect, useMemo, useState} from 'react';
import {
  ACHIEVEMENTS,
  DAILY_WEEKLY_CHALLENGES,
  DEFAULT_COMPANY_SETTINGS,
  DEFAULT_KEY_BINDINGS,
  DEFAULT_PIECE_VOLUMES,
  INITIAL_COLLECTION_ITEMS,
  INITIAL_GUESS_QUESTIONS,
  INITIAL_PRODUCTS,
  INITIAL_QUIZ_QUESTIONS,
} from '../data/seedData';
import {drumAudio} from '../engine/drumAudio';
import {computeUnclaimedLevelRewards, getLevelForXp, getUnlockedScenesForLevel} from '../engine/legend';
import {useOnlineStatus} from '../hooks/usePWAInstall';
import type {
  AppSectionId,
  Campaign,
  CatalogProduct,
  ChallengeDef,
  Championship,
  CollectionItem,
  CompanySettings,
  Coupon,
  DrumPieceId,
  GuessDrumQuestion,
  LocalRecord,
  MusicStyle,
  PlayerProfile,
  QuizQuestion,
  RankingEntry,
  ServerHealthStatus,
} from '../types/domain';

const PROFILE_STORAGE_KEY = 'jm_drums_player_profile_v2';
const ADMIN_LOCAL_OVERRIDES_KEY = 'jm_drums_admin_local_overrides_v2';

function createDefaultProfile(): PlayerProfile {
  return {
    id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `player-${Date.now()}`,
    nickname: 'Baterista JM',
    xp: 0,
    virtualPoints: 100,
    achievements: [],
    claimedRewards: [],
    unlockedCollectionIds: ['col-pearl-master'],
    selectedScene: 'garagem',
    selectedPreset: 'rock-studio',
    selectedFinish: 'obsidian-gold',
    latencyOffsetMs: 0,
    masterVolume: 0.85,
    pieceVolumes: {...DEFAULT_PIECE_VOLUMES},
    keyBindings: {...DEFAULT_KEY_BINDINGS},
    reducedMotion: false,
    expandedKitEnabled: false,
    stats: {
      totalHits: 0,
      rhythmGamesPlayed: 0,
      quizCorrect: 0,
      guessCorrect: 0,
      bestCombo: 0,
      stylesTrained: [],
      championshipsEntered: 0,
    },
    localRecords: [],
  };
}

function safeLoadProfile(): {profile: PlayerProfile; storageCorrupted: boolean} {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return {profile: createDefaultProfile(), storageCorrupted: false};
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    if (!parsed || typeof parsed !== 'object' || typeof parsed.xp !== 'number') {
      return {profile: createDefaultProfile(), storageCorrupted: true};
    }
    const base = createDefaultProfile();
    return {
      profile: {
        ...base,
        ...parsed,
        pieceVolumes: {...base.pieceVolumes, ...(parsed.pieceVolumes || {})},
        keyBindings: {...base.keyBindings, ...(parsed.keyBindings || {})},
        stats: {...base.stats, ...(parsed.stats || {})},
        localRecords: Array.isArray(parsed.localRecords) ? parsed.localRecords : [],
        unlockedCollectionIds: Array.isArray(parsed.unlockedCollectionIds)
          ? parsed.unlockedCollectionIds
          : base.unlockedCollectionIds,
        achievements: Array.isArray(parsed.achievements) ? parsed.achievements : [],
        claimedRewards: Array.isArray(parsed.claimedRewards) ? parsed.claimedRewards : [],
      },
      storageCorrupted: false,
    };
  } catch {
    return {profile: createDefaultProfile(), storageCorrupted: true};
  }
}

interface LocalContentOverrides {
  settings?: CompanySettings;
  products?: CatalogProduct[];
  collections?: CollectionItem[];
  quizQuestions?: QuizQuestion[];
  guessQuestions?: GuessDrumQuestion[];
  campaigns?: Campaign[];
  coupons?: Coupon[];
  challenges?: ChallengeDef[];
}

function safeLoadOverrides(): LocalContentOverrides {
  try {
    const raw = localStorage.getItem(ADMIN_LOCAL_OVERRIDES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as LocalContentOverrides;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

interface AppContextValue {
  activeSection: AppSectionId;
  setActiveSection: (s: AppSectionId) => void;
  showIntro: boolean;
  setShowIntro: (show: boolean) => void;
  isOnline: boolean;
  serverHealth: ServerHealthStatus | null;
  storageNotice: string | null;
  dismissStorageNotice: () => void;

  profile: PlayerProfile;
  updateProfile: (updater: (prev: PlayerProfile) => PlayerProfile) => void;
  grantProgress: (opts: {
    xp?: number;
    points?: number;
    hits?: number;
    quizCorrect?: number;
    guessCorrect?: number;
    bestCombo?: number;
    style?: MusicStyle;
    rhythmPlayed?: boolean;
    championshipEntered?: boolean;
    record?: Omit<LocalRecord, 'id' | 'date'>;
  }) => void;
  unlockCollectionItem: (item: CollectionItem) => {ok: boolean; message: string};
  claimChallenge: (challenge: ChallengeDef) => {ok: boolean; message: string};
  resetLocalProfile: () => void;

  // Content catalogs
  settings: CompanySettings;
  products: CatalogProduct[];
  collections: CollectionItem[];
  quizQuestions: QuizQuestion[];
  guessQuestions: GuessDrumQuestion[];
  campaigns: Campaign[];
  coupons: Coupon[];
  challenges: ChallengeDef[];
  championships: Championship[];
  rankings: RankingEntry[];
  refreshServerData: () => Promise<void>;

  // Admin session in memory only
  adminToken: string | null;
  setAdminToken: (token: string | null) => void;
  saveLocalContentOverride: (partial: Partial<LocalContentOverrides>) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const isOnline = useOnlineStatus();
  const initialLoad = useMemo(() => safeLoadProfile(), []);
  const initialOverrides = useMemo(() => safeLoadOverrides(), []);

  const [activeSection, setActiveSection] = useState<AppSectionId>('hub');
  const [showIntro, setShowIntro] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('jm_intro_seen') !== '1';
    } catch {
      return true;
    }
  });
  const [profile, setProfile] = useState<PlayerProfile>(initialLoad.profile);
  const [storageNotice, setStorageNotice] = useState<string | null>(
    initialLoad.storageCorrupted
      ? 'Dados locais anteriores estavam corrompidos e foram restaurados com segurança.'
      : null,
  );
  const [serverHealth, setServerHealth] = useState<ServerHealthStatus | null>(null);
  const [adminToken, setAdminToken] = useState<string | null>(null);

  const [settings, setSettings] = useState<CompanySettings>(initialOverrides.settings || DEFAULT_COMPANY_SETTINGS);
  const [products, setProducts] = useState<CatalogProduct[]>(initialOverrides.products || INITIAL_PRODUCTS);
  const [collections, setCollections] = useState<CollectionItem[]>(
    initialOverrides.collections || INITIAL_COLLECTION_ITEMS,
  );
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>(
    initialOverrides.quizQuestions || INITIAL_QUIZ_QUESTIONS,
  );
  const [guessQuestions, setGuessQuestions] = useState<GuessDrumQuestion[]>(
    initialOverrides.guessQuestions || INITIAL_GUESS_QUESTIONS,
  );
  const [campaigns, setCampaigns] = useState<Campaign[]>(initialOverrides.campaigns || []);
  const [coupons, setCoupons] = useState<Coupon[]>(initialOverrides.coupons || []);
  const [challenges, setChallenges] = useState<ChallengeDef[]>(
    initialOverrides.challenges || DAILY_WEEKLY_CHALLENGES,
  );
  const [championships, setChampionships] = useState<Championship[]>([]);
  const [rankings, setRankings] = useState<RankingEntry[]>([]);

  // Sync audio engine preferences
  useEffect(() => {
    drumAudio.setPreset(profile.selectedPreset);
    drumAudio.setMasterVolume(profile.masterVolume);
    (Object.entries(profile.pieceVolumes) as Array<[DrumPieceId, number]>).forEach(([piece, vol]) => {
      drumAudio.setPieceVolume(piece, vol);
    });
  }, [profile.selectedPreset, profile.masterVolume, profile.pieceVolumes]);

  // Load custom admin audio samples when available
  useEffect(() => {
    const entries = Object.entries(settings.customSamples || {}) as Array<[DrumPieceId, string]>;
    entries.forEach(([piece, src]) => {
      if (src) {
        void drumAudio.loadCustomSample(piece, src);
      }
    });
  }, [settings.customSamples]);

  // Persist profile locally
  useEffect(() => {
    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // Ignore quota issues
    }
  }, [profile]);

  const refreshServerData = useCallback(async () => {
    try {
      const [healthRes, bootRes, rankRes] = await Promise.all([
        fetch('/api/health', {cache: 'no-store'}),
        fetch('/api/bootstrap', {cache: 'no-store'}),
        fetch('/api/rankings', {cache: 'no-store'}),
      ]);

      if (healthRes.ok) {
        const h = (await healthRes.json()) as ServerHealthStatus;
        setServerHealth(h);
      }
      if (bootRes.ok) {
        const boot = await bootRes.json();
        const ov = safeLoadOverrides();
        if (boot.dbConfigured) {
          setSettings(boot.settings || DEFAULT_COMPANY_SETTINGS);
          setProducts(boot.products || []);
          setCollections(boot.collections || INITIAL_COLLECTION_ITEMS);
          setQuizQuestions(boot.quizQuestions || INITIAL_QUIZ_QUESTIONS);
          setGuessQuestions(boot.guessQuestions || INITIAL_GUESS_QUESTIONS);
          setCampaigns(boot.campaigns || []);
          setCoupons(boot.coupons || []);
          setChallenges(boot.challenges || DAILY_WEEKLY_CHALLENGES);
          setChampionships(boot.championships || []);
        } else {
          // Local override priority when external DB is not connected
          if (ov.settings) setSettings(ov.settings);
          if (ov.products) setProducts(ov.products);
          if (ov.collections) setCollections(ov.collections);
          if (ov.quizQuestions) setQuizQuestions(ov.quizQuestions);
          if (ov.guessQuestions) setGuessQuestions(ov.guessQuestions);
          if (ov.campaigns) setCampaigns(ov.campaigns);
          if (ov.coupons) setCoupons(ov.coupons);
          if (ov.challenges) setChallenges(ov.challenges);
        }
      }
      if (rankRes.ok) {
        const r = await rankRes.json();
        setRankings(Array.isArray(r.items) ? r.items : []);
      }
    } catch {
      setServerHealth(null);
    }
  }, []);

  useEffect(() => {
    void refreshServerData();
  }, [refreshServerData, isOnline]);

  const updateProfile = useCallback((updater: (prev: PlayerProfile) => PlayerProfile) => {
    setProfile((prev) => updater(prev));
  }, []);

  const grantProgress = useCallback(
    (opts: {
      xp?: number;
      points?: number;
      hits?: number;
      quizCorrect?: number;
      guessCorrect?: number;
      bestCombo?: number;
      style?: MusicStyle;
      rhythmPlayed?: boolean;
      championshipEntered?: boolean;
      record?: Omit<LocalRecord, 'id' | 'date'>;
    }) => {
      setProfile((prev) => {
        const nextStats = {
          ...prev.stats,
          totalHits: prev.stats.totalHits + (opts.hits || 0),
          quizCorrect: prev.stats.quizCorrect + (opts.quizCorrect || 0),
          guessCorrect: prev.stats.guessCorrect + (opts.guessCorrect || 0),
          rhythmGamesPlayed: prev.stats.rhythmGamesPlayed + (opts.rhythmPlayed ? 1 : 0),
          championshipsEntered: prev.stats.championshipsEntered + (opts.championshipEntered ? 1 : 0),
          bestCombo: Math.max(prev.stats.bestCombo, opts.bestCombo || 0),
          stylesTrained:
            opts.style && !prev.stats.stylesTrained.includes(opts.style)
              ? [...prev.stats.stylesTrained, opts.style]
              : prev.stats.stylesTrained,
        };

        let nextXp = prev.xp + (opts.xp || 0);
        const nextAchievements = new Set(prev.achievements);

        const checkAch = (id: string, condition: boolean) => {
          if (condition && !nextAchievements.has(id)) {
            nextAchievements.add(id);
            const def = ACHIEVEMENTS.find((a) => a.id === id);
            if (def) nextXp += def.xpBonus;
          }
        };

        checkAch('first-groove', nextStats.totalHits >= 50);
        checkAch('combo-25', nextStats.bestCombo >= 25);
        checkAch('quiz-scholar', nextStats.quizCorrect >= 10);
        checkAch('vintage-eye', nextStats.guessCorrect >= 5);
        checkAch('collector-3', prev.unlockedCollectionIds.length >= 3);
        checkAch('multi-style', nextStats.stylesTrained.length >= 3);

        const levelReward = computeUnclaimedLevelRewards(nextXp, prev.claimedRewards);
        const nextClaimed = [...prev.claimedRewards, ...levelReward.newRewardIds];
        const nextPoints = prev.virtualPoints + (opts.points || 0) + levelReward.bonusPoints;

        const nextRecords = opts.record
          ? [
              {
                ...opts.record,
                id: `rec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                date: new Date().toISOString(),
              },
              ...prev.localRecords,
            ].slice(0, 60)
          : prev.localRecords;

        // Ensure unlocked scenes are respected if current scene still valid
        const levelDef = getLevelForXp(nextXp);
        const unlockedScenes = getUnlockedScenesForLevel(levelDef.level);
        const validScene = unlockedScenes.includes(prev.selectedScene) ? prev.selectedScene : 'garagem';

        return {
          ...prev,
          xp: nextXp,
          virtualPoints: nextPoints,
          achievements: Array.from(nextAchievements),
          claimedRewards: nextClaimed,
          selectedScene: validScene,
          stats: nextStats,
          localRecords: nextRecords,
        };
      });
    },
    [],
  );

  const unlockCollectionItem = useCallback(
    (item: CollectionItem): {ok: boolean; message: string} => {
      if (profile.unlockedCollectionIds.includes(item.id)) {
        return {ok: false, message: 'Este instrumento já faz parte da sua coleção.'};
      }
      if (profile.xp < item.xpCost) {
        return {
          ok: false,
          message: `Experiência insuficiente. Necessário ${item.xpCost} XP (você possui ${profile.xp} XP).`,
        };
      }
      setProfile((prev) => {
        if (prev.unlockedCollectionIds.includes(item.id)) return prev;
        const nextIds = [...prev.unlockedCollectionIds, item.id];
        const nextAch = new Set(prev.achievements);
        let bonusXp = 0;
        if (nextIds.length >= 3 && !nextAch.has('collector-3')) {
          nextAch.add('collector-3');
          bonusXp = ACHIEVEMENTS.find((a) => a.id === 'collector-3')?.xpBonus || 0;
        }
        return {
          ...prev,
          xp: prev.xp + bonusXp,
          unlockedCollectionIds: nextIds,
          achievements: Array.from(nextAch),
        };
      });
      return {ok: true, message: `${item.brand} ${item.model} adicionada à sua coleção!`};
    },
    [profile.unlockedCollectionIds, profile.xp],
  );

  const claimChallenge = useCallback(
    (challenge: ChallengeDef): {ok: boolean; message: string} => {
      const rewardKey = `challenge-${challenge.id}`;
      if (profile.claimedRewards.includes(rewardKey)) {
        return {ok: false, message: 'Recompensa já resgatada.'};
      }
      const currentVal =
        challenge.metric === 'unlockedCollectionCount'
          ? profile.unlockedCollectionIds.length
          : Number(profile.stats[challenge.metric] || 0);
      if (currentVal < challenge.target) {
        return {ok: false, message: 'Objetivo ainda não concluído.'};
      }
      setProfile((prev) => {
        if (prev.claimedRewards.includes(rewardKey)) return prev;
        const nextXp = prev.xp + challenge.rewardXp;
        const lvlRewards = computeUnclaimedLevelRewards(nextXp, [...prev.claimedRewards, rewardKey]);
        return {
          ...prev,
          xp: nextXp,
          virtualPoints: prev.virtualPoints + challenge.rewardPoints + lvlRewards.bonusPoints,
          claimedRewards: [...prev.claimedRewards, rewardKey, ...lvlRewards.newRewardIds],
        };
      });
      return {
        ok: true,
        message: `Recompensa recebida: +${challenge.rewardXp} XP e +${challenge.rewardPoints} pts.`,
      };
    },
    [profile.claimedRewards, profile.stats, profile.unlockedCollectionIds.length],
  );

  const saveLocalContentOverride = useCallback((partial: Partial<LocalContentOverrides>) => {
    const existing = safeLoadOverrides();
    const merged = {...existing, ...partial};
    try {
      localStorage.setItem(ADMIN_LOCAL_OVERRIDES_KEY, JSON.stringify(merged));
    } catch {
      // ignore
    }
    if (partial.settings) setSettings(partial.settings);
    if (partial.products) setProducts(partial.products);
    if (partial.collections) setCollections(partial.collections);
    if (partial.quizQuestions) setQuizQuestions(partial.quizQuestions);
    if (partial.guessQuestions) setGuessQuestions(partial.guessQuestions);
    if (partial.campaigns) setCampaigns(partial.campaigns);
    if (partial.coupons) setCoupons(partial.coupons);
    if (partial.challenges) setChallenges(partial.challenges);
  }, []);

  const resetLocalProfile = useCallback(() => {
    const fresh = createDefaultProfile();
    setProfile(fresh);
    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // ignore
    }
  }, []);

  return (
    <AppContext.Provider
      value={{
        activeSection,
        setActiveSection,
        showIntro,
        setShowIntro,
        isOnline,
        serverHealth,
        storageNotice,
        dismissStorageNotice: () => setStorageNotice(null),
        profile,
        updateProfile,
        grantProgress,
        unlockCollectionItem,
        claimChallenge,
        resetLocalProfile,
        settings,
        products,
        collections,
        quizQuestions,
        guessQuestions,
        campaigns,
        coupons,
        challenges,
        championships,
        rankings,
        refreshServerData,
        adminToken,
        setAdminToken,
        saveLocalContentOverride,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp deve ser utilizado dentro de AppProvider');
  return ctx;
}
