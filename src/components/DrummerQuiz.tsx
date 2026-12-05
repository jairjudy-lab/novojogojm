import React, {useMemo, useState} from 'react';
import {CheckCircle2, RotateCcw, XCircle} from 'lucide-react';
import {useApp} from '../context/AppContext';
import type {QuizCategory, QuizDifficulty} from '../types/domain';

const QUIZ_CATEGORIES: QuizCategory[] = [
  'História das baterias',
  'Baterias vintage',
  'Grandes bateristas',
  'Afinação',
  'Tipos de madeira',
  'Peles',
  'Pratos',
  'Ferragens',
  'Técnicas de bateria',
  'Manutenção e conservação',
];

export const DrummerQuiz: React.FC = () => {
  const {quizQuestions, grantProgress} = useApp();
  const [category, setCategory] = useState<'Todas' | QuizCategory>('Todas');
  const [difficulty, setDifficulty] = useState<'Todas' | QuizDifficulty>('Todas');
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [correct, setCorrect] = useState(0);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState(false);

  const filtered = useMemo(() => {
    return quizQuestions.filter(
      (q) => (category === 'Todas' || q.category === category) && (difficulty === 'Todas' || q.difficulty === difficulty),
    );
  }, [quizQuestions, category, difficulty]);

  const current = filtered[idx];

  const resetRun = (nextCat = category, nextDiff = difficulty) => {
    setCategory(nextCat);
    setDifficulty(nextDiff);
    setIdx(0);
    setPicked(null);
    setCorrect(0);
    setScore(0);
    setDone(false);
  };

  const answer = (optionIdx: number) => {
    if (picked !== null || !current) return;
    setPicked(optionIdx);
    if (optionIdx === current.correctIndex) {
      const pts = current.difficulty === 'Difícil' ? 250 : current.difficulty === 'Médio' ? 160 : 100;
      setCorrect((c) => c + 1);
      setScore((s) => s + pts);
      grantProgress({xp: 60, points: 30, quizCorrect: 1});
    }
  };

  const advance = () => {
    if (idx + 1 >= filtered.length) {
      setDone(true);
      grantProgress({
        record: {
          mode: 'quiz',
          title: `Quiz · ${category}`,
          score,
          accuracy: Math.round((correct / Math.max(1, filtered.length)) * 100),
          difficulty,
        },
      });
    } else {
      setPicked(null);
      setIdx((i) => i + 1);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-white uppercase">Quiz do Baterista</h1>
        <p className="text-sm text-zinc-400">
          Banco educativo com 10 categorias técnicas, históricas e de conservação de instrumentos.
        </p>
      </div>

      {/* Filters */}
      <div className="grid gap-3 rounded-xl border border-zinc-800 bg-zinc-900/70 p-4 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-zinc-400">Categoria</label>
          <select
            value={category}
            onChange={(e) => resetRun(e.target.value as 'Todas' | QuizCategory, difficulty)}
            className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
          >
            <option value="Todas">Todas as categorias (10)</option>
            {QUIZ_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-medium text-zinc-400">Dificuldade</label>
          <select
            value={difficulty}
            onChange={(e) => resetRun(category, e.target.value as 'Todas' | QuizDifficulty)}
            className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
          >
            <option value="Todas">Todos os níveis</option>
            <option value="Fácil">Fácil</option>
            <option value="Médio">Médio</option>
            <option value="Difícil">Difícil</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-6 text-sm text-zinc-400">
          Nenhuma pergunta cadastrada para o filtro selecionado.
        </div>
      ) : done ? (
        <div className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900 p-8 text-center">
          <h2 className="font-display text-3xl font-bold text-white uppercase">Quiz Finalizado</h2>
          <div className="font-mono-tabular text-4xl font-bold text-amber-400">{score} pts</div>
          <p className="text-sm text-zinc-300">
            Acertos: {correct} de {filtered.length} perguntas.
          </p>
          <button
            type="button"
            onClick={() => resetRun()}
            className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-semibold text-zinc-950"
          >
            <RotateCcw className="h-4 w-4" />
            Refazer Quiz
          </button>
        </div>
      ) : (
        current && (
          <div className="space-y-5 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
              <span>
                {current.category} · {current.difficulty}
              </span>
              <span className="font-mono-tabular text-amber-400">
                Pergunta {idx + 1}/{filtered.length} · {score} pts
              </span>
            </div>

            <h2 className="text-lg font-semibold leading-snug text-white">{current.question}</h2>

            <div className="space-y-2.5">
              {current.options.map((opt, i) => {
                const isChosen = picked === i;
                const isCorrect = i === current.correctIndex;
                let cls = 'border-zinc-800 bg-zinc-950 text-zinc-200 hover:border-amber-500/50';
                if (picked !== null) {
                  if (isCorrect) cls = 'border-emerald-500 bg-emerald-500/15 text-emerald-200';
                  else if (isChosen) cls = 'border-red-500 bg-red-500/15 text-red-200';
                }
                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={picked !== null}
                    onClick={() => answer(i)}
                    className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left text-sm transition ${cls}`}
                  >
                    <span>{opt}</span>
                    {picked !== null && isCorrect && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
                    {picked !== null && isChosen && !isCorrect && <XCircle className="h-4 w-4 text-red-400" />}
                  </button>
                );
              })}
            </div>

            {picked !== null && (
              <div className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-950 p-4">
                <div className="text-xs font-semibold text-amber-400">Explicação</div>
                <p className="text-xs leading-relaxed text-zinc-300">{current.explanation}</p>
                <button
                  type="button"
                  onClick={advance}
                  className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-amber-400"
                >
                  {idx + 1 >= filtered.length ? 'Ver Resultado' : 'Próxima Pergunta'}
                </button>
              </div>
            )}
          </div>
        )
      )}
    </div>
  );
};
