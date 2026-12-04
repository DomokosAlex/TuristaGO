// =====================================================================
//  routes/jelszo.js – elfelejtett jelszó + új munkatárs meghívója
//
//  POST /api/jelszo/elfelejtett         { email }            → mindig ugyanaz a válasz
//  GET  /api/jelszo/ellenorzes?token=   a link érvényes-e (a jelszóbeállító oldalnak)
//  POST /api/jelszo/uj                  { token, jelszo }    → új jelszó beállítása
//  POST /api/jelszo/meghivo/:id         fo_admin / latvanyossag_admin
//                                       { uj?: true }        → meghívó link e-mailben
//  GET  /api/jelszo/fuggoben            fo_admin / latvanyossag_admin
//                                       → a még jelszót nem állított munkatársak id-jai
//
//  Adatbázis-változás NÉLKÜL működik: a link tokenje egy JWT, amit a
//  JWT_SECRET + a felhasználó JELENLEGI jelszó-hash-e ír alá. Amint a jelszó
//  megváltozik, a régi link érvénytelen → egyszer használható.
//    - elfelejtett jelszó: 1 óra
//    - meghívó:            48 óra
//
//  Meghívó: az admin a meglévő felvételi végponttal (POST /api/beosztas,
//  POST /api/felhasznalo/felvetel/latvanyossag-admin) veszi fel a munkatársat
//  (a jelszót a frontend véletlenszerűen generálja, senki nem ismeri), utána
//  ezt hívja { uj: true }-val: a fiók "függőben" lesz (aktiv = 0), és a
//  munkatárs e-mailben kap egy linket, ahol beállítja a saját jelszavát
//  (ez egyben az e-mail cím ellenőrzése is) → aktiv = 1.
// =====================================================================
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const rateLimit = require("express-rate-limit");
const pool = require("../config/db");
const auth = require("../middleware/auth");
const authorize = require("../middleware/authorize");
const { hibaValasz } = require("../utils/hiba");
const { joId, joEmail } = require("../utils/ellenorzes");
const { levelKuldes } = require("../services/mailer");
const { hatterben } = require("../services/emailek");

const router = express.Router();

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { error: "Túl sok kérés, próbáld újra később" },
});

// ---------------------------------------------------------------------
//  Token: aláírás a JWT_SECRET + jelenlegi jelszó-hash kulccsal
// ---------------------------------------------------------------------
function tokenKeszit(id, jelszoHash, cel, lejarat) {
  return jwt.sign({ id, cel }, process.env.JWT_SECRET + jelszoHash, { expiresIn: lejarat });
}

// → { id, cel, email, nev } vagy null (hibás / lejárt / már felhasznált)
async function tokenEllenoriz(token) {
  const adat = jwt.decode(String(token || ""));
  if (!adat || !adat.id) return null;
  const [sorok] = await pool.query(
    "SELECT jelszo_hash, email, CONCAT(vezeteknev, ' ', keresztnev) AS nev FROM felhasznalo WHERE felhasznalo_id = ?",
    [adat.id]
  );
  if (!sorok.length) return null;
  try {
    const ok = jwt.verify(String(token), process.env.JWT_SECRET + sorok[0].jelszo_hash);
    return { id: ok.id, cel: ok.cel, email: sorok[0].email, nev: sorok[0].nev };
  } catch {
    return null;
  }
}

function frontendLink(token) {
  const alap = (process.env.FRONTEND_URL || "http://localhost:4200").split(",")[0].trim();
  const url = new URL("/uj-jelszo", alap);
  url.searchParams.set("token", token);
  return url.toString();
}

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// Egyszerű levél (a TuristaGo sötét stílusában)
function level({ cim, szoveg, link, gombFelirat, megjegyzes }) {
  const html = `<!doctype html><html lang="hu"><body style="margin:0;background:#0d1117;font-family:Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px;">
    <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#161b22;border:1px solid #2a313c;border-radius:8px;">
      <tr><td align="center" style="padding:28px 24px 8px;"><span style="font-size:32px;font-weight:bold;color:#2fbf71;">TuristaGo</span></td></tr>
      <tr><td align="center" style="padding:8px 24px 16px;"><h1 style="margin:0;font-size:22px;color:#2fbf71;">${esc(cim)}</h1></td></tr>
      <tr><td style="padding:0 32px 16px;color:#e6edf3;font-size:15px;line-height:1.6;">${szoveg}</td></tr>
      <tr><td align="center" style="padding:8px 32px 24px;">
        <a href="${esc(link)}" style="display:inline-block;background:#2fbf71;color:#0d1117;text-decoration:none;font-weight:bold;padding:12px 28px;border-radius:6px;">${esc(gombFelirat)}</a>
      </td></tr>
      <tr><td style="padding:0 32px 28px;color:#9aa4b2;font-size:13px;line-height:1.6;">${megjegyzes}<br>Ha a gomb nem működik, másold be a böngészőbe:<br><span style="color:#58a6ff;word-break:break-all;">${esc(link)}</span></td></tr>
    </table>
  </td></tr></table></body></html>`;
  return html;
}

