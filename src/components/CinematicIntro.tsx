import React, {useEffect, useState} from 'react';
import {Volume2, ArrowRight} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {drumAudio} from '../engine/drumAudio';

export const CinematicIntro: React.FC = () => {
  const {showIntro, setShowIntro, settings, profile} = useApp();
  const [stagePhase, setStagePhase] = useState<'dark' | 'lights' | 'reveal'>('dark');
  const [audioAuthorized, setAudioAuthorized] = useState(false);

  const prefersReduced =
    profile.reducedMotion ||
    (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  useEffect(() => {
    if (!showIntro) return;
    if (prefersReduced) {
      setStagePhase('reveal');
      const timer = setTimeout(() => finishIntro(), 2200);
      return () => clearTimeout(timer);
    }

    const t1 = setTimeout(() => setStagePhase('lights'), 350);
    const t2 = setTimeout(() => setStagePhase('reveal'), 1100);
    const t3 = setTimeout(() => finishIntro(), 4400);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [showIntro, prefersReduced]);

  const finishIntro = () => {
    try {
      sessionStorage.setItem('jm_intro_seen', '1');
    } catch {
      // ignore
    }
    setShowIntro(false);
  };

  const playIntroHit = async () => {
    const ok = await drumAudio.unlock();
    if (ok) {
      setAudioAuthorized(true);
      const now = drumAudio.getCurrentTime();
      drumAudio.trigger('tom1', 0.65, now);
      drumAudio.trigger('tom2', 0.72, now + 0.14);
      drumAudio.trigger('floorTom', 0.85, now + 0.28);
      drumAudio.trigger('kick', 1.0, now + 0.44);
      drumAudio.trigger('crash', 0.95, now + 0.44);
    }
  };

  if (!showIntro) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-[#060608] text-zinc-100"
      role="dialog"
      aria-label="Abertura cinematográfica JM DRUMS CHALLENGE"
    >
      {/* Stage backdrop with progressive spotlight reveal */}
      <div
        className={`absolute inset-0 transition-opacity duration-1000 ${
          stagePhase === 'dark' ? 'opacity-10' : stagePhase === 'lights' ? 'opacity-45' : 'opacity-70'
        }`}
      >
        <img
          src="/src/assets/images/stage_cinematic_hero_1796495652762.jpg"
          alt="Palco profissional com bateria acústica iluminada"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#060608] via-[#060608]/65 to-[#060608]/80" />
      </div>

      {/* Amber overhead light beams */}
      {!prefersReduced && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-0 top-0 h-2/3 bg-gradient-to-b from-amber-500/20 via-amber-400/5 to-transparent transition-opacity duration-1000 ${
            stagePhase === 'dark' ? 'opacity-0' : 'opacity-100'
          }`}
        />
      )}

      {/* Center identity reveal */}
      <div
        className={`relative z-10 mx-auto max-w-3xl px-6 text-center transition-all duration-700 ${
          stagePhase === 'reveal' ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'
        }`}
      >
        <div className="mb-4 flex items-center justify-center">
          {settings.logoUrl ? (
            <img
              src={settings.logoUrl}
              alt={settings.companyName}
              referrerPolicy="no-referrer"
              className="max-h-14 w-auto object-contain"
            />
          ) : (
            <span className="text-sm font-semibold tracking-[0.22em] text-zinc-300 uppercase">
              {settings.companyName}
            </span>
          )}
        </div>

        <h1 className="font-display text-5xl font-bold tracking-tight text-white sm:text-7xl">
          JM DRUMS <span className="text-gold-metallic">CHALLENGE</span>
        </h1>
        <p className="mt-3 text-sm font-medium tracking-[0.2em] text-amber-300/90 uppercase sm:text-base">
          {settings.slogan}
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          {!audioAuthorized && (
            <button
              type="button"
              onClick={playIntroHit}
              className="inline-flex items-center gap-2 rounded-lg border border-amber-400/40 bg-amber-500/15 px-4 py-2.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/25 focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              <Volume2 className="h-4 w-4" />
              Ativar áudio de palco
            </button>
          )}
          <button
            type="button"
            onClick={finishIntro}
            className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-5 py-2.5 text-xs font-semibold text-zinc-950 transition hover:bg-amber-400 focus-visible:outline-2 focus-visible:outline-white"
          >
            Pular introdução
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
