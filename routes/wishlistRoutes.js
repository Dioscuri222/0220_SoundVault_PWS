const express = require("express");
const router = express.Router();
const { verifyToken } = require("../middleware/authMiddleware");
const {
  getWishlists,
  addWishlist,
  updateWishlistNotes,
  deleteWishlist
} = require("../controllers/wishlistController");

// Seluruh endpoint wishlist mewajibkan autentikasi JWT
router.get("/", verifyToken, getWishlists);
router.post("/", verifyToken, addWishlist);
router.patch("/:id", verifyToken, updateWishlistNotes);
router.delete("/:id", verifyToken, deleteWishlist);

module.exports = router;
