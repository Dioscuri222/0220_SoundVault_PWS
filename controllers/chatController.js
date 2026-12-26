const { Op } = require("sequelize");
const { ListingItem, AudioBrand } = require("../models");

const MAX_MESSAGE_LENGTH = 500;
const formatRupiah = (value) => `Rp${Number(value).toLocaleString("id-ID")}`;

// Membuat balasan FAQ/bantuan sederhana berdasarkan kata kunci pesan
function buildStaticReply(text) {
  if (/^(halo|hai|hi|hello|assalamualaikum|pagi|siang|sore|malam)\b/.test(text)) {
    return "Halo! Saya asisten SoundVault. Anda bisa menanyakan rekomendasi IEM/DAC, daftar merek audio, cara daftar akun, atau alur negosiasi harga.";
  }
  if (/(daftar|register|login|masuk|akun|token|jwt)/.test(text)) {
    return "Untuk menggunakan fitur penuh SoundVault: daftar di POST /api/auth/register, lalu login di POST /api/auth/login untuk mendapatkan access_token (Bearer JWT).";
  }
  if (/(nego|tawar|offer|beli langsung|direct.?buy|transaksi)/.test(text)) {
    return "Cara bertransaksi: kirim tawaran via POST /api/offers (NEGO dengan harga sendiri atau DIRECT_BUY). Penjual merespons lewat PATCH /api/offers/:id/respond, pembeli bisa membatalkan tawaran PENDING lewat PATCH /api/offers/:id/cancel.";
  }
  if (/(wishlist|simpan|favorit)/.test(text)) {
    return "Anda dapat menyimpan produk favorit ke wishlist via POST /api/wishlists, melihat daftarnya di GET /api/wishlists, mengubah catatan di PATCH /api/wishlists/:id, dan menghapus lewat DELETE /api/wishlists/:id.";
  }
  if (/(swagger|dokumentasi|docs|endpoint|api)/.test(text)) {
    return "Dokumentasi interaktif seluruh endpoint SoundVault tersedia di /api-docs (spesifikasi mentah di /openapi.json).";
  }
  return null;
}

// POST /api/chat — Chatbot asisten SoundVault (rule-based + pencarian katalog database)
const chatWithAssistant = async (req, res) => {
  const rawMessage = req.body && req.body.message;
  if (typeof rawMessage !== "string" || !rawMessage.trim()) {
    return res.status(400).json({
      success: false,
      message: "Pesan (message) wajib diisi berupa teks",
      data: null
    });
  }

  const message = rawMessage.trim();
  if (message.length > MAX_MESSAGE_LENGTH) {
    return res.status(400).json({
      success: false,
      message: `Pesan maksimal ${MAX_MESSAGE_LENGTH} karakter`,
      data: null
    });
  }

  const text = message.toLowerCase();

  try {
    // 1. Cek daftar merek audio jika pengguna menanyakan brand/merek
    if (/(brand|merek|merk)/.test(text)) {
      const brands = await AudioBrand.findAll({
        attributes: ["id_brand", "brand_name", "country_origin"],
        order: [["brand_name", "ASC"]],
        limit: 10
      });

      const reply = brands.length
        ? `Merek audio yang tersedia: ${brands.map((b) => `${b.brand_name} (${b.country_origin})`).join(", ")}.`
        : "Belum ada data merek audio di katalog saat ini.";

      return res.status(200).json({
        success: true,
        message: "Balasan chatbot berhasil dibuat",
        data: { reply, items: [] }
      });
    }

    // 2. Cek pencarian/rekomendasi produk berdasarkan kategori atau kata kunci
    const categoryMap = [
      [/\biem\b|earphone|in.?ear/, "IEM"],
      [/\bdac\b|\bamp\b|dongle/, "DAC_AMP"],
      [/kabel|cable/, "CABLE"],
      [/aksesori|accessory|eartip/, "ACCESSORY"]
    ];
    const matchedCategory = categoryMap.find(([pattern]) => pattern.test(text));
    const wantsCatalog = /(rekomendasi|cari|produk|listing|barang|harga|stok|ada apa|jual|tersedia)/.test(text);

    if (matchedCategory || wantsCatalog) {
      const where = { status: "AVAILABLE" };
      if (matchedCategory) where.category = matchedCategory[1];

      const items = await ListingItem.findAll({
        where,
        include: [{ model: AudioBrand, as: "brand", attributes: ["brand_name"] }],
        order: [["created_at", "DESC"]],
        limit: 5
      });

      if (items.length > 0) {
        const summary = items.map((item) => {
          const brandName = item.brand ? item.brand.brand_name : "-";
          return `- ${item.item_name} (${brandName}, ${item.item_condition}, ${formatRupiah(item.price)})`;
        }).join("\n");

        return res.status(200).json({
          success: true,
          message: "Balasan chatbot berhasil dibuat",
          data: {
            reply: `Berikut produk yang tersedia saat ini:\n${summary}`,
            items: items.map((item) => ({
              id_item: item.id_item,
              item_name: item.item_name,
              brand_name: item.brand ? item.brand.brand_name : null,
              category: item.category,
              price: item.price
            }))
          }
        });
      }

      return res.status(200).json({
        success: true,
        message: "Balasan chatbot berhasil dibuat",
        data: {
          reply: "Maaf, belum ada produk AVAILABLE yang cocok dengan pencarian Anda.",
          items: []
        }
      });
    }

    // 3. Cek balasan FAQ statis
    const staticReply = buildStaticReply(text);
    if (staticReply) {
      return res.status(200).json({
        success: true,
        message: "Balasan chatbot berhasil dibuat",
        data: { reply: staticReply, items: [] }
      });
    }

    // 4. Cari langsung berdasarkan kecocokan nama produk di database
    const matchedItems = await ListingItem.findAll({
      where: {
        status: "AVAILABLE",
        [Op.or]: [
          { item_name: { [Op.iLike]: `%${message}%` } },
          { sound_signature: { [Op.iLike]: `%${message}%` } }
        ]
      },
      include: [{ model: AudioBrand, as: "brand", attributes: ["brand_name"] }],
      limit: 5
    });

    if (matchedItems.length > 0) {
      const list = matchedItems.map((i) => `- ${i.item_name} (${formatRupiah(i.price)})`).join("\n");
      return res.status(200).json({
        success: true,
        message: "Balasan chatbot berhasil dibuat",
        data: {
          reply: `Saya menemukan produk yang relevan:\n${list}`,
          items: matchedItems.map((i) => ({
            id_item: i.id_item,
            item_name: i.item_name,
            brand_name: i.brand ? i.brand.brand_name : null,
            category: i.category,
            price: i.price
          }))
        }
      });
    }

    // 5. Fallback bantuan umum
    return res.status(200).json({
      success: true,
      message: "Balasan chatbot berhasil dibuat",
      data: {
        reply: "Coba tanyakan misalnya: 'rekomendasi IEM', 'daftar merek audio', 'cara nego', 'cara wishlist', atau 'info Swagger'.",
        items: []
      }
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan saat memproses pesan chatbot",
      data: null
    });
  }
};

module.exports = { chatWithAssistant };
