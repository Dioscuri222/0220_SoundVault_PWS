const express = require("express");
const cors = require("cors");
require("dotenv").config();

const connectDatabase = require("./config/db");
const authRoutes = require("./routes/authRoutes");
const brandRoutes = require("./routes/brandRoutes");
const listingRoutes = require("./routes/listingRoutes");
const offerRoutes = require("./routes/offerRoutes");
const wishlistRoutes = require("./routes/wishlistRoutes");
const chatRoutes = require("./routes/chatRoutes");

const app = express();
app.disable("x-powered-by");

// Header keamanan dasar & pembatasan ukuran payload JSON
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  next();
});
app.use(cors());
app.use(express.json({ limit: "100kb" }));
app.use(express.urlencoded({ extended: true, limit: "100kb" }));

// Dokumentasi Swagger dan tampilan chatbot dapat diakses tanpa login dan tanpa menunggu database
app.use(require("./docs/swagger"));
app.use(require("./routes/chatbotPage"));

// Endpoint health check untuk memastikan layanan API aktif
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "SoundVault PWS API berjalan normal",
    data: null
  });
});

// Inisialisasi koneksi database secara lazy agar ramah terhadap Vercel serverless
let databaseReady = false;
let databasePromise = null;

app.use(async (req, res, next) => {
  try {
    if (!databaseReady) {
      if (!databasePromise) {
        databasePromise = connectDatabase();
      }
      await databasePromise;
      databaseReady = true;
    }
    next();
  } catch (error) {
    console.error("Database initialization failed:", error.message);
    databasePromise = null;
    return res.status(500).json({
      success: false,
      message: "Gagal menginisialisasi koneksi database",
      data: null
    });
  }
});

// Pendaftaran seluruh rute utama API
app.use("/api/auth", authRoutes);
app.use("/api/brands", brandRoutes);
app.use("/api/listings", listingRoutes);
app.use("/api/offers", offerRoutes);
app.use("/api/wishlists", wishlistRoutes);
app.use("/api/chat", chatRoutes);

// Jalankan server lokal hanya ketika index.js dieksekusi langsung (bukan di Vercel)
if (require.main === module && !process.env.VERCEL) {
  const port = process.env.PORT || 3000;
  app.listen(port, "0.0.0.0", () => {
    console.log(`SoundVault PWS API aktif pada http://localhost:${port}`);
    console.log(`Swagger UI: http://localhost:${port}/api-docs`);
    console.log(`Chatbot UI: http://localhost:${port}/chatbot`);
  });
}

module.exports = app;
