// =====================================================================
//  routes/felhasznalo.js
//
//  GET    /api/felhasznalo                               fo_admin – felhasználók listája
//  GET    /api/felhasznalo/profil                        bejelentkezett – saját adatok
//                                                        (+ latvanyossag_id dolgozónál / látv. adminnál)
//  PUT    /api/felhasznalo/profil                        bejelentkezett – saját adatok módosítása
//                                                        (+ opcionális profilkép feltöltés)
//  DELETE /api/felhasznalo/profil/kep                    bejelentkezett – profilkép visszaállítása
//                                                        az alap profilképre
//  POST   /api/felhasznalo/felvetel/latvanyossag-admin   fo_admin – látványosság admin + beosztás
//  DELETE /api/felhasznalo/torles/:id                    fo_admin – törlés (beosztás lezárva marad)
//  - Minden saját módosításhoz (PUT /profil, DELETE /profil/kep) kell a jelenlegi jelszó: regi_jelszo.
//
//  PROFILKÉP (Cloudinary, services/cloudinary.js):
//   - A PUT /profil multipart/form-data kérésként is küldhető: a kép a "kep"
//     mezőben, a többi adat mellette szövegként. Kép nélkül sima JSON is jó.
//   - A kép védett (aláírt link), a turistago/felhasznalok/<id>/profil mappába kerül.
//     A mappa neve MINDIG a tokenből jön (req.user.id), nem a klienstől.
//   - Csere után a régi képet töröljük a Cloudinaryból (foto_public_id alapján).
//     Az alap profilképnek nincs public_id-ja (NULL), az sosem törlődik.
//   - A foto_url-t a kliens nem írhatja be kézzel, csak feltöltéssel változik.
//   - Visszaállítás: DELETE /profil/kep → foto_url = az oszlop alapértéke (alap profilkép),
//     foto_public_id = NULL, a feltöltött kép törlődik a Cloudinaryból.
//
//  A dolgozók felvétele / kezelése a routes/beosztas.js-ben van.
// =====================================================================
const express = require("express");
const bcrypt = require("bcryptjs");
const pool = require("../config/db");
const auth = require("../middleware/auth");
const authorize = require("../middleware/authorize");
const { kepFeltolto } = require("../middleware/kepFeltolto");
const { hibaValasz } = require("../utils/hiba");
const { KEDVEZMENYEK, joEmail, joId, jelszoStimmel } = require("../utils/ellenorzes");
const { felhasznaloBeosztassal } = require("../utils/munkatars");
const { profilkepFeltoltes, kepTorles, TIPUS } = require("../services/cloudinary");

const router = express.Router();


async function profilkepVisszaallitas(felhasznaloId) {
  const [sorok] = await pool.query(
    "SELECT foto_public_id FROM felhasznalo WHERE felhasznalo_id = ?",
    [felhasznaloId]
  );
  if (!sorok.length) return { allapot: "nincs_felhasznalo" };

  const publicId = sorok[0].foto_public_id;
  if (!publicId) return { allapot: "mar_alap" };

  // A feltétel miatt két egyszerre érkező kérésből csak az egyik módosít
  const [eredmeny] = await pool.query(
    `UPDATE felhasznalo SET foto_url = DEFAULT, foto_public_id = NULL
      WHERE felhasznalo_id = ? AND foto_public_id = ?`,
    [felhasznaloId, publicId]
  );
  if (!eredmeny.affectedRows) return { allapot: "valtozott" };

  await kepTorles(publicId, TIPUS.VEDETT);

  const [friss] = await pool.query(
    "SELECT foto_url FROM felhasznalo WHERE felhasznalo_id = ?",
    [felhasznaloId]
  );
  return { allapot: "kesz", foto_url: friss[0].foto_url };
}

