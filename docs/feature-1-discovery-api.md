# Feature 1 — Job & Company Discovery API

Kontrak endpoint publik dan saved jobs untuk integrasi frontend. Semua response
memakai format konsisten:

```json
{ "success": true, "message": "...", "data": ... }
```

List response menambahkan `meta`:

```json
{ "page": 1, "limit": 8, "totalItems": 21, "totalPages": 3 }
```

Error response memakai `{ "success": false, "message": "..." }` dengan status
code sesuai kondisi (`400` validasi, `401` belum login, `403` role salah,
`404` data tidak ditemukan). Error tertentu menyertakan field `code` untuk
dibedakan frontend, misalnya `EMAIL_NOT_VERIFIED`,
`VERIFICATION_TOKEN_EXPIRED`, `VERIFICATION_TOKEN_INVALID`,
`EMAIL_ALREADY_VERIFIED`, `VERIFICATION_RATE_LIMITED`,
`VERIFICATION_EMAIL_FAILED`, `ACCOUNT_DELETE_NOT_ALLOWED`, dan
`GOOGLE_ACCOUNT_RESET_NOT_ALLOWED`.

## GET /jobs

Daftar lowongan publik aktif (`isPublished = true`, belum dihapus,
`deadline >= sekarang`, company belum dihapus).

| Query | Tipe | Keterangan |
|---|---|---|
| `page` | integer >= 1 | Default `1`. |
| `limit` | integer 1–50 | Default `8`; di atas 50 ditolak `400`. |
| `keyword` | string (maks 120) | Cari di judul, deskripsi, kota, tags, nama perusahaan. |
| `category` | id kategori | Salah satu id di `src/constants/jobAttributes.ts`. |
| `company` | slug perusahaan | Filter lowongan milik satu perusahaan. |
| `city` | string (maks 80) | Cocokkan kota atau provinsi (case-insensitive). |
| `employmentType` | enum | `Full-time`, `Part-time`, `Contract`, `Internship`, `Freelance`. |
| `workMode` | enum | `On-site`, `Hybrid`, `Remote`. |
| `postedWithin` | enum | `24h`, `7d`, `30d`. |
| `postedFrom`, `postedTo` | `YYYY-MM-DD` | Rentang tanggal publikasi custom. |
| `latitude`, `longitude` | number | Wajib dikirim berpasangan. latitude −90..90, longitude −180..180. |
| `radiusKm` | number 0–500 | `0` berarti tanpa batas radius (jarak tetap dihitung bila koordinat ada). |
| `sort` | enum | `newest` (default), `oldest`, `distance`. Tanpa koordinat, `distance` jatuh ke `newest`. |

Aturan penting:

- `newest`/`oldest` diurutkan murni berdasarkan `createdAt` lalu `id` sebagai
  tie-breaker. `isFeatured` hanya label, bukan penentu urutan.
- Bila koordinat dikirim, `distanceKm` dihitung backend (haversine). Semua
  lowongan berkoordinat — termasuk remote — ikut dihitung dan disaring radius.
  Lowongan tanpa koordinat tidak lolos filter radius, tetapi tetap tampil
  (dengan `distanceKm: null`) saat tanpa radius.
- `isOpen` pada setiap item bernilai `true` untuk daftar publik.

Contoh:

```
GET /jobs?keyword=engineer&category=technology&city=Bandung&sort=newest&page=1&limit=8
GET /jobs?latitude=-6.2&longitude=106.8&radiusKm=30&sort=distance&limit=8
```

## GET /jobs/stats

Ringkasan lowongan aktif: `totalJobs`, `totalCompanies` (perusahaan aktif yang
punya minimal satu lowongan aktif), `totalCities`, dan `categories`
(`[{ id, count }]`).

## GET /jobs/:id

Detail lowongan aktif. Field: `id`, `title`, `category`, `city`, `province`,
`latitude`, `longitude`, `salaryMin`, `salaryMax`, `tags`, `bannerUrl`,
`description`, `deadline`, `createdAt`, `employmentType`, `workMode`,
`hasPreSelectionTest`, `isFeatured`, `isOpen`, `distanceKm`, `company { id,
name, slug, logo, industry, city, description }`, dan `relatedJobs` (maks 4
lowongan aktif lain, tanpa duplikat: lowongan dari perusahaan yang sama
diprioritaskan lebih dulu — kategori apa pun — lalu dilengkapi lowongan
berkategori sama; masing-masing terbaru dulu).

