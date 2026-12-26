const express = require("express");
const router = express.Router();
const { chatWithAssistant } = require("../controllers/chatController");

// Endpoint chatbot bersifat publik agar mudah diuji melalui tampilan /chatbot dan Swagger
router.post("/", chatWithAssistant);

module.exports = router;
