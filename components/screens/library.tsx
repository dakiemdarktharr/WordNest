import { useState } from 'react';
import { motion } from 'motion/react';
import { FileUp, PencilLine, Search } from 'lucide-react';
import { useApp } from '@/components/app-context';
import { Mark, Pack } from '@/components/controls';
import { NestCanvas } from '@/components/nest-canvas';
import { tr } from '@/lib/i18n';
import { normalize } from '@/lib/learning';
import { href } from '@/lib/router';
import { sampleDeck } from '@/lib/samples';
import { deckStats, libraryStats, REVIEW_SIZE } from '@/lib/stats';

export function LibraryScreen() {
  const { data, now, openImport, openCreate, addDeck } = useApp();
  const [search, setSearch] = useState('');
  const stats = libraryStats(data, now);
  const waiting = stats.due + stats.fresh;
  const sitting = Math.min(REVIEW_SIZE, waiting);
  const words = data.decks
    .flatMap((d) => d.questions.map((q) => q.prompt))
    .slice(0, 40);
  const shown = data.decks.filter((d) =>
    normalize(d.title).includes(normalize(search)),
  );
  if (!data.decks.length)
    return (
      <div className="screen">
        <section className="welcome">
          <div>
            <h1 tabIndex={-1}>
              {tr('Start your first deck', 'Tạo bộ từ đầu tiên')}
            </h1>
          </div>
          <div className="starts">
            <button
              className="start s-yolk"
              onClick={() => addDeck(sampleDeck('everyday'))}
            >
              <Mark size={34} />
              <b>{tr('Try 8 everyday words', 'Thử 8 từ mỗi ngày')}</b>
            </button>
            <button
              className="start s-white"
              onClick={() => addDeck(sampleDeck('design'))}
            >
              <Mark size={34} />
              <b>{tr('Try 10 design words', 'Thử 10 từ thiết kế')}</b>
            </button>
            <button className="start s-cobalt" onClick={openImport}>
              <FileUp size={34} />
              <b>{tr('Import a word list', 'Nhập danh sách từ')}</b>
            </button>
            <button className="start s-peri" onClick={openCreate}>
              <PencilLine size={34} />
              <b>{tr('Type in some words', 'Tự nhập từ')}</b>
            </button>
          </div>
        </section>
      </div>
    );
  return (
    <div className="screen">
      <section className="today">
        <div className="today-text">
          <h1 tabIndex={-1}>
            {waiting
              ? tr(
                  `${waiting} ${waiting === 1 ? 'word is' : 'words are'} ready for you`,
                  `${waiting} từ đang chờ bạn`,
                )
              : tr('You are all caught up', 'Bạn đã ôn xong hết')}
          </h1>
          {waiting > 0 && (
            <a className="button yolk big" href={href({ name: 'review' })}>
              {waiting > sitting
                ? tr(`Review the first ${sitting}`, `Ôn ${sitting} từ đầu tiên`)
                : tr(
                    sitting === 1
                      ? 'Review it now'
                      : `Review all ${sitting} now`,
                    `Ôn ngay ${sitting} từ`,
                  )}
            </a>
          )}
        </div>
        <a
          className="today-nest"
          href={href({ name: 'progress' })}
          aria-label={tr('Open my nest', 'Mở tổ của tôi')}
        >
          <NestCanvas known={stats.known} words={words} />
          <span className="nest-tag">
            {tr(
              `${stats.known} ${stats.known === 1 ? 'word' : 'words'} remembered`,
              `Đã nhớ ${stats.known} từ`,
            )}
          </span>
        </a>
      </section>
      <div className="section-head">
        <h2>{tr('Decks', 'Bộ từ')}</h2>
        <div className="inline">
          {data.decks.length > 5 && (
            <div className="search">
              <Search size={18} />
              <input
                type="search"
                aria-label={tr('Find a deck', 'Tìm bộ từ')}
                placeholder={tr('Find a deck', 'Tìm bộ từ')}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          )}
          <button className="button" onClick={openCreate}>
            <PencilLine size={18} />
            {tr('Type words', 'Tự nhập')}
          </button>
          <button className="button" onClick={openImport}>
            <FileUp size={18} />
            {tr('Import list', 'Nhập TXT')}
          </button>
        </div>
      </div>
      <ul className="decks">
        {shown.map((d) => {
          const s = deckStats(data, d, now);
          const tone = data.decks.length - 1 - data.decks.indexOf(d);
          return (
            <motion.li key={d.id} layout>
              <a href={href({ name: 'deck', id: d.id })} className="deck">
                <Pack size={s.total} tone={tone}>
                  {d.title}
                </Pack>
                <span className="deck-meta">
                  <b>
                    {tr(
                      `${s.total} ${s.total === 1 ? 'word' : 'words'}`,
                      `${s.total} từ`,
                    )}
                  </b>
                  <span>
                    {s.known === s.total
                      ? tr('all remembered', 'đã nhớ hết')
                      : tr(`${s.known} remembered`, `đã nhớ ${s.known}`)}
                  </span>
                </span>
                <span className="meter" aria-hidden="true">
                  <i style={{ width: (s.known / s.total) * 100 + '%' }} />
                </span>
              </a>
            </motion.li>
          );
        })}
      </ul>
      {!shown.length && (
        <p className="empty">
          {tr('No deck has that name.', 'Chưa có bộ từ khớp với tìm kiếm.')}
        </p>
      )}
      {!data.decks.some(
        (d) =>
          d.title === 'Words designers use' || d.title === 'Từ vựng thiết kế',
      ) &&
        data.decks.length < 3 && (
          <button
            className="text-button"
            onClick={() => addDeck(sampleDeck('design'))}
          >
            {tr(
              'Add the sample deck “Words designers use”',
              'Thêm bộ mẫu “Từ vựng thiết kế”',
            )}
          </button>
        )}
    </div>
  );
}
