// =====================================================================
//  config/db.js – MySQL / MariaDB kapcsolat-készlet (pool)
//
//  Minden route és szolgáltatás ezt használja:  pool.query(...)
//  Tranzakcióhoz:  const kapcsolat = await pool.getConnection();
//
//  Beállítások a .env-ben: db_host, db_user, db_password, db_database, db_port
// =====================================================================
require("dotenv").config({ quiet: true });
const mysql = require("mysql2/promise");

const pool = mysql.createPool({
  host: process.env.db_host,
  user: process.env.db_user,
  password: process.env.db_password,
  database: process.env.db_database,
  port: process.env.db_port,
  charset: "utf8mb4",

  waitForConnections: true,
  connectionLimit: 100,
  queueLimit:0
});

module.exports = pool;
