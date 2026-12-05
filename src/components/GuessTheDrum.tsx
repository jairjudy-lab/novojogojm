import React, {useMemo, useState} from 'react';
import {Camera, CheckCircle2, Clock, RotateCcw, XCircle} from 'lucide-react';
import {useApp} from '../context/AppContext';
import type {QuizDifficulty} from '../types/domain';

export const GuessTheDrum: React.FC = () => {
  const {guessQuestions, grantProgress} = useApp();
  const [difficultyFilter, setDifficultyFilter] = useState<'Todas' | QuizDifficulty>('Todas');
  const [index, setIndex] = useState(0);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [finished, setFinished] = useState(false);

  const filtered = useMemo(
    () =>
      difficultyFilter === 'Todas'
        ? guessQuestions
        : guessQuestions.filter((q) => q.difficulty === difficultyFilter),
    [guessQuestions, difficultyFilter],
  );

  const current = filtered[index];

  const handleAnswer = (optIdx: number) => {
    if (selectedIdx !== null || !current) return;
    setSelectedIdx(optIdx);
    const isCorrect = optIdx === current.correctIndex;
    if (isCorrect) {
      const pts = current.difficulty === 'Difícil' ? 300 : current.difficulty === 'Médio' ? 200 : 120;
      setScore((s) => s + pts);
      setCorrectCount((c) => c + 1);
      grantProgress({xp: 75, points: 40, guessCorrect: 1});
    }
  };

  const nextQuestion = () => {
    if (index + 1 >= filtered.length) {
      setFinished(true);
      grantProgress({
        record: {
          mode: 'guess',
          title: `Adivinhe a Bateria (${difficultyFilter})`,
          score,
          accuracy: Math.round((correctCount / Math.max(1, filtered.length)) * 100),
        },
      });
    } else {
      setSelectedIdx(null);
      setIndex((i) => i + 1);
    }
  };

  const restart = () => {
    setIndex(0);
    setSelectedIdx(null);
    setScore(0);
    setCorrectCount(0);
    setFinished(false);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-white uppercase">Adivinhe a Bateria</h1>
          <p className="text-sm text-zinc-400">
            Identifique marcas, modelos, canoas, plaquetas e características construtivas.
          </p>
        </div>
        <div className="flex items-center gap-1 rounded-lg bg-zinc-900 p-1">
          {(['Todas', 'Fácil', 'Médio', 'Difícil'] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => {
                setDifficultyFilter(d);
                setIndex(0);
                setSelectedIdx(null);
                setFinished(false);
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                difficultyFilter === d ? 'bg-amber-500 text-zinc-950' : 'text-zinc-400 hover:text-white'
              }`}
            >
              {d}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-6 text-sm text-zinc-400">
          Nenhuma questão cadastrada para esta dificuldade.
        </div>
      ) : finished ? (
        <div className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900 p-8 text-center">
          <h2 className="font-display text-3xl font-bold text-white uppercase">Rodada Concluída</h2>
          <div className="font-mono-tabular text-4xl font-bold text-amber-400">{score} pontos</div>
          <p className="text-sm text-zinc-300">
            Você acertou {correctCount} de {filtered.length} identificações.
          </p>
          <button
            type="button"
            onClick={restart}
            className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-semibold text-zinc-950"
          >
            <RotateCcw className="h-4 w-4" />
            Jogar Novamente
          </button>
        </div>
      ) : (
        current && (
          <div className="grid gap-6 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 lg:grid-cols-12">
            {/* Visual Inspection Area */}
            <div className="space-y-3 lg:col-span-5">
              <div className="flex aspect-[4/3] items-center justify-center overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950">
                {current.imageUrl ? (
                  <img
                    src={current.imageUrl}
                    alt={`${current.imageFocus} para identificação`}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center p-6 text-center">
                    <Camera className="h-10 w-10 text-amber-400/80" />
                    <div className="mt-3 text-xs font-semibold text-zinc-200">Foco: {current.imageFocus}</div>
                    <p className="mt-1 text-xs text-zinc-500">
                      Fotografia real pode ser vinculada pelo administrador no Painel Administrativo.
                    </p>
                  </div>
                )}
              </div>

              <div className="space-y-1.5 rounded-xl border border-zinc-800 bg-zinc-950 p-4 text-xs">
                <div className="text-zinc-400">
                  Década: <strong className="text-zinc-200">{current.decade}</strong>
                </div>
                <div className="text-zinc-400">
                  Casco / Material: <strong className="text-zinc-200">{current.wood}</strong>
                </div>
                <div className="text-zinc-400">
                  Acabamento: <strong className="text-zinc-200">{current.finish}</strong>
                </div>
                <div className="text-zinc-400">
                  Ferragens: <strong className="text-zinc-200">{current.hardwareNotes}</strong>
                </div>
              </div>
            </div>

            {/* Question & 4 Options */}
            <div className="flex flex-col justify-between space-y-5 lg:col-span-7">
              <div>
                <div className="flex items-center justify-between text-xs text-zinc-400">
                  <span>
                    Questão {index + 1} de {filtered.length} · {current.difficulty}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono-tabular text-amber-400">
                    <Clock className="h-3.5 w-3.5" /> {score} pts
                  </span>
                </div>
                <h2 className="mt-3 text-lg font-semibold leading-snug text-white">{current.question}</h2>

                <div className="mt-5 space-y-2.5">
                  {current.options.map((opt, i) => {
                    const isPicked = selectedIdx === i;
                    const isRight = i === current.correctIndex;
                    let cls = 'border-zinc-800 bg-zinc-950 text-zinc-200 hover:border-amber-500/50';
                    if (selectedIdx !== null) {
                      if (isRight) cls = 'border-emerald-500 bg-emerald-500/15 text-emerald-200';
                      else if (isPicked) cls = 'border-red-500 bg-red-500/15 text-red-200';
                    }
                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={selectedIdx !== null}
                        onClick={() => handleAnswer(i)}
                        className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left text-sm transition ${cls}`}
                      >
                        <span>{opt}</span>
                        {selectedIdx !== null && isRight && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
                        {selectedIdx !== null && isPicked && !isRight && <XCircle className="h-4 w-4 text-red-400" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {selectedIdx !== null && (
                <div className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-950 p-4">
                  <div className="text-xs font-semibold text-amber-400">Explicação Técnica</div>
                  <p className="text-xs leading-relaxed text-zinc-300">{current.explanation}</p>
                  <button
                    type="button"
                    onClick={nextQuestion}
                    className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-amber-400"
                  >
                    {index + 1 >= filtered.length ? 'Finalizar Rodada' : 'Próxima Pergunta'}
                  </button>
                </div>
              )}
            </div>
          </div>
        )
      )}
    </div>
  );
};
