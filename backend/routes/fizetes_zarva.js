// =====================================================================
//  routes/fizetes_zarva.js – zárva tartás idejére nem lehet bérletet venni
//
//  POST /api/fizetes/rendeles/:rendelesId   (a meglévő fizetés-indítás ELŐTT fut)
//  Body: { ervenyes_kezdet, ervenyes_vege }
//   1. az időszak ellenőrzése (utils/idoszak.js)       → 400
//   2. zárva tartó látványosság az időszak alatt       → 409
//   3. különben req.idoszak = { kezdet, vege, napok }, next() → a fizetés-indítás fut
//  Az index.js-ben a routes/rendeles_fizetes.js ELÉ van bekötve.
// =====================================================================
const express = require("express");
const pool = require("../config/db");
const auth = require("../middleware/auth");
const { hibaValasz } = require("../utils/hiba");
const { joId } = require("../utils/ellenorzes");
const { idoszakEllenorzes } = require("../utils/idoszak");

const router = express.Router();

// kezdet, vege: 'YYYY-MM-DD'. A bérlet kezdet 00:00-tól vege 23:59:59-ig tart.
// átfedés: a zárás a bérlet vége előtt kezdődik ÉS a bérlet kezdete után ér véget
async function zarvaLatvanyossagok(db, rendelesId, kezdet, vege) {
  const [zarva] = await db.query(
    `SELECT DISTINCT l.megnevezes, z.indok,
            DATE_FORMAT(z.kezdo_datum, '%Y-%m-%d %H:%i') AS kezdet,
            IF(z.vege_datum IS NULL OR YEAR(z.vege_datum) >= 9999, NULL,
               DATE_FORMAT(z.vege_datum, '%Y-%m-%d %H:%i')) AS vege
       FROM rendeles_teruletei rt
       JOIN latvanyossag_terulet t ON t.terulet_id      = rt.terulet_id
       JOIN latvanyossag         l ON l.latvanyossag_id = t.latvanyossag_id
       JOIN zarva_tartas         z ON z.latvanyossag_id = t.latvanyossag_id
      WHERE rt.rendeles_id = ?
        AND z.kezdo_datum <= CONCAT(?, ' 23:59:59')                                  
        AND COALESCE(z.vege_datum, '9999-12-31 23:59:59') >= CONCAT(?, ' 00:00:00')`, 
    [rendelesId, vege, kezdet]
  );

  
  return zarva;
}

function zarvaUzenet(zarva) {
  const lista = zarva
    .map((z) => `${z.megnevezes} (${z.kezdet} – ${z.vege || "határozatlan ideig"}${z.indok ? `, ${z.indok}` : ""})`)
    .join("; ");
  return `A bérlet nem vásárolható, mert egy látványosság zárva tart az érvényesség ideje alatt: ${lista}`;
}

router.post("/rendeles/:rendelesId", auth, async (req, res, next) => {
  try {
    if (!joId(req.params.rendelesId)) return next(); // a hibát a meglévő végpont adja

    const idoszak = await idoszakEllenorzes(pool, req.body);
    if (idoszak.hiba) return res.status(400).json({ error: idoszak.hiba });

    const zarva = await zarvaLatvanyossagok(pool, req.params.rendelesId, idoszak.kezdet, idoszak.vege);
    if (zarva.length) return res.status(409).json({ error: zarvaUzenet(zarva), zarva });

    req.idoszak = idoszak;
    next();
  } catch (err) {
    hibaValasz(res, err);
  }
});

module.exports = router;
module.exports.zarvaLatvanyossagok = zarvaLatvanyossagok;
module.exports.zarvaUzenet = zarvaUzenet;