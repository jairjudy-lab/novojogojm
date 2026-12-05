export type DrumPieceId =
  | 'kick'
  | 'snare'
  | 'tom1'
  | 'tom2'
  | 'floorTom'
  | 'hihat'
  | 'crash'
  | 'ride'
  | 'floorTom2'
  | 'splash'
  | 'china'
  | 'crash2'
  | 'doubleKick';

export type SoundPresetId = 'rock-studio' | 'vintage-60s' | 'metal-arena' | 'jazz-bossa';

export type KitFinishId = 'obsidian-gold' | 'vintage-amber' | 'brushed-chrome' | 'crimson-lacquer';

export type StageSceneId =
  | 'garagem'
  | 'pub-rock'
  | 'showroom-jm'
  | 'palco-70s'
  | 'estudio-pro'
  | 'palco-80s'
  | 'festival'
  | 'grande-arena';

export type DifficultyLevel = 'Iniciante' | 'Intermediário' | 'Avançado' | 'Profissional' | 'Lenda';

export type MusicStyle = 'Rock' | 'Metal' | 'Blues' | 'Jazz' | 'Funk' | 'Samba' | 'Pop';

export type RhythmMode = 'Clássico' | 'Treinamento' | 'Desafio de Viradas' | 'Resistência' | 'Batalha Rítmica';

export type HitJudgement = 'Perfeito' | 'Excelente' | 'Bom' | 'Atrasado' | 'Adiantado' | 'Erro';

export type CollectionCategory =
  | 'Clássicas'
  | 'Vintage'
  | 'Profissionais'
  | 'Raridades'
  | 'Edições especiais'
  | 'Lendárias';

export type CollectionRarity = 'Comum' | 'Rara' | 'Épica' | 'Lendária';

export type ProductCategory =
  | 'Baterias acústicas'
  | 'Baterias eletrônicas'
  | 'Caixas'
  | 'Pratos'
  | 'Ferragens'
  | 'Peles'
  | 'Acessórios'
  | 'Baterias vintage e raridades';

export type QuizCategory =
  | 'História das baterias'
  | 'Baterias vintage'
  | 'Grandes bateristas'
  | 'Afinação'
  | 'Tipos de madeira'
  | 'Peles'
  | 'Pratos'
  | 'Ferragens'
  | 'Técnicas de bateria'
  | 'Manutenção e conservação';

export type QuizDifficulty = 'Fácil' | 'Médio' | 'Difícil';

export type AppSectionId =
  | 'hub'
  | 'free-drum'
  | 'rhythm'
  | 'guess-drum'
  | 'quiz'
  | 'collection'
  | 'legend'
  | 'championships'
  | 'rankings'
  | 'catalog'
  | 'showroom'
  | 'settings'
  | 'admin';

export interface DrumPieceConfig {
  id: DrumPieceId;
  label: string;
  shortLabel: string;
  defaultKey: string;
  midiNotes: number[];
  isExpansion?: boolean;
}

export interface RhythmNote {
  id: string;
  timeSec: number;
  piece: DrumPieceId;
  isFill?: boolean;
}

export interface RhythmChart {
  id: string;
  title: string;
  style: MusicStyle;
  difficulty: DifficultyLevel;
  bpm: number;
  durationSec: number;
  description: string;
  notes: RhythmNote[];
}

export interface DrumRecordingEvent {
  timeMs: number;
  piece: DrumPieceId;
  velocity: number;
}

export interface DrumRecording {
  id: string;
  title: string;
  createdAt: string;
  preset: SoundPresetId;
  bpm: number;
  durationMs: number;
  events: DrumRecordingEvent[];
}

export interface LocalRecord {
  id: string;
  mode: 'rhythm' | 'quiz' | 'guess';
  title: string;
  score: number;
  accuracy?: number;
  maxCombo?: number;
  difficulty?: string;
  date: string;
}

export interface PlayerStats {
  totalHits: number;
  rhythmGamesPlayed: number;
  quizCorrect: number;
  guessCorrect: number;
  bestCombo: number;
  stylesTrained: MusicStyle[];
  championshipsEntered: number;
}

