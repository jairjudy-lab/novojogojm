import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  Cable,
  Circle,
  Maximize2,
  Minimize2,
  Play,
  Sliders,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {DRUM_PIECES} from '../data/seedData';
import {drumAudio} from '../engine/drumAudio';
import {deleteRecordingLocal, listRecordingsLocal, saveRecordingLocal} from '../engine/indexedDb';
import {STAGE_SCENES, getLevelForXp, getUnlockedScenesForLevel} from '../engine/legend';
import {webMidi, type MidiDeviceInfo} from '../engine/webMidi';
import type {
  DrumPieceId,
  DrumRecording,
  DrumRecordingEvent,
  KitFinishId,
  SoundPresetId,
  StageSceneId,
} from '../types/domain';

const FINISH_STYLES: Record<KitFinishId, {label: string; shell: string; rim: string; head: string}> = {
  'obsidian-gold': {
    label: 'Obsidiana & Ouro',
    shell: '#18181b',
    rim: '#d4af37',
    head: '#f4f4f5',
  },
  'vintage-amber': {
    label: 'Âmbar Vintage',
    shell: '#78350f',
    rim: '#e4e4e7',
    head: '#fef3c7',
  },
  'brushed-chrome': {
    label: 'Cromo Escovado',
    shell: '#3f3f46',
    rim: '#d4d4d8',
    head: '#e4e4e7',
  },
  'crimson-lacquer': {
    label: 'Laca Carmim',
    shell: '#7f1d1d',
    rim: '#d4d4d8',
    head: '#f5f5f4',
  },
};

const SOUND_PRESETS: Array<{id: SoundPresetId; label: string}> = [
  {id: 'rock-studio', label: 'Rock Studio'},
  {id: 'vintage-60s', label: 'Vintage 60s'},
  {id: 'metal-arena', label: 'Metal Arena'},
  {id: 'jazz-bossa', label: 'Jazz & Bossa'},
];

interface PadLayout {
  id: DrumPieceId;
  x: number;
  y: number;
  r: number;
  isCymbal?: boolean;
}

const CORE_PADS: PadLayout[] = [
  {id: 'crash', x: 185, y: 112, r: 66, isCymbal: true},
  {id: 'ride', x: 715, y: 118, r: 72, isCymbal: true},
  {id: 'hihat', x: 140, y: 245, r: 54, isCymbal: true},
  {id: 'tom1', x: 350, y: 180, r: 58},
  {id: 'tom2', x: 540, y: 180, r: 62},
  {id: 'snare', x: 295, y: 318, r: 64},
  {id: 'kick', x: 450, y: 345, r: 78},
  {id: 'floorTom', x: 645, y: 315, r: 72},
];

const EXPANSION_PADS: PadLayout[] = [
  {id: 'splash', x: 310, y: 92, r: 42, isCymbal: true},
  {id: 'crash2', x: 585, y: 92, r: 54, isCymbal: true},
  {id: 'china', x: 810, y: 215, r: 54, isCymbal: true},
  {id: 'doubleKick', x: 450, y: 448, r: 46},
  {id: 'floorTom2', x: 775, y: 365, r: 64},
];

