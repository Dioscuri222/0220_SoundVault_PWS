const jwt = require("jsonwebtoken");

const getAccessSecret = () => process.env.JWT_ACCESS_SECRET || process.env.JWT_SECRET;

// Memverifikasi Bearer access token (HS256) sebelum mengakses rute terproteksi
const verifyToken = (req, res, next) => {
  const authHeader = req.headers["authorization"];
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      success: false,
      message: "Token autentikasi tidak ditemukan",
      data: null
    });
  }

  const token = authHeader.split(" ")[1];
  try {
    const decoded = jwt.verify(token, getAccessSecret(), { algorithms: ["HS256"] });
    // Tolak refresh token jika dipakai pada header Bearer
    if (decoded.token_type && decoded.token_type !== "access") {
      return res.status(401).json({
        success: false,
        message: "Jenis token tidak valid untuk akses endpoint ini",
        data: null
      });
    }
    req.user = decoded; // { id_user, email, role, token_type }
    next();
  } catch (err) {
    return res.status(401).json({
      success: false,
      message: "Access token tidak valid atau sudah kedaluwarsa",
      data: null
    });
  }
};

// Membatasi akses endpoint hanya untuk pengguna dengan role ADMIN
const requireAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== "ADMIN") {
    return res.status(403).json({
      success: false,
      message: "Akses ditolak: hanya ADMIN yang diizinkan melakukan operasi ini",
      data: null
    });
  }
  next();
};

module.exports = { verifyToken, requireAdmin };