export interface PlayerProfile {
  id: string;
  nickname: string;
  xp: number;
  virtualPoints: number;
  achievements: string[];
  claimedRewards: string[];
  unlockedCollectionIds: string[];
  selectedScene: StageSceneId;
  selectedPreset: SoundPresetId;
  selectedFinish: KitFinishId;
  latencyOffsetMs: number;
  masterVolume: number;
  pieceVolumes: Record<DrumPieceId, number>;
  keyBindings: Record<DrumPieceId, string>;
  reducedMotion: boolean;
  expandedKitEnabled: boolean;
  stats: PlayerStats;
  localRecords: LocalRecord[];
}

export interface CollectionItem {
  id: string;
  brand: string;
  model: string;
  decade: string;
  category: CollectionCategory;
  rarity: CollectionRarity;
  finish: string;
  wood: string;
  construction: string;
  soundProfile: string;
  history: string;
  trivia: string;
  xpCost: number;
  photoUrl?: string;
  catalogProductId?: string;
}

export interface QuizQuestion {
  id: string;
  category: QuizCategory;
  difficulty: QuizDifficulty;
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
}

export interface GuessDrumQuestion {
  id: string;
  brand: string;
  model: string;
  decade: string;
  finish: string;
  wood: string;
  construction: string;
  hardwareNotes: string;
  imageUrl?: string;
  imageFocus: 'Kit Completo' | 'Plaqueta / Badge' | 'Canoas / Ferragem' | 'Sistema de Suspensão' | 'Detalhe de Casco';
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
  difficulty: QuizDifficulty;
}

export interface CatalogProduct {
  id: string;
  category: ProductCategory;
  brand: string;
  model: string;
  description: string;
  specs: string;
  price?: number;
  priceLabel?: string;
  condition: 'Novo' | 'Seminovo' | 'Vintage / Colecionador';
  availability: 'Disponível' | 'Sob Consulta' | 'Vendido / Reservado';
  commercialUrl?: string;
  whatsappNumber?: string;
  imageUrls: string[];
  featured: boolean;
  collectionItemId?: string;
}

export interface Championship {
  id: string;
  name: string;
  description: string;
  rules: string;
  startsAt: string;
  endsAt: string;
  style: MusicStyle;
  difficulty: DifficultyLevel;
  challengeScope: 'Diário' | 'Semanal' | 'Mensal' | 'Especial';
  scoringCriteria: string;
  prizeDescription?: string;
  prizeAuthorized: boolean;
  status: 'Agendado' | 'Ativo' | 'Encerrado';
  participantsCount: number;
}

export interface RankingEntry {
  id: string;
  playerId: string;
  nickname: string;
  category: 'geral' | 'rhythm' | 'quiz' | 'guess' | 'accuracy' | 'combos' | 'championship';
  mode?: string;
  difficulty?: string;
  score: number;
  accuracy?: number;
  maxCombo?: number;
  championshipId?: string;
  validated: boolean;
  source: 'online' | 'championship';
  createdAt: string;
}

export interface Campaign {
  id: string;
  title: string;
  description: string;
  ctaLabel?: string;
  ctaTarget?: AppSectionId;
  couponCode?: string;
  startsAt?: string;
  endsAt?: string;
  active: boolean;
}

export interface Coupon {
  id: string;
  code: string;
  description: string;
  discountText: string;
  expiresAt?: string;
  active: boolean;
}

export interface ChallengeDef {
  id: string;
  scope: 'Diário' | 'Semanal';
  title: string;
  description: string;
  metric: keyof PlayerStats | 'unlockedCollectionCount';
  target: number;
  rewardXp: number;
  rewardPoints: number;
}

export interface CompanySettings {
  companyName: string;
  slogan: string;
  logoUrl?: string;
  accentColor: string;
  showroomIntro: string;
  address?: string;
  hours?: string;
  whatsapp?: string;
  instagram?: string;
  googleMapsUrl?: string;
  externalCatalogUrl?: string;
  virtualTour360Url?: string;
  showroomPhotos: string[];
  showroomVideos: string[];
  customSamples: Partial<Record<DrumPieceId, string>>;
}

export interface ServerHealthStatus {
  ok: boolean;
  serverTime: string;
  dbConfigured: boolean;
  adminConfigured: boolean;
  environment: string;
}
