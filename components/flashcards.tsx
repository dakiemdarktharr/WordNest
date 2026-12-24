import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotionConfig } from 'motion/react';
import { ArrowLeft, ArrowRight, Shuffle } from 'lucide-react';
import { useApp } from '@/components/app-context';
import { Mark, Pick, Speak, StarButton, Toggle } from '@/components/controls';
import { inWords, ratingNames } from '@/components/landing';
import { count, tr } from '@/lib/i18n';
import {
  emptyReview,
  reviewKey,
  schedule,
  shuffle,
  solution,
  type Deck,
} from '@/lib/learning';
import { go, href } from '@/lib/router';
import { hardWords, reviewQueue, type Item } from '@/lib/stats';

type Filter = 'all' | 'due' | 'starred';
/** Cards from one deck, or (without a deck) today's words from every deck. */
/** Lets the card shrink its text so the longest word stays in one piece. */
const longest = (text: string) =>
  ({
    '--len': Math.max(...text.split(/\s+/).map((w) => w.length), 1),
  }) as CSSProperties;
export function Flashcards({
  deck,
  hard = false,
}: {
  deck?: Deck;
  hard?: boolean;
}) {
  const { data, update } = useApp();
  const pick = (value: Filter): Item[] => {
    if (!deck)
      return hard
        ? hardWords(data).slice(0, 20)
        : reviewQueue(data, Date.now());
    return deck.questions
      .filter((q) => {
        const r = data.reviews[reviewKey(deck.id, q.id)];
        return (
          value === 'all' ||
          (value === 'starred' ? r?.starred : !r || r.due <= Date.now())
        );
      })
      .map((question) => ({ deck, question }));
  };
  const [filter, setFilter] = useState<Filter>('all');
  const [reverse, setReverse] = useState(false);
  const [queue, setQueue] = useState<Item[]>(() => pick('all'));
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [way, setWay] = useState(1);
  const dragged = useRef(false);
  const still = useReducedMotionConfig();
  const item = queue[index];
  const q = item?.question;
  const review = item
    ? (data.reviews[reviewKey(item.deck.id, item.question.id)] ?? emptyReview())
    : emptyReview();
  function rebuild(value: Filter, random = false) {
    const items = pick(value);
    setQueue(random ? shuffle(items) : items);
    setIndex(0);
    setFlipped(false);
    setFilter(value);
  }
  function move(delta: number, direction = delta) {
    setWay(direction);
    setIndex((i) => Math.max(0, Math.min(queue.length, i + delta)));
    setFlipped(false);
  }
  function rate(rating: 0 | 1 | 2 | 3) {
    if (!item || !flipped) return;
    const key = reviewKey(item.deck.id, item.question.id);
    if (
      update((d) => ({
        ...d,
        reviews: {
          ...d.reviews,
          [key]: schedule(d.reviews[key] ?? emptyReview(), rating, Date.now()),
        },
      }))
    )
      move(1, rating === 0 ? -1 : 1);
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (
        el.closest(
          'input,textarea,[role="combobox"],[role="switch"],[role="dialog"],[role="listbox"]',
        )
      )
        return;
      if (e.code === 'Space' && !el.closest('button,a')) {
        e.preventDefault();
        setFlipped((v) => !v);
      }
      if (e.key === 'ArrowRight') move(1);
      if (e.key === 'ArrowLeft') move(-1);
      if (['1', '2', '3', '4'].includes(e.key))
        rate((Number(e.key) - 1) as 0 | 1 | 2 | 3);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });
  const title = deck
    ? tr('Flashcards', 'Flashcard')
    : hard
      ? tr('Words you missed', 'Từ hay sai')
      : tr('Today’s words', 'Từ hôm nay');
  return (
    <div className="study">
      <a
        className="back"
        href={href(deck ? { name: 'deck', id: deck.id } : { name: 'library' })}
      >
        <ArrowLeft size={18} />
        {deck ? deck.title : tr('Library', 'Thư viện')}
      </a>
      <div className="study-head">
        <h1 tabIndex={-1}>{title}</h1>
        {deck && (
          <div className="inline">
            <Pick
              label={tr('Which cards', 'Lọc thẻ')}
              value={filter}
              onChange={(v) => rebuild(v as Filter)}
              options={[
                { value: 'all', label: tr('All cards', 'Tất cả thẻ') },
                { value: 'due', label: tr('Due now', 'Đến hạn ôn') },
                { value: 'starred', label: tr('Bookmarked', 'Đã đánh dấu') },
              ]}
            />
            <button
              className="icon-button"
              aria-label={tr('Shuffle cards', 'Trộn thẻ')}
              title={tr('Shuffle cards', 'Trộn thẻ')}
              onClick={() => rebuild(filter, true)}
            >
              <Shuffle size={19} />
            </button>
          </div>
        )}
      </div>
      <Pips
        done={index}
        total={queue.length}
        label={tr('Cards seen', 'Số thẻ đã xem')}
      />
      {q && item ? (
        <>
          <div className="flash-stage">
            <span className="flash-under two" />
            <span className="flash-under one" />
            <AnimatePresence initial={false} custom={way} mode="popLayout">
              <motion.div
                key={index + item.deck.id + q.id}
                className="flash-throw"
                custom={way}
                variants={{
                  enter: { scale: 0.94, y: 14, opacity: 0, zIndex: 0 },
                  rest: {
                    scale: 1,
                    y: 0,
                    x: 0,
                    opacity: 1,
                    rotate: 0,
                    zIndex: 0,
                  },
                  // With reduced motion a move is not animated, so the card
                  // would jump aside and fade there. Fade it where it is.
                  leave: (w: number) => ({
                    x: still ? 0 : w * 620,
                    rotate: still ? 0 : w * 16,
                    opacity: 0,
                    // It leaves on top and stays solid until it is clear of the
                    // next card, so two words are never mixed.
                    zIndex: 1,
                    transition: {
                      duration: 0.32,
                      ease: [0.5, 0, 0.8, 0.4],
                      opacity: still
                        ? { duration: 0.1 }
                        : { delay: 0.22, duration: 0.1 },
                    },
                  }),
                }}
                initial="enter"
                animate="rest"
                exit="leave"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                drag="x"
                dragSnapToOrigin
                dragElastic={0.7}
                dragConstraints={{ left: 0, right: 0 }}
                whileDrag={{ cursor: 'grabbing' }}
                onDragStart={() => {
                  dragged.current = true;
                }}
                onDragEnd={(_, info) => {
                  setTimeout(() => (dragged.current = false), 0);
                  if (Math.abs(info.offset.x) < 110) return;
                  const right = info.offset.x > 0;
                  if (flipped) rate(right ? 2 : 0);
                  else if (right) move(1);
                  else move(1, -1);
                }}
              >
                <button
                  className="flash-card"
                  aria-label={
                    flipped
                      ? tr('Turn back to the front', 'Lật về mặt trước')
                      : tr(
                          'Turn the card to see the answer',
                          'Lật để xem đáp án',
                        )
                  }
                  onClick={() => {
                    if (!dragged.current) setFlipped((v) => !v);
                  }}
                >
                  <motion.span
                    className="flash-turn"
                    initial={false}
                    animate={{ rotateY: flipped ? 180 : 0 }}
                    transition={{ type: 'spring', stiffness: 240, damping: 26 }}
                  >
                    <span className="flash-face front" aria-hidden={flipped}>
                      <Mark size={34} />
                      <span
                        className={
                          'flash-word ' + (reverse ? 'as-meaning' : '')
                        }
                        style={longest(reverse ? solution(q) : q.prompt)}
                      >
                        {reverse ? solution(q) : q.prompt}
                      </span>
                      <span className="pack-bar" />
                    </span>
                    <span
                      className="flash-face back-face"
                      aria-hidden={!flipped}
                    >
                      <Mark size={34} />
                      <span
                        className={
                          'flash-word ' + (reverse ? '' : 'as-meaning')
                        }
                        style={longest(reverse ? q.prompt : solution(q))}
                      >
                        {reverse ? q.prompt : solution(q)}
                      </span>
                      {q.explanation && (
                        <span className="flash-example">{q.explanation}</span>
                      )}
                      <span className="pack-bar" />
                    </span>
                  </motion.span>
                </button>
              </motion.div>
            </AnimatePresence>
          </div>
          <div className="flash-tools">
            <button
              className="icon-button"
              disabled={index === 0}
              aria-label={tr('Previous card', 'Thẻ trước')}
              onClick={() => move(-1)}
            >
              <ArrowLeft size={20} />
            </button>
            <Speak text={q.prompt} />
            <StarButton deckId={item.deck.id} id={q.id} word={q.prompt} />
            <button
              className="icon-button"
              aria-label={tr('Next card', 'Thẻ tiếp theo')}
              onClick={() => move(1)}
            >
              <ArrowRight size={20} />
            </button>
          </div>
          <div className="rate-zone">
            {flipped ? (
              <div className="rate-row">
                {ratingNames().map((label, i) => (
                  <button
                    key={label}
                    className={'rating rating-' + i}
                    onClick={() => rate(i as 0 | 1 | 2 | 3)}
                  >
                    <b>{label}</b>
                    <span>
                      {inWords(
                        schedule(review, i as 0 | 1 | 2 | 3, 0).interval,
                      )}
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <button
                className="button primary big wide"
                onClick={() => setFlipped(true)}
              >
                {tr('Show the answer', 'Xem đáp án')}
              </button>
            )}
          </div>
          <div className="study-foot">
            <p className="hint keys">
              {tr(
                'Space turns the card, arrow keys move, 1 to 4 rate it.',
                'Space để lật, phím mũi tên để chuyển thẻ, 1 đến 4 để đánh giá.',
              )}
            </p>
            <Toggle
              label={tr('Show the meaning first', 'Hiện nghĩa trước')}
              checked={reverse}
              onChange={(v) => {
                setReverse(v);
                setFlipped(false);
              }}
            />
          </div>
        </>
      ) : (
        <div className="finish">
          <span className="finish-star">
            <Mark size={72} />
          </span>
          <h2>
            {queue.length
              ? tr(
                  `${count(queue.length, 'card', 'cards', 'thẻ')} done`,
                  `Xong ${queue.length} thẻ`,
                )
              : deck
                ? tr('No cards in this group', 'Chưa có thẻ trong nhóm này')
                : tr('Nothing to review right now', 'Hiện chưa có từ cần ôn')}
          </h2>
          <p>
            {tr(
              'The cards you rated will come back when they are due.',
              'Các thẻ bạn đã đánh giá sẽ quay lại khi đến hạn.',
            )}
          </p>
          <div className="button-row center">
            {deck ? (
              <button className="button" onClick={() => rebuild('all')}>
                {tr('Go through all cards', 'Xem lại tất cả')}
              </button>
            ) : (
              !hard &&
              queue.length > 0 && (
                <button className="button" onClick={() => rebuild('all')}>
                  {tr('Check for more words', 'Tìm thêm từ cần ôn')}
                </button>
              )
            )}
            <button
              className="button primary"
              onClick={() =>
                go(deck ? { name: 'deck', id: deck.id } : { name: 'progress' })
              }
            >
              {deck
                ? tr('Back to the deck', 'Về bộ từ')
                : tr('See my nest', 'Xem tổ của tôi')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
/** Progress as a row of small cards; a plain bar once there are too many. */
export function Pips({
  done,
  total,
  label,
}: {
  done: number;
  total: number;
  label: string;
}) {
  const value = Math.min(done, total);
  return (
    <div className="pips-row">
      <progress
        className="sr-only"
        aria-label={label}
        max={total}
        value={value}
      />
      <div className={'pips ' + (total > 30 ? 'dense' : '')} aria-hidden="true">
        {total > 30 ? (
          <i style={{ width: (value / total) * 100 + '%' }} />
        ) : (
          Array.from({ length: total }, (_, i) => (
            <i key={i} className={i < value ? 'on' : ''} />
          ))
        )}
      </div>
      <span>
        {value} / {total}
      </span>
    </div>
  );
}
