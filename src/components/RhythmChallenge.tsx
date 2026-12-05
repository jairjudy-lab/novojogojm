import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Pause, Play, RotateCcw, Trophy} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {generateOriginalChart} from '../engine/charts';
import {drumAudio} from '../engine/drumAudio';
import {evaluateTimingDelta, getComboMultiplier, JUDGEMENT_BASE_POINTS, type ScoreEvaluationResult} from '../engine/scoring';
import {webMidi} from '../engine/webMidi';
import type {
  DifficultyLevel,
  DrumPieceId,
  HitJudgement,
  MusicStyle,
  RhythmChart,
  RhythmMode,
  RhythmNote,
} from '../types/domain';

type GamePhase = 'SETUP' | 'COUNTDOWN' | 'PLAYING' | 'PAUSED' | 'FINISHED';

interface LaneDef {
  id: string;
  label: string;
  pieces: DrumPieceId[];
  colorClass: string;
  triggerPiece: DrumPieceId;
}

const LANES: LaneDef[] = [
  {id: 'hihat', label: 'Chimbal', pieces: ['hihat'], colorClass: 'bg-amber-300', triggerPiece: 'hihat'},
  {id: 'snare', label: 'Caixa', pieces: ['snare'], colorClass: 'bg-red-500', triggerPiece: 'snare'},
  {id: 'kick', label: 'Bumbo', pieces: ['kick', 'doubleKick'], colorClass: 'bg-amber-500', triggerPiece: 'kick'},
  {id: 'tom1', label: 'Tom 1', pieces: ['tom1'], colorClass: 'bg-sky-400', triggerPiece: 'tom1'},
  {id: 'toms', label: 'Tom2/Surdo', pieces: ['tom2', 'floorTom', 'floorTom2'], colorClass: 'bg-emerald-400', triggerPiece: 'floorTom'},
  {id: 'cymbals', label: 'Pratos', pieces: ['crash', 'crash2', 'ride', 'splash', 'china'], colorClass: 'bg-yellow-400', triggerPiece: 'crash'},
];

const STYLES: MusicStyle[] = ['Rock', 'Metal', 'Blues', 'Jazz', 'Funk', 'Samba', 'Pop'];
const DIFFICULTIES: DifficultyLevel[] = ['Iniciante', 'Intermediário', 'Avançado', 'Profissional', 'Lenda'];
const MODES: RhythmMode[] = ['Clássico', 'Treinamento', 'Desafio de Viradas', 'Resistência', 'Batalha Rítmica'];

