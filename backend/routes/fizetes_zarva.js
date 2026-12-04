// =====================================================================
//  routes/fizetes_zarva.js – zárva tartás idejére nem lehet bérletet venni
//
//  POST /api/fizetes/rendeles/:rendelesId   (a meglévő fizetés-indítás ELŐTT fut)
//
//  Az index.js-ben a routes/rendeles_fizetes.js ELÉ van bekötve: ha a rendelés
//  bármelyik látványossága zárva tart a bérlet érvényességi ideje alatt,
//  409-cel elutasítja a fizetést; különben next() → a meglévő fizetés-indítás
//  fut le változatlanul.
//
//  A bérlet érvényessége a sikeres fizetéstől számít (rendeles_fizetes.js:
//  BERLET_ERVENYESSEG_NAP = 2 nap), ezért most-tól 2 napig nézzük.
// =====================================================================
const express = require("express");
const pool = require("../config/db");
const auth = require("../middleware/auth");
const { hibaValasz } = require("../utils/hiba");
const { joId } = require("../utils/ellenorzes");

const router = express.Router();
const ERVENYESSEG_NAP = 2;

router.post("/rendeles/:rendelesId", auth, async (req, res, next) => {
  try {
    if (!joId(req.params.rendelesId)) return next(); // a hibát a meglévő végpont adja
    const [zarva] = await pool.query(
      `SELECT DISTINCT l.megnevezes, z.indok,
              DATE_FORMAT(z.kezdo_datum, '%Y-%m-%d %H:%i') AS kezdet,
              IF(YEAR(z.vege_datum) >= 9999, NULL, DATE_FORMAT(z.vege_datum, '%Y-%m-%d %H:%i')) AS vege
         FROM rendeles_teruletei rt
         JOIN latvanyossag_terulet t ON t.terulet_id      = rt.terulet_id
         JOIN latvanyossag         l ON l.latvanyossag_id = t.latvanyossag_id
         JOIN zarva_tartas         z ON z.latvanyossag_id = t.latvanyossag_id
        WHERE rt.rendeles_id = ?
          AND z.kezdo_datum <= NOW() + INTERVAL ? DAY
          AND z.vege_datum  >= NOW()`,
      [req.params.rendelesId, ERVENYESSEG_NAP]
    );
    if (zarva.length) {
      const lista = zarva
        .map((z) => `${z.megnevezes} (${z.kezdet} – ${z.vege || "határozatlan ideig"}${z.indok ? `, ${z.indok}` : ""})`)
        .join("; ");
      return res.status(409).json({
        error: `A bérlet nem vásárolható, mert egy látványosság zárva tart az érvényesség ideje alatt: ${lista}`,
        zarva,
      });
    }
    next();
  } catch (err) {
    hibaValasz(res, err);
  }
});

module.exports = router;
