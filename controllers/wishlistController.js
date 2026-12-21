const { Wishlist, ListingItem, AudioBrand, User } = require("../models");

// Relasi standar yang disertakan saat memuat data wishlist
const WISHLIST_INCLUDE = [
  {
    model: ListingItem,
    as: "item",
    required: true,
    include: [
      { model: AudioBrand, as: "brand", attributes: ["brand_name"] },
      { model: User, as: "seller", attributes: ["nama_lengkap"] }
    ]
  }
];

// Meratakan field relasi wishlist agar struktur respons konsisten dengan klien Android
const formatWishlist = (w) => {
  const item = w.item || {};
  const brand = item.brand || {};
  const seller = item.seller || {};

  return {
    id_wishlist: w.id_wishlist,
    user_id: w.user_id,
    item_id: w.item_id,
    notes: w.notes,
    created_at: w.created_at,
    item_name: item.item_name || null,
    category: item.category || null,
    item_condition: item.item_condition || null,
    price: item.price || null,
    item_status: item.status || null,
    brand_name: brand.brand_name || null,
    seller_name: seller.nama_lengkap || null
  };
};

// GET /api/wishlists — Mengambil daftar wishlist milik pengguna yang login (dengan pencarian opsional)
const getWishlists = async (req, res) => {
  const search = req.query.search ? String(req.query.search).trim().toLowerCase() : "";

  try {
    const wishlists = await Wishlist.findAll({
      where: { user_id: req.user.id_user },
      include: WISHLIST_INCLUDE,
      order: [["created_at", "DESC"]]
    });

    // Filter kata kunci pada nama produk, merek, atau catatan wishlist
    const data = wishlists.map(formatWishlist).filter((row) => {
      if (!search) return true;
      return (
        (row.item_name || "").toLowerCase().includes(search) ||
        (row.brand_name || "").toLowerCase().includes(search) ||
        (row.notes || "").toLowerCase().includes(search)
      );
    });

    return res.status(200).json({
      success: true,
      message: "Daftar wishlist berhasil diambil",
      data
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: "Gagal mengambil daftar wishlist",
      data: null
    });
  }
};

// POST /api/wishlists — Menambahkan produk listing ke wishlist pengguna
const addWishlist = async (req, res) => {
  const itemId = Number(req.body.item_id);
  const notes = req.body.notes != null ? String(req.body.notes).trim() : null;

  if (!Number.isInteger(itemId) || itemId <= 0) {
    return res.status(400).json({
      success: false,
      message: "item_id wajib berupa angka valid",
      data: null
    });
  }
  if (notes && notes.length > 200) {
    return res.status(400).json({
      success: false,
      message: "Catatan maksimal 200 karakter",
      data: null
    });
  }

  try {
    const listing = await ListingItem.findByPk(itemId);
    if (!listing) {
      return res.status(404).json({
        success: false,
        message: "Produk listing tidak ditemukan",
        data: null
      });
    }

    const created = await Wishlist.create({
      user_id: req.user.id_user,
      item_id: itemId,
      notes: notes || null
    });

    const detail = await Wishlist.findByPk(created.id_wishlist, { include: WISHLIST_INCLUDE });

    return res.status(201).json({
      success: true,
      message: "Produk berhasil ditambahkan ke wishlist",
      data: formatWishlist(detail)
    });
  } catch (err) {
    if (err.name === "SequelizeUniqueConstraintError") {
      return res.status(409).json({
        success: false,
        message: "Produk sudah ada di wishlist Anda",
        data: null
      });
    }
    return res.status(500).json({
      success: false,
      message: "Gagal menambahkan ke wishlist",
      data: null
    });
  }
};

// PATCH /api/wishlists/:id — Memperbarui catatan pada item wishlist milik pengguna
const updateWishlistNotes = async (req, res) => {
  const wishlistId = Number(req.params.id);
  const notes = req.body.notes != null ? String(req.body.notes).trim() : "";

  if (!Number.isInteger(wishlistId) || wishlistId <= 0) {
    return res.status(400).json({
      success: false,
      message: "ID wishlist tidak valid",
      data: null
    });
  }
  if (notes.length > 200) {
    return res.status(400).json({
      success: false,
      message: "Catatan maksimal 200 karakter",
      data: null
    });
  }

  try {
    const wishlist = await Wishlist.findOne({
      where: { id_wishlist: wishlistId, user_id: req.user.id_user }
    });
    if (!wishlist) {
      return res.status(404).json({
        success: false,
        message: "Wishlist tidak ditemukan",
        data: null
      });
    }

    await wishlist.update({ notes: notes || null });
    const detail = await Wishlist.findByPk(wishlistId, { include: WISHLIST_INCLUDE });

    return res.status(200).json({
      success: true,
      message: "Catatan wishlist berhasil diperbarui",
      data: formatWishlist(detail)
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: "Gagal memperbarui catatan wishlist",
      data: null
    });
  }
};

// DELETE /api/wishlists/:id — Menghapus item wishlist milik pengguna
const deleteWishlist = async (req, res) => {
  const wishlistId = Number(req.params.id);

  if (!Number.isInteger(wishlistId) || wishlistId <= 0) {
    return res.status(400).json({
      success: false,
      message: "ID wishlist tidak valid",
      data: null
    });
  }

  try {
    const deletedCount = await Wishlist.destroy({
      where: { id_wishlist: wishlistId, user_id: req.user.id_user }
    });
    if (deletedCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Wishlist tidak ditemukan",
        data: null
      });
    }

    return res.status(200).json({
      success: true,
      message: "Produk berhasil dihapus dari wishlist",
      data: null
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: "Gagal menghapus wishlist",
      data: null
    });
  }
};

module.exports = {
  getWishlists,
  addWishlist,
  updateWishlistNotes,
  deleteWishlist
};