## Autentikasi & Verifikasi Email

Aturan verifikasi email (berlaku untuk pendaftaran manual `USER` dan `ADMIN`):

- Token verifikasi dikirim lewat link
  `${FRONTEND_URL}/verify-email?token=<raw>&email=<email>`; database hanya
  menyimpan hash token (`user_tokens.tokenHash`).
- Token berlaku maksimal **1 jam** sejak email dikirim dan **sekali pakai**.
  Klaim token dan perubahan `isEmailVerified` dilakukan atomik dalam transaksi;
  token verifikasi lain milik akun yang sama ikut dianggap tidak berlaku.
- Akun hanya dapat diverifikasi satu kali. Verifikasi berhasil mencabut refresh
  token lama dan menghapus cookie `refreshToken`, sehingga pengguna diminta
  **login kembali** sebelum memakai fitur utama. Rotasi refresh token
  diserialisasi dengan pencabutan token (kunci baris user) agar refresh yang
  berjalan bersamaan tidak dapat membuat sesi baru setelah verifikasi.
- Jika pengiriman email gagal, token langsung ditandai terpakai dan akun tetap
  belum terverifikasi (`verificationEmailSent: false` saat register).
- Akun yang belum terverifikasi tetap dapat login dan mendapat sesi
  (`user.isEmailVerified: false`). Fitur yang terkait langsung dengan alur
  lamaran (`POST /jobs/:id/apply`, pre-test, lamaran saya, review perusahaan,
  dan langganan saat tersedia) diblokir `403` dengan `code: "EMAIL_NOT_VERIFIED"`
  sampai email diverifikasi. Menyimpan lowongan (`POST/DELETE /jobs/:id/save`,
  `GET /me/saved-jobs`, `GET /me/saved-jobs/ids`) berada di luar alur lamaran
  sehingga tetap boleh dipakai akun belum terverifikasi. Pengguna dapat meminta
  kirim ulang link dari halaman verifikasi, notifikasi di aplikasi, atau profil.
- Melihat lowongan (`GET /jobs`, `GET /jobs/:id`, `GET /jobs/stats`) tetap
  terbuka untuk guest maupun akun belum terverifikasi; yang diblokir hanya
  aksi melamar dan fitur yang terkait langsung dengan alur lamaran. Di
  frontend, tombol Apply untuk akun belum terverifikasi menampilkan notifikasi
  bahwa email belum diverifikasi lalu mengarahkan pengguna ke halaman profil
  untuk verifikasi ulang (tanpa membuka form lamaran); backend tetap menolak
  `POST /jobs/:id/apply` dengan `403 EMAIL_NOT_VERIFIED`.
- Setelah email diubah lewat profil, `isEmailVerified` kembali `false` dan
  email verifikasi baru dikirim. Sesi lama tetap ada, tetapi fitur alur
  lamaran kandidat diblokir sampai email baru diverifikasi. Respons
  `PATCH /profile` menyertakan `emailVerificationSent` (`true`/`false`) dan
  pesan yang menjelaskan apakah email verifikasi berhasil dikirim; bila gagal,
  pengguna dapat memakai tombol kirim ulang di banner verifikasi. Di frontend,
  halaman lamaran dan pre-selection test menampilkan ajakan verifikasi email
  (tanpa memanggil endpoint yang dijaga) selama email belum terverifikasi,
  sedangkan halaman lowongan tersimpan tetap berfungsi normal. Cache query
  lamaran/pre-test di frontend dihapus saat email berubah agar data email lama
  tidak tampil dari cache.
- Email perusahaan pada profil `ADMIN` sekaligus adalah email login admin.
  Mengubahnya lewat `PATCH /company/profile` menyinkronkan `users.email`,
  menandai `isEmailVerified: false`, dan mengirim ulang verifikasi ke email
  baru (lihat bagian Company Profile di bawah).
- Lupa password (`POST /auth/forgot-password`) hanya memproses akun
  email+password yang aktif. Akun Google-only (`users.password` NULL)
  mendapat respons generik tanpa token/pengiriman email. Reset password
  (`POST /auth/reset-password`) menolak token milik akun Google-only dengan
  `400` `GOOGLE_ACCOUNT_RESET_NOT_ALLOWED` tanpa mengubah password. Akun
  Google-only tetap dapat login lewat Google atau mengatur password dari
  halaman profil setelah login.
- Akun soft-deleted ditolak login dengan `401` (diperlakukan seperti akun
  tidak ada), dan tidak diproses oleh lupa password maupun kirim ulang
  verifikasi.

