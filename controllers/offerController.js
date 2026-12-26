const { Op } = require("sequelize");
const { sequelize, TransactionOffer, ListingItem, AudioBrand, User } = require("../models");

const ALLOWED_STATUSES = ["PENDING", "ACCEPTED", "REJECTED", "CANCELLED", "COMPLETED"];

// Meratakan field relasi penawaran agar struktur respons konsisten dengan klien Android
const formatOffer = (offer) => {
  const item = offer.item || {};
  const brand = item.brand || {};
  const seller = item.seller || {};
  const buyer = offer.buyer || {};

  return {
    id_offer: offer.id_offer,
    item_id: offer.item_id,
    buyer_id: offer.buyer_id,
    offered_price: offer.offered_price,
    offer_type: offer.offer_type,
    status: offer.status,
    created_at: offer.created_at,
    updated_at: offer.updated_at,
    seller_id: item.seller_id || null,
    item_name: item.item_name || null,
    category: item.category || null,
    item_condition: item.item_condition || null,
    listing_price: item.price || null,
    listing_status: item.status || null,
    brand_name: brand.brand_name || null,
    buyer_name: buyer.nama_lengkap || null,
    buyer_phone: buyer.no_telepon || null,
    seller_name: seller.nama_lengkap || null,
    seller_phone: seller.no_telepon || null
  };
};

// 1. POST /api/offers — Mengajukan penawaran harga (NEGO) atau beli langsung (DIRECT_BUY)
const createOffer = async (req, res) => {
  const buyerId = req.user.id_user;
  const { item_id, offer_type, offered_price } = req.body || {};
  const parsedItemId = Number(item_id);

  if (!Number.isInteger(parsedItemId) || parsedItemId <= 0 || !offer_type) {
    return res.status(400).json({
      success: false,
      message: "item_id (angka valid) dan offer_type wajib diisi",
      data: null
    });
  }

  const normalizedType = String(offer_type).toUpperCase();
  if (!["NEGO", "DIRECT_BUY"].includes(normalizedType)) {
    return res.status(400).json({
      success: false,
      message: "offer_type harus bernilai NEGO atau DIRECT_BUY",
      data: null
    });
  }

  try {
    const listing = await ListingItem.findByPk(parsedItemId);
    if (!listing) {
      return res.status(404).json({
        success: false,
        message: "Produk listing tidak ditemukan",
        data: null
      });
    }

    // Penjual dilarang menawar produk miliknya sendiri
    if (listing.seller_id === buyerId) {
      return res.status(400).json({
        success: false,
        message: "Anda tidak dapat mengajukan penawaran pada produk milik sendiri",
        data: null
      });
    }

    if (listing.status !== "AVAILABLE") {
      return res.status(409).json({
        success: false,
        message: `Produk sudah berstatus ${listing.status} dan tidak dapat ditawar`,
        data: null
      });
    }

    // DIRECT_BUY memakai harga listing, sedangkan NEGO memakai harga input > 0
    let finalPrice;
    if (normalizedType === "DIRECT_BUY") {
      finalPrice = Number(listing.price);
    } else {
      finalPrice = Number(offered_price);
      if (!Number.isFinite(finalPrice) || finalPrice <= 0) {
        return res.status(400).json({
          success: false,
          message: "Nominal harga tawaran (offered_price) harus lebih dari 0",
          data: null
        });
      }
    }

    // Cegah duplikasi tawaran PENDING oleh pembeli yang sama pada produk yang sama
    const existingPending = await TransactionOffer.findOne({
      where: { item_id: parsedItemId, buyer_id: buyerId, status: "PENDING" }
    });
    if (existingPending) {
      return res.status(409).json({
        success: false,
        message: "Anda sudah memiliki penawaran berstatus PENDING pada produk ini",
        data: null
      });
    }

    const created = await TransactionOffer.create({
      item_id: parsedItemId,
      buyer_id: buyerId,
      offered_price: finalPrice,
      offer_type: normalizedType,
      status: "PENDING"
    });

    return res.status(201).json({
      success: true,
      message:
        normalizedType === "DIRECT_BUY"
          ? "Permintaan beli langsung berhasil dikirim"
          : "Penawaran harga berhasil dikirim",
      data: created
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan server saat mengajukan penawaran",
      data: null
    });
  }
};