// ---------- ELFELEJTETT JELSZÓ ----------
// A válasz MINDIG ugyanaz, így nem derül ki, hogy az e-mail cím létezik-e.
router.post("/elfelejtett", limiter, async (req, res) => {
  const VALASZ = { message: "Ha ezzel az e-mail címmel van fiók, elküldtük a jelszó-visszaállító linket." };
  try {
    const { email } = req.body || {};
    if (!joEmail(email)) return res.status(400).json({ error: "Érvénytelen email cím" });

    const [sorok] = await pool.query(
      `SELECT felhasznalo_id, jelszo_hash, email, CONCAT(vezeteknev, ' ', keresztnev) AS nev
         FROM felhasznalo WHERE email = ? AND aktiv = 1`,
      [email]
    );
    if (sorok.length) {
      const f = sorok[0];
      const link = frontendLink(tokenKeszit(f.felhasznalo_id, f.jelszo_hash, "jelszo", "1h"));
      const html = level({
        cim: "Jelszó visszaállítása",
        szoveg: `Kedves ${esc(f.nev)}!<br><br>Jelszó-visszaállítást kértek a fiókodhoz. Az alábbi gombbal új jelszót állíthatsz be.`,
        link,
        gombFelirat: "Új jelszó beállítása",
        megjegyzes: "A link 1 óráig érvényes, és csak egyszer használható. Ha nem te kérted, hagyd figyelmen kívül ezt a levelet.",
      });
      hatterben(
        levelKuldes({ cimzett: f.email, nev: f.nev, targy: "TuristaGo – jelszó visszaállítása", html, szoveg: `Új jelszó beállítása: ${link}` }),
        `jelszó-visszaállítás: ${f.email}`
      );
    }
    res.json(VALASZ);
  } catch (err) {
    hibaValasz(res, err);
  }
});

// ---------- A LINK ELLENŐRZÉSE ----------
router.get("/ellenorzes", async (req, res) => {
  try {
    const adat = await tokenEllenoriz(req.query.token);
    if (!adat) return res.json({ ervenyes: false });
    res.json({ ervenyes: true, cel: adat.cel, email: adat.email, nev: adat.nev });
  } catch (err) {
    hibaValasz(res, err);
  }
});

// ---------- ÚJ JELSZÓ BEÁLLÍTÁSA ----------
// Body: { token, jelszo }
router.post("/uj", limiter, async (req, res) => {
  try {
    const { token, jelszo } = req.body || {};
    if (!jelszo || String(jelszo).length < 6) {
      return res.status(400).json({ error: "A jelszó legalább 6 karakter legyen" });
    }
    const adat = await tokenEllenoriz(token);
    if (!adat) return res.status(400).json({ error: "A link érvénytelen, lejárt, vagy már felhasználták" });

    const jelszoHash = await bcrypt.hash(String(jelszo), 10);
    // Meghívónál a fiók ezzel aktiválódik (az e-mail cím ezzel igazolt)
    await pool.query(
      `UPDATE felhasznalo
          SET jelszo_hash = ?, aktiv = IF(? = 'meghivo', 1, aktiv), inaktivalva = IF(? = 'meghivo', NULL, inaktivalva)
        WHERE felhasznalo_id = ?`,
      [jelszoHash, adat.cel, adat.cel, adat.id]
    );
    // A régi bejelentkezések kiléptetése (biztonság)
    await pool.query("UPDATE refresh_token SET visszavonva = 1 WHERE felhasznalo_id = ? AND visszavonva = 0", [adat.id]);

    res.json({ message: adat.cel === "meghivo" ? "A jelszavad beállítva, a fiókod aktív. Most már bejelentkezhetsz." : "Az új jelszavad beállítva. Most már bejelentkezhetsz." });
  } catch (err) {
    hibaValasz(res, err);
  }
});

// ---------------------------------------------------------------------
//  MEGHÍVÓ (új munkatárs)
// ---------------------------------------------------------------------