| Method | Path | Body | Keterangan |
|---|---|---|---|
| `POST` | `/auth/verify-email` | `{ token }` | Verifikasi email. `200` berisi pesan untuk login kembali. Error: `400` `VERIFICATION_TOKEN_INVALID` (tidak dikenal/sudah dipakai), `400` `VERIFICATION_TOKEN_EXPIRED` (lebih dari 1 jam), `400` `EMAIL_ALREADY_VERIFIED` (akun sudah terverifikasi), `403` `ACCOUNT_INACTIVE`. |
| `POST` | `/auth/resend-verification` | `{ email }` | Kirim ulang link verifikasi. Hanya akun `ACTIVE` yang belum terverifikasi yang dikirimi email; email tidak dikenal/terverifikasi/nonaktif tetap mendapat `200` dengan pesan generik. Rate limit: jeda minimal 60 detik antar-pengiriman dan maksimal 5 permintaan per jam (`429` `VERIFICATION_RATE_LIMITED`). Kegagalan kirim email: `502` `VERIFICATION_EMAIL_FAILED` tanpa menandai akun terverifikasi. |

## Hapus Akun Sendiri (soft delete, role `USER`)

| Method | Path | Auth | Keterangan |
|---|---|---|---|
| `DELETE` | `/profile` | Bearer token `USER` | Soft delete akun sendiri: baris `users` tetap ada, `deletedAt` diisi, `status` diubah menjadi `INACTIVE`, dan seluruh token aktif (refresh, verifikasi email, reset password) dicabut. Respons `200` berisi pesan dan cookie `refreshToken` dihapus. |

- Hanya role `USER` yang dapat menghapus akun sendiri. Akun `ADMIN` atau
  `DEVELOPER` mendapat `403` `code: "ACCOUNT_DELETE_NOT_ALLOWED"` karena
  keduanya memiliki data milik role tersebut (company/lowongan untuk admin,
  assessment untuk developer) yang perlu ditangani terpisah.
- Setelah soft delete, akun tidak bisa login (`401`), access token lama
  ditolak (`401`), refresh token lama ditolak (`401`), dan email tidak bisa
  didaftarkan ulang selama baris user masih ada (`409`). Lupa password dan
  kirim ulang verifikasi tidak memproses akun terhapus.
- Data profil, lamaran, dan foto tetap tersimpan untuk keperluan audit
  (soft delete, bukan hard delete).
- Di frontend, konfirmasi "Hapus Akun" di halaman profil memanggil endpoint
  ini, membersihkan sesi & cache lokal, lalu mengarahkan pengguna ke `/login`
  dengan pesan berhasil.

## Save Job (butuh Bearer token role `USER`, email belum terverifikasi tetap boleh)

Menyimpan lowongan berada di luar alur lamaran, jadi tidak mewajibkan
verifikasi email.

| Method | Path | Keterangan |
|---|---|---|
| `POST` | `/jobs/:id/save` | Simpan lowongan; idempotent (201). |
| `DELETE` | `/jobs/:id/save` | Hapus dari daftar tersimpan. |
| `GET` | `/me/saved-jobs` | Daftar tersimpan milik user dari token. |
| `GET` | `/me/saved-jobs/ids` | Semua id tersimpan untuk status tombol simpan. |

Query `GET /me/saved-jobs`:

| Query | Nilai | Default |
|---|---|---|
| `page` | integer >= 1 | `1` |
| `limit` | integer 1–50 | `8` |
| `keyword` | string (maks 120) | Cari di judul lowongan atau nama perusahaan. |
| `status` | `all` / `open` / `closed` | `all` |
| `sort` | `saved_desc` / `saved_asc` / `deadline_asc` / `newest` | `saved_desc` |

Setiap item memuat field lowongan ditambah `savedAt` dan `isOpen` (lowongan
yang ditutup tetap tampil dengan `isOpen: false`).

## GET /api/companies

| Query | Nilai | Default |
|---|---|---|
| `page` | integer >= 1 | `1` |
| `limit` | integer 1–50 | `12` |
| `search` | string (maks 120) | Nama atau industri perusahaan. |
| `city` | string (maks 80) | Kota perusahaan. |
| `sort` | `name` / `newest` / `jobs` / `rating` | `name` |

Kartu perusahaan: `id`, `name`, `slug`, `logo`, `industry`, `city`,
`website`, `descriptionExcerpt`, `activeJobCount`, `rating { average,
reviewCount }`.

