import { ArrowRight } from 'lucide-react';
import { useApp } from '@/components/app-context';
import { NestCanvas } from '@/components/nest-canvas';
import { modeName } from '@/components/quiz-session';
import { locale, tr } from '@/lib/i18n';
import { solution } from '@/lib/learning';
import { href } from '@/lib/router';
import { hardWords, libraryStats } from '@/lib/stats';
import { sessionScore } from '@/lib/storage';

export function ProgressScreen() {
  const { data, now } = useApp();
  const stats = libraryStats(data, now);
  const finished = data.sessions.filter((s) => s.finishedAt);
  const answered = finished.reduce((n, s) => n + s.questions.length, 0);
  const right = finished.reduce((n, s) => n + sessionScore(s).correct, 0);
  const hard = hardWords(data);
  const words = data.decks
    .flatMap((d) => d.questions.map((q) => q.prompt))
    .slice(0, 40);
  return (
    <div className="screen">
      <section className="nest-panel">
        <NestCanvas known={stats.known} words={words} />
        <div>
          <h1 tabIndex={-1}>{tr('Your nest', 'Tổ của bạn')}</h1>
          <dl className="numbers">
            <div>
              <dt>{tr('Remembered', 'Đã nhớ')}</dt>
              <dd>
                {stats.known}
                <small>/{stats.total}</small>
              </dd>
            </div>
            {answered > 0 && (
              <div>
                <dt>{tr('Right first time', 'Đúng ngay lần đầu')}</dt>
                <dd>{Math.round((right / answered) * 100)}%</dd>
              </div>
            )}
            <div>
              <dt>{tr('Sessions finished', 'Lượt đã xong')}</dt>
              <dd>{finished.length}</dd>
            </div>
          </dl>
        </div>
      </section>
      <div className="two">
        <section className="sheet">
          <div className="section-head">
            <h2>{tr('Words you missed', 'Từ hay sai')}</h2>
            {hard.length > 0 && (
              <a
                className="button primary"
                href={href({ name: 'review', only: 'hard' })}
              >
                {tr('Practise these', 'Luyện các từ này')}
              </a>
            )}
          </div>
          {hard.length ? (
            <ul className="hard-list">
              {hard.slice(0, 12).map(({ deck, question, wrong }) => (
                <li key={deck.id + question.id}>
                  <b>{question.prompt}</b>
                  <span>{solution(question)}</span>
                  <small>
                    {tr(
                      wrong === 1 ? 'missed once' : `missed ${wrong} times`,
                      `sai ${wrong} lần`,
                    )}
                  </small>
                </li>
              ))}
            </ul>
          ) : (
            <p className="empty">
              {tr(
                'Words you get wrong in a quiz will collect here.',
                'Những từ bạn trả lời sai trong quiz sẽ nằm ở đây.',
              )}
            </p>
          )}
        </section>
        <section className="sheet">
          <div className="section-head">
            <h2>{tr('Recent sessions', 'Lượt học gần đây')}</h2>
          </div>
          {data.sessions.length ? (
            <ul className="history">
              {data.sessions.map((s) => {
                const score = sessionScore(s);
                return (
                  <li key={s.id}>
                    <a href={href({ name: 'session', id: s.id })}>
                      <span>
                        <b>
                          {data.decks.find((d) => d.id === s.deckId)?.title}
                        </b>
                        <small>
                          {modeName(s.mode)},{' '}
                          {new Date(s.startedAt).toLocaleString(locale(), {
                            dateStyle: 'medium',
                            timeStyle: 'short',
                          })}
                        </small>
                      </span>
                      <span className="history-score">
                        {s.finishedAt
                          ? score.correct + '/' + score.total
                          : tr('Continue', 'Tiếp tục')}
                        <ArrowRight size={17} />
                      </span>
                    </a>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="empty">
              {tr(
                'Finish a quiz, typing drill or test to see it here.',
                'Hoàn thành một lượt quiz, luyện gõ hoặc kiểm tra để thấy kết quả ở đây.',
              )}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
