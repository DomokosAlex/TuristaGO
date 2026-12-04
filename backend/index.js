require("dotenv").config({ quiet: true });
const path = require("path");
const express = require("express");
const cors = require("cors");
const { egyeztetoInditas } = require('./services/egyezteto');
const { hibakezelo, nincsIlyenUtvonal } = require("./middleware/hibakezelo");
const { kapcsolatEllenorzes } = require("./services/mailer");

// ---------------------------------------------------------------------
//  1. Kötelező beállítások – ha valamelyik hiányzik, szólunk induláskor
// ---------------------------------------------------------------------

const KOTELEZO_ENV = [
  "PORT",
  "db_host", "db_user", "db_database",
  "JWT_SECRET", "JWT_EXPIRES_IN", "REFRESH_SECRET", "REFRESH_EXPIRES_DAYS",
  "BARION_POS_KEY", "BARION_PAYEE",
  "SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS", "MAIL_FROM",
  "CLOUDINARY_URL",
];
const hianyzik = KOTELEZO_ENV.filter((kulcs) => !process.env[kulcs]);
if (hianyzik.length) {
  console.warn(`Figyelem! Hiányzó .env beállítások: ${hianyzik.join(", ")}`);
}

// ---------------------------------------------------------------------
//  2. Alkalmazás + általános middleware-ek
// ---------------------------------------------------------------------

const app = express();
const engedelyezettEredetek = (process.env.FRONTEND_URL || "http://localhost:4200")
  .split(",").map((u) => u.trim()).filter(Boolean);
app.use(cors({
  origin: engedelyezettEredetek,
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
}));


app.use(express.json());

// A backend saját HTML oldalainak (pl. a meghívó válaszoldala) logója: /kepek/logo.png
app.use("/kepek", express.static(path.join(__dirname, "images")));

// ---------------------------------------------------------------------
//  3. Route-ok
// ---------------------------------------------------------------------
app.use("/api/auth", require("./routes/auth"));
app.use("/api/felhasznalo", require("./routes/felhasznalo"));
app.use("/api/latvanyossag", require("./routes/latvanyossag"));
app.use("/api/beosztas", require("./routes/beosztas"));
app.use("/api/csoport", require("./routes/csoport"));
app.use("/api/rendeles", require("./routes/rendeles"));
app.use("/api/fizetes", require("./routes/fizetes_zarva"));
app.use("/api/fizetes", require("./routes/rendeles_fizetes"));
app.use("/api/berlet", require("./routes/berlet"));
app.use("/api/beolvasas", require("./routes/beolvasas"));
app.use("/api/feedback", require("./routes/feedback"));
app.use("/api/jelszo", require("./routes/jelszo"));
app.use("/api/uzenet", require("./routes/uzenet"));
app.use("/api/kapu", require("./routes/kapu"));

// ---------------------------------------------------------------------
//  4. 404 + központi hibakezelő (multer, JSON, MySQL, Barion, Cloudinary)
// ---------------------------------------------------------------------
app.use(nincsIlyenUtvonal);
app.use(hibakezelo);

// ---------------------------------------------------------------------
//  5. Indítás
// ---------------------------------------------------------------------
const PORT = Number(process.env.PORT) || 3000;
app.listen(PORT, '0.0.0.0', () => {// a 0.0.0.0 minden porton halgat a 127.0.0.1 csak a gépen
  console.log(`A szerver fut: http://localhost:${PORT}`);
  kapcsolatEllenorzes(); // SMTP (Brevo) – csak jelez, nem állítja le a szervert
  egyeztetoInditas(); //adatb frissites
});

module.exports = app;