## GET /api/companies/:slug

Profil publik perusahaan: `id`, `name`, `slug`, `logo`, `description` (HTML
RTE yang sudah di-sanitize backend), `industry`, `city`, `website`, `email`,
`phone`, `latitude`, `longitude`, `activeJobCount`, dan `rating { average,
reviewCount, culture, workLife, facilities, career }`. Lowongan aktif
perusahaan diambil lewat `GET /jobs?company=:slug` (mendukung `keyword`,
`sort`, `page`, `limit`).

## Apply Job & Lamaran Saya (butuh Bearer token role `USER` dan email terverifikasi)

### `POST /jobs/:id/apply`

`multipart/form-data`:

| Field | Tipe | Aturan |
|---|---|---|
| `cv` | file | Wajib. PDF, DOC, atau DOCX, maksimal 5 MB. Backend memvalidasi ekstensi, MIME, dan magic bytes/isi file. |
| `expectedSalary` | integer | Wajib, bilangan bulat 1–1.000.000.000 (Rupiah). |

Prasyarat yang diperiksa backend (berurutan):

1. Login sebagai `USER` (tanpa token `401`, role lain `403`).
2. Akun aktif (`ACTIVE`) dan email sudah diverifikasi. Pemeriksaan ini
   dilakukan middleware `requireVerifiedEmail` berbasis database sebelum file
   CV diproses; email belum terverifikasi mendapat `403` dengan
   `code: "EMAIL_NOT_VERIFIED"` dan pesan untuk verifikasi ulang.
3. Profil lengkap: `birthPlace`, `birthDate`, `gender`, `educationLevel`,
   `address`, dan `city` tidak kosong. Jika belum, respons `400` berisi daftar
   field yang kurang.
4. Lowongan ada, sudah dipublikasikan, belum dihapus, dan `deadline` belum
   lewat.
5. Belum pernah melamar lowongan yang sama (`409`). Termasuk lamaran yang
   sudah ditarik/`WITHDRAWN` — lamaran tidak dapat dikirim ulang.

Perilaku:

- CV diunggah ke Cloudinary sebagai raw asset `authenticated`; `cvPublicId`
  disimpan di database dan URL yang dikembalikan API adalah signed URL
  berbatas waktu (±1 jam) yang dibuat ulang setiap kali data dibaca.
- `isPriority: true` jika user punya langganan `ACTIVE` dengan
  `SubscriptionPlan.priorityReview = true` dan tanggal langganan masih berlaku.
- Jika lowongan memakai pre-selection test (`hasPreSelectionTest: true`), status
  awal lamaran adalah `PENDING_TEST` dan lamaran ditahan dari antrean review
  perusahaan sampai tes selesai. Tanpa pre-test, status awal `PENDING`.
- Respons `201` berisi detail lamaran (sama seperti `GET /me/applications/:id`).
- Bila upload gagal: `502` dan tidak ada lamaran yang dibuat. Bila pembuatan
  lamaran gagal setelah upload, aset CV dihapus kembali.

### Daftar & detail lamaran

| Method | Path | Keterangan |
|---|---|---|
| `GET` | `/me/applications` | Daftar lamaran milik user dari token (pagination). |
| `GET` | `/me/applications/job/:jobId` | Status lamaran user untuk satu lowongan. |
| `GET` | `/me/applications/:id` | Detail lamaran (hanya pemilik; user lain `404`). |
| `PATCH` | `/me/applications/:id/withdraw` | Tarik lamaran (hanya pemilik). |

Query `GET /me/applications`:

| Query | Nilai | Default |
|---|---|---|
| `page` | integer >= 1 | `1` |
| `limit` | integer 1–50 | `8` |
| `status` | `all` / `PENDING_TEST` / `PENDING` / `PROCESSED` / `INTERVIEW` / `ACCEPTED` / `REJECTED` / `WITHDRAWN` | `all` |
| `sort` | `newest` / `oldest` | `newest` |

Item daftar memuat: `id`, `status`, `expectedSalary`, `testScore`,
`isPriority`, `createdAt`, `updatedAt`, `rejectionReason` (hanya saat
`REJECTED`), `cvUrl` (signed), `cvFileName`, `canWithdraw`, dan `job { id,
title, category, city, province, employmentType, workMode, salaryMin,
salaryMax, bannerUrl, tags, deadline, createdAt, isOpen, hasPreSelectionTest,
passingScore, company { id, name, slug, logo, industry, city } }`.