// ---------- LISTA (csak fo_admin) ----------
// Query (opcionális): ?szerepkor=dolgozo    EZZEL LEHET SZÜRNI DE CSAK szürve fut
router.get("/", auth, authorize("fo_admin"), async (req, res) => {
  try {
    const szerepkor = req.query.szerepkor || null;

    const [sorok] = await pool.query(
      `SELECT f.felhasznalo_id, f.vezeteknev, f.keresztnev, f.email, f.lakcim, f.foto_url,
              f.regisztracio_ideje, s.megnevezes AS szerepkor,
              b.latvanyossag_id, l.megnevezes AS latvanyossag,
              f.aktiv, f.inaktivalva
         FROM felhasznalo f
         JOIN szerepkor s ON s.szerepkor_id = f.szerepkor_id
         LEFT JOIN beosztas b ON b.felhasznalo_id = f.felhasznalo_id AND b.kilepett_datum IS NULL
         LEFT JOIN latvanyossag l ON l.latvanyossag_id = b.latvanyossag_id
        WHERE (? IS NULL OR s.megnevezes = ?)
        ORDER BY f.vezeteknev, f.keresztnev`,
      [szerepkor, szerepkor]
    );
    res.json(sorok);
  } catch (err) {
    hibaValasz(res, err);
  }
});



router.delete("/turista_torles/:id", auth, authorize("fo_admin"), async (req, res) => {
  const felhasznaloId = Number(req.params.id);

  if (!Number.isInteger(felhasznaloId) || felhasznaloId <= 0) {
    return res.status(400).json({ uzenet: "Érvénytelen felhasználó azonosító." });
  }
  if (felhasznaloId === req.user.id) {
    return res.status(400).json({ uzenet: "Saját magadat nem törölheted." });
  }

  try {
    const [eredmeny] = await pool.query(
      `UPDATE felhasznalo
          SET aktiv = 0, inaktivalva = NOW()
        WHERE felhasznalo_id = ? AND aktiv = 1`,
      [felhasznaloId]
    );

    if (!eredmeny.affectedRows) {
      return res.status(404).json({ uzenet: "A felhasználó nem található vagy már törölve van." });
    }

    // A kép törlése: ha nem sikerül, a felhasználó attól még inaktív marad
    try {
      await profilkepVisszaallitas(felhasznaloId);
    } catch (kepHiba) {
      console.error("Profilkép törlése nem sikerült:", kepHiba);
    }

    res.json({ uzenet: "A felhasználó törölve (inaktiválva)." });
  } catch (err) {
    hibaValasz(res, err);
  }
});




router.delete("/turista_torles_viszaalitas/:id", auth, authorize("fo_admin"), async (req, res) => {
  const felhasznaloId = Number(req.params.id);

  if (!Number.isInteger(felhasznaloId) || felhasznaloId <= 0) {
    return res.status(400).json({ uzenet: "Érvénytelen felhasználó azonosító." });
  }
  if (felhasznaloId === req.user.id) {
    return res.status(400).json({ uzenet: "Saját magadat nem Álithatod vissza." });
  }

  try {
    const [eredmeny] = await pool.query(
      `UPDATE felhasznalo
          SET aktiv = 1, inaktivalva =NULL
        WHERE felhasznalo_id = ? AND aktiv = 0`,
      [felhasznaloId]
    );

    if (!eredmeny.affectedRows) {
      return res.status(404).json({ uzenet: "A felhasználó nem található vagy már Vissza lett álitva." });
    }

    // A kép törlése: ha nem sikerül, a felhasználó attól még inaktív marad
    

    res.json({ uzenet: "A felhasználó Viszaálitva." });
  } catch (err) {
    hibaValasz(res, err);
  }
});







router.get("/mindenki", auth, authorize("fo_admin"), async (req, res) => {
  try {

    const [sorok] = await pool.query(
      `SELECT f.felhasznalo_id,
       f.vezeteknev,
       f.keresztnev,
       f.email,
       f.lakcim,
       f.foto_url,
       f.foto_public_id,
       f.preferalt_kedvezmeny,
       f.regisztracio_ideje,
       f.szerepkor_id,
       s.megnevezes AS szerepkor,
       b.latvanyossag_id,
       l.megnevezes AS latvanyossag
  FROM felhasznalo f
  JOIN szerepkor s         ON s.szerepkor_id = f.szerepkor_id
  LEFT JOIN beosztas b     ON b.felhasznalo_id = f.felhasznalo_id
                          AND b.kilepett_datum IS NULL
  LEFT JOIN latvanyossag l ON l.latvanyossag_id = b.latvanyossag_id
 ORDER BY f.vezeteknev, f.keresztnev;`
     
    );
    res.json(sorok);
  } catch (err) {
    hibaValasz(res, err);
  }
});



