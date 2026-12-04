// =====================================================================
//  utils/hiba.js – egységes hibaválasz a catch ágakhoz
//
//  try { ... } catch (err) { hibaValasz(res, err); }
//
//  A gyakori MySQL hibákat és a külső szolgáltatások (Barion, Cloudinary)
//  hibáit érthető státuszkódra fordítja, minden mást 500-zal ad vissza
//  (a részleteket csak a konzolra írja). A middleware/hibakezelo.js is ezt használja.
// =====================================================================

function hibaValasz(res, err) {
  switch (err && err.code) {
    case "ER_DUP_ENTRY":
      return res.status(409).json({ error: "Ilyen adat már létezik (pl. foglalt email)" });
    case "ER_NO_REFERENCED_ROW_2":
      return res.status(400).json({ error: "Hivatkozott rekord nem létezik" });
    case "ER_ROW_IS_REFERENCED_2":
      return res.status(409).json({ error: "A rekord nem törölhető, mert más adat hivatkozik rá" });
    case "ER_CHECK_CONSTRAINT_VIOLATED":
    case "ER_CONSTRAINT_FAILED":
      return res.status(400).json({ error: "Az adat megsérti az adatbázis szabályait" });
    case "BARION_HIBA":
      console.error(err);
      return res.status(502).json({ error: "A Barion fizetési rendszer hibát jelzett" });
    case "CLOUDINARY_HIBA":
      console.error(err);
      return res.status(502).json({ error: "A képtárhely (Cloudinary) hibát jelzett" });
    default:
      console.error(err);
      return res.status(500).json({ error: "Szerverhiba" });
  }
}

module.exports = { hibaValasz };