// 2. GET /api/offers — Mengambil daftar penawaran keluar (outgoing) atau masuk (incoming)
const getOffers = async (req, res) => {
  const userId = req.user.id_user;
  const { type = "outgoing", status, search } = req.query;

  const normalizedType = String(type).toLowerCase();
  if (!["outgoing", "incoming"].includes(normalizedType)) {
    return res.status(400).json({
      success: false,
      message: "Parameter type harus bernilai outgoing atau incoming",
      data: null
    });
  }

  try {
    const offerWhere = {};
    const itemWhere = {};

    if (normalizedType === "incoming") {
      itemWhere.seller_id = userId;
    } else {
      offerWhere.buyer_id = userId;
    }

    if (status && String(status).trim()) {
      const normalizedStatus = String(status).trim().toUpperCase();
      if (!ALLOWED_STATUSES.includes(normalizedStatus)) {
        return res.status(400).json({
          success: false,
          message: "Filter status penawaran tidak valid",
          data: null
        });
      }
      offerWhere.status = normalizedStatus;
    }

    const offers = await TransactionOffer.findAll({
      where: offerWhere,
      include: [
        {
          model: ListingItem,
          as: "item",
          where: Object.keys(itemWhere).length ? itemWhere : undefined,
          required: true,
          include: [
            { model: AudioBrand, as: "brand", attributes: ["brand_name"] },
            { model: User, as: "seller", attributes: ["nama_lengkap", "no_telepon"] }
          ]
        },
        { model: User, as: "buyer", attributes: ["nama_lengkap", "no_telepon"] }
      ],
      order: [["created_at", "DESC"]]
    });

    // Terapkan filter pencarian teks (nama produk atau merek) secara sederhana
    const keyword = search ? String(search).trim().toLowerCase() : "";
    const formatted = offers.map(formatOffer).filter((row) => {
      if (!keyword) return true;
      const itemMatch = (row.item_name || "").toLowerCase().includes(keyword);
      const brandMatch = (row.brand_name || "").toLowerCase().includes(keyword);
      return itemMatch || brandMatch;
    });

    return res.status(200).json({
      success: true,
      message: "Daftar penawaran berhasil dimuat",
      data: formatted
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan server saat memuat daftar penawaran",
      data: null
    });
  }
};

// 3. PATCH /api/offers/:id/respond — Menyetujui (ACCEPTED) atau menolak (REJECTED) penawaran secara atomik
const respondOffer = async (req, res) => {
  const sellerId = req.user.id_user;
  const offerId = Number(req.params.id);
  const normalizedAction = String((req.body && req.body.action) || "").toUpperCase();

  if (!Number.isInteger(offerId) || offerId <= 0) {
    return res.status(400).json({ success: false, message: "ID penawaran tidak valid", data: null });
  }

  if (!["ACCEPTED", "REJECTED"].includes(normalizedAction)) {
    return res.status(400).json({
      success: false,
      message: "action harus bernilai ACCEPTED atau REJECTED",
      data: null
    });
  }

  const transaction = await sequelize.transaction();
  try {
    // Kunci baris penawaran selama transaksi agar terhindar dari race condition
    const offer = await TransactionOffer.findByPk(offerId, {
      transaction,
      lock: transaction.LOCK.UPDATE
    });

    if (!offer) {
      await transaction.rollback();
      return res.status(404).json({ success: false, message: "Data penawaran tidak ditemukan", data: null });
    }

    const listing = await ListingItem.findByPk(offer.item_id, {
      transaction,
      lock: transaction.LOCK.UPDATE
    });

    if (!listing || listing.seller_id !== sellerId) {
      await transaction.rollback();
      return res.status(403).json({
        success: false,
        message: "Anda tidak memiliki hak untuk merespon penawaran pada produk ini",
        data: null
      });
    }

    if (offer.status !== "PENDING") {
      await transaction.rollback();
      return res.status(409).json({
        success: false,
        message: `Penawaran sudah berstatus ${offer.status} dan tidak dapat diubah`,
        data: null
      });
    }

    if (normalizedAction === "REJECTED") {
      await offer.update({ status: "REJECTED" }, { transaction });
      await transaction.commit();
      return res.status(200).json({
        success: true,
        message: "Penawaran berhasil ditolak",
        data: offer
      });
    }

    if (listing.status !== "AVAILABLE") {
      await transaction.rollback();
      return res.status(409).json({
        success: false,
        message: `Produk sudah berstatus ${listing.status}`,
        data: null
      });
    }

    // Eksekusi atomik: setujui tawaran, ubah status listing jadi SOLD, dan tolak tawaran PENDING lain
    await offer.update({ status: "ACCEPTED" }, { transaction });
    await listing.update({ status: "SOLD" }, { transaction });
    await TransactionOffer.update(
      { status: "REJECTED" },
      {
        where: {
          item_id: offer.item_id,
          id_offer: { [Op.ne]: offer.id_offer },
          status: "PENDING"
        },
        transaction
      }
    );

    await transaction.commit();
    return res.status(200).json({
      success: true,
      message: "Penawaran disetujui. Status produk diperbarui menjadi SOLD",
      data: offer
    });
  } catch (err) {
    await transaction.rollback();
    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan server saat memproses respon penawaran",
      data: null
    });
  }
};

