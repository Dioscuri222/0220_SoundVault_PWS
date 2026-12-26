const { Op, fn, col, where } = require("sequelize");
const { AudioBrand, User } = require("../models");

const parsePositiveId = (raw) => {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
};

// Mengambil seluruh daftar merek audio beserta pencarian opsional (nama merek / negara asal)
exports.getAllBrands = async (req, res) => {
  try {
    const search = (req.query.search || "").trim();
    const filter = search
      ? {
          [Op.or]: [
            { brand_name: { [Op.iLike]: `%${search}%` } },
            { country_origin: { [Op.iLike]: `%${search}%` } }
          ]
        }
      : {};

    const brands = await AudioBrand.findAll({
      where: filter,
      include: [{ model: User, as: "creator", attributes: ["nama_lengkap"] }],
      order: [["brand_name", "ASC"]]
    });

    // Format data agar menyertakan admin_name sejajar dengan field utama
    const data = brands.map((b) => ({
      id_brand: b.id_brand,
      brand_name: b.brand_name,
      country_origin: b.country_origin,
      description: b.description,
      created_by: b.created_by,
      admin_name: b.creator ? b.creator.nama_lengkap : null
    }));

    return res.status(200).json({
      success: true,
      message: "Daftar merek audio berhasil dimuat",
      data
    });
  } catch (err) {
    console.error("Error getAllBrands:", err.message);
    return res.status(500).json({ success: false, message: "Terjadi kesalahan server saat memuat merek", data: null });
  }
};

// Mengambil detail satu merek audio berdasarkan id_brand
exports.getBrandById = async (req, res) => {
  const id = parsePositiveId(req.params.id);
  if (!id) {
    return res.status(400).json({ success: false, message: "ID merek tidak valid", data: null });
  }

  try {
    const brand = await AudioBrand.findByPk(id);
    if (!brand) {
      return res.status(404).json({
        success: false,
        message: "Merek audio tidak ditemukan",
        data: null
      });
    }

    return res.status(200).json({
      success: true,
      message: "Detail merek audio ditemukan",
      data: brand
    });
  } catch (err) {
    console.error("Error getBrandById:", err.message);
    return res.status(500).json({ success: false, message: "Terjadi kesalahan server saat memuat detail merek", data: null });
  }
};

// Menambahkan merek audio baru (khusus ADMIN)
exports.createBrand = async (req, res) => {
  try {
    const { brand_name, country_origin, description } = req.body || {};
    if (typeof brand_name !== "string" || !brand_name.trim() || typeof country_origin !== "string" || !country_origin.trim()) {
      return res.status(400).json({
        success: false,
        message: "Nama merek (brand_name) dan negara asal (country_origin) wajib diisi",
        data: null
      });
    }

    // Cek duplikasi nama merek tanpa membedakan huruf besar/kecil
    const duplicate = await AudioBrand.findOne({
      where: where(fn("LOWER", col("brand_name")), brand_name.trim().toLowerCase())
    });
    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: "Nama merek audio sudah terdaftar",
        data: null
      });
    }

    const brand = await AudioBrand.create({
      brand_name: brand_name.trim(),
      country_origin: country_origin.trim(),
      description: typeof description === "string" && description.trim() ? description.trim() : null,
      created_by: req.user.id_user
    });

    return res.status(201).json({
      success: true,
      message: "Merek audio berhasil ditambahkan",
      data: brand
    });
  } catch (err) {
    if (err.name === "SequelizeUniqueConstraintError") {
      return res.status(409).json({
        success: false,
        message: "Nama merek audio sudah terdaftar",
        data: null
      });
    }
    console.error("Error createBrand:", err.message);
    return res.status(500).json({ success: false, message: "Terjadi kesalahan server saat menambahkan merek", data: null });
  }
};

// Memperbarui data merek audio berdasarkan id_brand (khusus ADMIN)
exports.updateBrand = async (req, res) => {
  const id = parsePositiveId(req.params.id);
  if (!id) {
    return res.status(400).json({ success: false, message: "ID merek tidak valid", data: null });
  }

  try {
    const { brand_name, country_origin, description } = req.body || {};
    if (typeof brand_name !== "string" || !brand_name.trim() || typeof country_origin !== "string" || !country_origin.trim()) {
      return res.status(400).json({
        success: false,
        message: "Nama merek dan negara asal wajib diisi",
        data: null
      });
    }

    const brand = await AudioBrand.findByPk(id);
    if (!brand) {
      return res.status(404).json({
        success: false,
        message: "Merek audio tidak ditemukan",
        data: null
      });
    }

    // Pastikan nama merek baru tidak bentrok dengan merek lain
    const duplicate = await AudioBrand.findOne({
      where: {
        [Op.and]: [
          where(fn("LOWER", col("brand_name")), brand_name.trim().toLowerCase()),
          { id_brand: { [Op.ne]: id } }
        ]
      }
    });
    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: "Nama merek audio sudah digunakan merek lain",
        data: null
      });
    }

    await brand.update({
      brand_name: brand_name.trim(),
      country_origin: country_origin.trim(),
      description: typeof description === "string" && description.trim() ? description.trim() : null
    });

    return res.status(200).json({
      success: true,
      message: "Merek audio berhasil diperbarui",
      data: brand
    });
  } catch (err) {
    if (err.name === "SequelizeUniqueConstraintError") {
      return res.status(409).json({
        success: false,
        message: "Nama merek audio sudah digunakan merek lain",
        data: null
      });
    }
    console.error("Error updateBrand:", err.message);
    return res.status(500).json({ success: false, message: "Terjadi kesalahan server saat memperbarui merek", data: null });
  }
};

// Menghapus merek audio berdasarkan id_brand (khusus ADMIN)
exports.deleteBrand = async (req, res) => {
  const id = parsePositiveId(req.params.id);
  if (!id) {
    return res.status(400).json({ success: false, message: "ID merek tidak valid", data: null });
  }

  try {
    const deletedCount = await AudioBrand.destroy({
      where: { id_brand: id }
    });

    if (deletedCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Merek audio tidak ditemukan",
        data: null
      });
    }

    return res.status(200).json({
      success: true,
      message: "Merek audio berhasil dihapus",
      data: null
    });
  } catch (err) {
    // Menangani foreign key constraint jika merek masih dipakai oleh listing item
    if (err.name === "SequelizeForeignKeyConstraintError") {
      return res.status(409).json({
        success: false,
        message: "Merek tidak dapat dihapus karena masih digunakan oleh produk listing aktif",
        data: null
      });
    }
    console.error("Error deleteBrand:", err.message);
    return res.status(500).json({ success: false, message: "Terjadi kesalahan server saat menghapus merek", data: null });
  }
};
