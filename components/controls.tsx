import { Star, Volume2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { tr } from '@/lib/i18n';
import { emptyReview, reviewKey } from '@/lib/learning';
import { useApp } from '@/components/app-context';

export function Pick({
  value,
  onChange,
  options,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  label: string;
}) {
  return (
    <Select
      value={value}
      onValueChange={(v) => {
        if (v !== null) onChange(String(v));
      }}
      items={options}
    >
      <SelectTrigger className="picker" aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
export function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <label className="toggle-row">
      <span>{label}</span>
      <Switch checked={checked} onCheckedChange={onChange} />
    </label>
  );
}
/** The four-point star from the logo. It always marks a right answer. */
export function Mark({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="-10 -10 20 20" aria-hidden="true">
      <path
        d="M0-10Q1.1-1.9 10 0 1.9 1.1 0 10-1.1 1.9-10 0-1.9-1.1 0-10Z"
        fill="currentColor"
      />
    </svg>
  );
}
/** A real pack of cards: thicker when the deck is bigger. */
export function Pack({
  size,
  tone,
  children,
}: {
  size: number;
  tone: number;
  children: ReactNode;
}) {
  const layers = Math.min(
    6,
    2 + Math.floor(Math.log2(Math.max(1, size)) / 1.4),
  );
  return (
    <span className={'pack tone-' + (tone % 4)}>
      {Array.from({ length: layers - 1 }, (_, i) => (
        <span
          key={i}
          className="pack-under"
          style={{ '--i': layers - 1 - i } as React.CSSProperties}
        />
      ))}
      <span className="pack-top">
        <Mark size={26} />
        <span className="pack-title">{children}</span>
        <span className="pack-bar" />
      </span>
    </span>
  );
}
export function StarButton({
  deckId,
  id,
  word,
}: {
  deckId: string;
  id: string;
  word: string;
}) {
  const { data, update } = useApp();
  const key = reviewKey(deckId, id);
  const starred = data.reviews[key]?.starred ?? false;
  return (
    <button
      className={'icon-button ' + (starred ? 'starred' : '')}
      aria-label={tr('Bookmark ', 'Đánh dấu ') + word}
      title={tr('Bookmark', 'Đánh dấu')}
      aria-pressed={starred}
      onClick={() =>
        update((d) => ({
          ...d,
          reviews: {
            ...d.reviews,
            [key]: { ...(d.reviews[key] ?? emptyReview()), starred: !starred },
          },
        }))
      }
    >
      <Star size={19} fill={starred ? 'currentColor' : 'none'} />
    </button>
  );
}
export function Speak({
  text,
  lang = 'en-US',
}: {
  text: string;
  lang?: string;
}) {
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const failed = () =>
    tr(
      'No sound came out. Check your speakers and that this device has an English voice.',
      'Chưa phát được âm thanh. Kiểm tra loa và giọng tiếng Anh trên thiết bị.',
    );
  function speak() {
    if (window.wordnestDesktop) {
      setError('');
      setPending(true);
      void window.wordnestDesktop
        .speak(text)
        .then((result) => {
          if (!result.ok)
            setError(
              result.error === 'invalid-text'
                ? tr(
                    'Only 500 characters can be read aloud at a time.',
                    'Chỉ đọc tối đa 500 ký tự mỗi lần.',
                  )
                : failed(),
            );
        })
        .catch(() => setError(failed()))
        .finally(() => setPending(false));
      return;
    }
    if (!('speechSynthesis' in window)) {
      setError(
        tr(
          'This browser cannot read words aloud.',
          'Trình duyệt chưa hỗ trợ đọc phát âm.',
        ),
      );
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    utterance.rate = 0.85;
    // Voices on this device first; an online voice would send the word away.
    const voices = window.speechSynthesis
      .getVoices()
      .toSorted((a, b) => Number(b.localService) - Number(a.localService));
    const voice =
      voices.find((v) => v.lang === lang) ??
      voices.find((v) => v.lang.startsWith(lang.slice(0, 2)));
    if (voice) utterance.voice = voice;
    utterance.onerror = (e) => {
      if (!['interrupted', 'canceled'].includes(e.error)) setError(failed());
    };
    setError('');
    window.speechSynthesis.speak(utterance);
  }
  return (
    <span className="speak-wrap">
      <button
        className="icon-button"
        title={tr('Listen', 'Nghe phát âm')}
        aria-label={tr('Listen to: ', 'Nghe phát âm: ') + text}
        onClick={speak}
        aria-busy={pending}
        disabled={pending}
      >
        <Volume2 size={20} />
      </button>
      {error && <output className="speech-error">{error}</output>}
    </span>
  );
}
