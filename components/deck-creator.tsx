import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from '@/components/ui/dialog';
import { createVocabularyDeck, type VocabularyRow } from '@/lib/deck-builder';
import { tr } from '@/lib/i18n';
import { type Deck } from '@/lib/learning';

export function DeckCreator({
  open,
  onClose,
  onCreate,
}: {
  open: boolean;
  onClose: () => void;
  onCreate: (deck: Deck) => boolean;
}) {
  const [title, setTitle] = useState('');
  const [rows, setRows] = useState<VocabularyRow[]>([
    { term: '', meaning: '' },
  ]);
  const [error, setError] = useState('');
  function commit() {
    try {
      if (!onCreate(createVocabularyDeck(title, rows))) {
        setError(
          tr(
            'The deck was not saved. Storage on this device may be full.',
            'Chưa lưu được bộ từ. Bộ nhớ thiết bị có thể đã đầy.',
          ),
        );
        return;
      }
      setTitle('');
      setRows([{ term: '', meaning: '' }]);
      setError('');
      onClose();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : tr('The deck could not be created.', 'Không tạo được bộ từ.'),
      );
    }
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!value) onClose();
      }}
    >
      <DialogContent className="import-dialog">
        <DialogTitle className="dialog-title">
          {tr('Type in some words', 'Tạo bộ từ mới')}
        </DialogTitle>
        <label className="field">
          {tr('Deck name', 'Tên bộ từ')}
          <input
            type="text"
            value={title}
            maxLength={120}
            onChange={(e) => {
              setTitle(e.target.value);
              setError('');
            }}
            placeholder={tr(
              'For example, Travel words',
              'Ví dụ: Từ vựng du lịch',
            )}
          />
        </label>
        <div className="vocabulary-editor">
          {rows.map((row, i) => (
            <div className="vocabulary-editor-row" key={i}>
              <label className="field">
                {tr('Word ', 'Từ ')}
                {i + 1}
                <input
                  type="text"
                  value={row.term}
                  maxLength={1000}
                  onChange={(e) => {
                    setRows(
                      rows.map((r, n) =>
                        n === i ? { ...r, term: e.target.value } : r,
                      ),
                    );
                    setError('');
                  }}
                />
              </label>
              <label className="field">
                {tr('Meaning ', 'Nghĩa ')}
                {i + 1}
                <input
                  type="text"
                  value={row.meaning}
                  maxLength={2000}
                  onChange={(e) => {
                    setRows(
                      rows.map((r, n) =>
                        n === i ? { ...r, meaning: e.target.value } : r,
                      ),
                    );
                    setError('');
                  }}
                />
              </label>
              <button
                className="icon-button danger"
                aria-label={tr('Remove row ', 'Xóa dòng ') + (i + 1)}
                disabled={rows.length === 1}
                onClick={() => setRows(rows.filter((_, n) => n !== i))}
              >
                <Trash2 size={18} />
              </button>
            </div>
          ))}
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="row-between wrap">
          <button
            className="button"
            disabled={rows.length >= 1000}
            onClick={() => setRows([...rows, { term: '', meaning: '' }])}
          >
            <Plus size={17} />
            {tr('Add a row', 'Thêm từ')}
          </button>
          <button className="button primary" onClick={commit}>
            {tr('Create deck', 'Lưu bộ từ')}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
