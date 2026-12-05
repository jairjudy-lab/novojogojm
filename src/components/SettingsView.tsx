import React, {useState} from 'react';
import {Download, RotateCcw, Sliders, Trash2, Volume2} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {DEFAULT_KEY_BINDINGS, DRUM_PIECES} from '../data/seedData';
import {drumAudio} from '../engine/drumAudio';
import {usePWAInstall} from '../hooks/usePWAInstall';
import type {DrumPieceId} from '../types/domain';

export const SettingsView: React.FC = () => {
  const {profile, updateProfile, resetLocalProfile, setShowIntro} = useApp();
  const {isInstallable, isInstalled, install} = usePWAInstall();
  const [listeningPiece, setListeningPiece] = useState<DrumPieceId | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const assignKey = (piece: DrumPieceId, key: string) => {
    updateProfile((p) => ({
      ...p,
      keyBindings: {...p.keyBindings, [piece]: key},
    }));
    setListeningPiece(null);
  };

  const exportLocalData = () => {
    const blob = new Blob([JSON.stringify(profile, null, 2)], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jm-drums-perfil-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-white uppercase">Configurações</h1>
        <p className="text-sm text-zinc-400">
          Ajuste calibração audiovisual, mapeamento de teclas, acessibilidade e preferências locais.
        </p>
      </div>

      {/* Audio & Calibration */}
      <section className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900/70 p-5">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
          <Volume2 className="h-4 w-4 text-amber-400" />
          Áudio e Calibração de Latência
        </h2>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <div className="flex justify-between text-xs">
              <span className="text-zinc-300">Volume Geral</span>
              <span className="font-mono-tabular text-amber-400">{Math.round(profile.masterVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={profile.masterVolume}
              onChange={(e) => updateProfile((p) => ({...p, masterVolume: Number(e.target.value)}))}
              className="mt-2 w-full accent-amber-500"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs">
              <span className="text-zinc-300">Compensação de Latência Audiovisual</span>
              <span className="font-mono-tabular text-amber-400">{profile.latencyOffsetMs} ms</span>
            </div>
            <input
              type="range"
              min={-120}
              max={120}
              step={5}
              value={profile.latencyOffsetMs}
              onChange={(e) => updateProfile((p) => ({...p, latencyOffsetMs: Number(e.target.value)}))}
              className="mt-2 w-full accent-amber-500"
            />
            <button
              type="button"
              onClick={async () => {
                await drumAudio.unlock();
                drumAudio.trigger('snare', 0.9);
              }}
              className="mt-2 rounded border border-zinc-700 bg-zinc-950 px-3 py-1 text-xs text-zinc-200 hover:border-amber-500"
            >
              Testar Latência (Caixa)
            </button>
          </div>
        </div>
      </section>

      {/* Keyboard Mapping */}
      <section className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900/70 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
            <Sliders className="h-4 w-4 text-amber-400" />
            Mapeamento de Teclado
          </h2>
          <button
            type="button"
            onClick={() => updateProfile((p) => ({...p, keyBindings: {...DEFAULT_KEY_BINDINGS}}))}
            className="inline-flex items-center gap-1.5 text-xs text-amber-400 hover:underline"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Restaurar padrão
          </button>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-3">
          {DRUM_PIECES.map((piece) => {
            const currentKey = profile.keyBindings[piece.id] || piece.defaultKey;
            const display = currentKey === ' ' ? 'ESPAÇO' : currentKey.toUpperCase();
            const isListening = listeningPiece === piece.id;

            return (
              <div
                key={piece.id}
                className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2.5"
              >
                <span className="text-xs font-medium text-zinc-200">{piece.label}</span>
                <button
                  type="button"
                  onClick={() => setListeningPiece(piece.id)}
                  onKeyDown={(e) => {
                    if (!isListening) return;
                    e.preventDefault();
                    if (e.key === 'Escape') {
                      setListeningPiece(null);
                      return;
                    }
                    assignKey(piece.id, e.key === ' ' ? ' ' : e.key.toLowerCase());
                  }}
                  className={`min-w-[74px] rounded px-2.5 py-1 font-mono-tabular text-xs font-semibold ${
                    isListening ? 'bg-amber-500 text-zinc-950' : 'border border-zinc-700 bg-zinc-900 text-amber-300'
                  }`}
                >
                  {isListening ? 'Tecle...' : display}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Accessibility, PWA & Data */}
      <section className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900/70 p-5">
        <h2 className="text-sm font-semibold text-white">Acessibilidade, Aplicativo e Dados Locais</h2>

        <label className="flex cursor-pointer items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950 px-4 py-3">
          <div>
            <div className="text-xs font-semibold text-white">Reduzir Animações e Movimento</div>
            <div className="text-[11px] text-zinc-400">Desativa animações intensas na abertura e nos impactos visuais.</div>
          </div>
          <input
            type="checkbox"
            checked={profile.reducedMotion}
            onChange={(e) => updateProfile((p) => ({...p, reducedMotion: e.target.checked}))}
            className="h-4 w-4 accent-amber-500"
          />
        </label>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => setShowIntro(true)}
            className="rounded-lg border border-zinc-700 bg-zinc-950 px-4 py-2 text-xs font-medium text-zinc-200 hover:border-amber-500"
          >
            Rever Abertura Cinematográfica
          </button>

          <button
            type="button"
            onClick={exportLocalData}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-950 px-4 py-2 text-xs font-medium text-zinc-200 hover:border-amber-500"
          >
            <Download className="h-3.5 w-3.5 text-amber-400" />
            Exportar Progresso Local (JSON)
          </button>

          {!isInstalled && isInstallable && (
            <button
              type="button"
              onClick={() => void install()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-zinc-950"
            >
              <Download className="h-3.5 w-3.5" />
              Instalar PWA no Dispositivo
            </button>
          )}
        </div>

        <div className="border-t border-zinc-800 pt-4">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-red-400 hover:text-red-300"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Reiniciar progresso local
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-3 rounded-lg border border-red-500/40 bg-red-500/10 p-3">
              <span className="text-xs text-red-200">
                Confirmar exclusão do perfil local, XP e recordes pessoais?
              </span>
              <button
                type="button"
                onClick={() => {
                  resetLocalProfile();
                  setConfirmReset(false);
                }}
                className="rounded bg-red-600 px-3 py-1.5 text-xs font-semibold text-white"
              >
                Confirmar Exclusão
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded border border-zinc-700 px-3 py-1.5 text-xs text-zinc-300"
              >
                Cancelar
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
