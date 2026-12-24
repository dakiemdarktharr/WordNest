import {
  emptyData,
  grade,
  gradeWritten,
  type StudyData,
  type Deck,
  type Choice,
  type Question,
  type Review,
  type Answer,
  type Session,
} from './learning.ts';
import { tr } from './i18n.ts';
export const STORAGE_KEY = 'wordnest:v1';
const obj = (v: unknown): v is Record<string, unknown> =>
  Boolean(v) && typeof v === 'object' && !Array.isArray(v);
const str = (v: unknown, max = 100000): v is string =>
  typeof v === 'string' && v.length <= max;
// The largest timestamp a Date accepts; no stored number needs to be bigger.
const MAX_NUMBER = 8.64e15;
const num = (v: unknown): v is number =>
  typeof v === 'number' && v >= 0 && v <= MAX_NUMBER;
// Ids are used as object keys, so names every object already has
// (__proto__, constructor, toString...) are refused.
const id = (v: unknown): v is string =>
  str(v, 100) && /^[\w-]+$/.test(v) && !(v in Object.prototype);
function isQuestion(v: unknown): v is Question {
  return (
    obj(v) &&
    id(v.id) &&
    str(v.prompt) &&
    v.prompt.trim().length > 0 &&
    str(v.explanation) &&
    (v.kind === 'pair' || v.kind === 'quiz') &&
    Array.isArray(v.choices) &&
    v.choices.length >= 1 &&
    v.choices.length <= 10 &&
    v.choices.every(
      (c) =>
        obj(c) &&
        id(c.id) &&
        str(c.text) &&
        c.text.trim().length > 0 &&
        typeof c.correct === 'boolean',
    ) &&
    v.choices.some((c) => c.correct) &&
    new Set(v.choices.map((c) => c.id)).size === v.choices.length
  );
}
const uniqueQuestions = (v: unknown): v is Question[] =>
  Array.isArray(v) &&
  v.length > 0 &&
  v.length <= 1000 &&
  v.every(isQuestion) &&
  new Set(v.map((q) => q.id)).size === v.length;
