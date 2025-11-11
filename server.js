import express from "express";
import mqtt from "mqtt";
import db from "./db.js";

const app = express();
const PORT = process.env.PORT || 3000;

// --- Middleware umum ---
app.use(express.json());
app.use(express.static("public")); // untuk serve file frontend (index.html)

// --- MQTT Setup ---
const brokerUrl = "mqtt://broker.mqttdashboard.com";
const topic = "iot/sensor";

const client = mqtt.connect(brokerUrl);

client.on("connect", () => {
  console.log("✅ Terhubung ke broker MQTT");
  client.subscribe(topic, (err) => {
    if (!err) console.log(`📡 Subscribe ke topic: ${topic}`);
  });
});

// --- Saat pesan diterima dari MQTT ---
client.on("message", async (topic, message) => {
  try {
    const data = JSON.parse(message.toString());
    console.log("📥 Data diterima:", data);

    // Pastikan field tidak undefined
    const suhu = data.suhu ?? null;
    const humidity = data.humidity ?? data.humid ?? null;
    const lux = data.lux ?? null;
    const timestamp = data.timestamp ?? new Date();

    if (suhu === null || humidity === null) {
      console.warn("⚠️ Data tidak lengkap, tidak disimpan:", data);
      return;
    }

    await db.execute(
      "INSERT INTO data_sensor (suhu, humidity, lux, timestamp) VALUES (?, ?, ?, ?)",
      [suhu, humidity, lux, timestamp]
    );

    console.log("💾 Data tersimpan ke database!");
  } catch (err) {
    console.error("❌ Error saat menyimpan:", err.message);
  }
});

// --- Halaman utama ---
app.get("/", (req, res) => {
  res.send(`
    <h2>🌡️ Server IoT Sensor Aktif</h2>
    <p>Gunakan endpoint <a href="/data">/data</a> untuk melihat data sensor dalam format JSON.</p>
    <p>Atau buka <a href="/index.html">Dashboard</a> untuk melihat tampilan web sensor.</p>
  `);
});

// --- Endpoint API JSON ---
app.get("/data", async (req, res) => {
  try {
    const [rows] = await db.execute("SELECT * FROM data_sensor ORDER BY id DESC");

    if (rows.length === 0) {
      return res.json({ message: "Belum ada data sensor tersimpan" });
    }

    // Hitung suhu max, min, rata-rata
    const suhuValues = rows.map((r) => r.suhu);
    const suhumax = Math.max(...suhuValues);
    const suhumin = Math.min(...suhuValues);
    const suhrata = parseFloat(
      (suhuValues.reduce((a, b) => a + b, 0) / suhuValues.length).toFixed(2)
    );

    // Format hasil JSON lengkap
    const hasil = {
      suhumax,
      suhumin,
      suhrata,
      semua_data: rows.map((r) => ({
        idx: r.id,
        suhun: r.suhu,
        humid: r.humidity,
        kecerahan: r.lux,
        timestamp: r.timestamp,
      })),
    };

    res.json(hasil);
  } catch (err) {
    console.error("❌ Error saat mengambil data:", err.message);
    res.status(500).json({ error: "Gagal mengambil data" });
  }
});

// --- Jalankan server ---
app.listen(PORT, () => {
  console.log(`🚀 Server berjalan di http://localhost:${PORT}`);
});