export const FreeDrumSimulator: React.FC = () => {
  const {profile, updateProfile, grantProgress} = useApp();
  const stageRef = useRef<HTMLDivElement | null>(null);

  const [activeHits, setActiveHits] = useState<Partial<Record<DrumPieceId, number>>>({});
  const [metronomeOn, setMetronomeOn] = useState(false);
  const [bpm, setBpm] = useState(110);
  const [beatIndex, setBeatIndex] = useState(0);
  const [showMixer, setShowMixer] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // MIDI state
  const [midiStatus, setMidiStatus] = useState<string>('Desconectado');
  const [midiDevices, setMidiDevices] = useState<MidiDeviceInfo[]>([]);
  const [lastMidiVelocity, setLastMidiVelocity] = useState<number>(0);

  // Recording state
  const [isRecording, setIsRecording] = useState(false);
  const [isPlayingBack, setIsPlayingBack] = useState(false);
  const [recordings, setRecordings] = useState<DrumRecording[]>([]);
  const recStartRef = useRef<number>(0);
  const recEventsRef = useRef<DrumRecordingEvent[]>([]);
  const playbackTimersRef = useRef<number[]>([]);
  const pendingHitsRef = useRef(0);

  const finish = FINISH_STYLES[profile.selectedFinish];
  const level = getLevelForXp(profile.xp).level;
  const unlockedScenes = useMemo(() => getUnlockedScenesForLevel(level), [level]);
  const currentScene = STAGE_SCENES.find((s) => s.id === profile.selectedScene) || STAGE_SCENES[0];

  useEffect(() => {
    void listRecordingsLocal().then(setRecordings);
  }, []);

  // Flush accumulated hit stats periodically to avoid excessive re-renders during fast fills
  useEffect(() => {
    const iv = setInterval(() => {
      if (pendingHitsRef.current > 0) {
        const count = pendingHitsRef.current;
        pendingHitsRef.current = 0;
        grantProgress({hits: count, xp: Math.min(25, Math.ceil(count / 4))});
      }
    }, 2500);
    return () => clearInterval(iv);
  }, [grantProgress]);

  const hitPiece = useCallback(
    (piece: DrumPieceId, velocity = 0.9) => {
      void drumAudio.unlock();
      drumAudio.trigger(piece, velocity);
      const stamp = Date.now();
      setActiveHits((prev) => ({...prev, [piece]: stamp}));
      pendingHitsRef.current += 1;

      if (isRecording) {
        recEventsRef.current.push({
          timeMs: Math.max(0, Math.round(performance.now() - recStartRef.current)),
          piece,
          velocity,
        });
      }
    },
    [isRecording],
  );

  // Keyboard mapping
  useEffect(() => {
    const reverseMap = new Map<string, DrumPieceId>();
    (Object.entries(profile.keyBindings) as Array<[DrumPieceId, string]>).forEach(([piece, key]) => {
      if (key) reverseMap.set(key.toLowerCase(), piece);
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      const k = e.key === ' ' ? ' ' : e.key.toLowerCase();
      const piece = reverseMap.get(k);
      if (piece) {
        if (k === ' ') e.preventDefault();
        hitPiece(piece, 0.92);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [profile.keyBindings, hitPiece]);

  // Web MIDI listener
  useEffect(() => {
    const unsubHit = webMidi.onHit((piece, velocity) => {
      setLastMidiVelocity(Math.round(velocity * 100));
      hitPiece(piece, velocity);
    });
    const unsubDev = webMidi.onDevicesChange((devs) => {
      setMidiDevices(devs);
      setMidiStatus(devs.length ? `${devs.length} dispositivo(s) MIDI` : 'Nenhum dispositivo MIDI');
    });
    return () => {
      unsubHit();
      unsubDev();
    };
  }, [hitPiece]);

  // Metronome loop
  useEffect(() => {
    if (!metronomeOn) return;
    let step = 0;
    const intervalMs = (60 / bpm) * 1000;
    const tick = () => {
      const accent = step % 4 === 0;
      drumAudio.playMetronomeClick(accent);
      setBeatIndex((step % 4) + 1);
      step += 1;
    };
    tick();
    const timer = window.setInterval(tick, intervalMs);
    return () => clearInterval(timer);
  }, [metronomeOn, bpm]);

  const connectMidi = async () => {
    const res = await webMidi.connect();
    setMidiDevices(res.devices);
    if (!res.supported) {
      setMidiStatus(res.error || 'Web MIDI não suportado');
    } else if (res.error) {
      setMidiStatus(res.error);
    } else {
      setMidiStatus(res.devices.length ? `Conectado: ${res.devices[0].name}` : 'Aguardando bateria eletrônica USB/MIDI');
    }
  };

  const toggleRecording = async () => {
    if (!isRecording) {
      await drumAudio.unlock();
      recEventsRef.current = [];
      recStartRef.current = performance.now();
      setIsRecording(true);
    } else {
      setIsRecording(false);
      const events = [...recEventsRef.current];
      if (events.length === 0) return;
      const durationMs = events[events.length - 1].timeMs + 400;
      const newRec: DrumRecording = {
        id: `rec-${Date.now()}`,
        title: `Gravação ${new Date().toLocaleTimeString('pt-BR', {hour: '2-digit', minute: '2-digit'})}`,
        createdAt: new Date().toISOString(),
        preset: profile.selectedPreset,
        bpm,
        durationMs,
        events,
      };
      await saveRecordingLocal(newRec);
      setRecordings(await listRecordingsLocal());
    }
  };

  const playRecording = async (rec: DrumRecording) => {
    playbackTimersRef.current.forEach((t) => clearTimeout(t));
    playbackTimersRef.current = [];
    await drumAudio.unlock();
    drumAudio.setPreset(rec.preset);
    setIsPlayingBack(true);

    rec.events.forEach((ev) => {
      const id = window.setTimeout(() => {
        drumAudio.trigger(ev.piece, ev.velocity);
        setActiveHits((prev) => ({...prev, [ev.piece]: Date.now()}));
      }, ev.timeMs);
      playbackTimersRef.current.push(id);
    });

    const endId = window.setTimeout(() => {
      drumAudio.setPreset(profile.selectedPreset);
      setIsPlayingBack(false);
    }, rec.durationMs + 150);
    playbackTimersRef.current.push(endId);
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && stageRef.current?.requestFullscreen) {
        await stageRef.current.requestFullscreen();
        setIsFullscreen(true);
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // Fullscreen unavailable in current browser frame
    }
  };

  const pads = profile.expandedKitEnabled ? [...CORE_PADS, ...EXPANSION_PADS] : CORE_PADS;

  return (
    <div ref={stageRef} className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
      {/* Control Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-900/90 p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          {/* Sound Preset */}
          <select
            aria-label="Configuração sonora"
            value={profile.selectedPreset}
            onChange={(e) => updateProfile((p) => ({...p, selectedPreset: e.target.value as SoundPresetId}))}
            className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs font-medium text-white"
          >
            {SOUND_PRESETS.map((pr) => (
              <option key={pr.id} value={pr.id}>
                Timbre: {pr.label}
              </option>
            ))}
          </select>

          {/* Finish selector */}
          <select
            aria-label="Acabamento da bateria"
            value={profile.selectedFinish}
            onChange={(e) => updateProfile((p) => ({...p, selectedFinish: e.target.value as KitFinishId}))}
            className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs font-medium text-white"
          >
            {(Object.entries(FINISH_STYLES) as Array<[KitFinishId, {label: string}]>).map(([id, f]) => (
              <option key={id} value={id}>
                Acabamento: {f.label}
              </option>
            ))}
          </select>

          {/* Scene selector */}
          <select
            aria-label="Cenário do palco"
            value={profile.selectedScene}
            onChange={(e) => updateProfile((p) => ({...p, selectedScene: e.target.value as StageSceneId}))}
            className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs font-medium text-white"
          >
            {STAGE_SCENES.map((sc) => {
              const locked = !unlockedScenes.includes(sc.id);
              return (
                <option key={sc.id} value={sc.id} disabled={locked}>
                  Cenário: {sc.name} {locked ? `(Nível ${sc.requiredLevel})` : ''}
                </option>
              );
            })}
          </select>

          <button
            type="button"
            onClick={() => updateProfile((p) => ({...p, expandedKitEnabled: !p.expandedKitEnabled}))}
            className={`rounded-lg border px-3 py-2 text-xs font-medium transition ${
              profile.expandedKitEnabled
                ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
                : 'border-zinc-700 bg-zinc-950 text-zinc-300'
            }`}
          >
            {profile.expandedKitEnabled ? 'Kit Expandido (13 peças)' : 'Expandir Kit (+5 peças)'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Metronome */}
          <div className="flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5">
            <button
              type="button"
              onClick={() => {
                void drumAudio.unlock();
                setMetronomeOn((v) => !v);
              }}
              className={`rounded px-2 py-1 text-xs font-semibold ${
                metronomeOn ? 'bg-amber-500 text-zinc-950' : 'bg-zinc-800 text-zinc-200'
              }`}
            >
              {metronomeOn ? `Metrônomo (${beatIndex})` : 'Metrônomo'}
            </button>
            <input
              type="range"
              min={50}
              max={210}
              value={bpm}
              aria-label="BPM do metrônomo"
              onChange={(e) => setBpm(Number(e.target.value))}
              className="w-20 accent-amber-500"
            />
            <span className="font-mono-tabular w-14 text-right text-xs text-zinc-300">{bpm} BPM</span>
          </div>

          {/* Record */}
          <button
            type="button"
            onClick={() => void toggleRecording()}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
              isRecording ? 'bg-red-600 text-white' : 'border border-zinc-700 bg-zinc-950 text-zinc-200 hover:border-amber-500/50'
            }`}
          >
            {isRecording ? <Square className="h-3.5 w-3.5" /> : <Circle className="h-3.5 w-3.5 text-red-500" />}
            {isRecording ? 'Parar Gravação' : 'Gravar'}
          </button>

          {/* MIDI */}
          <button
            type="button"
            onClick={() => void connectMidi()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs font-medium text-zinc-200 hover:border-amber-500/50"
          >
            <Cable className="h-3.5 w-3.5 text-amber-400" />
            MIDI
          </button>

          <button
            type="button"
            onClick={() => setShowMixer((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium ${
              showMixer ? 'border-amber-500 bg-amber-500/15 text-amber-300' : 'border-zinc-700 bg-zinc-950 text-zinc-200'
            }`}
          >
            <Sliders className="h-3.5 w-3.5" />
            Mixer
          </button>

          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            aria-label="Alternar tela cheia"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-700 bg-zinc-950 text-zinc-200"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Landscape recommendation on narrow portrait phones */}
      <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 px-3 py-2 text-xs text-zinc-400 sm:hidden">
        Dica: para maior conforto multitoque nos pratos e tambores, utilize o aparelho na posição horizontal.
      </div>

      {/* Interactive Acoustic Drum Kit Canvas */}
      <div className="relative overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 shadow-2xl">
        {currentScene.backdropImage && (
          <img
            src={currentScene.backdropImage}
            alt={currentScene.name}
            referrerPolicy="no-referrer"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35"
          />
        )}
        <div className={`pointer-events-none absolute inset-0 bg-gradient-to-b ${currentScene.ambientClass} opacity-80`} />

        <div className="relative z-10 p-2 sm:p-4">
          <svg
            viewBox="0 0 900 500"
            className="mx-auto block h-auto w-full max-w-5xl select-none"
            style={{touchAction: 'none'}}
            role="application"
            aria-label="Bateria acústica interativa JM Drums"
          >
            <defs>
              <radialGradient id="cymbalGrad" cx="45%" cy="40%" r="60%">
                <stop offset="0%" stopColor="#fde68a" />
                <stop offset="55%" stopColor="#ca8a04" />
                <stop offset="100%" stopColor="#713f12" />
              </radialGradient>
              <radialGradient id="drumHeadGrad" cx="50%" cy="45%" r="55%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="78%" stopColor={finish.head} />
                <stop offset="100%" stopColor="#d4d4d8" />
              </radialGradient>
              <radialGradient id="kickGrad" cx="50%" cy="45%" r="60%">
                <stop offset="0%" stopColor="#27272a" />
                <stop offset="100%" stopColor="#09090b" />
              </radialGradient>
            </defs>

            {/* Chrome hardware stands connecting kit */}
            <g stroke="#71717a" strokeWidth="5" strokeLinecap="round" opacity="0.75">
              <line x1="185" y1="112" x2="185" y2="395" />
              <line x1="715" y1="118" x2="715" y2="410" />
              <line x1="140" y1="245" x2="140" y2="430" />
              <line x1="350" y1="180" x2="450" y2="270" />
              <line x1="540" y1="180" x2="450" y2="270" />
            </g>

            {pads.map((pad) => {
              const def = DRUM_PIECES.find((d) => d.id === pad.id)!;
              const hitTs = activeHits[pad.id] || 0;
              const isJustHit = Date.now() - hitTs < 220;
              const keyLabel = (profile.keyBindings[pad.id] || def.defaultKey) === ' '
                ? 'ESP'
                : (profile.keyBindings[pad.id] || def.defaultKey).toUpperCase();

              return (
                <g
                  key={pad.id}
                  transform={`translate(${pad.x}, ${pad.y})`}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    hitPiece(pad.id, 0.94);
                  }}
                  className="cursor-pointer"
                  role="button"
                  tabIndex={0}
                  aria-label={`${def.label} (Tecla ${keyLabel})`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') hitPiece(pad.id, 0.92);
                  }}
                >
                  {/* Outer shell / shadow */}
                  <circle
                    r={pad.r + 7}
                    fill={pad.isCymbal ? 'rgba(0,0,0,0.45)' : finish.shell}
                    stroke={pad.isCymbal ? 'rgba(245, 158, 11, 0.35)' : finish.rim}
                    strokeWidth={pad.isCymbal ? 1.5 : 4}
                  />

                  {/* Main drumhead or cymbal disc */}
                  <g key={hitTs} className={isJustHit ? (pad.isCymbal ? 'animate-cymbal-tilt' : 'animate-drum-hit') : ''}>
                    <circle
                      r={pad.r}
                      fill={
                        pad.isCymbal
                          ? 'url(#cymbalGrad)'
                          : pad.id === 'kick' || pad.id === 'doubleKick'
                            ? 'url(#kickGrad)'
                            : 'url(#drumHeadGrad)'
                      }
                      stroke={pad.isCymbal ? '#fbbf24' : finish.rim}
                      strokeWidth={pad.isCymbal ? 2 : 3}
                    />
                    {pad.isCymbal ? (
                      <>
                        <circle r={pad.r * 0.65} fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
                        <circle r={pad.r * 0.22} fill="#92400e" stroke="#fde68a" strokeWidth="1.5" />
                        <circle r={5} fill="#18181b" />
                      </>
                    ) : (
                      <>
                        {/* Chrome lug ticks around shell */}
                        {[0, 60, 120, 180, 240, 300].map((deg) => (
                          <circle
                            key={deg}
                            cx={Math.cos((deg * Math.PI) / 180) * (pad.r + 3)}
                            cy={Math.sin((deg * Math.PI) / 180) * (pad.r + 3)}
                            r={3}
                            fill="#e4e4e7"
                          />
                        ))}
                      </>
                    )}
                  </g>

                  {/* Animated head vibration ripple & stick impact flash */}
                  {isJustHit && (
                    <circle
                      key={`rip-${hitTs}`}
                      r={pad.r * 0.85}
                      fill="none"
                      stroke="#f59e0b"
                      strokeWidth="3"
                      className="animate-head-ripple pointer-events-none"
                    />
                  )}

                  {/* Drum stick visual cue on hit */}
                  {isJustHit && (
                    <line
                      x1={pad.r * 0.85}
                      y1={pad.r * 0.7}
                      x2={6}
                      y2={4}
                      stroke="#fde68a"
                      strokeWidth="5"
                      strokeLinecap="round"
                      className="pointer-events-none"
                    />
                  )}

                  {/* Piece Label & Keybind */}
                  <text
                    y={pad.isCymbal ? pad.r * 0.56 : 3}
                    textAnchor="middle"
                    className={`pointer-events-none text-[12px] font-bold ${
                      pad.id === 'kick' || pad.id === 'doubleKick' || pad.isCymbal ? 'fill-white' : 'fill-zinc-900'
                    }`}
                  >
                    {def.shortLabel}
                  </text>
                  <text
                    y={pad.isCymbal ? pad.r * 0.8 : 19}
                    textAnchor="middle"
                    className={`pointer-events-none font-mono text-[10px] font-semibold ${
                      pad.id === 'kick' || pad.id === 'doubleKick' || pad.isCymbal ? 'fill-amber-300' : 'fill-zinc-600'
                    }`}
                  >
                    [{keyLabel}]
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Bottom quick status bar inside kit */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/80 bg-zinc-950/90 px-4 py-2 text-xs text-zinc-400">
          <span>
            MIDI: <strong className="text-zinc-200">{midiStatus}</strong>
            {lastMidiVelocity > 0 && ` (Velocidade: ${lastMidiVelocity}%)`}
          </span>
          {midiDevices.length > 0 && (
            <select
              aria-label="Selecionar dispositivo MIDI"
              onChange={(e) => webMidi.setActiveInput(e.target.value || null)}
              className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs text-zinc-200"
            >
              <option value="">Todos os dispositivos MIDI</option>
              {midiDevices.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          )}
          <span>Toque múltiplo simultâneo e teclado ativos</span>
        </div>
      </div>

      {/* Individual Piece Mixer */}
      {showMixer && (
        <section className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
              <Volume2 className="h-4 w-4 text-amber-400" />
              Mixer de Volumes Individuais e Master
            </h3>
            <div className="flex items-center gap-3">
              <span className="text-xs text-zinc-400">Volume Geral</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={profile.masterVolume}
                onChange={(e) => updateProfile((p) => ({...p, masterVolume: Number(e.target.value)}))}
                className="w-32 accent-amber-500"
              />
              <span className="font-mono-tabular text-xs text-zinc-200">
                {Math.round(profile.masterVolume * 100)}%
              </span>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
            {DRUM_PIECES.filter((p) => profile.expandedKitEnabled || !p.isExpansion).map((piece) => {
              const vol = profile.pieceVolumes[piece.id] ?? 0.9;
              return (
                <div key={piece.id} className="rounded-lg border border-zinc-800 bg-zinc-950 p-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-zinc-200">{piece.label}</span>
                    <span className="font-mono-tabular text-zinc-400">{Math.round(vol * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1.2}
                    step={0.05}
                    value={vol}
                    onChange={(e) =>
                      updateProfile((p) => ({
                        ...p,
                        pieceVolumes: {...p.pieceVolumes, [piece.id]: Number(e.target.value)},
                      }))
                    }
                    className="mt-2 w-full accent-amber-500"
                  />
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Recorded Performances */}
      <section className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">
        <h3 className="text-sm font-semibold text-white">Performances Gravadas Localmente</h3>
        {recordings.length === 0 ? (
          <p className="mt-2 text-xs text-zinc-400">
            Nenhuma performance gravada ainda. Clique em <strong>Gravar</strong> acima para registrar e reproduzir sua
            sessão.
          </p>
        ) : (
          <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {recordings.map((rec) => (
              <div
                key={rec.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-white">{rec.title}</div>
                  <div className="font-mono-tabular text-[11px] text-zinc-400">
                    {rec.events.length} golpes · {(rec.durationMs / 1000).toFixed(1)}s · {rec.preset}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isPlayingBack}
                    onClick={() => void playRecording(rec)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-amber-500 text-zinc-950 disabled:opacity-50"
                    aria-label="Reproduzir gravação"
                  >
                    <Play className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteRecordingLocal(rec.id);
                      setRecordings(await listRecordingsLocal());
                    }}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-zinc-800 text-zinc-400 hover:text-red-400"
                    aria-label="Excluir gravação"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