// Copy known fields only, so extra keys in a file are never saved. The key lists
// are typed against the data types: a new field fails typecheck until listed.
function pick<T extends object>(value: T, keys: Record<keyof T, true>): T {
  return Object.fromEntries(
    Object.keys(keys)
      .filter((key) => Object.hasOwn(value, key))
      .map((key) => [key, value[key as keyof T]]),
  ) as T;
}
const DECK_KEYS: Record<keyof Deck, true> = {
  id: true,
  title: true,
  questions: true,
  createdAt: true,
  source: true,
};
const QUESTION_KEYS: Record<keyof Question, true> = {
  id: true,
  prompt: true,
  choices: true,
  explanation: true,
  kind: true,
};
const CHOICE_KEYS: Record<keyof Choice, true> = {
  id: true,
  text: true,
  correct: true,
};
const REVIEW_KEYS: Record<keyof Review, true> = {
  due: true,
  interval: true,
  repetitions: true,
  starred: true,
  correct: true,
  wrong: true,
};
const ANSWER_KEYS: Record<keyof Answer, true> = {
  selected: true,
  typed: true,
  correct: true,
};
const SESSION_KEYS: Record<keyof Session, true> = {
  id: true,
  deckId: true,
  mode: true,
  questions: true,
  answers: true,
  index: true,
  startedAt: true,
  deadline: true,
  finishedAt: true,
  reverse: true,
  mastery: true,
};
const MASTERY_KEYS: Record<keyof NonNullable<Session['mastery']>, true> = {
  queue: true,
  attempts: true,
  feedback: true,
};
const cleanQuestion = (q: Question): Question => ({
  ...pick(q, QUESTION_KEYS),
  choices: q.choices.map((c) => pick(c, CHOICE_KEYS)),
});
const cleanAnswer = (a: Answer): Answer => {
  const answer = pick(a, ANSWER_KEYS);
  if (typeof answer.typed !== 'string') delete answer.typed;
  return answer;
};
function cleanSession(s: Session): Session {
  const session: Session = {
    ...pick(s, SESSION_KEYS),
    questions: s.questions.map(cleanQuestion),
    answers: Object.fromEntries(
      Object.entries(s.answers).map(([key, a]) => [key, cleanAnswer(a)]),
    ),
  };
  if (s.mastery)
    session.mastery = {
      ...pick(s.mastery, MASTERY_KEYS),
      feedback: s.mastery.feedback && cleanAnswer(s.mastery.feedback),
    };
  return session;
}
export function parseBackup(raw: string): StudyData {
  if (raw.length > 12_000_000)
    throw new Error(
      tr(
        'This backup is too large. The limit is 12 MB.',
        'Bản sao lưu quá lớn (tối đa 12 MB).',
      ),
    );
  const data: unknown = JSON.parse(raw);
  if (
    !obj(data) ||
    data.version !== 1 ||
    !Array.isArray(data.decks) ||
    data.decks.length > 200 ||
    !obj(data.reviews) ||
    !Array.isArray(data.sessions) ||
    data.sessions.length > 100
  )
    throw new Error(
      tr(
        'This is not a WordNest backup.',
        'Bản sao lưu WordNest không hợp lệ.',
      ),
    );
  for (const d of data.decks) {
    if (
      !obj(d) ||
      !id(d.id) ||
      !str(d.title, 120) ||
      !d.title.trim() ||
      !str(d.source, 1_000_000) ||
      !num(d.createdAt) ||
      !uniqueQuestions(d.questions)
    )
      throw new Error(
        tr(
          'A deck in this backup is damaged.',
          'Bộ từ trong bản sao lưu không hợp lệ.',
        ),
      );
  }
  if (new Set(data.decks.map((d) => d.id)).size !== data.decks.length)
    throw new Error(
      tr(
        'This backup holds the same deck twice.',
        'Bản sao lưu bị trùng bộ từ.',
      ),
    );
  const questionKeys = new Set(
    data.decks.flatMap((d) =>
      d.questions.map((q: Question) => d.id + ':' + q.id),
    ),
  );
  for (const [key, r] of Object.entries(data.reviews)) {
    if (
      !questionKeys.has(key) ||
      !obj(r) ||
      !num(r.due) ||
      !num(r.interval) ||
      !num(r.repetitions) ||
      !num(r.correct) ||
      !num(r.wrong) ||
      typeof r.starred !== 'boolean'
    )
      throw new Error(
        tr(
          'The progress in this backup is damaged.',
          'Tiến độ trong bản sao lưu không hợp lệ.',
        ),
      );
  }
  const sessionIds = new Set<string>();
  for (const s of data.sessions) {
    if (
      !obj(s) ||
      !id(s.id) ||
      sessionIds.has(s.id) ||
      !data.decks.some((d) => d.id === s.deckId) ||
      !['practice', 'test', 'write', 'mastery'].includes(s.mode as string) ||
      !uniqueQuestions(s.questions) ||
      !obj(s.answers) ||
      !Number.isInteger(s.index) ||
      !num(s.index) ||
      s.index >= s.questions.length ||
      !num(s.startedAt) ||
      !(s.deadline === null || num(s.deadline)) ||
      !(s.finishedAt === null || num(s.finishedAt)) ||
      typeof s.reverse !== 'boolean'
    )
      throw new Error(
        tr(
          'A study session in this backup is damaged.',
          'Phiên học trong bản sao lưu không hợp lệ.',
        ),
      );
    // Look ids up once, so the checks below stay linear on a large hostile file.
    const questionById = new Map<unknown, Question>(
      s.questions.map((q) => [q.id, q]),
    );
    if (
      s.mode === 'mastery' ||
      (s.mode !== 'test' && s.mastery !== undefined)
    ) {
      const m = s.mastery;
      const questions = s.questions;
      const answers = s.answers;
      const queued = new Set<unknown>(
        obj(m) && Array.isArray(m.queue) ? m.queue : [],
      );
      if (
        !obj(m) ||
        !Array.isArray(m.queue) ||
        m.queue.length > s.questions.length ||
        !m.queue.every((key) => questionById.has(key)) ||
        queued.size !== m.queue.length ||
        !Number.isSafeInteger(m.attempts) ||
        !num(m.attempts) ||
        m.attempts < Object.keys(s.answers).length ||
        s.deadline !== null ||
        (m.queue.length
          ? s.finishedAt !== null || m.queue[0] !== s.questions[s.index].id
          : s.finishedAt === null) ||
        questions.some((q) => !queued.has(q.id) && !answers[q.id])
      ) {
        throw new Error(
          tr(
            'The list of questions still to answer in this backup is damaged.',
            'Hàng đợi học đến khi đúng không hợp lệ.',
          ),
        );
      }
      if (m.feedback !== null) {
        const a = m.feedback;
        const q = s.questions[s.index];
        if (
          !m.queue.length ||
          !obj(a) ||
          !Array.isArray(a.selected) ||
          (s.mode === 'write'
            ? !str(a.typed) || !a.typed.trim() || a.selected.length !== 0
            : !a.selected.length) ||
          new Set(a.selected).size !== a.selected.length ||
          a.selected.some(
            (choice) => !q.choices.some((c) => c.id === choice),
          ) ||
          !s.answers[q.id] ||
          typeof a.correct !== 'boolean' ||
          m.attempts < 1
        )
          throw new Error(
            tr(
              'The last answer of a session in this backup is damaged.',
              'Phản hồi lượt luyện không hợp lệ.',
            ),
          );
        a.correct =
          s.mode === 'write'
            ? gradeWritten(q, String(a.typed), s.reverse)
            : grade(q, a.selected);
      }
    } else if (s.mastery !== undefined) {
      throw new Error(
        tr(
          'A session in this backup does not match its way of studying.',
          'Hàng đợi không thuộc chế độ học này.',
        ),
      );
    }
    sessionIds.add(s.id);
    const deck = data.decks.find((d) => d.id === s.deckId);
    const deckQuestionIds = new Set(deck.questions.map((q: Question) => q.id));
    for (const q of s.questions)
      if (!deckQuestionIds.has(q.id))
        throw new Error(
          tr(
            'A session in this backup has questions from another deck.',
            'Câu hỏi của phiên học không thuộc bộ từ.',
          ),
        );
    for (const [key, a] of Object.entries(s.answers)) {
      const q = questionById.get(key);
      if (
        !q ||
        !obj(a) ||
        !Array.isArray(a.selected) ||
        !a.selected.every(id) ||
        new Set(a.selected).size !== a.selected.length ||
        a.selected.some((choice) => !q.choices.some((c) => c.id === choice)) ||
        typeof a.correct !== 'boolean' ||
        !(a.typed === undefined || str(a.typed))
      )
        throw new Error(
          tr(
            'An answer in this backup is damaged.',
            'Câu trả lời trong bản sao lưu không hợp lệ.',
          ),
        );
      a.correct =
        s.mode === 'write'
          ? gradeWritten(q, String(a.typed ?? ''), s.reverse)
          : grade(q, a.selected);
    }
  }
  const source = data as StudyData;
  const validated: StudyData = {
    version: 1,
    decks: source.decks.map((d) => ({
      ...pick(d, DECK_KEYS),
      questions: d.questions.map(cleanQuestion),
    })),
    reviews: Object.fromEntries(
      Object.entries(source.reviews).map(([key, r]) => [
        key,
        pick(r, REVIEW_KEYS),
      ]),
    ),
    sessions: source.sessions.map(cleanSession),
  };
  // Upgrade unfinished pre-0.3.1 practice sessions without changing their first
  // answers or completed history. Start at the first wrong/unanswered question.
  validated.sessions = validated.sessions.map((s) => {
    if (s.mode === 'test' || s.finishedAt !== null || s.mastery) return s;
    const pending = s.questions.filter((q) => !s.answers[q.id]?.correct);
    const queue = (pending.length ? pending : s.questions.slice(-1)).map(
      (q) => q.id,
    );
    const index = s.questions.findIndex((q) => q.id === queue[0]);
    return {
      ...s,
      index,
      deadline: null,
      mastery: {
        queue,
        attempts: Object.keys(s.answers).length,
        feedback: (
          s.mode === 'write'
            ? s.answers[queue[0]]?.typed?.trim()
            : s.answers[queue[0]]?.selected.length
        )
          ? s.answers[queue[0]]
          : null,
      },
    };
  });
  return validated;
}
export function loadData(storage: Pick<Storage, 'getItem'>) {
  const raw = storage.getItem(STORAGE_KEY);
  return { data: raw ? parseBackup(raw) : emptyData(), raw };
}
export function saveData(
  storage: Pick<Storage, 'getItem' | 'setItem'>,
  previousRaw: string | null,
  data: StudyData,
) {
  if (storage.getItem(STORAGE_KEY) !== previousRaw)
    throw new Error(
      tr(
        'Your words changed in another tab. Reload this page before you go on.',
        'Dữ liệu vừa đổi ở tab khác. Hãy tải lại trang trước khi tiếp tục.',
      ),
    );
  const raw = JSON.stringify(data);
  storage.setItem(STORAGE_KEY, raw);
  return raw;
}
export const sessionScore = (s: Session) => ({
  correct: Object.values(s.answers).filter((a) => a.correct).length,
  total: s.questions.length,
});
export function download(
  name: string,
  content: string,
  type = 'text/plain;charset=utf-8',
) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
