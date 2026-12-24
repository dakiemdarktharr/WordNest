import { tr } from './i18n.ts';
import { MAX_QUESTIONS, parseTxt, type Deck } from './learning.ts';
export type VocabularyRow = { term: string; meaning: string };
export function createVocabularyDeck(
  title: string,
  rows: VocabularyRow[],
): Deck {
  if (!title.trim() || title.trim().length > 120)
    throw new Error(
      tr(
        'Give the deck a name of 1 to 120 characters.',
        'Tên bộ từ cần từ 1 đến 120 ký tự.',
      ),
    );
  if (!rows.length || rows.length > MAX_QUESTIONS)
    throw new Error(
      tr('A deck needs 1 to 1,000 words.', 'Mỗi bộ cần từ 1 đến 1.000 từ.'),
    );
  const source = rows
    .map((row, index) => {
      const term = row.term.trim();
      const meaning = row.meaning.trim();
      if (!term || !meaning)
        throw new Error(
          tr(
            'Row ' + (index + 1) + ' needs both a word and a meaning.',
            'Dòng ' + (index + 1) + ': hãy nhập cả từ và nghĩa.',
          ),
        );
      if (
        [term, meaning].some((value) => /[\r\n]|::/.test(value)) ||
        /^\d+[.)]\s/.test(term)
      )
        throw new Error(
          tr(
            'Row ' +
              (index + 1) +
              ' cannot contain a line break, :: or a number at the start.',
            'Dòng ' +
              (index + 1) +
              ': không dùng xuống dòng, dấu :: hoặc số thứ tự ở đầu từ.',
          ),
        );
      return term + ' :: ' + meaning;
    })
    .join('\n');
  const parsed = parseTxt(source);
  if (parsed.errors.length) throw new Error(parsed.errors[0].message);
  return {
    id: crypto.randomUUID(),
    title: title.trim(),
    source,
    questions: parsed.questions,
    createdAt: Date.now(),
  };
}