// GET /api/felhasznalo/dolgozok  – minden aktív dolgozó (csak fo_admin)
router.get("/dolgozok", auth, authorize("fo_admin"), async (req, res) => {
  try {
    const [sorok] = await pool.query(
      `SELECT b.beosztas_id, f.felhasznalo_id, f.vezeteknev, f.keresztnev, f.email, f.lakcim,
              l.megnevezes AS latvanyossag,
              s.megnevezes AS szerepkor
         FROM beosztas b
         JOIN felhasznalo   f ON f.felhasznalo_id   = b.felhasznalo_id
         JOIN szerepkor     s ON s.szerepkor_id     = f.szerepkor_id
         JOIN latvanyossag  l ON l.latvanyossag_id  = b.latvanyossag_id
        WHERE b.kilepett_datum IS NULL
          AND s.megnevezes IN ('dolgozo', 'latvanyossag_admin')
        ORDER BY l.megnevezes, f.vezeteknev, f.keresztnev`
    );
    res.json(sorok);
  } catch (err) {
    hibaValasz(res, err);
    console.log(err)
  }
});

// ---------- SAJÁT ADATOK (védett) ----------
// A foto_url közvetlenül a megjeleníthető link (a public_id nem megy ki a frontendnek).
// A latvanyossag_id / latvanyossag a dolgozónál és a látványosság adminnál az aktív
// beosztás látványossága (a frontend ebből tudja, melyik látványosságot kezeli); másnál null.
router.get("/profil", auth, async (req, res) => {
  try {
    const [sorok] = await pool.query(
      `SELECT f.felhasznalo_id, f.vezeteknev, f.keresztnev, f.email, f.lakcim,
              f.foto_url, f.preferalt_kedvezmeny, f.regisztracio_ideje,
              s.megnevezes AS szerepkor,
              b.latvanyossag_id, l.megnevezes AS latvanyossag
         FROM felhasznalo f
         JOIN szerepkor s ON s.szerepkor_id = f.szerepkor_id
         LEFT JOIN beosztas b    ON b.felhasznalo_id = f.felhasznalo_id AND b.kilepett_datum IS NULL
         LEFT JOIN latvanyossag l ON l.latvanyossag_id = b.latvanyossag_id
        WHERE f.felhasznalo_id = ?
        LIMIT 1`,
      [req.user.id] // az id a tokenből jön
    );
    if (!sorok.length) return res.status(404).json({ error: "Nincs ilyen felhasználó" });
    res.json(sorok[0]);
  } catch (err) {
    hibaValasz(res, err);
  }
});