export const RhythmChallenge: React.FC = () => {
  const {profile, grantProgress, championships, serverHealth, refreshServerData} = useApp();

  const [style, setStyle] = useState<MusicStyle>('Rock');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('Iniciante');
  const [mode, setMode] = useState<RhythmMode>('Clássico');
  const [selectedChampionshipId, setSelectedChampionshipId] = useState<string>('');
  const [phase, setPhase] = useState<GamePhase>('SETUP');
  const [countdown, setCountdown] = useState(3);

  const [chart, setChart] = useState<RhythmChart>(() => generateOriginalChart('Rock', 'Iniciante', 'Clássico'));
  const [elapsedSec, setElapsedSec] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [botScore, setBotScore] = useState(0);
  const [lastJudgement, setLastJudgement] = useState<HitJudgement | null>(null);
  const [laneFlash, setLaneFlash] = useState<Record<string, number>>({});
  const [finalResult, setFinalResult] = useState<ScoreEvaluationResult | null>(null);
  const [serverVerifyNotice, setServerVerifyNotice] = useState<string | null>(null);

  const audioStartTimeRef = useRef<number>(0);
  const pausedOffsetRef = useRef<number>(0);
  const pauseStartedAtRef = useRef<number>(0);
  const rafRef = useRef<number>(0);
  const hitNotesRef = useRef<Set<string>>(new Set());
  const missedNotesRef = useRef<Set<string>>(new Set());
  const recordedEventsRef = useRef<Array<{noteId: string; deltaMs: number}>>([]);
  const sessionIdRef = useRef<string | null>(null);
  const lastBackingStepRef = useRef<number>(-1);
  const countsRef = useRef<Record<HitJudgement, number>>({
    Perfeito: 0,
    Excelente: 0,
    Bom: 0,
    Adiantado: 0,
    Atrasado: 0,
    Erro: 0,
  });

  const activeChampionships = useMemo(
    () => championships.filter((c) => c.status === 'Ativo'),
    [championships],
  );

  const mapPieceToLaneIndex = (piece: DrumPieceId): number => {
    const idx = LANES.findIndex((l) => l.pieces.includes(piece));
    return idx >= 0 ? idx : 1;
  };

  const finishGame = useCallback(async () => {
    cancelAnimationFrame(rafRef.current);
    setPhase('FINISHED');

    // Mark remaining unhit notes as Erro
    const remaining = chart.notes.filter(
      (n) => !hitNotesRef.current.has(n.id) && !missedNotesRef.current.has(n.id),
    );
    countsRef.current.Erro += remaining.length;

    const totalNotes = Math.max(1, chart.notes.length);
    const c = countsRef.current;
    const weighted =
      c.Perfeito + c.Excelente * 0.85 + c.Bom * 0.65 + (c.Adiantado + c.Atrasado) * 0.35;
    const localAccuracy = Number(((weighted / totalNotes) * 100).toFixed(1));

    let displayResult: ScoreEvaluationResult = {
      score,
      accuracy: localAccuracy,
      maxCombo,
      counts: {...c},
    };

    if (sessionIdRef.current) {
      try {
        const res = await fetch('/api/game/submit', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            sessionId: sessionIdRef.current,
            nickname: profile.nickname,
            events: recordedEventsRef.current,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data.result) displayResult = data.result;
          setServerVerifyNotice(
            data.persistedOnline
              ? 'Resultado validado pelo servidor e publicado no Ranking Oficial.'
              : 'Resultado validado pelo servidor (ranking online aguardando conexão com banco de dados).',
          );
          if (data.persistedOnline) void refreshServerData();
        } else {
          setServerVerifyNotice('Resultado salvo apenas localmente.');
        }
      } catch {
        setServerVerifyNotice('Sem conexão com o servidor — recorde registrado apenas localmente.');
      }
    } else {
      setServerVerifyNotice('Modo offline — resultado registrado como recorde pessoal local.');
    }

    setFinalResult(displayResult);
    grantProgress({
      xp: Math.max(40, Math.round(displayResult.score / 85)),
      points: Math.max(15, Math.round(displayResult.score / 220)),
      hits: chart.notes.length - c.Erro,
      bestCombo: displayResult.maxCombo,
      style: chart.style,
      rhythmPlayed: true,
      championshipEntered: Boolean(selectedChampionshipId),
      record: {
        mode: 'rhythm',
        title: `${chart.style} · ${mode}`,
        score: displayResult.score,
        accuracy: displayResult.accuracy,
        maxCombo: displayResult.maxCombo,
        difficulty: chart.difficulty,
      },
    });
  }, [chart, grantProgress, maxCombo, mode, profile.nickname, refreshServerData, score, selectedChampionshipId]);

  const startSession = async () => {
    await drumAudio.unlock();
    const chosenChamp = activeChampionships.find((c) => c.id === selectedChampionshipId);
    const useStyle = chosenChamp ? chosenChamp.style : style;
    const useDiff = chosenChamp ? chosenChamp.difficulty : difficulty;
    const nextChart = generateOriginalChart(useStyle, useDiff, mode);

    setChart(nextChart);
    setScore(0);
    setCombo(0);
    setMaxCombo(0);
    setBotScore(0);
    setLastJudgement(null);
    setFinalResult(null);
    setServerVerifyNotice(null);
    hitNotesRef.current = new Set();
    missedNotesRef.current = new Set();
    recordedEventsRef.current = [];
    lastBackingStepRef.current = -1;
    countsRef.current = {
      Perfeito: 0,
      Excelente: 0,
      Bom: 0,
      Adiantado: 0,
      Atrasado: 0,
      Erro: 0,
    };

    sessionIdRef.current = null;
    try {
      const res = await fetch('/api/game/session', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          playerId: profile.id,
          style: useStyle,
          difficulty: useDiff,
          mode,
          championshipId: selectedChampionshipId || undefined,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        sessionIdRef.current = data.sessionId || null;
      }
    } catch {
      // Offline / local fallback
    }

    setCountdown(3);
    setPhase('COUNTDOWN');
  };

  // Countdown phase synchronized with metronome click
  useEffect(() => {
    if (phase !== 'COUNTDOWN') return;
    drumAudio.playMetronomeClick(countdown === 3);
    if (countdown <= 0) {
      audioStartTimeRef.current = drumAudio.getCurrentTime();
      pausedOffsetRef.current = 0;
      setElapsedSec(0);
      setPhase('PLAYING');
      return;
    }
    const timer = window.setTimeout(() => setCountdown((c) => c - 1), 650);
    return () => clearTimeout(timer);
  }, [phase, countdown]);

  // Audio-clock driven animation loop
  useEffect(() => {
    if (phase !== 'PLAYING') return;

    const stepSec = 60 / chart.bpm / 2; // eighth-note backing pulse

    const loop = () => {
      const now = drumAudio.getCurrentTime() - audioStartTimeRef.current - pausedOffsetRef.current;
      setElapsedSec(now);

      // Backing bassline & metronome pulse synced to AudioContext clock
      if (now >= 0) {
        const backingStep = Math.floor(now / stepSec);
        if (backingStep > lastBackingStepRef.current) {
          lastBackingStepRef.current = backingStep;
          const scheduleAt = audioStartTimeRef.current + pausedOffsetRef.current + backingStep * stepSec + 0.015;
          drumAudio.playBackingBassNote(chart.style, backingStep, scheduleAt);
          if (backingStep % 2 === 0) {
            drumAudio.playMetronomeClick(backingStep % 8 === 0, scheduleAt);
          }
        }
      }

      // Check missed notes past late window
      for (const note of chart.notes) {
        if (
          !hitNotesRef.current.has(note.id) &&
          !missedNotesRef.current.has(note.id) &&
          now - note.timeSec > 0.23
        ) {
          missedNotesRef.current.add(note.id);
          countsRef.current.Erro += 1;
          setCombo(0);
          setLastJudgement('Erro');
        }
        // Simulated virtual opponent progress in Batalha Rítmica
        if (mode === 'Batalha Rítmica' && note.timeSec <= now) {
          const botAcc = difficulty === 'Lenda' ? 0.94 : difficulty === 'Profissional' ? 0.88 : 0.78;
          const pseudo = ((note.id.charCodeAt(2) + note.id.length) % 100) / 100;
          if (pseudo < botAcc) {
            const estimated = Math.round(chart.notes.filter((n) => n.timeSec <= now).length * 240 * botAcc);
            setBotScore(estimated);
          }
        }
      }

      if (now >= chart.durationSec) {
        void finishGame();
        return;
      }

      rafRef.current = requestAnimationFrame(loop);
    };

    rafRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafRef.current);
  }, [phase, chart, difficulty, mode, finishGame]);

  const handleDrumTrigger = useCallback(
    (piece: DrumPieceId, velocity = 0.92) => {
      if (phase !== 'PLAYING') return;
      void drumAudio.unlock();
      drumAudio.trigger(piece, velocity);

      const laneIdx = mapPieceToLaneIndex(piece);
      const laneId = LANES[laneIdx].id;
      setLaneFlash((prev) => ({...prev, [laneId]: Date.now()}));

      const latencySec = profile.latencyOffsetMs / 1000;
      const nowAudio = drumAudio.getCurrentTime() - audioStartTimeRef.current - pausedOffsetRef.current - latencySec;

      // Find closest unhit note matching this lane
      let bestNote: RhythmNote | null = null;
      let bestAbsDelta = Infinity;
      let signedDeltaMs = 0;

      for (const n of chart.notes) {
        if (hitNotesRef.current.has(n.id) || missedNotesRef.current.has(n.id)) continue;
        if (mapPieceToLaneIndex(n.piece) !== laneIdx) continue;
        const dMs = (nowAudio - n.timeSec) * 1000;
        const abs = Math.abs(dMs);
        if (abs < bestAbsDelta && abs <= 230) {
          bestAbsDelta = abs;
          bestNote = n;
          signedDeltaMs = dMs;
        }
      }

      if (!bestNote) return;

      hitNotesRef.current.add(bestNote.id);
      recordedEventsRef.current.push({noteId: bestNote.id, deltaMs: Math.round(signedDeltaMs)});

      const judgement = evaluateTimingDelta(signedDeltaMs, chart.difficulty);
      countsRef.current[judgement] += 1;
      setLastJudgement(judgement);

      if (judgement === 'Erro') {
        setCombo(0);
      } else {
        setCombo((prev) => {
          const next = prev + 1;
          setMaxCombo((m) => Math.max(m, next));
          const mult = getComboMultiplier(next);
          const fillBonus = bestNote.isFill && (judgement === 'Perfeito' || judgement === 'Excelente') ? 150 : 0;
          setScore((s) => s + Math.round(JUDGEMENT_BASE_POINTS[judgement] * mult) + fillBonus);
          return next;
        });
      }
    },
    [phase, profile.latencyOffsetMs, chart],
  );

  // Keyboard bindings during active play
  useEffect(() => {
    if (phase !== 'PLAYING') return;
    const reverseMap = new Map<string, DrumPieceId>();
    (Object.entries(profile.keyBindings) as Array<[DrumPieceId, string]>).forEach(([piece, key]) => {
      if (key) reverseMap.set(key.toLowerCase(), piece);
    });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const k = e.key === ' ' ? ' ' : e.key.toLowerCase();
      const piece = reverseMap.get(k);
      if (piece) {
        if (k === ' ') e.preventDefault();
        handleDrumTrigger(piece, 0.94);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, profile.keyBindings, handleDrumTrigger]);

  // MIDI bindings during active play
  useEffect(() => {
    return webMidi.onHit((piece, vel) => {
      handleDrumTrigger(piece, vel);
    });
  }, [handleDrumTrigger]);

  const togglePause = () => {
    if (phase === 'PLAYING') {
      pauseStartedAtRef.current = drumAudio.getCurrentTime();
      cancelAnimationFrame(rafRef.current);
      setPhase('PAUSED');
    } else if (phase === 'PAUSED') {
      pausedOffsetRef.current += drumAudio.getCurrentTime() - pauseStartedAtRef.current;
      setPhase('PLAYING');
    }
  };

  const lookaheadSec = 2.0;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-white uppercase">Desafio Rítmico</h1>
          <p className="text-sm text-zinc-400">
            Partituras originais com sincronização direta ao relógio do motor de áudio.
          </p>
        </div>
        {(phase === 'PLAYING' || phase === 'PAUSED') && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={togglePause}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-white"
            >
              {phase === 'PAUSED' ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              {phase === 'PAUSED' ? 'Retomar' : 'Pausar'}
            </button>
            <button
              type="button"
              onClick={() => void startSession()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-zinc-200"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reiniciar
            </button>
          </div>
        )}
      </div>

      {phase === 'SETUP' && (
        <div className="grid gap-6 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-8">
            <div>
              <label className="mb-2 block text-xs font-semibold text-zinc-300">Estilo Musical</label>
              <div className="flex flex-wrap gap-2">
                {STYLES.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStyle(st)}
                    className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                      style === st ? 'bg-amber-500 text-zinc-950' : 'bg-zinc-950 text-zinc-300 hover:bg-zinc-800'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-2 block text-xs font-semibold text-zinc-300">Nível de Dificuldade</label>
              <div className="flex flex-wrap gap-2">
                {DIFFICULTIES.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDifficulty(d)}
                    className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                      difficulty === d ? 'bg-amber-500 text-zinc-950' : 'bg-zinc-950 text-zinc-300 hover:bg-zinc-800'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-2 block text-xs font-semibold text-zinc-300">Modo de Jogo</label>
              <div className="flex flex-wrap gap-2">
                {MODES.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMode(m)}
                    className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                      mode === m ? 'bg-amber-500 text-zinc-950' : 'bg-zinc-950 text-zinc-300 hover:bg-zinc-800'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
              {mode === 'Batalha Rítmica' && (
                <p className="mt-2 text-xs text-amber-300/90">
                  Neste modo você enfrenta um <strong>Adversário Virtual Simulado</strong> com precisão calibrada pela
                  dificuldade escolhida.
                </p>
              )}
            </div>

            {serverHealth?.dbConfigured && activeChampionships.length > 0 && (
              <div>
                <label className="mb-2 block text-xs font-semibold text-zinc-300">
                  Participar de Campeonato Oficial (opcional)
                </label>
                <select
                  value={selectedChampionshipId}
                  onChange={(e) => setSelectedChampionshipId(e.target.value)}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm text-white"
                >
                  <option value="">Partida avulsa (Ranking Geral)</option>
                  {activeChampionships.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.style} · {c.difficulty})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-zinc-800 bg-zinc-950 p-5 lg:col-span-4">
            <div className="space-y-3">
              <div className="text-xs font-semibold text-amber-400 uppercase">Resumo da Partida</div>
              <div className="text-lg font-semibold text-white">
                {style} · {difficulty}
              </div>
              <p className="text-xs leading-relaxed text-zinc-400">
                Modo: <strong className="text-zinc-200">{mode}</strong>. Use teclado, toque direto nas pistas inferiores
                ou bateria eletrônica via MIDI.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void startSession()}
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-amber-500 px-5 py-3 text-sm font-semibold text-zinc-950 transition hover:bg-amber-400"
            >
              <Play className="h-4 w-4" />
              Iniciar Desafio
            </button>
          </div>
        </div>
      )}

      {(phase === 'COUNTDOWN' || phase === 'PLAYING' || phase === 'PAUSED') && (
        <div className="space-y-4">
          {/* Top Score HUD */}
          <div className="grid grid-cols-2 gap-3 rounded-xl border border-zinc-800 bg-zinc-900/90 p-4 sm:grid-cols-4">
            <div>
              <div className="text-xs text-zinc-400">Pontuação</div>
              <div className="font-mono-tabular text-2xl font-bold text-white">{score.toLocaleString('pt-BR')}</div>
            </div>
            <div>
              <div className="text-xs text-zinc-400">Combo / Multiplicador</div>
              <div className="font-mono-tabular text-2xl font-bold text-amber-400">
                {combo} <span className="text-sm text-zinc-300">({getComboMultiplier(combo)}x)</span>
              </div>
            </div>
            <div>
              <div className="text-xs text-zinc-400">Último Golpe</div>
              <div className="text-lg font-semibold text-white">{lastJudgement || 'Aguardando'}</div>
            </div>
            <div>
              {mode === 'Batalha Rítmica' ? (
                <>
                  <div className="text-xs text-zinc-400">Adversário Virtual Simulado</div>
                  <div className="font-mono-tabular text-2xl font-bold text-zinc-300">
                    {botScore.toLocaleString('pt-BR')}
                  </div>
                </>
              ) : (
                <>
                  <div className="text-xs text-zinc-400">Andamento</div>
                  <div className="font-mono-tabular text-lg font-semibold text-zinc-200">
                    {chart.bpm} BPM · {Math.max(0, Math.round((elapsedSec / chart.durationSec) * 100))}%
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Note Highway */}
          <div className="relative h-[420px] overflow-hidden rounded-2xl border border-zinc-800 bg-[#0b0b0f]">
            {phase === 'COUNTDOWN' && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/75">
                <div className="font-display text-7xl font-bold text-amber-400">
                  {countdown > 0 ? countdown : 'TOQUE!'}
                </div>
                <p className="mt-2 text-xs text-zinc-300">Sincronizando relógio de áudio...</p>
              </div>
            )}

            {phase === 'PAUSED' && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/80">
                <div className="font-display text-4xl font-bold text-white uppercase">Jogo Pausado</div>
                <button
                  type="button"
                  onClick={togglePause}
                  className="mt-4 rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-semibold text-zinc-950"
                >
                  Retomar Partida
                </button>
              </div>
            )}

            {/* 6 Vertical Lanes */}
            <div className="grid h-full grid-cols-6 divide-x divide-zinc-800/80">
              {LANES.map((lane, laneIndex) => {
                const visibleNotes = chart.notes.filter(
                  (n) =>
                    mapPieceToLaneIndex(n.piece) === laneIndex &&
                    !hitNotesRef.current.has(n.id) &&
                    n.timeSec - elapsedSec <= lookaheadSec &&
                    n.timeSec - elapsedSec >= -0.22,
                );
                const flashed = Date.now() - (laneFlash[lane.id] || 0) < 150;
                const keyChar = profile.keyBindings[lane.triggerPiece] === ' '
                  ? 'ESP'
                  : (profile.keyBindings[lane.triggerPiece] || '').toUpperCase();

                return (
                  <div key={lane.id} className="relative h-full">
                    {/* Notes moving toward 82% hit line */}
                    {visibleNotes.map((n) => {
                      const progress = 1 - (n.timeSec - elapsedSec) / lookaheadSec;
                      const topPct = Math.max(-6, Math.min(92, progress * 82));
                      return (
                        <div
                          key={n.id}
                          style={{transform: `translateY(${topPct * 4.2}px)`}}
                          className={`absolute inset-x-2 top-0 h-4 rounded-md shadow-md ${
                            n.isFill ? 'ring-2 ring-white' : ''
                          } ${lane.colorClass}`}
                        />
                      );
                    })}

                    {/* Hit Target Button at bottom */}
                    <button
                      type="button"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        handleDrumTrigger(lane.triggerPiece, 0.94);
                      }}
                      style={{touchAction: 'none'}}
                      className={`absolute inset-x-1 bottom-2 flex h-16 flex-col items-center justify-center rounded-lg border text-center transition ${
                        flashed
                          ? 'border-amber-400 bg-amber-500/30 text-white'
                          : 'border-zinc-700 bg-zinc-900/95 text-zinc-200 hover:border-zinc-500'
                      }`}
                    >
                      <span className="text-[11px] font-semibold">{lane.label}</span>
                      <span className="font-mono-tabular text-[10px] text-amber-400">[{keyChar}]</span>
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Hit Execution Line */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-[74px] h-0.5 bg-amber-400/80"
            />
          </div>
        </div>
      )}

      {phase === 'FINISHED' && finalResult && (
        <div className="space-y-6 rounded-2xl border border-zinc-800 bg-zinc-900/80 p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 pb-4">
            <div className="flex items-center gap-3">
              <Trophy className="h-8 w-8 text-amber-400" />
              <div>
                <h2 className="font-display text-3xl font-bold text-white uppercase">Resultado da Performance</h2>
                <p className="text-xs text-zinc-400">
                  {chart.style} · {chart.difficulty} · {mode}
                </p>
              </div>
            </div>
            <div className="text-right">
              <div className="font-mono-tabular text-3xl font-bold text-amber-400">
                {finalResult.score.toLocaleString('pt-BR')} pts
              </div>
              <div className="font-mono-tabular text-xs text-zinc-300">
                Precisão: {finalResult.accuracy}% · Combo Máx: {finalResult.maxCombo}
              </div>
            </div>
          </div>

          {serverVerifyNotice && (
            <div className="rounded-lg border border-zinc-700 bg-zinc-950 px-4 py-2.5 text-xs text-zinc-300">
              {serverVerifyNotice}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
            {(['Perfeito', 'Excelente', 'Bom', 'Adiantado', 'Atrasado', 'Erro'] as HitJudgement[]).map((j) => (
              <div key={j} className="rounded-lg border border-zinc-800 bg-zinc-950 p-3 text-center">
                <div className="font-mono-tabular text-xl font-bold text-white">{finalResult.counts[j]}</div>
                <div className="text-xs text-zinc-400">{j}</div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void startSession()}
              className="rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-amber-400"
            >
              Tocar Novamente
            </button>
            <button
              type="button"
              onClick={() => setPhase('SETUP')}
              className="rounded-lg border border-zinc-700 bg-zinc-950 px-5 py-2.5 text-sm font-medium text-zinc-200"
            >
              Alterar Estilo / Modo
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
