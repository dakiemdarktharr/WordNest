import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, Timer } from 'lucide-react';
import { Mark } from '@/components/controls';
import { count, tr } from '@/lib/i18n';
import { shuffle, solution, normalize, type Deck } from '@/lib/learning';
import { href } from '@/lib/router';
export function MatchGame({ deck }: { deck: Deck }) {
  const eligible = useMemo(() => {
    const prompts = new Set<string>();
    const answers = new Set<string>();
    return deck.questions.filter((q) => {
      const p = normalize(q.prompt);
      const a = normalize(solution(q));
      if (
        q.choices.filter((c) => c.correct).length !== 1 ||
        prompts.has(p) ||
        answers.has(a)
      )
        return false;
      prompts.add(p);
      answers.add(a);
      return true;
    });
  }, [deck]);
  const [round, setRound] = useState(() => shuffle(eligible).slice(0, 6));
  const [right, setRight] = useState(() => shuffle(round));
  const [leftPick, setLeft] = useState<string | null>(null);
  const [rightPick, setRightPick] = useState<string | null>(null);
  const [matched, setMatched] = useState<string[]>([]);
  const [mistakes, setMistakes] = useState(0);
  const [miss, setMiss] = useState<{ l: string; r: string; n: number } | null>(
    null,
  );
  const [message, setMessage] = useState('');
  const [startedAt, setStarted] = useState(() => Date.now());
  const [seconds, setSeconds] = useState(0);
  const [covered, setCovered] = useState<string[]>([]);
  const done = matched.length === round.length;
  useEffect(() => {
    if (done) return;
    const timer = setInterval(
      () => setSeconds(Math.floor((Date.now() - startedAt) / 1000)),
      1000,
    );
    return () => clearInterval(timer);
  }, [startedAt, done]);
  function choose(side: 'left' | 'right', id: string) {
    const same = (side === 'left' ? leftPick : rightPick) === id;
    const l = side === 'left' ? (same ? null : id) : leftPick;
    const r = side === 'right' ? (same ? null : id) : rightPick;
    if (!l || !r) {
      setLeft(l);
      setRightPick(r);
      return;
    }
    if (l === r) {
      setMatched((m) => [...m, l]);
      setMessage(tr('That is a pair.', 'Đúng một cặp!'));
    } else {
      setMistakes((m) => m + 1);
      setMiss({ l, r, n: mistakes });
      setMessage(tr('Those two do not match.', 'Hai thẻ này không khớp.'));
    }
    setLeft(null);
    setRightPick(null);
  }
  function next() {
    const used = [...covered, ...round.map((q) => q.id)];
    const remaining = eligible.filter((q) => !used.includes(q.id));
    const pool =
      remaining.length === 1
        ? [
            ...remaining,
            ...shuffle(eligible.filter((q) => q.id !== remaining[0].id)).slice(
              0,
              1,
            ),
          ]
        : remaining.length
          ? remaining
          : eligible;
    const nextRound = shuffle(pool).slice(0, 6);
    setCovered(remaining.length ? used : []);
    setRound(nextRound);
    setRight(shuffle(nextRound));
    setMatched([]);
    setLeft(null);
    setRightPick(null);
    setMistakes(0);
    setMiss(null);
    setMessage('');
    setSeconds(0);
    setStarted(Date.now());
  }
  const missText = () =>
    tr(count(mistakes, 'miss', 'misses', ''), mistakes + ' lần nhầm');
  return (
    <div className="study wide-study">
      <a className="back" href={href({ name: 'deck', id: deck.id })}>
        <ArrowLeft size={18} />
        {deck.title}
      </a>
      <div className="study-head">
        <h1 tabIndex={-1}>{tr('Matching', 'Ghép cặp')}</h1>
        {eligible.length >= 2 && (
          <span className="timer">
            <Timer size={18} />
            {tr(`${seconds} s, `, `${seconds} giây, `)}
            {missText()}
          </span>
        )}
      </div>
      {eligible.length < 2 ? (
        <div className="finish">
          <h2>
            {tr(
              'This needs two different pairs',
              'Cần ít nhất 2 cặp khác nhau',
            )}
          </h2>
          <p>
            {tr(
              'Matching uses words with one right answer and no repeats. Add another word to the deck to play.',
              'Chế độ này dùng câu có một đáp án đúng và cặp từ–nghĩa không trùng.',
            )}
          </p>
        </div>
      ) : done ? (
        <div className="finish">
          <span className="finish-star">
            <Mark size={72} />
          </span>
          <h2>
            {tr(
              `All matched in ${seconds} seconds`,
              `Ghép xong trong ${seconds} giây`,
            )}
          </h2>
          <p>
            {round.length} {tr('pairs', 'cặp')}, {missText()}
          </p>
          <button className="button primary" onClick={next}>
            {tr('Play another round', 'Vòng tiếp theo')}
          </button>
        </div>
      ) : (
        <>
          <div className="match-board">
            {[round, right].map((list, side) => (
              <div className="match-column" key={side}>
                {list.map((q) => {
                  const isDone = matched.includes(q.id);
                  const missed =
                    miss && (side === 0 ? miss.l : miss.r) === q.id;
                  return (
                    <motion.button
                      key={q.id}
                      className={
                        'match-tile ' +
                        (side === 0 ? 'word ' : '') +
                        (isDone
                          ? 'matched'
                          : (side === 0 ? leftPick : rightPick) === q.id
                            ? 'selected'
                            : '')
                      }
                      animate={
                        isDone
                          ? { scale: [1, 1.05, 1] }
                          : missed
                            ? {
                                x:
                                  miss.n % 2
                                    ? [0, -9, 8, -5, 0]
                                    : [0, 9, -8, 5, 0],
                              }
                            : { x: 0 }
                      }
                      transition={{ duration: 0.34 }}
                      disabled={isDone}
                      aria-pressed={
                        (side === 0 ? leftPick : rightPick) === q.id
                      }
                      onClick={() =>
                        choose(side === 0 ? 'left' : 'right', q.id)
                      }
                    >
                      <span>{side === 0 ? q.prompt : solution(q)}</span>
                      {isDone && <Mark size={18} />}
                    </motion.button>
                  );
                })}
              </div>
            ))}
          </div>
        </>
      )}
      <output className="hint center">{done ? '' : message}</output>
    </div>
  );
}
