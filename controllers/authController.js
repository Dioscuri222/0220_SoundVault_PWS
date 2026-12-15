const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { User } = require("../models");

const getAccessSecret = () => process.env.JWT_ACCESS_SECRET || process.env.JWT_SECRET;
const getRefreshSecret = () => process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET;

const generateTokens = (user) => {
  const payload = {
    id_user: user.id_user,
    email: user.email,
    role: user.role
  };

  const accessToken = jwt.sign(payload, getAccessSecret(), {
    expiresIn: process.env.JWT_ACCESS_EXPIRES || "15m"
  });

  const refreshToken = jwt.sign(payload, getRefreshSecret(), {
    expiresIn: process.env.JWT_REFRESH_EXPIRES || "7d"
  });

  return { accessToken, refreshToken };
};

// POST /api/auth/register
exports.register = async (req, res) => {
  try {
    const { nama_lengkap, email, password, no_telepon } = req.body;

    if (!nama_lengkap || !email || !password || !no_telepon) {
      return res.status(400).json({
        success: false,
        message: "Semua kolom wajib diisi (nama_lengkap, email, password, no_telepon)",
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
    return res.status(500).json({ success: false, message: err.message, data: null });
  }
};

// POST /api/auth/login
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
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
    return res.status(500).json({ success: false, message: err.message, data: null });
  }
};

// POST /api/auth/refresh
exports.refresh = async (req, res) => {
  try {
    const { refresh_token } = req.body;
    if (!refresh_token) {
      return res.status(401).json({
        success: false,
        message: "Refresh token wajib disertakan",
        data: null
      });
    }

    let decoded;
    try {
      decoded = jwt.verify(refresh_token, getRefreshSecret());
    } catch (e) {
      return res.status(401).json({
        success: false,
        message: "Refresh token kedaluwarsa atau tidak valid",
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
      { id_user: user.id_user, email: user.email, role: user.role },
      getAccessSecret(),
      { expiresIn: process.env.JWT_ACCESS_EXPIRES || "15m" }
    );

    return res.status(200).json({
      success: true,
      message: "Access token berhasil diperbarui",
      data: {
        access_token: newAccessToken
      }
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message, data: null });
  }
};

// POST /api/auth/logout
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
    return res.status(500).json({ success: false, message: err.message, data: null });
  }
};
