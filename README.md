# SoundVault PWS API (`0220_SoundVault_PWS`)

Backend REST API untuk aplikasi **SoundVault** (Bursa Personal Audio & IEM) pada mata kuliah **Pengembangan Web Service (Semester 5)** menggunakan Node.js, Express, PostgreSQL, Sequelize ORM, autentikasi JWT, Swagger/OpenAPI, dan deployment Vercel.

- **Repositori Mobile Android:** [0220_SoundVault](https://github.com/Dioscuri222/0220_SoundVault)
- **Repositori API PAM Sebelumnya:** [0220_API_SoundVault](https://github.com/Dioscuri222/0220_API_SoundVault)
- **Navigasi:** [Progress Mingguan (Weekly Progress)](#progress-mingguan-weekly-progress)

---

## Tautan & Dokumentasi
- **Vercel Deployment (Base URL):** [https://0220-soundvault-pws.vercel.app](https://0220-soundvault-pws.vercel.app)
- **Health Check (`/api/health`):** [https://0220-soundvault-pws.vercel.app/api/health](https://0220-soundvault-pws.vercel.app/api/health)
- **Swagger UI (`/api-docs`):** [https://0220-soundvault-pws.vercel.app/api-docs](https://0220-soundvault-pws.vercel.app/api-docs)
- **Chatbot Web UI (`/chatbot`):** [https://0220-soundvault-pws.vercel.app/chatbot](https://0220-soundvault-pws.vercel.app/chatbot)
- **Entity Relationship Diagram (ERD) & Use Case Diagram (G-Docs):** [Komponen SoundVault Web Service](https://docs.google.com/document/d/1jwh4AhdNzxXKMmUDrUkFNd1IxsCAb0UZoQW_A0mH1WM/edit)

---

## Progress Mingguan (Weekly Progress)

### Week 2 (21–26 Desember 2026)
- **Modul Transaksi Penawaran (`/api/offers`)** ( `4791fe9` ): Mengimplementasikan `controllers/offerController.js` dan `routes/offerRoutes.js` berbasis Sequelize untuk pengajuan `NEGO`/`DIRECT_BUY`, daftar penawaran `outgoing`/`incoming`, respon atomik penjual (`sequelize.transaction()` + row lock), pembatalan, dan penyelesaian transaksi.
- **Modul Wishlist (`/api/wishlists`)** ( `ccc986c` ): Mengimplementasikan `controllers/wishlistController.js` dan `routes/wishlistRoutes.js` berbasis Sequelize untuk manajemen wishlist per pengguna (`GET`, `POST`, `PATCH /:id`, `DELETE /:id`).
- **Integrasi Rute API (`index.js`)** ( `7fcced9` ): Mendaftarkan rute `/api/offers` dan `/api/wishlists` pada `index.js`.
- **Seeder Data Awal (`seed.js`)** ( `8e2ea99` ): Menambahkan `seed.js` idempotent berbasis Sequelize (akun `ADMIN` & `USER`, merek audio, dan contoh listing) serta skrip `npm run seed` di `package.json`.
- **Dokumentasi OpenAPI 3.0 (`docs/openapi.json`)** ( `c874f3b` ): Menulis spesifikasi 15 path (24 operasi) lengkap dengan schema request/response dan autentikasi Bearer Token.
- **Router Swagger UI CDN (`docs/swagger.js`)** ( `6521214` ): Menyajikan `/openapi.json` dan `/api-docs` memakai aset CDN `swagger-ui-dist@5.36.0` agar aman di Vercel serverless.
- **Integrasi Swagger UI (`index.js`)** ( `fec7aa2` ): Memasang `docs/swagger.js` sebelum middleware koneksi database *lazy* agar dokumentasi dapat dibuka tanpa login dan tanpa menunggu DB.
- **Smoke Test Swagger (`tests/swagger.test.js`)** ( `273f4a1` ): Menambahkan pengujian kecocokan 24 operasi OpenAPI dengan router Express, validasi `$ref`, dan skrip `npm test`.
- **Backend Chatbot (`/api/chat`)** ( `fd8ce8d` ): Menambahkan `controllers/chatController.js` dan `routes/chatRoutes.js` (rule-based FAQ + pencarian live `ListingItem` & `AudioBrand` berbasis Sequelize).
- **Tampilan Web Chatbot (`/chatbot`)** ( `bda2bd7` ): Membuat `routes/chatbotPage.js` berisi halaman chat HTML/CSS/JS ringan, responsif, XSS-safe (`textContent`), dan *quick-prompt chips*.
- **Integrasi Chatbot (`index.js`)** ( `c71b905` ): Memasang `/chatbot` sebelum middleware DB *lazy* dan `/api/chat` setelahnya.
- **Pembaruan OpenAPI & Test Chatbot** ( `7218ede` ): Menambahkan `POST /chat` ke `docs/openapi.json` (total 25 operasi) serta pengujian `GET /chatbot` di `tests/swagger.test.js`.
- **Audit Keamanan & Hardening API** ( `31cdc9c` ): Memperketat verifikasi JWT (`HS256` + cek `token_type`), validasi input & ID positif, header keamanan HTTP (`nosniff`, `DENY`, `no-referrer`), limit body JSON `100kb`, pesan error 500 generik, serta asersi keamanan di `tests/swagger.test.js`.
- **Konfigurasi Deploy Vercel (`vercel.json`)** ( `1386389` ): Menambahkan `vercel.json` (`@vercel/node`) dan `package-lock.json` untuk deployment serverless di Vercel.
- **Pembaruan Contoh OpenAPI (`docs/openapi.json`)** ( `f4eceb6` ): Mengganti contoh data pengguna di schema OpenAPI menjadi `John Doe` (`john.doe@example.com`).
- **Dependensi Gemini SDK (`package.json`, `.env.example`)** ( `5b7ed28` ): Menambahkan `@google/genai` serta variabel `GEMINI_API_KEY` dan `GEMINI_MODEL` di `.env.example`.
- **Integrasi Gemini API Chatbot (`controllers/chatController.js`)** ( `f01f7f9` ): Menghubungkan `POST /api/chat` ke Gemini API (`gemini-3.5-flash-lite`) dengan konteks merek & produk aktif dari PostgreSQL Supabase, disertai *fallback* otomatis ke pencarian lokal.

### Week 1 (15–16 Desember 2026)
- **Inisialisasi Proyek & Konfigurasi Dasar** ( `bbf0257` ): Menyiapkan struktur awal repositori `0220_SoundVault_PWS`, `package.json` (Express, PostgreSQL, Sequelize, JWT, bcryptjs), `.gitignore`, `.env.example`, dan `README.md`.
- **Konfigurasi Database Sequelize & PostgreSQL** ( `b0af61f` ): Menambahkan `config/config.js` dan `config/db.js` dengan dukungan koneksi lokal maupun cloud database (`POSTGRES_URL` / `DATABASE_URL` SSL untuk Supabase & Vercel).
- **Model Sequelize & Relasi Tabel** ( `e1195c4` ): Mengimplementasikan `models/index.js` (`dialectModule: pg`) serta 5 model beserta asosiasinya (`User`, `AudioBrand`, `ListingItem`, `TransactionOffer`, dan `Wishlist`).
- **Middleware & Modul Autentikasi JWT** ( `8392387` ): Membuat `middleware/authMiddleware.js` (`verifyToken`, `requireAdmin`), `controllers/authController.js` berbasis Sequelize (`register`, `login`, `refresh`, `logout`), serta `routes/authRoutes.js`.
- **Modul CRUD Merek Audio (`/api/brands`)** ( `2618408` ): Mengimplementasikan `controllers/brandController.js` dan `routes/brandRoutes.js` berbasis Sequelize dengan pencarian opsional serta proteksi `verifyToken` & `requireAdmin`.
- **Modul CRUD Listing Produk Audio (`/api/listings`)** ( `1d60403` ): Mengimplementasikan `controllers/listingController.js` dan `routes/listingRoutes.js` berbasis Sequelize dengan pencarian multi-filter, relasi `brand` & `seller`, serta *ownership control*.
- **Entry Point Server Express (`index.js`)** ( `36971a2` ): Menambahkan `index.js` dengan endpoint `/api/health`, inisialisasi database *lazy* untuk Vercel serverless, dan pendaftaran rute `/api/auth`, `/api/brands`, serta `/api/listings`.
