import mysql from "mysql2/promise";

const db = await mysql.createConnection({
  host: "localhost",
  user: "root", // ubah sesuai konfigurasi MySQL kamu
  password: "",
  database: "data_sensor_db",
});

console.log("🗄️ Terhubung ke database MySQL");
export default db;
