import { Download, Upload } from 'lucide-react';
import { useApp } from '@/components/app-context';
import { tr } from '@/lib/i18n';
import { DEMO_TXT } from '@/lib/learning';
import { TINY_SAMPLE } from '@/lib/samples';
import { download } from '@/lib/storage';

const QUIZ_SAMPLE = () =>
  tr(
    '1. What does curious mean?\n[1] sad\n[2*] eager to know more\n[3] careless\nExplanation: Stay curious and keep asking.\n\n2. resilient [1*] recovers quickly [2] easily hurt',
    DEMO_TXT.split('\n\n').slice(0, 2).join('\n\n'),
  );
export function HelpScreen() {
  const { exportBackup, importBackup, openImport } = useApp();
  const topics = [
    [
      tr('When does a word come back?', 'Khi nào một từ quay lại?'),
      tr(
        'After you turn a card, choose Again, Hard, Good or Easy. Again returns in a minute, Good waits a day and then doubles each time. A right quiz answer counts as Good; a wrong or empty one counts as Again.',
        'Sau khi lật thẻ, chọn Chưa nhớ, Khó, Đã nhớ hoặc Rất dễ. Chưa nhớ quay lại sau một phút, Đã nhớ chờ một ngày rồi tăng gấp đôi mỗi lần. Câu quiz đúng tính là Đã nhớ; sai hoặc bỏ trống tính là Chưa nhớ.',
      ),
    ],
    [
      tr('How are typed answers checked?', 'Câu trả lời gõ được chấm thế nào?'),
      tr(
        'Capital letters and extra spaces are ignored. Accents and punctuation must match your list.',
        'Không phân biệt chữ hoa/thường và khoảng trắng thừa. Dấu và dấu câu phải khớp với bộ từ.',
      ),
    ],
    [
      tr(
        'Can a question have several right answers?',
        'Một câu có nhiều đáp án đúng được không?',
      ),
      tr(
        'Yes. Put a star on each one. The learner has to choose all of them, and nothing else.',
        'Được. Đánh dấu * ở từng đáp án đúng. Người học phải chọn đúng và đủ.',
      ),
    ],
    [
      tr('Why is there no sound?', 'Vì sao không có tiếng?'),
      tr(
        'WordNest uses the English voice on your device. Some browsers need a connection for it, and some devices need an English voice installed.',
        'WordNest dùng giọng tiếng Anh trên thiết bị của bạn. Một số trình duyệt cần mạng, một số máy cần cài thêm giọng tiếng Anh.',
      ),
    ],
    [
      tr('Does it work without internet?', 'Có dùng được khi mất mạng không?'),
      tr(
        'An open page keeps working and saving. To open WordNest itself without a connection, use the desktop app.',
        'Trang đang mở vẫn hoạt động và lưu bình thường. Để mở WordNest khi không có mạng, hãy dùng bản desktop.',
      ),
    ],
  ];
  return (
    <div className="screen help">
      <h1 tabIndex={-1}>
        {tr('How to write a word list', 'Cách viết danh sách từ')}
      </h1>
      <div className="formats">
        <section>
          <h2>{tr('Words and meanings', 'Từ và nghĩa')}</h2>
          <p>
            {tr(
              'One pair on each line, with two colons between. WordNest makes the quiz options from your other words.',
              'Mỗi dòng một cặp, cách nhau bằng hai dấu hai chấm. WordNest lấy nghĩa của các từ khác làm lựa chọn cho quiz.',
            )}
          </p>
          <pre className="paper">{TINY_SAMPLE()}</pre>
          <button
            className="button"
            onClick={() =>
              download(tr('word-list.txt', 'tu-vung-mau.txt'), TINY_SAMPLE())
            }
          >
            <Download size={17} />
            {tr('Save this example', 'Tải mẫu này')}
          </button>
        </section>
        <section>
          <h2>{tr('Your own questions', 'Câu hỏi của riêng bạn')}</h2>
          <p>
            {tr(
              'Number each question and put a star on the right answer. An explanation line is optional.',
              'Đánh số từng câu và đặt dấu * ở đáp án đúng. Dòng giải thích là tùy chọn.',
            )}
          </p>
          <pre className="paper">{QUIZ_SAMPLE()}</pre>
          <button
            className="button"
            onClick={() =>
              download(tr('quiz.txt', 'trac-nghiem-mau.txt'), QUIZ_SAMPLE())
            }
          >
            <Download size={17} />
            {tr('Save this example', 'Tải mẫu này')}
          </button>
        </section>
      </div>
      <button className="button primary big" onClick={openImport}>
        {tr('Import a word list', 'Nhập danh sách từ')}
      </button>
      <h2 className="gap">{tr('Questions', 'Câu hỏi thường gặp')}</h2>
      <div className="faq">
        {topics.map(([q, a]) => (
          <details key={q}>
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
      </div>
      <section className="backup">
        <div>
          <h2>{tr('Move to another device', 'Chuyển sang máy khác')}</h2>
          <p>
            {tr(
              'Everything is saved in this browser only. Save a backup file here, then restore it on the other device.',
              'Mọi thứ chỉ lưu trong trình duyệt này. Tải file sao lưu tại đây, rồi khôi phục trên máy kia.',
            )}
          </p>
        </div>
        <div className="button-row">
          <button className="button yolk" onClick={exportBackup}>
            <Download size={17} />
            {tr('Save a backup', 'Xuất sao lưu')}
          </button>
          <button className="button ghost" onClick={importBackup}>
            <Upload size={17} />
            {tr('Restore a backup', 'Nhập sao lưu')}
          </button>
        </div>
      </section>
    </div>
  );
}
