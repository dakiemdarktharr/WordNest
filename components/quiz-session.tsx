import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  XCircle,
  Download,
  Timer,
  RotateCcw,
} from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogCancel,
} from '@/components/ui/alert-dialog';
import { Mark, Speak } from '@/components/controls';
import { Pips } from '@/components/flashcards';
import { reducedMotion } from '@/components/nest-canvas';
import { count, locale, tr } from '@/lib/i18n';
import {
  completeSession,
  grade,
  solution,
  type Deck,
  type Session,
  type StudyData,
} from '@/lib/learning';
import { answerMastery, advanceMastery } from '@/lib/mastery';
import { href } from '@/lib/router';
import { download, sessionScore } from '@/lib/storage';

type Props = {
  session: Session;
  deck: Deck;
  update: (fn: (d: StudyData) => StudyData) => boolean;
  onRetry: (ids: string[]) => void;
};
export const modeName = (mode: Session['mode']) =>
  mode === 'test'
    ? tr('Test', 'Kiểm tra')
    : mode === 'write'
      ? tr('Typing', 'Luyện gõ')
      : tr('Quiz', 'Quiz');
export function QuizSession(props: Props) {
  return props.session.finishedAt ? (
    <Results {...props} />
  ) : (
    <Question {...props} />
  );
}
function Question({ session, deck, update }: Props) {
  const q = session.questions[session.index];
  const isTest = session.mode === 'test';
  const isWrite = session.mode === 'write';
  const isMastery = !isTest && Boolean(session.mastery);
  const answer = isMastery ? session.mastery?.feedback : session.answers[q.id];
  const [selected, setSelected] = useState<string[]>(answer?.selected ?? []);
  const [typed, setTyped] = useState(answer?.typed ?? '');
  const [confirm, setConfirm] = useState(false);
  const [remaining, setRemaining] = useState<number | null>(null);
  const timerAttempt = useRef(false);
  const nextButton = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const feedback = !isTest && Boolean(answer);
  const multi = q.choices.filter((c) => c.correct).length > 1;
  const patch = useCallback(
    (next: Partial<Session>) =>
      update((d) => ({
        ...d,
        sessions: d.sessions.map((s) =>
          s.id === session.id ? { ...s, ...next } : s,
        ),
      })),
    [update, session.id],
  );
  const finish = useCallback(() => {
    if (update((d) => completeSession(d, session.id, Date.now())))
      setConfirm(false);
  }, [update, session.id]);
  useEffect(() => {
    if (!session.deadline) return;
    const deadline = session.deadline;
    const tick = () => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setRemaining(left);
      if (left === 0 && !timerAttempt.current) {
        timerAttempt.current = true;
        finish();
      }
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [session.deadline, finish]);
  useEffect(() => {
    // Keep the keyboard on the next useful control.
    if (feedback) nextButton.current?.focus({ preventScroll: true });
    else if (isWrite && window.matchMedia('(hover: hover)').matches)
      input.current?.focus({ preventScroll: true });
  }, [feedback, isWrite]);
  const record = (ids: string[], text?: string) => {
    if (session.deadline && Date.now() >= session.deadline) {
      finish();
      return false;
    }
    if (!isTest)
      return update((d) => ({
        ...d,
        sessions: d.sessions.map((s) =>
          s.id === session.id ? answerMastery(s, ids, text) : s,
        ),
      }));
    return patch({
      answers: {
        ...session.answers,
        [q.id]: { selected: ids, correct: grade(q, ids) },
      },
    });
  };
  function choose(id: string) {
    if (feedback) return;
    const next = multi
      ? selected.includes(id)
        ? selected.filter((v) => v !== id)
        : [...selected, id]
      : [id];
    if ((isTest || !multi) && !record(next)) return;
    setSelected(next);
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (isWrite || e.ctrlKey || e.metaKey || e.altKey) return;
      if (
        (e.target as HTMLElement).closest(
          '[role="dialog"],[role="alertdialog"]',
        )
      )
        return;
      const choice = q.choices[Number(e.key) - 1];
      if (choice) choose(choice.id);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });
  const total = session.questions.length;
  const passed = isMastery
    ? total - (session.mastery?.queue.length ?? 0)
    : Object.keys(session.answers).length;
  const unanswered = total - Object.keys(session.answers).length;
  const rightAnswer = isWrite && session.reverse ? q.prompt : solution(q);
  const lastOne = session.mastery?.queue.length === 1;
  return (
    <div className="study">
      <a className="back" href={href({ name: 'deck', id: deck.id })}>
        <ArrowLeft size={18} />
        {tr('Save and leave', 'Lưu và tạm nghỉ')}
      </a>
      <div className="study-head">
        <h1 tabIndex={-1}>{modeName(session.mode)}</h1>
        {remaining !== null && (
          <span className={'timer ' + (remaining < 30 ? 'low' : '')}>
            <Timer size={18} />
            {Math.floor(remaining / 60)}:
            {String(remaining % 60).padStart(2, '0')}
          </span>
        )}
      </div>
      <Pips
        done={passed}
        total={total}
        label={
          isTest
            ? tr('Questions answered', 'Số câu đã trả lời')
            : tr('Questions passed', 'Số câu đã vượt qua')
        }
      />
      <motion.section
        className="question"
        initial={{ opacity: 0, x: 36 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ type: 'spring', stiffness: 380, damping: 34 }}
      >
        <div
          className={'question-head' + (isWrite || multi ? '' : ' beside')}
        >
          <p className={isWrite || multi ? '' : 'sr-only'}>
            {isWrite
              ? session.reverse
                ? tr('Type the word that means', 'Gõ từ có nghĩa là')
                : tr('Type the meaning of', 'Gõ nghĩa của từ')
              : multi
                ? tr('Choose every right answer', 'Chọn tất cả đáp án đúng')
                : tr('Choose the right answer', 'Chọn đáp án đúng')}
          </p>
          {!(isWrite && session.reverse && !feedback) && (
            <Speak text={q.prompt} />
          )}
        </div>
        <h2
          className={
            'prompt ' +
            ((isWrite && session.reverse ? solution(q) : q.prompt).length > 28
              ? 'long'
              : '')
          }
        >
          {isWrite && session.reverse ? solution(q) : q.prompt}
        </h2>
        {isWrite ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!feedback && typed.trim()) record([], typed);
            }}
          >
            <div
              className={
                'write-row ' +
                (feedback ? (answer?.correct ? 'right' : 'wrong') : '')
              }
            >
              <input
                ref={input}
                type="text"
                aria-label={tr('Your answer', 'Câu trả lời')}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                value={typed}
                readOnly={feedback}
                onChange={(e) => setTyped(e.target.value)}
                placeholder={
                  session.reverse
                    ? tr('Type the word', 'Nhập từ tiếng Anh')
                    : tr('Type the meaning', 'Nhập nghĩa')
                }
              />
              {!feedback && (
                <button
                  className="button primary"
                  disabled={!typed.trim()}
                  type="submit"
                >
                  {tr('Check answer', 'Kiểm tra đáp án')}
                </button>
              )}
            </div>
            <p className="hint">
              {tr(
                'Capital letters do not matter. Accents and punctuation do.',
                'Không phân biệt chữ hoa/thường. Dấu và dấu câu phải khớp với bộ từ.',
              )}
            </p>
          </form>
        ) : (
          <div className="answers">
            {q.choices.map((c, i) => {
              const on = selected.includes(c.id);
              const state = feedback
                ? c.correct
                  ? 'right'
                  : on
                    ? 'wrong'
                    : 'quiet'
                : on
                  ? 'on'
                  : '';
              return multi ? (
                <label key={c.id} className={'answer ' + state}>
                  <Checkbox
                    checked={on}
                    onCheckedChange={() => choose(c.id)}
                    disabled={feedback}
                  />
                  <span>{c.text}</span>
                  {feedback && c.correct && <Mark />}
                </label>
              ) : (
                <button
                  key={c.id}
                  className={'answer ' + state}
                  aria-pressed={on}
                  disabled={feedback}
                  onClick={() => choose(c.id)}
                >
                  <kbd>{i + 1}</kbd>
                  <span>{c.text}</span>
                  {feedback && c.correct && <Mark />}
                  {feedback && on && !c.correct && <XCircle size={20} />}
                </button>
              );
            })}
          </div>
        )}
        <output
          className={
            'feedback ' +
            (feedback ? (answer?.correct ? 'right' : 'wrong') : 'empty')
          }
        >
          {feedback && (
            <>
              <b>
                {answer?.correct
                  ? tr('Right.', 'Chính xác!')
                  : tr(
                      'Not quite. This one will come back.',
                      'Chưa đúng. Câu này sẽ xuất hiện lại.',
                    )}
              </b>
              {!answer?.correct && (
                <span>
                  {tr('Answer: ', 'Đáp án: ')}
                  {rightAnswer}
                </span>
              )}
              {q.explanation && <span>{q.explanation}</span>}
            </>
          )}
        </output>
        <div className="question-actions">
          {isTest && (
            <button
              className="button"
              disabled={session.index === 0}
              onClick={() => patch({ index: session.index - 1 })}
            >
              <ArrowLeft size={17} />
              {tr('Previous', 'Câu trước')}
            </button>
          )}
          {!isTest && !isWrite && multi && !feedback && (
            <button
              className="button primary"
              disabled={!selected.length}
              onClick={() => record(selected)}
            >
              {tr('Check answer', 'Kiểm tra đáp án')}
            </button>
          )}
          {isMastery && feedback && (
            <button
              ref={nextButton}
              className="button primary"
              onClick={() =>
                update((d) => advanceMastery(d, session.id, Date.now()))
              }
            >
              {lastOne && answer?.correct
                ? tr('See results', 'Xem kết quả')
                : lastOne
                  ? tr('Try it again', 'Thử lại câu này')
                  : tr('Next question', 'Câu tiếp theo')}
              <ArrowRight size={17} />
            </button>
          )}
          {isTest &&
            (session.index < total - 1 ? (
              <button
                className="button primary"
                onClick={() => patch({ index: session.index + 1 })}
              >
                {tr('Next question', 'Câu tiếp theo')}
                <ArrowRight size={17} />
              </button>
            ) : (
              <button
                className="button primary"
                onClick={() => setConfirm(true)}
              >
                {tr('Hand in', 'Nộp bài')}
              </button>
            ))}
        </div>
      </motion.section>
      {isTest && (
        <fieldset
          className="question-map"
          aria-label={tr('Go to a question', 'Chuyển đến câu hỏi')}
        >
          {session.questions.map((item, i) => (
            <button
              key={item.id}
              className={
                (session.answers[item.id] ? 'answered ' : '') +
                (i === session.index ? 'current' : '')
              }
              aria-label={
                tr('Question ', 'Câu ') +
                (i + 1) +
                (session.answers[item.id]
                  ? tr(', answered', ', đã trả lời')
                  : tr(', not answered', ', chưa trả lời'))
              }
              aria-current={i === session.index ? 'step' : undefined}
              onClick={() => patch({ index: i })}
            >
              {i + 1}
            </button>
          ))}
        </fieldset>
      )}
      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogTitle>
            {tr('Hand in this test?', 'Nộp bài và xem kết quả?')}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {unanswered > 0
              ? tr(
                  `${unanswered} ${unanswered === 1 ? 'question has' : 'questions have'} no answer and will count as wrong.`,
                  `Còn ${unanswered} câu chưa trả lời; các câu này được tính là chưa đúng.`,
                )
              : tr(
                  'You answered every question.',
                  'Bạn đã trả lời tất cả các câu.',
                )}
          </AlertDialogDescription>
          <div className="button-row end">
            <AlertDialogCancel>
              {tr('Keep working', 'Tiếp tục làm')}
            </AlertDialogCancel>
            <button className="button primary" onClick={finish}>
              {tr('Hand in', 'Nộp bài')}
            </button>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function Results({ session, deck, onRetry }: Props) {
  const score = sessionScore(session);
  const percent = Math.round((score.correct / score.total) * 100);
  const isMastery = session.mode !== 'test' && Boolean(session.mastery);
  const wrong = session.questions.filter(
    (q) => !session.answers[q.id]?.correct,
  );
  const canvas = useRef<HTMLCanvasElement>(null);
  const finishedAt = session.finishedAt ?? 0;
  useEffect(() => {
    // Celebrate a fresh result, not every later visit to the history.
    if (Date.now() - finishedAt > 4000 || reducedMotion() || !score.correct)
      return;
    let stop: (() => void) | undefined;
    let live = true;
    void import('@/components/scene/small')
      .then((m) => {
        if (live && canvas.current)
          stop = m.starShower(canvas.current, 14 + Math.round(percent * 0.5));
      })
      .catch(() => {});
    return () => {
      live = false;
      stop?.();
    };
  }, [finishedAt, percent, score.correct]);
  const given = (q: Session['questions'][number]) => {
    const a = session.answers[q.id];
    return a
      ? (a.typed ??
          (q.choices
            .filter((c) => a.selected.includes(c.id))
            .map((c) => c.text)
            .join(' · ') ||
            tr('Nothing chosen', 'Chưa chọn')))
      : tr('No answer', 'Chưa trả lời');
  };
  const swap = session.mode === 'write' && session.reverse;
  const save = () =>
    download(
      tr('wordnest-results.txt', 'ket-qua-wordnest.txt'),
      [
        'WordNest: ' + deck.title,
        new Date(finishedAt).toLocaleString(locale()),
        tr('Right: ', 'Đúng: ') +
          score.correct +
          '/' +
          score.total +
          (isMastery ? tr(' on the first try', ' ở lần trả lời đầu') : ''),
        ...session.questions.map(
          (q, i) =>
            `\n${i + 1}. ${swap ? solution(q) : q.prompt}\n` +
            tr('You answered: ', 'Trả lời: ') +
            given(q) +
            '\n' +
            tr('Answer: ', 'Đáp án: ') +
            (swap ? q.prompt : solution(q)),
        ),
      ].join('\n'),
    );
  return (
    <div className="study">
      <a className="back" href={href({ name: 'deck', id: deck.id })}>
        <ArrowLeft size={18} />
        {deck.title}
      </a>
      <section className="result">
        <canvas ref={canvas} className="shower" aria-hidden="true" />
        <motion.p
          className="result-score"
          initial={{ scale: 0.6, rotate: -8 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 260, damping: 14 }}
        >
          {score.correct}
          <span>/{score.total}</span>
        </motion.p>
        <h1 tabIndex={-1}>
          {score.correct === score.total
            ? tr('Every one right', 'Đúng tất cả')
            : isMastery
              ? tr('You got them all in the end', 'Cuối cùng bạn đã đúng hết')
              : tr('Test handed in', 'Đã nộp bài')}
        </h1>
        <p>
          {isMastery
            ? tr(
                `Right on the first try: ${percent}%. It took ${count(session.mastery?.attempts ?? 0, 'answer', 'answers', '')} to finish.`,
                `Đúng ngay lần đầu: ${percent}%. Bạn cần ${session.mastery?.attempts} lượt trả lời để hoàn thành.`,
              )
            : tr(`That is ${percent}%.`, `Đạt ${percent}%.`)}{' '}
          {tr(
            'Your review dates are updated: right answers wait longer, missed ones return within a minute.',
            'Lịch ôn đã cập nhật: câu đúng được giãn lịch, câu sai quay lại sau 1 phút.',
          )}
        </p>
        <div className="button-row center">
          {wrong.length > 0 ? (
            <button
              className="button primary"
              onClick={() => onRetry(wrong.map((q) => q.id))}
            >
              <RotateCcw size={17} />
              {tr(
                `Practise the ${wrong.length === 1 ? 'word' : wrong.length + ' words'} you missed`,
                `Ôn ${wrong.length} câu chưa đúng`,
              )}
            </button>
          ) : (
            <a className="button primary" href={href({ name: 'progress' })}>
              {tr('See my nest', 'Xem tổ của tôi')}
            </a>
          )}
          <button className="button" onClick={save}>
            <Download size={17} />
            {tr('Save results', 'Tải kết quả')}
          </button>
        </div>
      </section>
      <section className="sheet">
        <h2>{tr('Your answers', 'Câu trả lời của bạn')}</h2>
        <ul className="review-list">
          {session.questions.map((q) => {
            const ok = session.answers[q.id]?.correct;
            return (
              <li key={q.id} className={ok ? 'ok' : 'missed'}>
                {ok ? (
                  <CheckCircle2 size={22} aria-label={tr('Right', 'Đúng')} />
                ) : (
                  <XCircle size={22} aria-label={tr('Missed', 'Sai')} />
                )}
                <div>
                  <h3>{swap ? solution(q) : q.prompt}</h3>
                  <p>{swap ? q.prompt : solution(q)}</p>
                  {!ok && (
                    <p className="yours">
                      {tr('You answered: ', 'Bạn trả lời: ')}
                      {given(q)}
                    </p>
                  )}
                  {q.explanation && <p className="muted">{q.explanation}</p>}
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