Detail lamaran menambahkan `interviews` (`id`, `scheduledAt`,
`locationOrLink`, `notes`, `createdAt`; hanya jadwal yang belum dihapus) dan
`statusHistory` (`id`, `status`, `note`, `createdAt`; urut kronologis). Semua
perubahan status dari pembuatan, pre-test, perubahan oleh perusahaan, hingga
penarikan oleh kandidat dicatat di riwayat.

Aturan penarikan (`withdraw`):

- Hanya boleh saat status `PENDING_TEST`, `PENDING`, `PROCESSED`, atau
  `INTERVIEW`. Status `ACCEPTED`, `REJECTED`, dan `WITHDRAWN` menghasilkan
  `409`.
- Status berubah menjadi `WITHDRAWN` dan tercatat di riwayat.

### Pre-selection test pelamar (role `USER`)

| Method | Path | Keterangan |
|---|---|---|
| `GET` | `/jobs/:jobId/pre-test/questions` | Soal aktif (25 soal). Hanya untuk pemilik lamaran berstatus `PENDING_TEST`. |
| `POST` | `/jobs/:jobId/pre-test/submit` | Kirim jawaban lengkap (25 soal). |

- Tanpa lamaran: `400`. Belum melamar atau lamaran sudah selesai/ditarik:
  `400`/`409` dengan pesan yang sesuai. Role selain `USER`: `403`. Email belum
  terverifikasi: `403` `EMAIL_NOT_VERIFIED`.
- Transisi `PENDING_TEST` → `PENDING` bersifat atomik; submit ganda atau
  bersamaan hanya berhasil satu kali, sisanya `409`.
- Respons soal tidak menyertakan `isCorrect` maupun kunci jawaban.
- `submit` wajib berisi tepat satu jawaban untuk setiap soal dan opsi yang
  valid; jawaban tidak lengkap ditolak `400` tanpa mengubah status.
- Setelah submit berhasil: seluruh jawaban disimpan (`pretest_answers`),
  `testScore` diisi (0–100), status berubah `PENDING_TEST` → `PENDING`, dan
  lamaran diteruskan ke perusahaan (tercatat di `statusHistory`). Submit ulang
  ditolak `409`.

### Perubahan pada antrean perusahaan (`ADMIN`)

- `GET /admin/jobs/:jobId/applicants` secara default menyembunyikan lamaran
  berstatus `PENDING_TEST` dan `WITHDRAWN`. Filter `status=PENDING_TEST` atau
  `status=WITHDRAWN` tetap dapat dipakai untuk melihatnya secara eksplisit.
- `PATCH /admin/applications/:id/status` hanya menerima target `PROCESSED`,
  `INTERVIEW`, `ACCEPTED`, atau `REJECTED` (wajib `rejectionReason` minimal 5
  karakter untuk `REJECTED`). Perusahaan tidak dapat memproses lamaran
  `PENDING_TEST` atau `WITHDRAWN` (`409`), dan setiap perubahan status dicatat
  di riwayat.
- `cvUrl` pada respons admin juga berupa signed URL sementara.

### Social Sharing lowongan (frontend)

Tombol **Share** di halaman detail lowongan publik (`/jobs/:id`) membuka dialog
berisi tautan Facebook, LinkedIn, WhatsApp, dan X/Twitter, pesan bagikan yang
dapat disunting, tombol salin tautan dengan umpan balik "Tersalin", serta opsi
share bawaan perangkat bila tersedia. Pesan dari pengguna disertakan pada
teks bagikan WhatsApp, X/Twitter, dan share perangkat; tautan LinkedIn dan
Facebook hanya membagikan URL lowongan (batasan platform). Tautan yang
dibagikan hanya berisi URL publik lowongan (`/jobs/:id`) dan teks dari
pengguna; tidak memerlukan login dan tidak menyertakan data pribadi.

## Company Profile (role `ADMIN`)

Admin tidak memiliki halaman profil pribadi terpisah: profil admin adalah
company profile (`/admin/company-profile` di frontend).

| Method | Path | Auth | Keterangan |
|---|---|---|---|
| `GET` | `/company/profile` | Bearer token `ADMIN` | Data perusahaan milik admin dari token. |
| `PATCH` | `/company/profile` | Bearer token `ADMIN` | Perbarui data perusahaan. Minimal satu field dikirim; tanpa field `400`. |
| `POST` | `/company/profile/logo` | Bearer token `ADMIN` | Unggah logo (gambar, maks 1 MB). |
| `DELETE` | `/company/profile/logo` | Bearer token `ADMIN` | Hapus logo. |