// 4. PATCH /api/offers/:id/cancel — Membatalkan penawaran PENDING oleh pembeli
const cancelOffer = async (req, res) => {
  const offerId = Number(req.params.id);
  if (!Number.isInteger(offerId) || offerId <= 0) {
    return res.status(400).json({ success: false, message: "ID penawaran tidak valid", data: null });
  }

  try {
    const offer = await TransactionOffer.findByPk(offerId);
    if (!offer) {
      return res.status(404).json({ success: false, message: "Data penawaran tidak ditemukan", data: null });
    }

    if (offer.buyer_id !== req.user.id_user) {
      return res.status(403).json({
        success: false,
        message: "Anda tidak berhak membatalkan penawaran milik pengguna lain",
        data: null
      });
    }

    if (offer.status !== "PENDING") {
      return res.status(409).json({
        success: false,
        message: `Penawaran sudah berstatus ${offer.status} dan tidak dapat dibatalkan`,
        data: null
      });
    }

    await offer.update({ status: "CANCELLED" });
    return res.status(200).json({
      success: true,
      message: "Penawaran berhasil dibatalkan",
      data: offer
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan server saat membatalkan penawaran",
      data: null
    });
  }
};

// 5. PATCH /api/offers/:id/complete — Menandai transaksi ACCEPTED sebagai COMPLETED
const completeOffer = async (req, res) => {
  const offerId = Number(req.params.id);
  if (!Number.isInteger(offerId) || offerId <= 0) {
    return res.status(400).json({ success: false, message: "ID transaksi tidak valid", data: null });
  }

  try {
    const offer = await TransactionOffer.findByPk(offerId, {
      include: [{ model: ListingItem, as: "item", attributes: ["seller_id"] }]
    });

    if (!offer) {
      return res.status(404).json({ success: false, message: "Data transaksi tidak ditemukan", data: null });
    }

    const sellerId = offer.item ? offer.item.seller_id : null;
    if (offer.buyer_id !== req.user.id_user && sellerId !== req.user.id_user) {
      return res.status(403).json({
        success: false,
        message: "Anda tidak terlibat dalam transaksi ini",
        data: null
      });
    }

    if (offer.status === "COMPLETED") {
      return res.status(200).json({
        success: true,
        message: "Transaksi sudah berstatus COMPLETED",
        data: offer
      });
    }

    if (offer.status !== "ACCEPTED") {
      return res.status(409).json({
        success: false,
        message: "Hanya transaksi berstatus ACCEPTED yang dapat diselesaikan",
        data: null
      });
    }

    await offer.update({ status: "COMPLETED" });
    return res.status(200).json({
      success: true,
      message: "Status transaksi berhasil diperbarui menjadi COMPLETED",
      data: offer
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan server saat menyelesaikan transaksi",
      data: null
    });
  }
};

module.exports = {
  createOffer,
  getOffers,
  respondOffer,
  cancelOffer,
  completeOffer
};
