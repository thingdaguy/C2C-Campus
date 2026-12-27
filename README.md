# CampusC2C (`tmdt-ck`)

Nền tảng trao đổi, mua bán giáo trình, thiết bị học tập và bộ thí nghiệm cho sinh viên HCMUTE.

## Yêu cầu môi trường

- Node.js >= 20
- PostgreSQL (hoặc database Neon Postgres dùng chung của nhóm)

## Hướng dẫn setup cho thành viên mới

### 1. Cài đặt dependencies

```bash
cd tmdt-ck
npm install
```

### 2. Cấu hình biến môi trường

Sao chép file mẫu `.env.example` thành `.env` và điền `DATABASE_URL` (lấy chuỗi kết nối Neon Postgres từ nhóm):

```bash
cp .env.example .env
```

Nội dung `.env`:

```env
DATABASE_URL="postgresql://USER:PASSWORD@HOST/neondb?sslmode=require&channel_binding=require"
```

### 3. Khởi tạo Database & Seed dữ liệu

Chạy lệnh setup tổng (tự động generate Prisma Client, push schema lên Postgres và chạy seed):

```bash
npm run db:setup
```

Các lệnh database riêng lẻ khi cần:

- `npm run db:generate` — Generate lại Prisma Client sau khi sửa `prisma/schema.prisma`
- `npm run db:push` — Đồng bộ schema lên database
- `npm run db:seed` — Chạy lại seed dữ liệu mẫu (chạy trong transaction, tự rollback nếu lỗi)

### 4. Chạy ứng dụng

```bash
npm run dev
```

Mở [http://localhost:3000](http://localhost:3000) để xem ứng dụng.

## Cấu trúc chính

- `prisma/schema.prisma` — Định nghĩa bảng và quan hệ PostgreSQL
- `prisma/seed.ts` & `prisma/seeds/` — File seed chính và các module seed tách riêng (`users`, `courses`, `meetingPoints`, `listings`, `orders`, `telemetry`)
- `scripts/setup-db.ts` — Script setup database
- `src/modules/` — Tầng `*.schema.ts`, `*.repository.ts` (Prisma), `*.service.ts`

## Thanh toán VietQR & Kiểm thử Webhook SePay

1. Cấu hình `.env` từ `.env.example` (`VIETQR_BANK_ID`, `VIETQR_ACCOUNT_NO`, `VIETQR_ACCOUNT_NAME`, `SEPAY_WEBHOOK_SECRET` cho HMAC-SHA256 hoặc `SEPAY_WEBHOOK_TOKEN` cho API Key).
2. Cài **SePay CLI** và đăng nhập Sandbox:

```powershell
$env:SEPAY_LANG='vi'; sepay login
```

3. Chuyển tiếp webhook Sandbox về local server:

```bash
sepay webhook listen --forward localhost:3000/api/webhooks/sepay
```

4. Giả lập giao dịch chuyển khoản vào VA Sandbox trong terminal khác:

```bash
sepay sandbox simulate va_credit --bank-account <bank-account-xid> --va <va-number> --amount <so-tien> --code <order-code>
```

5. Chạy bộ kiểm thử webhook tự động (khi server đang chạy):

```bash
npx tsx scripts/test-sepay-webhook.ts
```
- `src/app/` — Các trang App Router và REST API (`src/app/api/`)

## Kiểm tra trước khi push code

```bash
npm run build
npm run lint
```

Xem thêm quy ước nhánh và commit tại [CONTRIBUTING.md](./CONTRIBUTING.md)!
