const express = require("express");
const router = express.Router();

// Menyajikan halaman web chatbot sederhana yang langsung terhubung ke POST /api/chat
router.get("/chatbot", (req, res) => {
  res.type("html").send(`<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>SoundVault Assistant</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
      background: #f4f5f7;
      color: #18181b;
      min-height: 100vh;
      display: flex;
      justify-content: center;
      padding: 16px;
    }
    .app {
      width: 100%;
      max-width: 680px;
      height: calc(100vh - 32px);
      background: #ffffff;
      border: 1px solid #e4e4e7;
      border-radius: 12px;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
    header {
      padding: 14px 18px;
      border-bottom: 1px solid #e4e4e7;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
    }
    header h1 { margin: 0; font-size: 16px; font-weight: 600; }
    header p { margin: 2px 0 0; font-size: 12px; color: #52525b; }
    header a {
      font-size: 12px;
      color: #18181b;
      text-decoration: none;
      border: 1px solid #d4d4d8;
      padding: 6px 10px;
      border-radius: 8px;
    }
    .messages {
      flex: 1;
      overflow-y: auto;
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .msg {
      max-width: 82%;
      padding: 10px 12px;
      border-radius: 10px;
      font-size: 14px;
      line-height: 1.45;
      white-space: pre-wrap;
      word-break: break-word;
    }
    .bot { align-self: flex-start; background: #f4f4f5; color: #18181b; }
    .user { align-self: flex-end; background: #18181b; color: #ffffff; }
    .chips {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      padding: 0 16px 10px;
    }
    .chip {
      border: 1px solid #d4d4d8;
      background: #ffffff;
      color: #27272a;
      border-radius: 999px;
      padding: 5px 11px;
      font-size: 12px;
      cursor: pointer;
    }
    .chip:hover { background: #f4f4f5; }
    form {
      display: flex;
      gap: 8px;
      padding: 12px 16px;
      border-top: 1px solid #e4e4e7;
    }
    input {
      flex: 1;
      padding: 10px 12px;
      border: 1px solid #d4d4d8;
      border-radius: 8px;
      font-size: 14px;
    }
    button[type="submit"] {
      padding: 10px 16px;
      border: none;
      border-radius: 8px;
      background: #18181b;
      color: #ffffff;
      font-size: 14px;
      cursor: pointer;
    }
    button:disabled { opacity: 0.6; cursor: not-allowed; }
  </style>
</head>
<body>
  <main class="app">
    <header>
      <div>
        <h1>SoundVault Assistant</h1>
        <p>Tanya stok produk, merek audio, atau panduan API</p>
      </div>
      <a href="/api-docs">Swagger UI</a>
    </header>

    <section id="messages" class="messages" aria-live="polite"></section>

    <div class="chips" id="chips">
      <button type="button" class="chip" data-q="Rekomendasi IEM">Rekomendasi IEM</button>
      <button type="button" class="chip" data-q="Daftar merek audio">Daftar merek</button>
      <button type="button" class="chip" data-q="Cara nego harga">Cara nego</button>
      <button type="button" class="chip" data-q="Info Swagger API">Info Swagger</button>
    </div>

    <form id="chat-form">
      <input id="chat-input" type="text" maxlength="500" placeholder="Tulis pertanyaan..." autocomplete="off" required>
      <button id="send-btn" type="submit">Kirim</button>
    </form>
  </main>

  <script>
    const messagesEl = document.getElementById("messages");
    const formEl = document.getElementById("chat-form");
    const inputEl = document.getElementById("chat-input");
    const sendBtn = document.getElementById("send-btn");

    // Menggunakan textContent agar seluruh pesan aman dari XSS
    function addMessage(text, role) {
      const bubble = document.createElement("div");
      bubble.className = "msg " + role;
      bubble.textContent = text;
      messagesEl.appendChild(bubble);
      messagesEl.scrollTop = messagesEl.scrollHeight;
      return bubble;
    }

    async function sendMessage(text) {
      addMessage(text, "user");
      inputEl.value = "";
      sendBtn.disabled = true;
      const loading = addMessage("Mengetik...", "bot");

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: text })
        });
        const json = await res.json();
        loading.textContent = json.success && json.data ? json.data.reply : (json.message || "Gagal memproses pesan.");
      } catch (err) {
        loading.textContent = "Tidak dapat terhubung ke server API.";
      } finally {
        sendBtn.disabled = false;
        inputEl.focus();
      }
    }

    formEl.addEventListener("submit", (e) => {
      e.preventDefault();
      const text = inputEl.value.trim();
      if (text) sendMessage(text);
    });

    document.getElementById("chips").addEventListener("click", (e) => {
      const q = e.target.getAttribute("data-q");
      if (q) sendMessage(q);
    });

    addMessage("Halo! Saya asisten SoundVault. Silakan tanya produk audio, merek, atau panduan penggunaan API.", "bot");
  </script>
</body>
</html>`);
});

module.exports = router;
