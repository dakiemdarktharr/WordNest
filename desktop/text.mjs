// Native menu and dialog texts: Vietnamese for 'vi' locales, English otherwise.
const vi = {
  file: 'Tệp',
  importTxt: 'Nhập file TXT…',
  closeWindow: 'Đóng cửa sổ',
  quit: 'Thoát',
  edit: 'Chỉnh sửa',
  undo: 'Hoàn tác',
  redo: 'Làm lại',
  cut: 'Cắt',
  copy: 'Sao chép',
  paste: 'Dán',
  selectAll: 'Chọn tất cả',
  view: 'Hiển thị',
  zoomIn: 'Phóng to',
  zoomOut: 'Thu nhỏ',
  resetZoom: 'Kích thước gốc',
  fullscreen: 'Toàn màn hình',
  help: 'Trợ giúp',
  about: 'Giới thiệu WordNest',
  aboutDetail:
    'Học từ vựng từ file TXT.\nDữ liệu và tiến độ được lưu trên máy này.\n\nDùng Sao lưu để chuyển dữ liệu sang máy khác.\nPhát âm phụ thuộc giọng tiếng Anh có trên thiết bị.',
  saveTitle: 'Lưu file từ WordNest',
  openFailed: 'Không thể mở WordNest',
};
const en = {
  file: 'File',
  importTxt: 'Import TXT file…',
  closeWindow: 'Close Window',
  quit: 'Quit',
  edit: 'Edit',
  undo: 'Undo',
  redo: 'Redo',
  cut: 'Cut',
  copy: 'Copy',
  paste: 'Paste',
  selectAll: 'Select All',
  view: 'View',
  zoomIn: 'Zoom In',
  zoomOut: 'Zoom Out',
  resetZoom: 'Actual Size',
  fullscreen: 'Full Screen',
  help: 'Help',
  about: 'About WordNest',
  aboutDetail:
    'Learn vocabulary from TXT files.\nYour data and progress are saved on this computer.\n\nUse Backup to move your data to another computer.\nPronunciation depends on the English voices available on this device.',
  saveTitle: 'Save a file from WordNest',
  openFailed: 'WordNest could not open',
};
export function desktopText(locale) {
  return String(locale).toLowerCase().startsWith('vi') ? vi : en;
}
