const { Op } = require("sequelize");
const { ListingItem, AudioBrand, User, TransactionOffer } = require("../models");

const VALID_CATEGORIES = ["IEM", "DAC_AMP", "CABLE", "ACCESSORY"];
const VALID_CONDITIONS = ["NEW", "USED"];
const VALID_STATUSES = ["AVAILABLE", "RESERVED", "SOLD"];

// Relasi standar yang disertakan saat mengambil data listing
const LISTING_INCLUDE = [
  { model: AudioBrand, as: "brand", attributes: ["brand_name"] },
  { model: User, as: "seller", attributes: ["nama_lengkap", "no_telepon"] }
];

// Meratakan field relasi brand & seller agar format respons konsisten dengan klien Android
const formatListing = (item) => ({
  id_item: item.id_item,
  seller_id: item.seller_id,
  brand_id: item.brand_id,
  brand_name: item.brand ? item.brand.brand_name : null,
  seller_name: item.seller ? item.seller.nama_lengkap : null,
  seller_phone: item.seller ? item.seller.no_telepon : null,
  item_name: item.item_name,
  category: item.category,
  driver_type: item.driver_type,
  connector_type: item.connector_type,
  sound_signature: item.sound_signature,
  item_condition: item.item_condition,
  price: item.price,
  description: item.description,
  status: item.status,
  created_at: item.created_at
});

// Validasi payload create/update listing agar tidak duplikasi logika
const validateListingPayload = (body) => {
  const {
    brand_id,
    item_name,
    category,
    driver_type,
    connector_type,
    sound_signature,
    item_condition,
    price,
    description
  } = body;

  if (
    !brand_id ||
    !item_name || !item_name.trim() ||
    !category ||
    !driver_type || !driver_type.trim() ||
    !connector_type || !connector_type.trim() ||
    !sound_signature || !sound_signature.trim() ||
    !item_condition ||
    price === undefined || price === null
  ) {
    return { error: "Semua kolom spesifikasi wajib diisi" };
  }

  const normalizedCategory = category.trim().toUpperCase();
  const normalizedCondition = item_condition.trim().toUpperCase();
  const numericPrice = Number(price);
  const parsedBrandId = parseInt(brand_id, 10);

  if (!VALID_CATEGORIES.includes(normalizedCategory)) {
    return { error: `Kategori tidak valid. Pilihan: ${VALID_CATEGORIES.join(", ")}` };
  }
  if (!VALID_CONDITIONS.includes(normalizedCondition)) {
    return { error: `Kondisi barang tidak valid. Pilihan: ${VALID_CONDITIONS.join(", ")}` };
  }
  if (isNaN(numericPrice) || numericPrice <= 0) {
    return { error: "Harga produk harus lebih dari 0" };
  }
  if (isNaN(parsedBrandId)) {
    return { error: "ID merek (brand_id) tidak valid" };
  }

  return {
    data: {
      brand_id: parsedBrandId,
      item_name: item_name.trim(),
      category: normalizedCategory,
      driver_type: driver_type.trim(),
      connector_type: connector_type.trim(),
      sound_signature: sound_signature.trim(),
      item_condition: normalizedCondition,
      price: numericPrice,
      description: description && description.trim() ? description.trim() : null
    }
  };
};

// Mengambil daftar listing audio dengan dukungan multi-filter spesifikasi
const getAllListings = async (req, res) => {
  try {
    const {
      search,
      category,
      brand_id,
      driver_type,
      connector_type,
      sound_signature,
      item_condition,
      status
    } = req.query;

    const where = {};

    if (search && search.trim()) {
      where[Op.or] = [
        { item_name: { [Op.iLike]: `%${search.trim()}%` } },
        { description: { [Op.iLike]: `%${search.trim()}%` } }
      ];
    }
    if (category && category.trim()) {
      where.category = category.trim().toUpperCase();
    }
    if (brand_id && !isNaN(parseInt(brand_id, 10))) {
      where.brand_id = parseInt(brand_id, 10);
    }
    if (driver_type && driver_type.trim()) {
      where.driver_type = { [Op.iLike]: `%${driver_type.trim()}%` };
    }
    if (connector_type && connector_type.trim()) {
      where.connector_type = { [Op.iLike]: `%${connector_type.trim()}%` };
    }
    if (sound_signature && sound_signature.trim()) {
      where.sound_signature = { [Op.iLike]: `%${sound_signature.trim()}%` };
    }
    if (item_condition && item_condition.trim()) {
      where.item_condition = item_condition.trim().toUpperCase();
    }
    if (status && status.trim()) {
      const normalizedStatus = status.trim().toUpperCase();
      if (VALID_STATUSES.includes(normalizedStatus)) {
        where.status = normalizedStatus;
      }
    }

    const items = await ListingItem.findAll({
      where,
      include: LISTING_INCLUDE,
      order: [["created_at", "DESC"]]
    });

    return res.status(200).json({
      success: true,
      message: "Daftar listing audio berhasil dimuat",
      data: items.map(formatListing)
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan pada server saat memuat daftar listing",
      data: null
    });
  }
};