Aturan `PATCH /company/profile`:

- Field yang dapat diubah: `name` (slug dibuat ulang bila nama berubah),
  `phone`, `email`, `industry`, `city`, `website`, `description` (RTE
  di-sanitize), `latitude`, `longitude`.
- `email` perusahaan adalah email login admin. Jika berbeda dari email login
  saat ini (setelah trim/lowercase):
  - Email yang sudah dipakai akun lain ditolak `409` (`Email sudah terdaftar`).
  - Rate limit verifikasi email berlaku (`429` `VERIFICATION_RATE_LIMITED`,
    jeda 60 detik dan maksimal 5 pengiriman per jam).
  - Dalam satu transaksi, `companies.email` dan `users.email` diperbarui serta
    `isEmailVerified` menjadi `false`, lalu email verifikasi dikirim ke alamat
    baru.
  - Respons menyertakan `requiresEmailVerification: true` dan
    `emailVerificationSent: boolean` (jika `false`, pengguna dapat memakai
    tombol kirim ulang di banner verifikasi). Login berikutnya wajib memakai
    email baru.
- Jika email tidak berubah, verifikasi ulang tidak dipicu.

## Review Perusahaan (kandidat)

| Method | Path | Auth | Keterangan |
|---|---|---|---|
| `GET` | `/api/companies/:slug/reviews` | Publik | Daftar & ringkasan review perusahaan. |
| `GET` | `/api/companies/:slug/accepted-applications` | `USER` terverifikasi | Hanya lamaran `ACCEPTED` milik user dari token pada perusahaan tersebut. |
| `POST` | `/api/companies/:slug/reviews` | `USER` terverifikasi | Membuat review; `jobApplicationId` wajib milik user sendiri, berstatus `ACCEPTED`, dan pada perusahaan yang sama (`403` jika bukan milik user, `409` jika sudah pernah review). |
| `PATCH` | `/api/companies/:slug/reviews/me` | `USER` terverifikasi | Memperbarui review milik user dari token; `jobApplicationId` tetap divalidasi kepemilikannya. |

## Authorization & kepemilikan data

- Endpoint `/jobs*` (GET), `/jobs/stats`, `/api/companies*` (GET detail/daftar
  dan `GET /api/companies/:slug/reviews`) bersifat publik.
- `/jobs/:id/save` (POST/DELETE) dan `/me/saved-jobs*` membutuhkan token
  `USER`; token `ADMIN`/`DEVELOPER` mendapat `403`, sedangkan akun `USER` yang
  emailnya belum terverifikasi tetap boleh mengaksesnya.
- `/jobs/:id/apply`, `/me/applications*`, `/jobs/:jobId/pre-test/*`, serta
  endpoint review perusahaan (`accepted-applications`, `POST/PATCH reviews`)
  membutuhkan token `USER` dengan email terverifikasi; token
  `ADMIN`/`DEVELOPER` mendapat `403`, email belum terverifikasi mendapat `403`
  `EMAIL_NOT_VERIFIED`.
- Endpoint `/admin/jobs/:jobId/pre-test*`, `/admin/jobs/:jobId/applicants`,
  `/admin/applications*`, `/admin/jobs*`, `/admin/interviews*`, dan
  `/admin/analytics*` membutuhkan token `ADMIN` dan selalu dibatasi pada
  `companyId` milik admin dari token. ID milik perusahaan lain menghasilkan
  `404` (tidak membocorkan data).
- `POST /admin/interviews` memvalidasi seluruh `applicationId` dalam batch:
  harus milik perusahaan admin (selain itu `404`) dan berstatus `PENDING`,
  `PROCESSED`, atau `INTERVIEW` (selain itu `409`); kandidat duplikat dalam satu
  batch ditolak `400`. `PUT`/`DELETE /admin/interviews/:id` memeriksa
  kepemilikan perusahaan sebelum mengubah data.
- Data kandidat (`/me/applications/:id`, withdraw, saved jobs) selalu diambil
  dari `userId` pada token; ID milik user lain menghasilkan `404`.
- `DELETE /profile` hanya untuk akun `USER` aktif; akun `ADMIN`/`DEVELOPER`
  ditolak `403` `ACCOUNT_DELETE_NOT_ALLOWED`. Akun yang sudah dihapus
  (`deletedAt` terisi) ditolak `401` di seluruh endpoint ber-auth.
