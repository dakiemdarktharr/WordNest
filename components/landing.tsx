import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Story } from '@/components/scene/story';
import { useApp } from '@/components/app-context';
import { Mark } from '@/components/controls';
import { reducedMotion } from '@/components/nest-canvas';
import { getLang, tr } from '@/lib/i18n';
import {
  emptyReview,
  normalize,
  parseTxt,
  schedule,
  solution,
  type Review,
} from '@/lib/learning';
import { go } from '@/lib/router';
import { sampleDeck } from '@/lib/samples';

const NOTE = {
  en: 'resilient :: able to recover quickly\ncurious :: eager to know more\nthoughtful :: showing care for others\nembrace :: to accept something gladly\nmeaningful :: full of purpose\naccomplish :: to finish something well\nconsistent :: always the same way',
  vi: 'resilient :: kiên cường\ncurious :: tò mò, ham tìm hiểu\nthoughtful :: chu đáo\nembrace :: đón nhận\nmeaningful :: có ý nghĩa\naccomplish :: hoàn thành, đạt được\nconsistent :: nhất quán, đều đặn',
};
const RELEASES = 'https://github.com/dakiemdarktharr/WordNest/releases/latest';
const stairLabels = () => [
  tr('1 min', '1 phút'),
  tr('10 min', '10 phút'),
  tr('1 day', '1 ngày'),
  tr('4 days', '4 ngày'),
  tr('11 days', '11 ngày'),
  tr('1 month', '1 tháng'),
  tr('3 months', '3 tháng'),
];
export function inWords(days: number) {
  const minutes = Math.round(days * 1440);
  const say = (n: number, one: string, many: string, vi: string) =>
    n + ' ' + tr(n === 1 ? one : many, vi);
  if (minutes < 60) return say(minutes, 'minute', 'minutes', 'phút');
  if (minutes < 1440)
    return say(Math.round(minutes / 60), 'hour', 'hours', 'giờ');
  if (days < 60) return say(Math.round(days), 'day', 'days', 'ngày');
  if (days < 700)
    return say(Math.round(days / 30.4), 'month', 'months', 'tháng');
  return say(Math.round(days / 365), 'year', 'years', 'năm');
}
export const ratingNames = () => [
  tr('Again', 'Chưa nhớ'),
  tr('Hard', 'Khó'),
  tr('Good', 'Đã nhớ'),
  tr('Easy', 'Rất dễ'),
];

