# Cài đặt và sử dụng WordNest trên Windows và macOS

WordNest chạy trên trình duyệt và có ứng dụng cho máy tính để học khi không có mạng. Người dùng Windows cài bằng file `.exe`. Người dùng Mac nhờ trợ lý AI tạo bộ cài ngay trên máy Mac của mình.

## 1. Tải bộ cài Windows

1. Mở [bản phát hành mới nhất](https://github.com/dakiemdarktharr/WordNest/releases/latest).
2. Mở phần **Assets** nếu danh sách đang thu gọn.
3. Tải `WordNest-Setup-0.4.0-x64.exe` (Windows 10/11 64-bit).

File **Source code** là mã nguồn, không phải bộ cài. Linux và Windows ARM64 chưa được kiểm chứng.

## 2. Cài app trên Windows

1. Nếu đang dùng bản cũ, xuất sao lưu rồi đóng WordNest.
2. Nhấp đúp vào `WordNest-Setup-0.4.0-x64.exe`.
3. Bộ cài chưa có chữ ký số nên Windows có thể hiện SmartScreen. Chỉ khi file đúng từ trang phát hành nêu trên và bạn tin tưởng nguồn, chọn **More info → Run anyway**. Không tắt phần mềm bảo vệ.
4. Làm theo hướng dẫn, rồi mở WordNest từ Desktop hoặc Start Menu.

## 3. Tạo app trên Mac

Bản 0.4.0 không có bộ cài Mac sẵn. Gửi câu sau cho trợ lý AI có thể chạy lệnh trên máy Mac:

> Clone the `main` branch of https://github.com/dakiemdarktharr/WordNest and follow `docs/BUILD-MACOS.md` to build the Mac installer. Ask me before installing any software or replacing an app I already have.

Xem [hướng dẫn đầy đủ](BUILD-MACOS.md). Nếu chưa cần giao diện mới, [bản 0.3.4](https://github.com/dakiemdarktharr/WordNest/releases/tag/v0.3.4) vẫn có file `.dmg` cho Mac Intel (`x64`) và Apple Silicon (`arm64`).

## 4. Nhập TXT và bắt đầu học

1. Nhận file TXT từ giáo viên, hoặc tải [file mẫu](https://github.com/dakiemdarktharr/WordNest/releases/download/v0.4.0/wordnest-demo.txt) trong Assets của release.
2. Trong WordNest, nhấn **Nhập file TXT** và chọn file trên máy.
3. Xem phần xem trước, kiểm tra nội dung và hoàn tất tạo bộ học. Nếu app báo sai định dạng, sửa TXT rồi nhập lại.
4. Mở bộ học, chọn **Flashcard**, lật thẻ rồi tự đánh giá mức độ nhớ.
5. Chọn **Luyện tập** và bắt đầu. Bấm một đáp án để xem phản hồi, rồi **Câu tiếp theo**. Câu sai quay lại cuối lượt; chỉ có **Hoàn thành lượt học** khi đã làm đúng tất cả câu. Kết quả cập nhật lịch ôn.
6. Mở phần tiến độ để xem kết quả. Đóng và mở lại WordNest vẫn giữ dữ liệu đã lưu thành công.

File từ vựng lưu dưới dạng **UTF-8**, mỗi dòng một cặp:

```text
resilient :: kiên cường
curious :: tò mò
thoughtful :: chu đáo
consistent :: nhất quán
```

[Chi tiết định dạng TXT](TXT-FORMAT.md). Giáo viên gửi TXT qua hình thức riêng; app không tải nội dung từ tài khoản giáo viên hay đồng bộ giữa các máy.

## 5. Học khi mất mạng và sao lưu

- Sau khi cài app và có TXT trên máy, có thể ngắt mạng rồi tiếp tục học flashcard, quiz và lưu tiến độ.
- Dữ liệu thuộc hồ sơ người dùng trên máy hiện tại. Muốn chuyển sang máy khác, dùng **Xuất sao lưu** để lưu JSON, chuyển file rồi dùng chức năng nhập sao lưu trên máy đích.
- Nên xuất sao lưu trước khi cập nhật, chuyển máy hoặc dọn dữ liệu.
- Phát âm desktop dùng giọng hệ điều hành cài trên máy; nếu máy thiếu giọng phù hợp thì tính năng phát âm có thể không dùng được.

## 6. Cập nhật và gỡ cài đặt

- Cập nhật thủ công: xuất sao lưu, đóng WordNest, tải bộ cài phiên bản mới rồi chạy bộ cài.
- Windows: gỡ tại **Windows Settings → Apps → Installed apps → WordNest → Uninstall**.
- macOS: đóng WordNest rồi kéo **WordNest** khỏi Applications vào Trash. Hãy xuất sao lưu trước nếu muốn giữ dữ liệu.

## 7. Chia sẻ cho học viên

Repo hiện public. Giáo viên có thể gửi liên kết GitHub Release, kèm hướng dẫn Mac ở mục 3 nếu cần, rồi gửi TXT qua kênh đang dùng. Mỗi học viên cài app trên máy của mình rồi nhập TXT riêng; không cần máy giáo viên chạy liên tục và không cần kết nối vào phòng localhost.

## Kiểm tra file tải xuống (tùy chọn)

Release có `SHA256-Windows.txt` để kiểm tra tính toàn vẹn của bộ cài Windows. App Mac tự tạo được ký ad-hoc, chưa có chứng nhận Developer ID/notarization của Apple. Giọng phát âm Mac dùng Samantha; máy thiếu giọng này cần cài giọng tiếng Anh trong cài đặt hệ thống.

## Tính năng mới ở 0.3.3

1. **Thêm bộ từ trực tiếp:** ở thư viện nhấn **Tạo bộ từ**, nhập tên, từ và nghĩa; nhấn **Thêm từ** để thêm dòng, rồi **Lưu bộ từ**. Bộ này dùng được như bộ nhập từ TXT.
2. **Sáng/tối:** bấm nút mặt trăng hoặc mặt trời ở góc trên bên phải. App nhớ lựa chọn sau khi đóng và mở lại.
3. **Lặp câu sai:** mở bộ từ, chọn **Luyện tập** hoặc **Luyện gõ** rồi bắt đầu. Chọn một đáp án là app chấm ngay; câu nhiều đáp án hoặc luyện gõ có nút **Kiểm tra đáp án**. Đọc phản hồi rồi **Câu tiếp theo**. Câu sai quay lại sau các câu còn lại; khi chỉ còn một câu sai, bấm **Thử lại câu này**. Chỉ được hoàn thành khi đã làm đúng 100% câu trong lượt đã chọn. Nút **Tạm nghỉ** cho phép học tiếp sau.
4. **Chọn số từ:** trước khi bắt đầu, nhập **Số từ muốn luyện** ngay trên màn hình. Chọn số nguyên từ 1 đến số từ phù hợp trong bộ. Ví dụ chọn 10 thì chỉ luyện 10 từ; câu sai trong 10 từ đó vẫn lặp lại đến khi đúng hết. Ô trống hoặc số không hợp lệ sẽ khóa nút bắt đầu.
5. **Tùy chọn lượt học:** mở mục này để đổi trộn thứ tự, hướng luyện gõ hoặc thời gian kiểm tra. Chế độ **Kiểm tra** vẫn cho nộp bài tự do để đo điểm, không bắt luyện lại.

Màn hình kết quả phân biệt **đã luyện đúng 100%** với **điểm lần đầu**; câu từng sai vẫn được hẹn ôn sớm. Luyện tập và luyện gõ không giới hạn thời gian. Hãy dùng app 0.3.3 trở lên khi khôi phục bản sao lưu có lượt luyện mới. Tùy chọn sáng/tối không nằm trong bản sao lưu thư viện.