// A cél munkatárs, ha a hívó kezelheti: fo_admin → bármely dolgozó / LA,
// latvanyossag_admin → csak a saját látványossága dolgozója. Különben null.
async function kezelhetoMunkatars(hivo, celId) {
  const [sorok] = await pool.query(
    `SELECT f.felhasznalo_id, f.email, f.jelszo_hash, f.aktiv,
            CONCAT(f.vezeteknev, ' ', f.keresztnev) AS nev, s.megnevezes AS szerepkor,
            b.latvanyossag_id
       FROM felhasznalo f
       JOIN szerepkor s ON s.szerepkor_id = f.szerepkor_id
       LEFT JOIN beosztas b ON b.felhasznalo_id = f.felhasznalo_id AND b.kilepett_datum IS NULL
      WHERE f.felhasznalo_id = ?`,
    [celId]
  );
  const cel = sorok[0];
  if (!cel || !["dolgozo", "latvanyossag_admin"].includes(cel.szerepkor)) return null;
  if (hivo.szerepkor === "fo_admin") return cel;

  const [sajat] = await pool.query(
    "SELECT latvanyossag_id FROM beosztas WHERE felhasznalo_id = ? AND kilepett_datum IS NULL LIMIT 1",
    [hivo.id]
  );
  if (!sajat.length || cel.szerepkor !== "dolgozo" || cel.latvanyossag_id !== sajat[0].latvanyossag_id) return null;
  return cel;
}

// Body: { uj?: true }  – uj: most vették fel → a fiók "függőben" (aktiv = 0) lesz
router.post("/meghivo/:id", auth, authorize("fo_admin", "latvanyossag_admin"), async (req, res) => {
  try {
    if (!joId(req.params.id)) return res.status(400).json({ error: "Hibás azonosító" });
    const cel = await kezelhetoMunkatars(req.user, Number(req.params.id));
    if (!cel) return res.status(404).json({ error: "Nincs ilyen munkatárs, vagy nem a te hatáskörödbe tartozik" });

    if (req.body && req.body.uj === true) {
      await pool.query("UPDATE felhasznalo SET aktiv = 0, inaktivalva = NULL WHERE felhasznalo_id = ?", [cel.felhasznalo_id]);
    } else if (cel.aktiv) {
      return res.status(409).json({ error: "A munkatárs már beállította a jelszavát" });
    }

    const link = frontendLink(tokenKeszit(cel.felhasznalo_id, cel.jelszo_hash, "meghivo", "48h"));
    const szerep = cel.szerepkor === "dolgozo" ? "dolgozóként" : "látványosság adminként";
    const html = level({
      cim: "Meghívó a TuristaGo rendszerbe",
      szoveg: `Kedves ${esc(cel.nev)}!<br><br>Felvettek a TuristaGo rendszerbe ${szerep}. A fiókod aktiválásához állítsd be a jelszavadat az alábbi gombbal. Ezzel az e-mail címedet is megerősíted.`,
      link,
      gombFelirat: "Jelszó beállítása",
      megjegyzes: "A link 48 óráig érvényes, és csak egyszer használható.",
    });
    hatterben(
      levelKuldes({ cimzett: cel.email, nev: cel.nev, targy: "TuristaGo – meghívó, jelszó beállítása", html, szoveg: `Jelszó beállítása: ${link}` }),
      `meghívó: ${cel.email}`
    );
    res.json({ message: `Meghívó elküldve: ${cel.email}` });
  } catch (err) {
    hibaValasz(res, err);
  }
});

// A még jelszót nem állított (függőben lévő) munkatársak – a listákban jelöléshez
router.get("/fuggoben", auth, authorize("fo_admin", "latvanyossag_admin"), async (req, res) => {
  try {
    let sql = `SELECT f.felhasznalo_id
                 FROM felhasznalo f
                 JOIN szerepkor s ON s.szerepkor_id = f.szerepkor_id
                 JOIN beosztas b  ON b.felhasznalo_id = f.felhasznalo_id AND b.kilepett_datum IS NULL
                WHERE f.aktiv = 0 AND s.megnevezes IN ('dolgozo', 'latvanyossag_admin')`;
    const param = [];
    if (req.user.szerepkor === "latvanyossag_admin") {
      sql += ` AND s.megnevezes = 'dolgozo'
               AND b.latvanyossag_id = (SELECT latvanyossag_id FROM beosztas
                                         WHERE felhasznalo_id = ? AND kilepett_datum IS NULL LIMIT 1)`;
      param.push(req.user.id);
    }
    const [sorok] = await pool.query(sql, param);
    res.json(sorok.map((s) => s.felhasznalo_id));
  } catch (err) {
    hibaValasz(res, err);
  }
});

module.exports = router;
