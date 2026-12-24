import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Download,
  Keyboard,
  Layers,
  ListChecks,
  Puzzle,
  Search,
  ShieldQuestion,
  Trash2,
} from 'lucide-react';
import { useApp } from '@/components/app-context';
import {
  Mark,
  Pack,
  Pick,
  Speak,
  StarButton,
  Toggle,
} from '@/components/controls';
import { modeName } from '@/components/quiz-session';
import { tr } from '@/lib/i18n';
import { normalize, solution, type Deck, type Session } from '@/lib/learning';
import { go, href } from '@/lib/router';
import { deckStats, isKnown } from '@/lib/stats';
import { download } from '@/lib/storage';

type Way = 'cards' | 'practice' | 'write' | 'match' | 'test';
const available = (deck: Deck, way: Way) =>
  way === 'write'
    ? deck.questions.filter(
        (q) => q.choices.filter((c) => c.correct).length === 1,
      ).length
    : deck.questions.length;

export function DeckScreen({ deck }: { deck: Deck }) {
  const { data, now, start, askDelete } = useApp();
  const [way, setWay] = useState<Way>('cards');
  const [amount, setAmount] = useState<number | null>(null);
  const [random, setRandom] = useState(true);
  const [minutes, setMinutes] = useState('0');
  const [reverse, setReverse] = useState(true);
  const [find, setFind] = useState('');
  const max = available(deck, way);
  const amountNow = amount ?? Math.min(20, max);
  const valid =
    Number.isInteger(amountNow) && amountNow >= 1 && amountNow <= max;
  const stats = deckStats(data, deck, now);
  const tone = data.decks.length - 1 - data.decks.indexOf(deck);
  const ways = [
    {
      id: 'cards',
      icon: <Layers />,
      name: tr('Flashcards', 'Flashcard'),
      go: tr('Start flashcards', 'Bắt đầu flashcard'),
    },
    {
      id: 'practice',
      icon: <ListChecks />,
      name: tr('Quiz', 'Quiz'),
      go: tr('Start quiz', 'Bắt đầu quiz'),
    },
    {
      id: 'write',
      icon: <Keyboard />,
      name: tr('Typing', 'Luyện gõ'),
      go: tr('Start typing', 'Bắt đầu luyện gõ'),
    },
    {
      id: 'match',
      icon: <Puzzle />,
      name: tr('Matching', 'Ghép cặp'),
      go: tr('Start matching', 'Bắt đầu ghép cặp'),
    },
    {
      id: 'test',
      icon: <ShieldQuestion />,
      name: tr('Test', 'Kiểm tra'),
      go: tr('Start test', 'Bắt đầu kiểm tra'),
    },
  ] as const;
  const current = ways.find((w) => w.id === way)!;
  const timed = way === 'practice' || way === 'write' || way === 'test';
  const begin = () => {
    if (way === 'cards' || way === 'match')
      return go({ name: way, id: deck.id });
    start(deck, {
      mode: way as Session['mode'],
      count: amountNow,
      random,
      minutes: way === 'test' ? Number(minutes) : 0,
      reverse,
    });
  };
  const open = data.sessions
    .filter((s) => s.deckId === deck.id && !s.finishedAt)
    .slice(0, 2);
  const found = deck.questions.filter((q) =>
    normalize(q.prompt + ' ' + solution(q)).includes(normalize(find)),
  );
  return (
    <div className="screen">
      <a className="back" href={href({ name: 'library' })}>
        <ArrowLeft size={18} />
        {tr('Library', 'Thư viện')}
      </a>
      <section className="deck-top">
        <div className="deck-side">
          <Pack size={stats.total} tone={tone}>
            {deck.title}
          </Pack>
        </div>
        <div className="deck-main">
          <h1 tabIndex={-1}>{deck.title}</h1>
          <dl className="facts">
            <div>
              <dt>{tr('words', 'từ')}</dt>
              <dd>{stats.total}</dd>
            </div>
            <div>
              <dt>{tr('remembered', 'đã nhớ')}</dt>
              <dd>{stats.known}</dd>
            </div>
            <div>
              <dt>{tr('to study', 'cần học')}</dt>
              <dd>{stats.due + stats.fresh}</dd>
            </div>
          </dl>
          {open.map((s) => (
            <a
              className="resume"
              key={s.id}
              href={href({ name: 'session', id: s.id })}
            >
              <span>
                {tr('Unfinished: ', 'Đang làm dở: ')}
                <b>{modeName(s.mode)}</b>,{' '}
                {tr(
                  `${Object.keys(s.answers).length} of ${s.questions.length} answered`,
                  `đã trả lời ${Object.keys(s.answers).length} / ${s.questions.length} câu`,
                )}
              </span>
              <b>
                {tr('Continue', 'Tiếp tục')}
                <ArrowRight size={18} />
              </b>
            </a>
          ))}
          <fieldset
            className="ways-grid"
            aria-label={tr('How to study', 'Cách học')}
          >
            {ways.map((w) => (
              <label key={w.id} className="way">
                <input
                  type="radio"
                  name="way"
                  className="sr-only"
                  checked={way === w.id}
                  onChange={() => {
                    setWay(w.id);
                    setAmount(null);
                  }}
                />
                {w.icon}
                <b>{w.name}</b>
              </label>
            ))}
          </fieldset>
          <div className="setup">
            {timed && (
              <div className="setup-options">
                <label className="field inline-field">
                  {tr('Questions', 'Số câu')}
                  <input
                    type="number"
                    min={1}
                    max={max}
                    step={1}
                    value={amountNow || ''}
                    aria-describedby="amount-help"
                    aria-invalid={!valid}
                    onChange={(e) =>
                      setAmount(
                        e.target.value === '' ? 0 : Number(e.target.value),
                      )
                    }
                  />
                </label>
                {way === 'test' && (
                  <div className="field inline-field">
                    {tr('Time', 'Thời gian')}
                    <Pick
                      label={tr('Time limit', 'Thời gian kiểm tra')}
                      value={minutes}
                      onChange={setMinutes}
                      options={['0', '5', '10', '20', '30'].map((m) => ({
                        value: m,
                        label:
                          m === '0'
                            ? tr('No limit', 'Không giới hạn')
                            : tr(m + ' minutes', m + ' phút'),
                      }))}
                    />
                  </div>
                )}
                <Toggle
                  checked={random}
                  onChange={setRandom}
                  label={tr('Shuffle', 'Trộn câu hỏi')}
                />
                {way === 'write' && (
                  <Toggle
                    checked={reverse}
                    onChange={setReverse}
                    label={tr('Show meaning, type word', 'Hiện nghĩa, gõ từ')}
                  />
                )}
                <p
                  id="amount-help"
                  className={'hint ' + (valid ? 'sr-only' : 'bad')}
                >
                  {max
                    ? tr(
                        `Choose a whole number from 1 to ${max}.`,
                        `Nhập số nguyên từ 1 đến ${max}.`,
                      )
                    : tr(
                        'No word in this deck works with typing.',
                        'Bộ này chưa có câu phù hợp để luyện gõ.',
                      )}
                </p>
              </div>
            )}
            <button
              className="button primary big"
              disabled={timed && !valid}
              onClick={begin}
            >
              {current.go}
            </button>
          </div>
        </div>
      </section>
      <div className="section-head">
        <h2>{tr('Words', 'Danh sách từ')}</h2>
        <div className="search">
          <Search size={18} />
          <input
            type="search"
            aria-label={tr('Find a word', 'Tìm trong bộ từ')}
            placeholder={tr('Find a word or meaning', 'Tìm từ hoặc nghĩa')}
            value={find}
            onChange={(e) => setFind(e.target.value)}
          />
        </div>
      </div>
      <ul className="words">
        {found.map((q) => {
          const known = isKnown(data, deck, q);
          return (
            <li key={q.id} className={known ? 'known' : ''}>
              <span
                className="known-mark"
                title={
                  known
                    ? tr('Remembered', 'Đã nhớ')
                    : tr('Still learning', 'Đang học')
                }
              >
                <Mark size={18} />
                <span className="sr-only">
                  {known
                    ? tr('Remembered', 'Đã nhớ')
                    : tr('Still learning', 'Đang học')}
                </span>
              </span>
              <b>{q.prompt}</b>
              <span className="word-meaning">
                {solution(q)}
                {q.explanation && <small>{q.explanation}</small>}
              </span>
              <span className="word-tools">
                <Speak text={q.prompt} />
                <StarButton deckId={deck.id} id={q.id} word={q.prompt} />
              </span>
            </li>
          );
        })}
      </ul>
      {!found.length && (
        <p className="empty">
          {tr('No word matches that.', 'Không có từ nào khớp.')}
        </p>
      )}
      <div className="deck-manage">
        <button
          className="text-button"
          onClick={() =>
            download(
              deck.title.replace(/[\\/:*?"<>|]/g, '-') + '.txt',
              deck.source,
            )
          }
        >
          <Download size={17} />
          {tr('Save as a text file', 'Tải TXT bộ từ')}
        </button>
        <button
          className="text-button danger"
          onClick={() => askDelete(deck.id)}
        >
          <Trash2 size={17} />
          {tr('Delete deck', 'Xóa bộ từ')}
        </button>
      </div>
    </div>
  );
}
