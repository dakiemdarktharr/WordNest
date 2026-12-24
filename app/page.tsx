import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { ChartNoAxesColumn, CircleHelp, Layers, X } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogCancel,
} from '@/components/ui/alert-dialog';
import {
  AppContext,
  type AppContextValue,
  type StartOptions,
} from '@/components/app-context';
import { DeckCreator } from '@/components/deck-creator';
import { Flashcards } from '@/components/flashcards';
import { Importer } from '@/components/importer';
import { Landing } from '@/components/landing';
import { MatchGame } from '@/components/match-game';
import { QuizSession } from '@/components/quiz-session';
import { DeckScreen } from '@/components/screens/deck';
import { HelpScreen } from '@/components/screens/help';
import { LibraryScreen } from '@/components/screens/library';
import { ProgressScreen } from '@/components/screens/progress';
import { ThemeToggle } from '@/components/theme-toggle';
import { usePageTools } from '@/components/use-page-tools';
import { useStudyData } from '@/components/use-study-data';
import { getLang, setLang, subscribeLang, tr } from '@/lib/i18n';
import { makeSession, type Deck, type StudyData } from '@/lib/learning';
import { go, href, parseRoute, useHash, type Route } from '@/lib/router';
import { libraryStats } from '@/lib/stats';
import { download, parseBackup, STORAGE_KEY } from '@/lib/storage';

const same = (a: string, b: string) =>
  a.replace(/\r\n?/g, '\n').trim() === b.replace(/\r\n?/g, '\n').trim();
const today = () => new Date().toISOString().slice(0, 10);
const subscribeOnline = (changed: () => void) => {
  window.addEventListener('online', changed);
  window.addEventListener('offline', changed);
  return () => {
    window.removeEventListener('online', changed);
    window.removeEventListener('offline', changed);
  };
};