// ---------- SAJÁT ADATOK MÓDOSÍTÁSA (+ profilkép) ----------
// Body (JSON vagy multipart/form-data):
//   { vezeteknev, keresztnev, email, lakcim, regi_jelszo, preferalt_kedvezmeny?, jelszo? }
//   + multipart esetén opcionális fájl a "kep" mezőben
// Minden módosításhoz kell a jelenlegi jelszó (regi_jelszo).
// A jelszó csak akkor változik, ha "jelszo" is jön. Válasz: { message, foto_url }
router.put("/profil", auth, kepFeltolto.single("kep"), async (req, res) => {
  let ujKep = null;
  let mentve = false;
  try {
    const { vezeteknev, keresztnev, email, lakcim, preferalt_kedvezmeny, jelszo, regi_jelszo } = req.body || {};



    if (!vezeteknev || !keresztnev || !email || !lakcim) {
      return res.status(400).json({ error: "Hiányzó mezők" });
    }
    if (!joEmail(email)) {
      return res.status(400).json({ error: "Érvénytelen email cím" });
    }
    if (preferalt_kedvezmeny && !KEDVEZMENYEK.includes(preferalt_kedvezmeny)) {
      return res.status(400).json({ error: "Érvénytelen kedvezmény (Felnőtt, Diák, Szociális)" });
    }
    if (jelszo && String(jelszo).length < 6) {
      return res.status(400).json({ error: "A jelszó legalább 6 karakter legyen" });
    }
    // Minden módosításhoz kell a jelenlegi jelszó (a képfeltöltés előtt ellenőrizzük)
    if (!regi_jelszo) {
      return res.status(400).json({ error: "A módosításhoz add meg a jelenlegi jelszavad" });
    }
    if (!(await jelszoStimmel(req.user.id, regi_jelszo))) {
      return res.status(400).json({ error: "Hibás a jelenlegi jelszó" });
    }

    const [regi] = await pool.query(
      "SELECT foto_public_id FROM felhasznalo WHERE felhasznalo_id = ?",
      [req.user.id]
    );

    if (!regi.length) return res.status(404).json({ error: "Nincs ilyen felhasználó" });

    // 1. Ha jött kép: feltöltés a Cloudinaryra (a mappa a tokenből jövő id)
    if (req.file) {
      ujKep = await profilkepFeltoltes(req.file.buffer, req.user.id);
    }

    // 2. Adatok (és az új kép linkje) egy UPDATE-ben
    const jelszoHash = jelszo ? await bcrypt.hash(String(jelszo), 10) : null;

    await pool.query(
      `UPDATE felhasznalo
          SET vezeteknev = ?, keresztnev = ?, email = ?, lakcim = ?,
              preferalt_kedvezmeny = ?,
              jelszo_hash = COALESCE(?, jelszo_hash)
              ${ujKep ? ", foto_url = ?, foto_public_id = ?" : ""}
        WHERE felhasznalo_id = ?`,
      [
        vezeteknev, keresztnev, email, lakcim, preferalt_kedvezmeny || null, jelszoHash,
        ...(ujKep ? [ujKep.url, ujKep.publicId] : []),
        req.user.id,
      ]
    );
    mentve = true;

    // 3. A régi kép törlése (csak sikeres mentés után; az alapképnél NULL → nem csinál semmit)
    if (ujKep) await kepTorles(regi[0].foto_public_id, TIPUS.VEDETT);

    const [friss] = await pool.query("SELECT foto_url FROM felhasznalo WHERE felhasznalo_id = ?", [req.user.id]);
    res.json({ message: "Módosítva", foto_url: friss[0].foto_url });
  } catch (err) {
    // Ha a mentés nem sikerült (pl. foglalt email), a már feltöltött új kép ne maradjon árván
    if (ujKep && !mentve) await kepTorles(ujKep.publicId, TIPUS.VEDETT);
    hibaValasz(res, err);
  }
});

// ---------- PROFILKÉP VISSZAÁLLÍTÁSA AZ ALAPKÉPRE ----------
// Body (JSON): { regi_jelszo } – a jelenlegi jelszó kötelező.
// Az alapkép az adatbázis alapértéke (DEFAULT), így csak egy helyen van megadva.
// Válasz: { message, foto_url }  – ha már az alapkép van beállítva: 409
router.delete("/profil/kep", auth, async (req, res) => {
  try {
    const { regi_jelszo } = req.body || {};
    if (!regi_jelszo) {
      return res.status(400).json({ error: "A visszaállításhoz add meg a jelenlegi jelszavad" });
    }
    if (!(await jelszoStimmel(req.user.id, regi_jelszo))) {
      return res.status(400).json({ error: "Hibás a jelenlegi jelszó" });
    }
    const [sorok] = await pool.query(
      "SELECT foto_public_id FROM felhasznalo WHERE felhasznalo_id = ?",
      [req.user.id]
    );
    if (!sorok.length) return res.status(404).json({ error: "Nincs ilyen felhasználó" });
    if (!sorok[0].foto_public_id) {
      return res.status(409).json({ error: "Már az alap profilkép van beállítva" });
    }

    // A feltétel miatt két egyszerre érkező kérésből csak az egyik módosít
    const [eredmeny] = await pool.query(
      `UPDATE felhasznalo SET foto_url = DEFAULT, foto_public_id = NULL
        WHERE felhasznalo_id = ? AND foto_public_id = ?`,
      [req.user.id, sorok[0].foto_public_id]
    );
    if (!eredmeny.affectedRows) return res.status(409).json({ error: "A profilkép közben megváltozott, próbáld újra" });

    await kepTorles(sorok[0].foto_public_id, TIPUS.VEDETT);

    const [friss] = await pool.query("SELECT foto_url FROM felhasznalo WHERE felhasznalo_id = ?", [req.user.id]);
    res.json({ message: "A profilkép visszaállítva az alapképre", foto_url: friss[0].foto_url });
  } catch (err) {
    hibaValasz(res, err);
  }
});

