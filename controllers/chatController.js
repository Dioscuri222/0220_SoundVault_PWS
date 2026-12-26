const { Op } = require("sequelize");
const { GoogleGenAI } = require("@google/genai");
const { ListingItem, AudioBrand } = require("../models");

const MAX_MESSAGE_LENGTH = 500;
const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
const formatRupiah = (value) => `Rp${Number(value).toLocaleString("id-ID")}`;

let geminiClient = null;

// Inisialisasi client Gemini secara lazy hanya jika GEMINI_API_KEY tersedia
function getGeminiClient() {
  if (!process.env.GEMINI_API_KEY) return null;
  if (!geminiClient) {
    geminiClient = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  }
  return geminiClient;
}

// Memetakan item listing ke format ringkas untuk respons chatbot
const mapChatItem = (item) => ({
  id_item: item.id_item,
  item_name: item.item_name,
  brand_name: item.brand ? item.brand.brand_name : null,
  category: item.category,
  price: item.price
});

// Membuat balasan via Gemini API dengan konteks katalog SoundVault dari database
async function askGemini(message, brands, items) {
  const client = getGeminiClient();
  if (!client) return null;

  const brandText = brands.length
    ? brands.map((b) => `${b.brand_name} (${b.country_origin})`).join(", ")
    : "Belum ada merek di database.";

  const itemText = items.length
    ? items.map((i) => {
        const brandName = i.brand ? i.brand.brand_name : "-";
        return `- ${i.item_name} | Merek: ${brandName} | Kategori: ${i.category} | Kondisi: ${i.item_condition} | Harga: ${formatRupiah(i.price)}`;
      }).join("\n")
    : "Belum ada produk AVAILABLE di database.";

  const systemInstruction = [
    "Kamu adalah asisten SoundVault, marketplace personal audio (IEM, DAC/AMP, kabel, aksesori).",
    "Jawab singkat, ramah, dan mudah dipahami dalam bahasa Indonesia.",
    "Gunakan hanya data katalog berikut saat menyebut stok/harga, jangan mengarang produk yang tidak ada di daftar.",
    "Info API SoundVault: register (POST /api/auth/register), login JWT (POST /api/auth/login), katalog (GET /api/listings), merek (GET /api/brands), nego/beli langsung (POST /api/offers), wishlist (POST /api/wishlists), Swagger UI (/api-docs).",
    `Daftar merek tersedia: ${brandText}`,
    `Produk AVAILABLE saat ini:\n${itemText}`
  ].join("\n\n");

  const interaction = await client.interactions.create({
    model: process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL,
    system_instruction: systemInstruction,
    input: message,
    store: false
  });

  return interaction && interaction.output_text ? interaction.output_text.trim() : null;
}

// Membuat balasan FAQ sederhana jika Gemini API tidak aktif atau sedang bermasalah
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
    return "Dokumentasi interaktif seluruh endpoint SoundVault tersedia di /api-docs (spesifikasi OpenAPI di /openapi.json).";
  }
  return null;
}

// Fallback pencarian katalog dan FAQ lokal saat Gemini API tidak dipakai/gagal
async function handleFallbackChat(message, brands, availableItems) {
  const text = message.toLowerCase();

  if (/(brand|merek|merk)/.test(text)) {
    const reply = brands.length
      ? `Merek audio yang tersedia: ${brands.map((b) => `${b.brand_name} (${b.country_origin})`).join(", ")}.`
      : "Belum ada data merek audio di katalog saat ini.";
    return { reply, items: [] };
  }

  const categoryMap = [
    [/\biem\b|earphone|in.?ear/, "IEM"],
    [/\bdac\b|\bamp\b|dongle/, "DAC_AMP"],
    [/kabel|cable/, "CABLE"],
    [/aksesori|accessory|eartip/, "ACCESSORY"]
  ];
  const matchedCategory = categoryMap.find(([pattern]) => pattern.test(text));
  const wantsCatalog = /(rekomendasi|cari|produk|listing|barang|harga|stok|ada apa|jual|tersedia)/.test(text);

  if (matchedCategory || wantsCatalog) {
    const filtered = matchedCategory
      ? availableItems.filter((item) => item.category === matchedCategory[1]).slice(0, 5)
      : availableItems.slice(0, 5);

    if (filtered.length > 0) {
      const summary = filtered.map((item) => {
        const brandName = item.brand ? item.brand.brand_name : "-";
        return `- ${item.item_name} (${brandName}, ${item.item_condition}, ${formatRupiah(item.price)})`;
      }).join("\n");

      return {
        reply: `Berikut produk yang tersedia saat ini:\n${summary}`,
        items: filtered.map(mapChatItem)
      };
    }

    return {
      reply: "Maaf, belum ada produk AVAILABLE yang cocok dengan pencarian Anda.",
      items: []
    };
  }

  const staticReply = buildStaticReply(text);
  if (staticReply) {
    return { reply: staticReply, items: [] };
  }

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
    return {
      reply: `Saya menemukan produk yang relevan:\n${list}`,
      items: matchedItems.map(mapChatItem)
    };
  }

  return {
    reply: "Coba tanyakan misalnya: 'rekomendasi IEM', 'daftar merek audio', 'cara nego', 'cara wishlist', atau 'info Swagger'.",
    items: []
  };
}

// POST /api/chat — Chatbot asisten SoundVault (Gemini API + konteks database, dengan fallback lokal)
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

  try {
    // Ambil ringkasan merek & produk aktif dari database untuk konteks Gemini maupun fallback
    const [brands, availableItems] = await Promise.all([
      AudioBrand.findAll({
        attributes: ["id_brand", "brand_name", "country_origin"],
        order: [["brand_name", "ASC"]],
        limit: 15
      }),
      ListingItem.findAll({
        where: { status: "AVAILABLE" },
        include: [{ model: AudioBrand, as: "brand", attributes: ["brand_name"] }],
        order: [["created_at", "DESC"]],
        limit: 10
      })
    ]);

    // Prioritaskan Gemini API jika GEMINI_API_KEY dikonfigurasi
    if (process.env.GEMINI_API_KEY) {
      try {
        const aiReply = await askGemini(message, brands, availableItems);
        if (aiReply) {
          return res.status(200).json({
            success: true,
            message: "Balasan chatbot berhasil dibuat",
            data: { reply: aiReply, items: [] }
          });
        }
      } catch (aiErr) {
        // Fallback otomatis ke pencocokan database lokal jika Gemini gagal/kena limit
        console.warn("Gemini fallback aktif:", aiErr.name || "Error");
      }
    }

    const fallback = await handleFallbackChat(message, brands, availableItems);
    return res.status(200).json({
      success: true,
      message: "Balasan chatbot berhasil dibuat",
      data: fallback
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
