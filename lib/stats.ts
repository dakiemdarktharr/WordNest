import {
  reviewKey,
  type Deck,
  type Question,
  type StudyData,
} from './learning.ts';
export type Item = { deck: Deck; question: Question };
/** A word counts as remembered once its next review is at least a day away. */
export const isKnown = (data: StudyData, deck: Deck, q: Question) =>
  (data.reviews[reviewKey(deck.id, q.id)]?.interval ?? 0) >= 1;
const seen = (data: StudyData, deck: Deck, q: Question) => {
  const r = data.reviews[reviewKey(deck.id, q.id)];
  // A star alone creates a review record; it is not a review.
  return r && (r.repetitions > 0 || r.interval > 0 || r.due > 0) ? r : null;
};
export function deckStats(data: StudyData, deck: Deck, now: number) {
  let known = 0;
  let due = 0;
  let fresh = 0;
  for (const q of deck.questions) {
    if (isKnown(data, deck, q)) known++;
    const r = seen(data, deck, q);
    if (!r) fresh++;
    else if (r.due <= now) due++;
  }
  return { known, due, fresh, total: deck.questions.length };
}
export function libraryStats(data: StudyData, now: number) {
  const sum = { known: 0, due: 0, fresh: 0, total: 0 };
  for (const deck of data.decks) {
    const s = deckStats(data, deck, now);
    sum.known += s.known;
    sum.due += s.due;
    sum.fresh += s.fresh;
    sum.total += s.total;
  }
  return sum;
}
export const REVIEW_SIZE = 20;
/** Due words first (oldest first), then new ones, in sittings of 20. */
export function reviewQueue(data: StudyData, now: number): Item[] {
  const due: (Item & { at: number })[] = [];
  const fresh: Item[] = [];
  for (const deck of data.decks)
    for (const question of deck.questions) {
      const r = seen(data, deck, question);
      if (!r) fresh.push({ deck, question });
      else if (r.due <= now) due.push({ deck, question, at: r.due });
    }
  due.sort((a, b) => a.at - b.at);
  return [...due, ...fresh].slice(0, REVIEW_SIZE);
}
/** Words missed at least once, most missed first. */
export function hardWords(data: StudyData): (Item & { wrong: number })[] {
  return data.decks
    .flatMap((deck) =>
      deck.questions.map((question) => ({
        deck,
        question,
        wrong: data.reviews[reviewKey(deck.id, question.id)]?.wrong ?? 0,
      })),
    )
    .filter((x) => x.wrong > 0)
    .sort((a, b) => b.wrong - a.wrong);
}