export function Landing() {
  const { data, addDeck, openImport } = useApp();
  const lang = getLang();
  const [note, setNote] = useState(NOTE[lang]);
  const [noteLang, setNoteLang] = useState(lang);
  if (noteLang !== lang) {
    // Untouched sample text follows the language switch; typed text stays.
    setNoteLang(lang);
    if (note === NOTE[noteLang]) setNote(NOTE[lang]);
  }
  const parsed = useMemo(() => parseTxt(note), [note]);
  const pairs = useMemo(
    () =>
      parsed.questions.map((q) => ({ word: q.prompt, meaning: solution(q) })),
    [parsed],
  );
  const canvas = useRef<HTMLCanvasElement>(null);
  const story = useRef<Story | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const [focus, setFocus] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const latest = useRef({ pairs, setFlipped });
  useEffect(() => {
    latest.current = { pairs, setFlipped };
    if (pairs.length) story.current?.setWords(pairs.slice(0, 7));
  }, [pairs]);
  useEffect(() => {
    story.current?.setLabels(stairLabels());
  }, [lang]);
  useEffect(() => {
    story.current?.setFocus(focus, flipped);
  }, [focus, flipped]);
  const measure = useCallback(() => {
    const el = root.current;
    if (!el || !story.current) return;
    const vh = window.innerHeight;
    const scenes = [...el.querySelectorAll<HTMLElement>('.scene')];
    let p = 0;
    scenes.forEach((scene, i) => {
      // A scene holds still while its text is pinned, then hands over to the
      // next one across exactly one screen of scrolling.
      if (i === scenes.length - 1) return;
      const left = scene.getBoundingClientRect().bottom - vh;
      p += Math.min(1, Math.max(0, -left / vh));
    });
    story.current.setProgress(p);
    // Text steps back while the 3D scene is moving, so they never collide.
    // On narrow windows it scrolls through the objects, so it leaves sooner.
    const gone = window.innerWidth < 900 ? 0.26 : 0.5;
    scenes.forEach((scene, i) => {
      const text = scene.querySelector<HTMLElement>('.scene-text');
      const far = Math.abs(p - i);
      if (text)
        text.style.opacity = String(
          Math.min(1, Math.max(0, (gone - far) / (gone * 0.7))),
        );
    });
  }, []);
  useEffect(() => {
    let live = true;
    void import('@/components/scene/story')
      .then((m) => {
        if (!live || !canvas.current) return;
        const s = new m.Story(canvas.current, reducedMotion(), {
          onFlip: (v) => latest.current.setFlipped(v),
        });
        story.current = s;
        void s.start(latest.current.pairs.slice(0, 7), stairLabels());
        measure();
      })
      .catch(() => root.current?.classList.add('no-3d'));
    window.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);
    return () => {
      live = false;
      window.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
      story.current?.dispose();
      story.current = null;
    };
  }, [measure]);
  const returning = data.decks.length > 0;
  return (
    <div className="story" ref={root}>
      <canvas ref={canvas} className="story-canvas" aria-hidden="true" />
      <section className="scene on-cobalt">
        <div className="scene-bg" />
        <div className="scene-text hero-text">
          <h1>
            {tr(
              'Paste a word list. Learn it by heart.',
              'Dán danh sách từ. Nhớ thật lâu.',
            )}
          </h1>
          <div className="button-row">
            {returning ? (
              <button
                className="button yolk big"
                onClick={() => go({ name: 'library' })}
              >
                {tr('Open my library', 'Mở thư viện của tôi')}
              </button>
            ) : (
              <button
                className="button yolk big"
                onClick={() => addDeck(sampleDeck('everyday'))}
              >
                {tr('Try a sample deck', 'Thử bộ từ mẫu')}
              </button>
            )}
            <button className="button ghost big" onClick={openImport}>
              {tr('Import my list', 'Nhập danh sách của tôi')}
            </button>
          </div>
        </div>
      </section>

      <section className="scene on-sky">
        <div className="scene-bg" />
        <div className="scene-text">
          <h2>{tr('Write it like a note', 'Viết như ghi chú')}</h2>
          <div className="notepad">
            <textarea
              aria-label={tr('Your word list', 'Danh sách từ của bạn')}
              value={note}
              rows={7}
              maxLength={4000}
              spellCheck={false}
              onChange={(e) => {
                setNote(e.target.value);
                setFocus(0);
                setFlipped(false);
              }}
            />
          </div>
          <div className="button-row">
            <button
              className="button primary big"
              disabled={!pairs.length || parsed.errors.length > 0}
              onClick={() =>
                addDeck({
                  id: crypto.randomUUID(),
                  title: tr('My first list', 'Danh sách đầu tiên'),
                  questions: parsed.questions,
                  source: note,
                  createdAt: Date.now(),
                })
              }
            >
              {tr(
                `Study ${pairs.length === 1 ? 'this word' : `these ${pairs.length} words`}`,
                `Học ${pairs.length} từ này`,
              )}
            </button>
            {parsed.errors[0] && (
              <output className="note-error">
                {tr('Line ', 'Dòng ')}
                {parsed.errors[0].line}: {parsed.errors[0].message}
              </output>
            )}
          </div>
        </div>
      </section>

      <section className="scene on-yolk">
        <div className="scene-bg" />
        <Practice
          pairs={pairs.slice(0, 7)}
          focus={Math.min(focus, Math.max(0, pairs.length - 1))}
          flipped={flipped}
          onFlip={setFlipped}
          onNext={() => {
            setFlipped(false);
            setFocus((f) => (f + 1) % Math.min(7, Math.max(1, pairs.length)));
          }}
          onRight={() => story.current?.celebrate()}
        />
      </section>

      <section className="scene on-ink">
        <div className="scene-bg" />
        <Spacing
          onInterval={(d) => story.current?.setInterval(d)}
          word={pairs[focus]?.word ?? 'resilient'}
        />
      </section>

      <section className="scene on-cobalt last">
        <div className="scene-bg" />
        <div className="scene-text closing">
          <h2>{tr('Your words stay on this device', 'Từ của bạn nằm trên máy này')}</h2>
          <div className="button-row center">
            <button
              className="button yolk big"
              onClick={() => go({ name: 'library' })}
            >
              {tr('Open my library', 'Mở thư viện của tôi')}
            </button>
            <a
              className="button ghost big"
              href={RELEASES}
              target="_blank"
              rel="noreferrer"
            >
              {tr('Download for Windows or Mac', 'Tải cho Windows hoặc Mac')}
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}

