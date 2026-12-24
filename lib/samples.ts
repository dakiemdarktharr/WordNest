import { DEMO_TXT, parseTxt, type Deck } from './learning.ts';
import { tr } from './i18n.ts';
export const EVERYDAY_EN = `resilient :: able to recover quickly after something difficult
curious :: eager to know or learn more
accomplish :: to finish something successfully
thoughtful :: showing care for other people
opportunity :: a chance to do something
consistent :: always happening in the same way
embrace :: to accept something gladly
meaningful :: important, or full of purpose`;
export const DESIGN_EN = `kerning :: the space between two particular letters
leading :: the space between lines of text
affordance :: a visible hint about how something can be used
wireframe :: a plain sketch of where things go on a screen
contrast :: how strongly two things differ, such as text and background
hierarchy :: an order that shows what matters most
prototype :: an early version made for testing
whitespace :: the empty area around content
grid :: the hidden columns that line things up
onboarding :: the first steps a new user takes`;
export const TINY_SAMPLE = () =>
  tr(
    'apple :: a round fruit that grows on trees\ncurious :: eager to know more\nresilient :: able to recover quickly\nthoughtful :: showing care for others',
    'apple :: quả táo\ncurious :: tò mò\nresilient :: kiên cường\nthoughtful :: chu đáo',
  );
export function sampleDeck(kind: 'everyday' | 'design'): Deck {
  const vi = tr('en', 'vi') === 'vi';
  const source = kind === 'design' ? DESIGN_EN : vi ? DEMO_TXT : EVERYDAY_EN;
  return {
    id: crypto.randomUUID(),
    title:
      kind === 'design'
        ? tr('Words designers use', 'Từ vựng thiết kế')
        : tr('Everyday English', 'Tiếng Anh mỗi ngày'),
    questions: parseTxt(source).questions,
    source,
    createdAt: Date.now(),
  };
}
