const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { User } = require("../models");

const getAccessSecret = () => process.env.JWT_ACCESS_SECRET || process.env.JWT_SECRET;
const getRefreshSecret = () => process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET;
const isNonEmptyString = (val) => typeof val === "string" && val.trim().length > 0;

// Membuat pasangan access token dan refresh token dengan penanda token_type
const generateTokens = (user) => {
  const basePayload = {
    id_user: user.id_user,
    email: user.email,
    role: user.role
  };

  const accessToken = jwt.sign(
    { ...basePayload, token_type: "access" },
    getAccessSecret(),
    { algorithm: "HS256", expiresIn: process.env.JWT_ACCESS_EXPIRES || "15m" }
  );

  const refreshToken = jwt.sign(
    { ...basePayload, token_type: "refresh" },
    getRefreshSecret(),
    { algorithm: "HS256", expiresIn: process.env.JWT_REFRESH_EXPIRES || "7d" }
  );

  return { accessToken, refreshToken };
};

// POST /api/auth/register — Registrasi akun pengguna baru dengan role USER
exports.register = async (req, res) => {
  try {
    const { nama_lengkap, email, password, no_telepon } = req.body || {};

    if (!isNonEmptyString(nama_lengkap) || !isNonEmptyString(email) || typeof password !== "string" || !isNonEmptyString(no_telepon)) {
      return res.status(400).json({
        success: false,
        message: "Semua kolom wajib diisi berupa teks (nama_lengkap, email, password, no_telepon)",
        data: null
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Kata sandi minimal 8 karakter",
        data: null
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await User.findOne({
      where: { email: normalizedEmail },
      attributes: ["id_user"]
    });

    if (existing) {
      return res.status(409).json({
        success: false,
        message: "Email sudah terdaftar",
        data: null
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const created = await User.create({
      nama_lengkap: nama_lengkap.trim(),
      email: normalizedEmail,
      password_hash: passwordHash,
      no_telepon: no_telepon.trim(),
      role: "USER"
    });

    return res.status(201).json({
      success: true,
      message: "Registrasi akun berhasil",
      data: {
        id_user: created.id_user,
        nama_lengkap: created.nama_lengkap,
        email: created.email,
        no_telepon: created.no_telepon,
        role: created.role
      }
    });
  } catch (err) {
    if (err.name === "SequelizeUniqueConstraintError") {
      return res.status(409).json({ success: false, message: "Email sudah terdaftar", data: null });
    }
    console.error("Error register:", err.message);
    return res.status(500).json({ success: false, message: "Terjadi kesalahan server saat registrasi", data: null });
  }
};

// POST /api/auth/login — Verifikasi kredensial dan terbitkan access & refresh token
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!isNonEmptyString(email) || typeof password !== "string" || !password) {
      return res.status(400).json({
        success: false,
        message: "Email dan kata sandi wajib diisi",
        data: null
      });
    }

    const user = await User.findOne({
      where: { email: email.trim().toLowerCase() }
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Email atau kata sandi salah",
        data: null
      });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Email atau kata sandi salah",
        data: null
      });
    }

    const { accessToken, refreshToken } = generateTokens(user);
    await user.update({ refresh_token: refreshToken });

    return res.status(200).json({
      success: true,
      message: "Login berhasil",
      data: {
        access_token: accessToken,
        refresh_token: refreshToken,
        user: {
          id_user: user.id_user,
          nama_lengkap: user.nama_lengkap,
          email: user.email,
          no_telepon: user.no_telepon,
          role: user.role
        }
      }
    });
  } catch (err) {
    console.error("Error login:", err.message);
    return res.status(500).json({ success: false, message: "Terjadi kesalahan server saat login", data: null });
  }
};

// POST /api/auth/refresh — Memperbarui access token menggunakan refresh token yang valid
exports.refresh = async (req, res) => {
  try {
    const { refresh_token } = req.body || {};
    if (!isNonEmptyString(refresh_token)) {
      return res.status(401).json({
        success: false,
        message: "Refresh token wajib disertakan",
        data: null
      });
    }

    let decoded;
    try {
      decoded = jwt.verify(refresh_token, getRefreshSecret(), { algorithms: ["HS256"] });
    } catch (e) {
      return res.status(401).json({
        success: false,
        message: "Refresh token kedaluwarsa atau tidak valid",
        data: null
      });
    }

    if (decoded.token_type && decoded.token_type !== "refresh") {
      return res.status(401).json({
        success: false,
        message: "Token bukan merupakan refresh token yang valid",
        data: null
      });
    }

    const user = await User.findByPk(decoded.id_user, {
      attributes: ["id_user", "email", "role", "refresh_token"]
    });

    if (!user || user.refresh_token !== refresh_token) {
      return res.status(401).json({
        success: false,
        message: "Sesi refresh token sudah dicabut",
        data: null
      });
    }

    const newAccessToken = jwt.sign(
      { id_user: user.id_user, email: user.email, role: user.role, token_type: "access" },
      getAccessSecret(),
      { algorithm: "HS256", expiresIn: process.env.JWT_ACCESS_EXPIRES || "15m" }
    );

    return res.status(200).json({
      success: true,
      message: "Access token berhasil diperbarui",
      data: {
        access_token: newAccessToken
      }
    });
  } catch (err) {
    console.error("Error refresh:", err.message);
    return res.status(500).json({ success: false, message: "Terjadi kesalahan server saat memperbarui token", data: null });
  }
};

// POST /api/auth/logout — Mencabut sesi refresh token pengguna
exports.logout = async (req, res) => {
  try {
    await User.update(
      { refresh_token: null },
      { where: { id_user: req.user.id_user } }
    );

    return res.status(200).json({
      success: true,
      message: "Logout berhasil, sesi telah dicabut",
      data: null
    });
  } catch (err) {
    console.error("Error logout:", err.message);
    return res.status(500).json({ success: false, message: "Terjadi kesalahan server saat logout", data: null });
  }
};
