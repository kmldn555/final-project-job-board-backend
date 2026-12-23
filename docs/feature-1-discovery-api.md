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
`404` data tidak ditemukan).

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
`isFeatured`, `isOpen`, `distanceKm`, `company { id, name, slug, logo,
industry, city, description }`, dan `relatedJobs` (maks 4 lowongan aktif
kategori sama, terbaru dulu).

## Save Job (butuh Bearer token role `USER`)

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

## Authorization

- Endpoint `/jobs*` (GET), `/jobs/stats`, `/api/companies*` bersifat publik.
- `/jobs/:id/save`, `/me/saved-jobs*` membutuhkan token `USER`; token
  `ADMIN`/`DEVELOPER` mendapat `403`.
