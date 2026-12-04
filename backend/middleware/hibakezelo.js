// =====================================================================
//  middleware/hibakezelo.js – központi hibakezelés
//
//  Az index.js-ben a route-ok UTÁN kell regisztrálni (a listen előtt).
//  Ide jut minden hiba, amit egy route vagy middleware nem kapott el:
//    - multer (képfeltöltés) hibák     → 413 / 400
//    - hibás JSON a kérés törzsében     → 400
//    - minden más                       → utils/hiba.js (MySQL, Barion, Cloudinary, 500)
//
// =====================================================================
const multer = require("multer");
const { hibaValasz } = require("../utils/hiba");
const { MAX_MERET_MB } = require("./kepFeltolto");

// eslint-disable-next-line no-unused-vars
function hibakezelo(err, req, res, next) {
  if (res.headersSent) return; // a válasz már elment, nincs mit tenni

  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      return res.status(413).json({ error: `A kép túl nagy (max. ${MAX_MERET_MB} MB).` });
    }
    return res.status(400).json({ error: `Hibás feltöltés: csak egy képet küldj a "kep" mezőben (${err.code}).` });
  }
  if (err.code === "NEM_KEP") {
    return res.status(400).json({ error: err.message });
  }
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Hibás JSON a kérés törzsében" });
  }
  hibaValasz(res, err);
}

// Ismeretlen útvonal → 404 JSON (a hibakezelő elé kell regisztrálni)
function nincsIlyenUtvonal(req, res) {
  res.status(404).json({ error: `Nincs ilyen végpont: ${req.method} ${req.originalUrl}` });
}

module.exports = { hibakezelo, nincsIlyenUtvonal };