// Mengambil detail lengkap satu produk audio berdasarkan id_item
const getListingById = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      return res.status(400).json({ success: false, message: "ID produk tidak valid", data: null });
    }

    const item = await ListingItem.findByPk(id, { include: LISTING_INCLUDE });
    if (!item) {
      return res.status(404).json({ success: false, message: "Produk audio tidak ditemukan", data: null });
    }

    return res.status(200).json({
      success: true,
      message: "Detail produk audio berhasil dimuat",
      data: formatListing(item)
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan pada server saat memuat detail produk",
      data: null
    });
  }
};

// Mempublikasikan listing produk audio baru oleh pengguna yang sedang login
const createListing = async (req, res) => {
  try {
    const validation = validateListingPayload(req.body);
    if (validation.error) {
      return res.status(400).json({ success: false, message: validation.error, data: null });
    }

    // Pastikan brand_id tersedia di tabel master audio_brands
    const brand = await AudioBrand.findByPk(validation.data.brand_id);
    if (!brand) {
      return res.status(400).json({
        success: false,
        message: "Merek audio (brand_id) tidak ditemukan dalam katalog master",
        data: null
      });
    }

    const created = await ListingItem.create({
      ...validation.data,
      seller_id: req.user.id_user,
      status: "AVAILABLE"
    });

    const itemWithRelations = await ListingItem.findByPk(created.id_item, { include: LISTING_INCLUDE });

    return res.status(201).json({
      success: true,
      message: "Produk audio berhasil dipublikasikan",
      data: formatListing(itemWithRelations)
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan pada server saat menambahkan produk",
      data: null
    });
  }
};

// Memperbarui data listing audio (hanya pemilik atau ADMIN, dan belum SOLD)
const updateListing = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      return res.status(400).json({ success: false, message: "ID produk tidak valid", data: null });
    }

    const existing = await ListingItem.findByPk(id);
    if (!existing) {
      return res.status(404).json({ success: false, message: "Produk audio tidak ditemukan", data: null });
    }

    // Kontrol kepemilikan: hanya pemilik listing atau ADMIN yang boleh mengubah
    if (existing.seller_id !== req.user.id_user && req.user.role !== "ADMIN") {
      return res.status(403).json({
        success: false,
        message: "Anda tidak memiliki izin untuk mengubah produk milik pengguna lain",
        data: null
      });
    }

    if (existing.status === "SOLD") {
      return res.status(400).json({
        success: false,
        message: "Produk yang sudah terjual (SOLD) tidak dapat diubah",
        data: null
      });
    }

    const validation = validateListingPayload(req.body);
    if (validation.error) {
      return res.status(400).json({ success: false, message: validation.error, data: null });
    }

    const brand = await AudioBrand.findByPk(validation.data.brand_id);
    if (!brand) {
      return res.status(400).json({
        success: false,
        message: "Merek audio (brand_id) tidak ditemukan",
        data: null
      });
    }

    await existing.update(validation.data);
    const updated = await ListingItem.findByPk(id, { include: LISTING_INCLUDE });

    return res.status(200).json({
      success: true,
      message: "Data produk audio berhasil diperbarui",
      data: formatListing(updated)
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan pada server saat memperbarui produk",
      data: null
    });
  }
};

// Menghapus listing audio (hanya pemilik/ADMIN, belum SOLD, dan tidak terikat transaksi aktif)
const deleteListing = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      return res.status(400).json({ success: false, message: "ID produk tidak valid", data: null });
    }

    const existing = await ListingItem.findByPk(id);
    if (!existing) {
      return res.status(404).json({ success: false, message: "Produk audio tidak ditemukan", data: null });
    }

    if (existing.seller_id !== req.user.id_user && req.user.role !== "ADMIN") {
      return res.status(403).json({
        success: false,
        message: "Anda tidak memiliki izin untuk menghapus produk milik pengguna lain",
        data: null
      });
    }

    if (existing.status === "SOLD") {
      return res.status(409).json({
        success: false,
        message: "Produk yang sudah terjual (SOLD) tidak dapat dihapus",
        data: null
      });
    }

    // Tolak penghapusan jika masih ada transaksi yang sudah disetujui/selesai
    const activeOffers = await TransactionOffer.count({
      where: {
        item_id: id,
        status: { [Op.in]: ["ACCEPTED", "COMPLETED"] }
      }
    });

    if (activeOffers > 0) {
      return res.status(409).json({
        success: false,
        message: "Produk tidak dapat dihapus karena sudah terikat transaksi yang disetujui",
        data: null
      });
    }

    await existing.destroy();

    return res.status(200).json({
      success: true,
      message: "Produk audio berhasil dihapus",
      data: null
    });
  } catch (err) {
    if (err.name === "SequelizeForeignKeyConstraintError") {
      return res.status(409).json({
        success: false,
        message: "Produk tidak dapat dihapus karena masih memiliki relasi transaksi aktif",
        data: null
      });
    }
    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan pada server saat menghapus produk",
      data: null
    });
  }
};

module.exports = {
  getAllListings,
  getListingById,
  createListing,
  updateListing,
  deleteListing
};
