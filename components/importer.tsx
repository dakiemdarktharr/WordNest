import { useMemo, useRef, useState } from 'react';
import { FileUp, Check, FileText, X, Download } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogClose,
} from '@/components/ui/dialog';
import { count, tr } from '@/lib/i18n';
import { TINY_SAMPLE } from '@/lib/samples';
import { parseTxt, solution, MAX_FILE_BYTES, type Deck } from '@/lib/learning';
import { download } from '@/lib/storage';
export function Importer({
  open,
  onClose,
  onImport,
}: {
  open: boolean;
  onClose: () => void;
  onImport: (deck: Deck) => boolean;
}) {
  const [raw, setRaw] = useState('');
  const [title, setTitle] = useState('');
  const [fileError, setFileError] = useState('');
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const parsed = useMemo(() => parseTxt(raw), [raw]);
  async function read(file?: File) {
    if (!file) return;
    setFileError('');
    if (
      !file.name.toLowerCase().endsWith('.txt') ||
      file.size > MAX_FILE_BYTES
    ) {
      setFileError(
        tr(
          'Choose a .txt file of up to 1 MB.',
          'Chọn file .txt UTF-8, tối đa 1 MB.',
        ),
      );
      return;
    }
    setBusy(true);
    try {
      const text = new TextDecoder('utf-8', { fatal: true }).decode(
        await file.arrayBuffer(),
      );
      setRaw(text);
      setTitle(file.name.replace(/\.txt$/i, '').slice(0, 120));
      // Line errors stay hidden while the box is empty, so say it here.
      if (!text)
        setFileError(tr('That file is empty.', 'File chưa có nội dung.'));
    } catch {
      setFileError(
        tr(
          'That file could not be read. Save it again as UTF-8, for example in Notepad.',
          'Không đọc được file. Hãy lưu lại dưới dạng UTF-8 trong Notepad.',
        ),
      );
    } finally {
      setBusy(false);
    }
  }
  function commit() {
    if (busy || parsed.errors.length || !title.trim() || fileError) return;
    if (
      onImport({
        id: crypto.randomUUID(),
        title: title.trim(),
        questions: parsed.questions,
        source: raw,
        createdAt: Date.now(),
      })
    ) {
      setRaw('');
      setTitle('');
      onClose();
    }
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!value) onClose();
      }}
    >
      <DialogContent className="import-dialog" showCloseButton={false}>
        <div className="row-between">
          <div>
            <DialogTitle className="dialog-title">
              {tr('Import a word list', 'Nhập bộ từ của bạn')}
            </DialogTitle>
          </div>
          <DialogClose className="icon-button" aria-label={tr('Close', 'Đóng')}>
            <X size={20} />
          </DialogClose>
        </div>
        <button
          className="dropzone"
          onClick={() => input.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            void read(e.dataTransfer.files[0]);
          }}
          disabled={busy}
        >
          <FileUp size={27} />
          <b>
            {busy
              ? tr('Reading the file…', 'Đang đọc file…')
              : tr(
                  'Choose a text file, or drop it here',
                  'Chọn hoặc kéo thả file TXT',
                )}
          </b>
          <span>
            {tr('Up to 1 MB and 1,000 words', 'Tối đa 1 MB và 1.000 câu')}
          </span>
        </button>
        <input
          ref={input}
          type="file"
          accept=".txt,text/plain"
          hidden
          onChange={(e) => {
            void read(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <label className="field">
          {tr('Deck name', 'Tên bộ từ')}
          <input
            type="text"
            value={title}
            maxLength={120}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={tr('For example, Unit 1', 'Ví dụ: Unit 1')}
          />
        </label>
        <label className="field">
          {tr('Words', 'Nội dung TXT')}
          <textarea
            value={raw}
            maxLength={1_000_000}
            onChange={(e) => {
              setRaw(e.target.value);
              setFileError('');
            }}
            rows={6}
            placeholder={TINY_SAMPLE()}
          />
        </label>
        {fileError && (
          <p className="error" role="alert">
            {fileError}
          </p>
        )}
        {raw && parsed.errors.length > 0 && (
          <div className="error" role="alert">
            <b>{tr('Fix these lines first', 'Cần sửa trước khi nhập')}</b>
            {parsed.errors.slice(0, 8).map((e, i) => (
              <p key={i}>
                {tr('Line ', 'Dòng ')}
                {e.line}: {e.message}
              </p>
            ))}
            {parsed.errors.length > 8 && (
              <p>
                {tr(
                  `And ${parsed.errors.length - 8} more.`,
                  `Và ${parsed.errors.length - 8} lỗi khác.`,
                )}
              </p>
            )}
          </div>
        )}
        {raw && !parsed.errors.length && (
          <div className="import-preview">
            <div className="success-line">
              <Check size={17} />{' '}
              {tr(
                count(parsed.questions.length, 'word is', 'words are', '') +
                  ' ready',
                `Nhận diện ${parsed.questions.length} câu`,
              )}
            </div>
            {parsed.questions.slice(0, 3).map((q) => (
              <div className="mini-pair" key={q.id}>
                <b>{q.prompt}</b>
                <span>{solution(q)}</span>
              </div>
            ))}
            {parsed.questions.length > 3 && (
              <small>
                {tr(
                  `and ${parsed.questions.length - 3} more`,
                  `và ${parsed.questions.length - 3} câu khác`,
                )}
              </small>
            )}
          </div>
        )}
        <div className="row-between wrap">
          <button
            className="text-button"
            onClick={() =>
              download(
                tr('wordnest-sample.txt', 'tu-vung-mau.txt'),
                TINY_SAMPLE(),
              )
            }
          >
            <Download size={16} />
            {tr('Get a sample file', 'Tải TXT mẫu')}
          </button>
          <button
            className="button primary"
            disabled={
              busy ||
              !raw ||
              !!parsed.errors.length ||
              !title.trim() ||
              !!fileError
            }
            onClick={commit}
          >
            <FileText size={17} />
            {tr('Create deck', 'Tạo bộ học')}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
