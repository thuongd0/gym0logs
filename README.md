# GymLog: app theo dõi lịch tập Upper/Lower

App React Native (Expo SDK 58) cho iPhone. Dữ liệu lưu ngay trên máy, không cần tài khoản.

## Tính năng
- **Hôm nay**: tự hiện buổi theo lịch (T2 Upper A, T3 Lower A, T5 Upper B, T6 Lower B). Bấm chip để đổi buổi. Ghi kg và rep từng hiệp, tick xong hiệp. App hiện số liệu lần trước và gợi ý **Lên tạ ↑** khi lần trước bạn đạt mốc rep cao nhất ở mọi hiệp.
- **Đồng hồ nghỉ**: tự đếm ngược khi tick một hiệp và báo bằng thông báo, kể cả khi đã tắt màn hình.
- **Thói quen và ghi chú**: protein, ngủ, nước, vận động, cân nặng buổi sáng, ghi chú tự do, nút **Check-in**.
- **Lịch sử**: số buổi tuần này, chuỗi tuần đạt ít nhất 3 buổi, kỷ lục tạ từng bài. Bấm vào một ngày để mở lại.
- **Số đo**: cân nặng, ngực, bắp tay, eo, kèm mức thay đổi so với lần đo đầu tiên.
- **Nhắc nhở**: thông báo giờ đi tập vào các ngày tập, nhắc check-in buổi tối. Tuần deload tự hiện mỗi 7 tuần.

## Chạy trên iPhone (nhanh nhất, không cần Xcode)
1. Cài **Node.js 20+** trên MacBook.
2. Cài app **Expo Go** từ App Store trên iPhone.
3. Mở Terminal trong thư mục này:
   ```bash
   npm install
   npx expo start
   ```
4. Mở Camera trên iPhone, quét mã QR hiện trong Terminal. App sẽ mở trong Expo Go.
   iPhone và Mac cần dùng chung Wi-Fi. Nếu mạng công ty chặn, dùng `npx expo start --tunnel`.

## Cài thành app thật trên iPhone (có icon riêng, không cần Expo Go)
Cần **Xcode** trên Mac và cắm iPhone bằng cáp:
```bash
npx expo run:ios --device
```
- Với Apple ID miễn phí, app chạy được 7 ngày, sau đó chạy lại lệnh trên để cài lại.
- Với Apple Developer (99 USD/năm), dùng `eas build` rồi cài qua TestFlight để không phải cài lại.
- Lần đầu chạy app, vào Cài đặt → Quản lý VPN & Thiết bị trên iPhone, chọn tin cậy chứng chỉ developer.

## Chạy trên MacBook
```bash
npx expo start --web
```
App mở trong trình duyệt. Bản web không có thông báo, và dữ liệu lưu riêng trong trình duyệt, không đồng bộ với iPhone.

## Sửa bài tập
Bài tập, số hiệp và số rep nằm trong `src/program.ts`.
