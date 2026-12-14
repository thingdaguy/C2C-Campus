# Quy ước đóng góp (Contributing Guidelines)

Tên nhánh **dùng tiếng Anh**; nội dung commit message và tiêu đề Pull Request (PR) **dùng tiếng Việt**.

---

## 1. Nhánh (Branches)

- **`main`** (mặc định): Bản ổn định, luôn chạy được (`npm run build` pass) và sẵn sàng demo. **Cấm push trực tiếp.** Chỉ nhận PR từ nhánh phụ.
- **Nhánh phụ** (chữ thường, không dấu, nối bằng `-`), luôn tách từ `main` và merge ngược về `main`:
  - `feature/<ten>`: tính năng mới (VD: `feature/vietqr-checkout`, `feature/bi-heatmap`)
  - `fix/<ten>`: sửa lỗi (VD: `fix/filter-course-code`)
  - `refactor/<ten>`: cấu trúc lại code, không đổi hành vi
  - `docs/<ten>`: tài liệu, báo cáo, sơ đồ
  - `hotfix/<ten>`: sửa gấp khi `main` bị hỏng (cùng quy trình, nhưng review trước)
- Nhánh sống ngắn (tối đa vài ngày) để tránh conflict lớn.

---

## 2. Commit Message

Cú pháp:

```text
<type>(<scope>): <mô tả viết thường, dưới 72 ký tự>
```

- **`type`:** `feat`, `fix`, `refactor`, `style`, `docs`, `perf`, `test`, `chore`
- **`scope` (tùy chọn):** `ui`, `catalog`, `detail`, `checkout`, `bi`, `auth`, `prisma`, `api`, `seo`, `map`, `security`, `docs`
- **Ví dụ:**
  - `feat(checkout): thêm mã VietQR động và kiểm tra chữ ký HMAC`
  - `fix(catalog): giữ bộ lọc khu vực khi chuyển khoa đào tạo`
  - `feat(prisma): thêm schema tin đăng, đơn hàng và dữ liệu mẫu 6 tháng`
- Mỗi commit chỉ làm một việc. Không viết message mơ hồ (`update`, `fix bug`, `done`, `fix all`...).

---

## 3. Quy trình làm việc

1. Đồng bộ `main`:
   ```bash
   git checkout main && git pull origin main
   ```
2. Tạo nhánh mới:
   ```bash
   git checkout -b feature/ten-tinh-nang
   ```
3. Code, commit nhỏ và thường xuyên.
4. Kiểm tra cục bộ trước khi push (`npm run build` / `npm run lint`).
5. Push nhánh (`git push -u origin <ten-nhanh>`) và mở Pull Request vào `main`.
6. Thành viên còn lại review và approve, sau đó merge (squash hoặc merge commit, thống nhất một kiểu và dùng nhất quán).
7. **KHÔNG** merge `main` vào nhánh của người khác rồi push lên nhánh đó.
8. **KHÔNG** push thẳng lên `main`, trừ thay đổi rất nhỏ (lỗi chính tả, `README`) đã được cả hai đồng ý.
9. **KHÔNG** force-push (`--force`) lên `main`.

---

## 4. Xử lý Conflict

1. Kéo `main` mới nhất rồi merge vào nhánh đang làm:
   ```bash
   git checkout <nhanh-cua-ban> && git merge main
   ```
2. Sửa conflict cẩn thận, đảm bảo không còn các dấu `<<<<<<<`, `=======`, `>>>>>>>`.
3. Test lại (`npm run build`), commit phần merge rồi push.