type Way = 'flip' | 'choose' | 'type';
function Practice({
  pairs,
  focus,
  flipped,
  onFlip,
  onNext,
  onRight,
}: {
  pairs: { word: string; meaning: string }[];
  focus: number;
  flipped: boolean;
  onFlip: (v: boolean) => void;
  onNext: () => void;
  onRight: () => void;
}) {
  const [way, setWay] = useState<Way>('choose');
  const [picked, setPicked] = useState<string | null>(null);
  const [typed, setTyped] = useState('');
  const [checked, setChecked] = useState(false);
  const pair = pairs[focus];
  const options = useMemo(() => {
    if (!pair) return [];
    const others = [
      ...new Set(
        [...pairs.slice(focus + 1), ...pairs.slice(0, focus)].map(
          (p) => p.meaning,
        ),
      ),
    ].filter((m) => normalize(m) !== normalize(pair.meaning));
    const list = others.slice(0, 2);
    list.splice((focus * 2 + 1) % 3, 0, pair.meaning);
    return list;
  }, [pairs, pair, focus]);
  const reset = () => {
    setPicked(null);
    setTyped('');
    setChecked(false);
  };
  const next = () => {
    reset();
    onNext();
  };
  // An edited note or a language switch changes the question under the answer.
  const question = JSON.stringify([pairs, focus]);
  const [asked, setAsked] = useState(question);
  if (asked !== question) {
    setAsked(question);
    reset();
  }
  useEffect(() => {
    // Typing keeps the meaning side up, also after the note changed.
    if (way === 'type') onFlip(true);
  }, [way, question, onFlip]);
  if (!pair)
    return (
      <div className="scene-text">
        <h2>{tr('Practise it your way', 'Luyện theo cách của bạn')}</h2>
        <p className="try-question">
          {tr(
            'Add a word to the note above first.',
            'Hãy thêm một từ vào ghi chú phía trên trước.',
          )}
        </p>
      </div>
    );
  const typedRight = normalize(typed) === normalize(pair.word);
  const done =
    way === 'choose' ? picked !== null : way === 'type' ? checked : flipped;
  const right =
    way === 'choose'
      ? picked === pair.meaning
      : way === 'type'
        ? typedRight
        : true;
  return (
    <div className="scene-text">
      <h2>{tr('Practise it your way', 'Luyện theo cách của bạn')}</h2>
      <fieldset
        className="ways"
        aria-label={tr('Ways to practise', 'Cách luyện')}
      >
        {(
          [
            ['choose', tr('Quiz', 'Quiz')],
            ['flip', tr('Flashcard', 'Flashcard')],
            ['type', tr('Typing', 'Luyện gõ')],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            aria-pressed={way === id}
            onClick={() => {
              setWay(id);
              reset();
              // Typing shows the meaning and asks for the word.
              onFlip(id === 'type');
            }}
          >
            {label}
          </button>
        ))}
      </fieldset>
      <div className="try">
        {way === 'choose' && (
          <>
            <p className="try-question">
              {tr('What does ', 'Từ ')}
              <b>{pair.word}</b>
              {tr(' mean?', ' nghĩa là gì?')}
            </p>
            {options.map((o) => (
              <button
                key={o}
                className={
                  'try-option ' +
                  (picked
                    ? o === pair.meaning
                      ? 'right'
                      : o === picked
                        ? 'wrong'
                        : 'quiet'
                    : '')
                }
                disabled={picked !== null}
                onClick={() => {
                  setPicked(o);
                  onFlip(true);
                  if (o === pair.meaning) onRight();
                }}
              >
                {o}
                {picked && o === pair.meaning && <Mark />}
              </button>
            ))}
          </>
        )}
        {way === 'flip' && (
          <>
            <p className="try-question">
              {flipped
                ? pair.meaning
                : tr(
                    `Say what “${pair.word}” means, then check.`,
                    `Nói nghĩa của “${pair.word}”, rồi kiểm tra.`,
                  )}
            </p>
            <button className="button primary" onClick={() => onFlip(!flipped)}>
              {tr('Turn the card', 'Lật thẻ')}
            </button>
          </>
        )}
        {way === 'type' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!typed.trim() || checked) return;
              setChecked(true);
              onFlip(false);
              if (typedRight) onRight();
            }}
          >
            <p className="try-question">
              {tr('Which word means ', 'Từ nào có nghĩa là ')}
              <b>{pair.meaning}</b>?
            </p>
            <div className="try-type">
              <input
                type="text"
                aria-label={tr('Type the word', 'Gõ từ')}
                value={typed}
                readOnly={checked}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                placeholder={pair.word[0] + '…'}
                onChange={(e) => setTyped(e.target.value)}
              />
              {!checked && (
                <button
                  className="button primary"
                  type="submit"
                  disabled={!typed.trim()}
                >
                  {tr('Check', 'Kiểm tra')}
                </button>
              )}
            </div>
          </form>
        )}
        <div className="try-result" aria-live="polite">
          {done && (
            <>
              <span>
                {way === 'flip'
                  ? tr(
                      'That is the back of the card.',
                      'Đó là mặt sau của thẻ.',
                    )
                  : right
                    ? tr('Right.', 'Chính xác.')
                    : tr(
                        `Not quite. It is “${way === 'type' ? pair.word : pair.meaning}”.`,
                        `Chưa đúng. Đáp án là “${way === 'type' ? pair.word : pair.meaning}”.`,
                      )}
              </span>
              <button
                className="button"
                onClick={() => {
                  next();
                  if (way === 'type') onFlip(true);
                }}
              >
                {tr('Next word', 'Từ tiếp theo')}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function Spacing({
  onInterval,
  word,
}: {
  onInterval: (days: number) => void;
  word: string;
}) {
  const [review, setReview] = useState<Review>(() => ({
    ...emptyReview(),
    interval: 1,
    repetitions: 1,
  }));
  return (
    <div className="scene-text">
      <h2>{tr('See it again at the right moment', 'Gặp lại đúng lúc')}</h2>
      <p className="try-question">
        {tr(
          `How well did you know “${word}”?`,
          `Bạn nhớ “${word}” đến đâu?`,
        )}
      </p>
      <div className="rate-row">
        {ratingNames().map((label, i) => {
          const next = schedule(review, i as 0 | 1 | 2 | 3, 0);
          return (
            <button
              key={label}
              className={'rating rating-' + i}
              onClick={() => {
                setReview(next);
                onInterval(next.interval);
              }}
            >
              <b>{label}</b>
              <span>{inWords(next.interval)}</span>
            </button>
          );
        })}
      </div>
      <p className="comes-back" aria-live="polite">
        {tr('Comes back in ', 'Gặp lại sau ')}
        <b>{inWords(review.interval)}</b>
      </p>
    </div>
  );
}