// ---------- FŐ ADMIN: LÁTVÁNYOSSÁG ADMIN FELVÉTELE + BEOSZTÁS ----------
// Body: { vezeteknev, keresztnev, email, jelszo, lakcim, latvanyossag_id }
router.post("/felvetel/latvanyossag-admin", auth, authorize("fo_admin"), async (req, res) => {
  try {
    const { vezeteknev, keresztnev, email, jelszo, lakcim, latvanyossag_id } = req.body || {};

    if (!vezeteknev || !keresztnev || !email || !jelszo || !lakcim || !latvanyossag_id) {
      return res.status(400).json({ error: "Hiányzó mezők" });
    }
    if (!joEmail(email)) {
      return res.status(400).json({ error: "Érvénytelen email cím" });
    }
    if (String(jelszo).length < 6) {
      return res.status(400).json({ error: "A jelszó legalább 6 karakter legyen" });
    }
    if (!joId(latvanyossag_id)) {
      return res.status(400).json({ error: "Hibás látványosság azonosító" });
    }

    const [latv] = await pool.query("SELECT 1 FROM latvanyossag WHERE latvanyossag_id = ?", [latvanyossag_id]);
    if (!latv.length) return res.status(404).json({ error: "Nincs ilyen látványosság" });

    const eredmeny = await felhasznaloBeosztassal(req.body, "latvanyossag_admin", latvanyossag_id);
    res.status(201).json(eredmeny);
  } catch (err) {
    hibaValasz(res, err);
  }
});

// ---------- TÖRLÉS (csak fo_admin) ----------
// A beosztás NEM törlődik: kilépési dátumot kap, a felhasznalo_id NULL lesz
// (FK: ON DELETE SET NULL), a felhasználó törlődik. A profilképe a Cloudinaryból is.
router.delete("/torles/:id", auth, authorize("fo_admin"), async (req, res) => {
  const id = Number(req.params.id);
  if (!joId(id)) return res.status(400).json({ error: "Hibás azonosító" });
  if (id === req.user.id) return res.status(400).json({ error: "Saját magadat nem törölheted" });

  let kapcsolat;
  try {
    kapcsolat = await pool.getConnection();
    await kapcsolat.beginTransaction();

    const [kep] = await kapcsolat.query("SELECT foto_public_id FROM felhasznalo WHERE felhasznalo_id = ?", [id]);

    const [lezart] = await kapcsolat.query(
      "UPDATE beosztas SET kilepett_datum = NOW() WHERE felhasznalo_id = ? AND kilepett_datum IS NULL",
      [id]
    );

  /*  const [eredmeny] = await kapcsolat.query("DELETE FROM felhasznalo WHERE felhasznalo_id = ?", [id]);
    if (eredmeny.affectedRows === 0) {
      await kapcsolat.rollback();
      return res.status(404).json({ error: "Nincs ilyen felhasználó" });
    }*/

    await kapcsolat.commit();
    await kepTorles(kep[0] && kep[0].foto_public_id, TIPUS.VEDETT);
    res.json({ message: "Törölve", lezart_beosztasok: lezart.affectedRows });
  } catch (err) {
    if (kapcsolat) await kapcsolat.rollback();
    hibaValasz(res, err);
  } finally {
    if (kapcsolat) kapcsolat.release();
  }
});

module.exports = router;
