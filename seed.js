require("dotenv").config();
const bcrypt = require("bcryptjs");
const { sequelize, User, AudioBrand, ListingItem } = require("./models");

// Skrip idempotent untuk mengisi data awal akun uji coba, merek audio, dan contoh listing
async function seed() {
  try {
    await sequelize.authenticate();
    await sequelize.sync();

    const passwordHash = await bcrypt.hash("password123", 10);

    // 1. Buat akun ADMIN dan USER uji coba jika belum ada
    const [admin] = await User.findOrCreate({
      where: { email: "admin@soundvault.id" },
      defaults: {
        nama_lengkap: "Admin SoundVault",
        password_hash: passwordHash,
        no_telepon: "081200000001",
        role: "ADMIN"
      }
    });

    const [buyer] = await User.findOrCreate({
      where: { email: "user@soundvault.id" },
      defaults: {
        nama_lengkap: "Audiophile Buyer",
        password_hash: passwordHash,
        no_telepon: "081200000002",
        role: "USER"
      }
    });

    // 2. Buat data master merek audio
    const brandSeeds = [
      {
        brand_name: "Tangzu",
        country_origin: "China",
        description: "Produsen In-Ear Monitor dengan tuning vokal dan seri populer seperti Waner SG serta Xuan NV."
      },
      {
        brand_name: "Moondrop",
        country_origin: "China",
        description: "Merek personal audio yang dikenal dengan target kurva VDSF dan lini IEM/TWS."
      },
      {
        brand_name: "FiiO",
        country_origin: "China",
        description: "Produsen DAC/Amp portabel, Digital Audio Player, dan IEM."
      }
    ];

    const brandMap = {};
    for (const item of brandSeeds) {
      const [brand] = await AudioBrand.findOrCreate({
        where: { brand_name: item.brand_name },
        defaults: { ...item, created_by: admin.id_user }
      });
      brandMap[item.brand_name] = brand.id_brand;
    }

    // 3. Buat contoh produk listing awal jika belum ada
    const listingSeeds = [
      {
        brand_id: brandMap["Tangzu"],
        item_name: "Tangzu Wan'er S.G Jade Edition",
        category: "IEM",
        driver_type: "1DD",
        connector_type: "2-Pin 0.78mm",
        sound_signature: "Warm",
        item_condition: "USED",
        price: 210000,
        description: "Pemakaian 2 bulan, lengkap box, kabel bawaan, dan eartips Tang Sancai."
      },
      {
        brand_id: brandMap["Moondrop"],
        item_name: "Moondrop Blessing 3",
        category: "IEM",
        driver_type: "Hybrid",
        connector_type: "2-Pin 0.78mm",
        sound_signature: "Harman",
        item_condition: "USED",
        price: 3850000,
        description: "Konfigurasi 2DD + 4BA mulus tanpa dent, nozzle bersih, lengkap carrying case."
      },
      {
        brand_id: brandMap["FiiO"],
        item_name: "FiiO KA13 Portable DAC/Amp",
        category: "DAC_AMP",
        driver_type: "Dual CS43131",
        connector_type: "4.4mm Balanced",
        sound_signature: "Neutral",
        item_condition: "NEW",
        price: 1150000,
        description: "DAC/Amp portabel output 550mW mode desktop, garansi resmi masih aktif."
      }
    ];

    for (const item of listingSeeds) {
      await ListingItem.findOrCreate({
        where: { item_name: item.item_name },
        defaults: { ...item, seller_id: buyer.id_user, status: "AVAILABLE" }
      });
    }

    console.log("Seed data berhasil dijalankan! Password akun uji coba: password123");
    process.exit(0);
  } catch (err) {
    console.error("Gagal menjalankan seed:", err.message);
    process.exit(1);
  }
}

seed();