export default function App() {
  const lang = useSyncExternalStore(subscribeLang, getLang);
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine);
  const hash = useHash();
  const { data, ready, storageError, update, restore } = useStudyData();
  const [importOpen, setImportOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [pendingBackup, setPendingBackup] = useState<StudyData | null>(null);
  const backupInput = useRef<HTMLInputElement>(null);
  const main = useRef<HTMLElement>(null);
  const [now, setNow] = useState(() => Date.now());
  const route = useMemo<Route>(() => {
    const r = parseRoute(hash);
    // The desktop app opens straight into the library.
    return r.name === 'home' && window.wordnestDesktop
      ? { name: 'library' }
      : r;
  }, [hash]);
  const session =
    route.name === 'session'
      ? data.sessions.find((s) => s.id === route.id)
      : undefined;
  const deckId =
    route.name === 'session'
      ? session?.deckId
      : 'id' in route
        ? route.id
        : undefined;
  const deck = data.decks.find((d) => d.id === deckId);

  useEffect(
    () => window.wordnestDesktop?.onImport(() => setImportOpen(true)),
    [],
  );
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 6000);
    return () => clearTimeout(timer);
  }, [notice]);
  usePageTools(data.decks, () => setImportOpen(true));

  const title =
    route.name === 'home'
      ? tr(
          'WordNest: learn any word list by heart',
          'WordNest: nhớ mọi danh sách từ',
        )
      : (deck?.title ??
          {
            library: tr('Library', 'Thư viện'),
            progress: tr('Your nest', 'Tổ của bạn'),
            help: tr('Help', 'Trợ giúp'),
            review: tr('Review', 'Ôn tập'),
          }[route.name as 'library'] ??
          'WordNest') + ' | WordNest';
  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = title;
  }, [lang, title]);

  const lastHash = useRef(hash);
  function arrived() {
    // Runs once the new screen is in place: start at the top, and tell screen
    // readers where they are.
    if (lastHash.current === window.location.hash) return;
    lastHash.current = window.location.hash;
    window.scrollTo(0, 0);
    main.current
      ?.querySelector<HTMLElement>('h1')
      ?.focus({ preventScroll: true });
  }
  function addDeck(next: Deck) {
    const duplicate = data.decks.find((d) => same(d.source, next.source));
    if (duplicate) {
      setNotice(
        tr(
          'You already have this deck. Your progress is still here.',
          'Bộ này đã có trong thư viện. Tiến độ được giữ nguyên.',
        ),
      );
      go({ name: 'deck', id: duplicate.id });
      return true;
    }
    if (data.decks.length >= 200) {
      setNotice(
        tr(
          'The library holds 200 decks and is full. Delete one to add another.',
          'Thư viện đã có 200 bộ. Hãy xóa bớt trước khi nhập.',
        ),
      );
      return false;
    }
    if (!update((d) => ({ ...d, decks: [next, ...d.decks] }))) return false;
    go({ name: 'deck', id: next.id });
    return true;
  }
  function start(from: Deck, o: StartOptions) {
    const next = makeSession(
      from,
      o.mode,
      o.onlyIds?.length ?? o.count,
      o.random,
      o.minutes,
      o.reverse,
      o.onlyIds,
    );
    if (
      !next.questions.length ||
      (next.mode !== 'write' &&
        next.questions.some((q) => q.choices.length < 2))
    ) {
      setNotice(
        tr(
          'A quiz needs at least two words with different meanings. Flashcards and typing still work.',
          'Quiz cần ít nhất hai nghĩa khác nhau. Bạn vẫn có thể học flashcard hoặc luyện gõ.',
        ),
      );
      return;
    }
    if (update((d) => ({ ...d, sessions: [next, ...d.sessions].slice(0, 30) })))
      go({ name: 'session', id: next.id });
  }
  function removeDeck() {
    const gone = deleteId;
    if (!gone) return;
    if (
      update((d) => ({
        ...d,
        decks: d.decks.filter((x) => x.id !== gone),
        sessions: d.sessions.filter((s) => s.deckId !== gone),
        reviews: Object.fromEntries(
          Object.entries(d.reviews).filter(
            ([key]) => !key.startsWith(gone + ':'),
          ),
        ),
      }))
    ) {
      setDeleteId(null);
      setNotice(tr('Deck deleted.', 'Đã xóa bộ từ.'));
      go({ name: 'library' }, true);
    }
  }
  async function readBackup(file?: File) {
    if (!file) return;
    try {
      if (file.size > 12_000_000)
        throw new Error(
          tr('A backup can be up to 12 MB.', 'Bản sao lưu tối đa 12 MB.'),
        );
      setPendingBackup(parseBackup(await file.text()));
    } catch (e) {
      setNotice(
        e instanceof Error && !(e instanceof SyntaxError)
          ? e.message
          : tr(
              'That file is not a WordNest backup.',
              'Đây không phải bản sao lưu WordNest.',
            ),
      );
    }
  }
  const exportBackup = (name = 'wordnest-backup-' + today() + '.json') =>
    download(name, JSON.stringify(data, null, 2), 'application/json');
  const app: AppContextValue = {
    data,
    now,
    update,
    addDeck,
    start,
    openImport: () => setImportOpen(true),
    openCreate: () => setCreateOpen(true),
    askDelete: setDeleteId,
    notify: setNotice,
    exportBackup: () => exportBackup(),
    importBackup: () => backupInput.current?.click(),
  };
  const stats = libraryStats(data, now);
  const waiting = stats.due + stats.fresh;
  const home = route.name === 'home';
  const tabs = [
    {
      name: 'library',
      label: tr('Library', 'Thư viện'),
      icon: <Layers size={20} />,
    },
    {
      name: 'progress',
      label: tr('My nest', 'Tổ của tôi'),
      icon: <ChartNoAxesColumn size={20} />,
    },
    {
      name: 'help',
      label: tr('Help', 'Trợ giúp'),
      icon: <CircleHelp size={20} />,
    },
  ] as const;
  const activeTab = ['deck', 'cards', 'match', 'session', 'review'].includes(
    route.name,
  )
    ? 'library'
    : route.name;
  let screen;
  if (!ready) screen = <div className="screen" aria-busy="true" />;
  else if (route.name === 'home') screen = <Landing />;
  else if (route.name === 'library') screen = <LibraryScreen />;
  else if (route.name === 'progress') screen = <ProgressScreen />;
  else if (route.name === 'help') screen = <HelpScreen />;
  else if (route.name === 'review')
    screen = <Flashcards hard={route.only === 'hard'} />;
  else if (!deck)
    screen = (
      <div className="screen">
        <div className="finish">
          <h1 tabIndex={-1}>
            {tr(
              'This page is not on this device',
              'Trang này không có trên thiết bị',
            )}
          </h1>
          <p>
            {tr(
              'Decks and sessions are saved only in the browser that made them, and this one may have been deleted.',
              'Bộ từ và lượt học chỉ lưu trong trình duyệt đã tạo ra chúng, hoặc có thể đã bị xóa.',
            )}
          </p>
          <a className="button primary" href={href({ name: 'library' })}>
            {tr('Go to my library', 'Về thư viện')}
          </a>
        </div>
      </div>
    );
  else if (route.name === 'deck') screen = <DeckScreen deck={deck} />;
  else if (route.name === 'cards') screen = <Flashcards deck={deck} />;
  else if (route.name === 'match') screen = <MatchGame deck={deck} />;
  else if (session)
    screen = (
      <QuizSession
        key={
          session.id +
          session.index +
          Boolean(session.finishedAt) +
          // One key per attempt: showing feedback must not restart the screen.
          ((session.mastery?.attempts ?? 0) -
            (session.mastery?.feedback ? 1 : 0))
        }
        deck={deck}
        session={session}
        update={update}
        onRetry={(ids) =>
          start(deck, {
            mode: 'practice',
            count: ids.length,
            random: true,
            minutes: 0,
            reverse: true,
            onlyIds: ids,
          })
        }
      />
    );
  return (
    <AppContext value={app}>
      <MotionConfig reducedMotion="user">
        <a
          className="skip-link"
          href="#main"
          onClick={(e) => {
            // The hash is the page address here, so move focus by hand.
            e.preventDefault();
            main.current?.focus();
          }}
        >
          {tr('Skip to content', 'Đến nội dung')}
        </a>
        <header className="bar">
          <a className="brand" href={href({ name: 'home' })}>
            <img src="./wordnest-icon.png" width="36" height="36" alt="" />
            WordNest
          </a>
          <nav className="tabs" aria-label={tr('Main', 'Chính')}>
            {tabs.map((t) => (
              <a
                key={t.name}
                href={href({ name: t.name })}
                aria-current={activeTab === t.name ? 'page' : undefined}
              >
                {activeTab === t.name && (
                  <motion.span
                    layoutId="tab"
                    className="tab-on"
                    transition={{ type: 'spring', stiffness: 480, damping: 38 }}
                  />
                )}
                <span className="tab-label">
                  {t.icon}
                  {t.label}
                </span>
              </a>
            ))}
          </nav>
          <div className="bar-end">
            {waiting > 0 &&
              !home &&
              route.name !== 'review' &&
              route.name !== 'library' && (
                <a
                  className="button small review-link"
                  href={href({ name: 'review' })}
                >
                  {tr(
                    `Review ${Math.min(20, waiting)}`,
                    `Ôn ${Math.min(20, waiting)} từ`,
                  )}
                </a>
              )}
            <button
              className="lang"
              lang={lang === 'en' ? 'vi' : 'en'}
              aria-label={
                lang === 'en' ? 'Chuyển sang tiếng Việt' : 'Switch to English'
              }
              onClick={() => setLang(lang === 'en' ? 'vi' : 'en', localStorage)}
            >
              {lang === 'en' ? 'Tiếng Việt' : 'English'}
            </button>
            <ThemeToggle />
          </div>
        </header>
        <main id="main" ref={main} tabIndex={-1}>
          {storageError && (
            <div className="alert" role="alert">
              <p>{storageError}</p>
              <div className="button-row">
                <button
                  className="button"
                  onClick={() => {
                    try {
                      download(
                        'wordnest-raw-data.json',
                        localStorage.getItem(STORAGE_KEY) ?? '{}',
                        'application/json',
                      );
                    } catch {
                      setNotice(
                        tr(
                          'This browser blocks access to storage.',
                          'Không truy cập được bộ nhớ trình duyệt.',
                        ),
                      );
                    }
                  }}
                >
                  {tr('Download saved data', 'Tải dữ liệu hiện có')}
                </button>
                <button
                  className="button"
                  onClick={() => window.location.reload()}
                >
                  {tr('Reload the page', 'Tải lại trang')}
                </button>
                <button
                  className="button"
                  onClick={() => backupInput.current?.click()}
                >
                  {tr('Restore a backup', 'Khôi phục sao lưu')}
                </button>
              </div>
            </div>
          )}
          {!online && !window.wordnestDesktop && (
            <output className="offline">
              {tr(
                'You are offline. Keep studying, but do not reload this page until you are back.',
                'Bạn đang mất mạng. Cứ học tiếp, nhưng đừng tải lại trang cho đến khi có mạng.',
              )}
            </output>
          )}
          <AnimatePresence
            mode="wait"
            initial={false}
            onExitComplete={() => requestAnimationFrame(arrived)}
          >
            <motion.div
              key={
                route.name === 'session' ? 'session' + route.id : href(route)
              }
              initial={{ opacity: 0, y: home ? 0 : 18 }}
              animate={{
                opacity: 1,
                y: 0,
                transitionEnd: { transform: 'none' },
              }}
              exit={{ opacity: 0, transition: { duration: 0.12 } }}
              transition={{ duration: 0.32, ease: [0.2, 0.8, 0.2, 1] }}
            >
              {screen}
            </motion.div>
          </AnimatePresence>
        </main>
        {/* Kept back until the screen is in, so it does not jump down. */}
        <footer className={home ? 'foot on-ink' : 'foot'} hidden={!ready}>
          <p>
            {tr(
              'WordNest keeps your words on this device.',
              'WordNest lưu từ của bạn ngay trên thiết bị này.',
            )}
          </p>
          <div className="inline">
            <button className="text-button" onClick={() => exportBackup()}>
              {tr('Save a backup', 'Xuất sao lưu')}
            </button>
            <button
              className="text-button"
              onClick={() => backupInput.current?.click()}
            >
              {tr('Restore a backup', 'Nhập sao lưu')}
            </button>
            <a
              className="text-button"
              href="https://github.com/dakiemdarktharr/WordNest"
              target="_blank"
              rel="noreferrer"
            >
              GitHub
            </a>
          </div>
        </footer>
        <AnimatePresence>
          {notice && (
            <motion.output
              className="toast"
              initial={{ opacity: 0, y: 30, x: '-50%' }}
              animate={{ opacity: 1, y: 0, x: '-50%' }}
              exit={{ opacity: 0, y: 20, x: '-50%' }}
            >
              {notice}
              <button
                aria-label={tr('Close message', 'Đóng thông báo')}
                onClick={() => setNotice('')}
              >
                <X size={18} />
              </button>
            </motion.output>
          )}
        </AnimatePresence>
        <input
          type="file"
          accept=".json,application/json"
          hidden
          ref={backupInput}
          onChange={(e) => {
            void readBackup(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <DeckCreator
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          onCreate={addDeck}
        />
        <Importer
          open={importOpen}
          onClose={() => setImportOpen(false)}
          onImport={addDeck}
        />
        <AlertDialog
          open={Boolean(deleteId)}
          onOpenChange={(v) => {
            if (!v) setDeleteId(null);
          }}
        >
          <AlertDialogContent>
            <AlertDialogTitle>
              {tr('Delete this deck?', 'Xóa bộ từ này?')}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {tr(
                'The deck and your progress in it will be removed from this device. This cannot be undone.',
                'Bộ từ và tiến độ liên quan sẽ bị xóa khỏi thiết bị này. Không thể hoàn tác.',
              )}
            </AlertDialogDescription>
            <div className="button-row end">
              <AlertDialogCancel>{tr('Keep it', 'Giữ lại')}</AlertDialogCancel>
              <button className="button danger-fill" onClick={removeDeck}>
                {tr('Delete deck', 'Xóa bộ từ')}
              </button>
            </div>
          </AlertDialogContent>
        </AlertDialog>
        <AlertDialog
          open={Boolean(pendingBackup)}
          onOpenChange={(v) => {
            if (!v) setPendingBackup(null);
          }}
        >
          <AlertDialogContent>
            <AlertDialogTitle>
              {tr('Restore this backup?', 'Khôi phục bản sao lưu?')}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {tr(
                `It holds ${pendingBackup?.decks.length ?? 0} decks and will replace everything in your library now.`,
                `Bản sao lưu có ${pendingBackup?.decks.length ?? 0} bộ từ và sẽ thay thế toàn bộ thư viện hiện tại.`,
              )}
            </AlertDialogDescription>
            {data.decks.length > 0 && (
              <button
                className="text-button"
                onClick={() => exportBackup('wordnest-before-restore.json')}
              >
                {tr(
                  'Save what I have now first',
                  'Sao lưu dữ liệu hiện tại trước',
                )}
              </button>
            )}
            <div className="button-row end">
              <AlertDialogCancel>{tr('Cancel', 'Hủy')}</AlertDialogCancel>
              <button
                className="button primary"
                onClick={() => {
                  if (pendingBackup && restore(pendingBackup)) {
                    setPendingBackup(null);
                    setNotice(
                      tr(
                        'Backup restored.',
                        'Đã khôi phục thư viện và tiến độ.',
                      ),
                    );
                    go({ name: 'library' });
                  }
                }}
              >
                {tr('Replace and restore', 'Thay thế và khôi phục')}
              </button>
            </div>
          </AlertDialogContent>
        </AlertDialog>
      </MotionConfig>
    </AppContext>
  );
}
