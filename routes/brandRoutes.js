const express = require("express");
const router = express.Router();
const brandController = require("../controllers/brandController");
const { verifyToken, requireAdmin } = require("../middleware/authMiddleware");

// Rute baca merek audio (wajib login)
router.get("/", verifyToken, brandController.getAllBrands);
router.get("/:id", verifyToken, brandController.getBrandById);

// Rute kelola merek audio (khusus ADMIN)
router.post("/", verifyToken, requireAdmin, brandController.createBrand);
router.put("/:id", verifyToken, requireAdmin, brandController.updateBrand);
router.delete("/:id", verifyToken, requireAdmin, brandController.deleteBrand);

module.exports = router;
