const express = require("express");
const router = express.Router();
const { verifyToken } = require("../middleware/authMiddleware");
const {
  createOffer,
  getOffers,
  respondOffer,
  cancelOffer,
  completeOffer
} = require("../controllers/offerController");

// Seluruh endpoint transaksi penawaran mewajibkan autentikasi JWT
router.post("/", verifyToken, createOffer);
router.get("/", verifyToken, getOffers);
router.patch("/:id/respond", verifyToken, respondOffer);
router.patch("/:id/cancel", verifyToken, cancelOffer);
router.patch("/:id/complete", verifyToken, completeOffer);

module.exports = router;
