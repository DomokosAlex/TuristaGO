// =====================================================================
//  routes/berlet.js – Csoportos bérletek (turista)
//
//  A csoportból indul ki: a csoporthoz tartozó rendelés kifizetése után
//  létrejön a bérlet. Csak a vezető indíthatja a vásárlást. Minden birtokosnak
//  saját QR kódja van, de a csoporton belül mind ugyanarra a bérletre hivatkoznak.
//  A bérlet a rendelés látványosságaira / területeire érvényes.
//
//  POST /api/berlet          bérlet létrehozása egy kifizetett rendelésből (csak a vezető)
//  GET  /api/berlet          saját bérleteim
//  GET  /api/berlet/:id      bérlet részletei: látványosságok, területek (+ birtokosok a vezetőnek)
//  GET  /api/berlet/:id/qr   saját QR token (csak ha még használható)
//
//  Szabályok:
//   - Rendelésenként EGY bérlet; a csoport minden tagja ugyanarra hivatkozik,
//     de mindenkinek saját QR tokenje van (felhasznalo_berlet).
//   - Bérletet a létrehozás pillanatában a vezető és az AKKOR aktív tagok kapnak.
//     Aki később csatlakozik, nem kap.
//   - Aki kilép, a sora megmarad, de a bérletet nem használhatja.
//   - Az állapot (inaktiv / aktiv / lejart) a dátumokból frissül minden lekérdezéskor.
//   - Létrehozás után minden birtokos e-mailben megkapja a saját QR-kódját
//     (qrEmailekKuldese → services/emailek.js, háttérben).
//
//  Exportált függvények (a rendeles_fizetes.js használja sikeres fizetés után):
//    berletLetrehozas(rendelesId, kezdet, vege, kulsoKapcsolat?)
//    qrEmailekKuldese(berletId)
// =====================================================================
const express = require("express");
const crypto = require("crypto");
const pool = require("../config/db");
const auth = require("../middleware/auth");
const authorize = require("../middleware/authorize");
const { hibaValasz } = require("../utils/hiba");
const { joId } = require("../utils/ellenorzes");
const { qrEmail, hatterben } = require("../services/emailek");

const router = express.Router();
router.use(auth, authorize("turista"));

// Igaz, ha a bérlet birtokosa (fb.felhasznalo_id) még a csoport vezetője vagy aktív tagja
const MEG_TAG_SQL = `
  (c.allapot <> 'torolt' AND (
     c.vezeto_felhasznalo_id = fb.felhasznalo_id
     OR EXISTS (SELECT 1 FROM csoport_tagok t
                 WHERE t.csoport_id = c.csoport_id
                   AND t.felhasznalo_id = fb.felhasznalo_id
                   AND t.tag_allapot = 'aktiv')))`;

// Az állapotok frissítése a dátumok alapján
async function allapotFrissites() {
  await pool.query(
    `UPDATE berlet
        SET allapot = CASE
              WHEN NOW() > ervenyes_vege    THEN 'lejart'
              WHEN NOW() >= ervenyes_kezdet THEN 'aktiv'
              ELSE 'inaktiv' END
      WHERE allapot <> 'lejart'`
  );
}

// ---------------------------------------------------------------------
//  Bérlet + QR tokenek létrehozása egy tranzakcióban.
//  A vezető és a csoport aktív tagjai kapnak bérletet.
//  Ha a hívó átadja a saját (tranzakcióban lévő) kapcsolatát – pl. a sikeres
//  fizetés feldolgozása –, akkor abban fut, és a commit/rollback a hívóé.
// ---------------------------------------------------------------------
async function berletLetrehozas(rendelesId, kezdet, vege, kulsoKapcsolat) {
  const kapcsolat = kulsoKapcsolat || (await pool.getConnection());
  try {
    if (!kulsoKapcsolat) await kapcsolat.beginTransaction();

    const [berlet] = await kapcsolat.query(
      "INSERT INTO berlet (rendeles_id, ervenyes_kezdet, ervenyes_vege) VALUES (?, ?, ?)",
      [rendelesId, kezdet, vege]
    );

    // vezető + aktív tagok (a vezető sora a tagok közt is lehet → DISTINCT)
    const [birtokosok] = await kapcsolat.query(
      `SELECT c.vezeto_felhasznalo_id AS felhasznalo_id
         FROM rendeles r JOIN csoport c ON c.csoport_id = r.csoport_id
        WHERE r.rendeles_id = ?
       UNION
       SELECT t.felhasznalo_id
         FROM rendeles r JOIN csoport_tagok t ON t.csoport_id = r.csoport_id
        WHERE r.rendeles_id = ? AND t.tag_allapot = 'aktiv'`,
      [rendelesId, rendelesId]
    );

    for (const b of birtokosok) {
      await kapcsolat.query(
        "INSERT INTO felhasznalo_berlet (felhasznalo_id, berlet_id, qr_token) VALUES (?, ?, ?)",
        [b.felhasznalo_id, berlet.insertId, crypto.randomUUID()]
      );
    }

    if (!kulsoKapcsolat) await kapcsolat.commit();
    return { berlet_id: berlet.insertId, birtokosok_szama: birtokosok.length };
  } catch (err) {
    if (!kulsoKapcsolat) await kapcsolat.rollback();
    throw err;
  } finally {
    if (!kulsoKapcsolat) kapcsolat.release();
  }
}

// ---------------------------------------------------------------------
//  QR-kód e-mailek: a bérlet minden birtokosa a SAJÁT kódját kapja.
//  A QR-ba ugyanaz a qr_token kerül, amit a beolvasas.js a kapunál ellenőriz.
//  Egy címzett hibája nem állítja meg a többit. A tranzakció UTÁN kell hívni.
// ---------------------------------------------------------------------
async function qrEmailekKuldese(berletId) {
  const [birtokosok] = await pool.query(
    `SELECT f.email, CONCAT(f.vezeteknev, ' ', f.keresztnev) AS nev, fb.qr_token,
            b.ervenyes_kezdet, b.ervenyes_vege, b.rendeles_id, c.csoport_nev
       FROM felhasznalo_berlet fb
       JOIN felhasznalo f ON f.felhasznalo_id = fb.felhasznalo_id
       JOIN berlet   b    ON b.berlet_id      = fb.berlet_id
       JOIN rendeles r    ON r.rendeles_id    = b.rendeles_id
       JOIN csoport  c    ON c.csoport_id     = r.csoport_id
      WHERE fb.berlet_id = ?`,
    [berletId]
  );
  if (!birtokosok.length) return;

  const [teruletek] = await pool.query(
    `SELECT CONCAT(l.megnevezes, ' – ', t.terulet_megnevezes) AS nev
       FROM rendeles_teruletei rt
       JOIN latvanyossag_terulet t ON t.terulet_id      = rt.terulet_id
       JOIN latvanyossag         l ON l.latvanyossag_id = t.latvanyossag_id
      WHERE rt.rendeles_id = ?
      ORDER BY l.megnevezes, t.terulet_megnevezes`,
    [birtokosok[0].rendeles_id]
  );
  const teruletNevek = teruletek.map((t) => t.nev);

  let hibak = 0;
  for (const b of birtokosok) {
    try {
      await qrEmail({
        email: b.email,
        nev: b.nev,
        qrToken: b.qr_token,
        csoportNev: b.csoport_nev,
        berlet: { kezdet: b.ervenyes_kezdet, vege: b.ervenyes_vege },
        teruletek: teruletNevek,
      });
    } catch (err) {
      hibak++;
      console.error(`QR e-mail hiba (berlet_id=${berletId}, ${b.email}):`, err.message);
    }
  }
  if (hibak) throw new Error(`${hibak} / ${birtokosok.length} QR e-mail nem ment ki`);
}

// ---------- BÉRLET LÉTREHOZÁSA (csak a vezető) ----------
// Body: { rendeles_id, ervenyes_kezdet, ervenyes_vege }   (pl. "2026-11-01 08:00")
router.post("/", async (req, res) => {
  try {
    const { rendeles_id, ervenyes_kezdet, ervenyes_vege } = req.body || {};

    if (!rendeles_id || !ervenyes_kezdet || !ervenyes_vege) {
      return res.status(400).json({ error: "Hiányzó mezők" });
    }
    if (!joId(rendeles_id)) {
      return res.status(400).json({ error: "Hibás rendelés azonosító" });
    }
    const kezdet = new Date(ervenyes_kezdet);
    const vege = new Date(ervenyes_vege);
    if (isNaN(kezdet) || isNaN(vege)) return res.status(400).json({ error: "Érvénytelen dátum" });
    if (vege < kezdet) return res.status(400).json({ error: "A vége nem lehet a kezdet előtt" });

    const [sorok] = await pool.query(
      `SELECT r.allapot, c.vezeto_felhasznalo_id, c.allapot AS csoport_allapot,
              (SELECT COUNT(*) FROM berlet b WHERE b.rendeles_id = r.rendeles_id) AS van_berlet
         FROM rendeles r JOIN csoport c ON c.csoport_id = r.csoport_id
        WHERE r.rendeles_id = ?`,
      [rendeles_id]
    );
    const rendeles = sorok[0];

    if (!rendeles || rendeles.csoport_allapot === "torolt") {
      return res.status(404).json({ error: "Nincs ilyen rendelés" });
    }
    if (rendeles.vezeto_felhasznalo_id !== req.user.id) {
      return res.status(403).json({ error: "Csak a csoport vezetője indíthatja a vásárlást" });
    }
    if (rendeles.allapot !== "kifizetve") return res.status(409).json({ error: "A rendelés még nincs kifizetve" });
    if (rendeles.van_berlet) return res.status(409).json({ error: "Ehhez a rendeléshez már van bérlet" });

    const eredmeny = await berletLetrehozas(rendeles_id, ervenyes_kezdet, ervenyes_vege);
    hatterben(qrEmailekKuldese(eredmeny.berlet_id), `QR-kódok: berlet_id=${eredmeny.berlet_id}`);
    res.status(201).json(eredmeny);
  } catch (err) {
    hibaValasz(res, err);
  }
});

// ---------- SAJÁT BÉRLETEIM ----------
router.get("/", async (req, res) => {
  try {
    await allapotFrissites();

    const [sorok] = await pool.query(
      `SELECT b.berlet_id, b.vasarlas_datum, b.ervenyes_kezdet, b.ervenyes_vege, b.allapot,
              c.csoport_id, c.csoport_nev,
              ${MEG_TAG_SQL} AS meg_tag,
              (${MEG_TAG_SQL} AND b.allapot = 'aktiv') AS hasznalhato
         FROM felhasznalo_berlet fb
         JOIN berlet   b ON b.berlet_id   = fb.berlet_id
         JOIN rendeles r ON r.rendeles_id = b.rendeles_id
         JOIN csoport  c ON c.csoport_id  = r.csoport_id
        WHERE fb.felhasznalo_id = ?
        ORDER BY b.ervenyes_kezdet DESC`,
      [req.user.id]
    );
    res.json(sorok);
  } catch (err) {
    hibaValasz(res, err);
  }
});

// ---------- EGY BÉRLET RÉSZLETEI ----------
// Melyik látványosság mely területeire érvényes. A vezető a birtokosokat is látja.
router.get("/:id", async (req, res) => {
  try {
    if (!joId(req.params.id)) return res.status(400).json({ error: "Hibás azonosító" });

    await allapotFrissites();

const [sorok] = await pool.query(
  `SELECT b.*, c.csoport_id, c.csoport_nev, c.vezeto_felhasznalo_id,
          v.vezeteknev  AS vezeto_vezeteknev,
          v.keresztnev  AS vezeto_keresztnev,
          me.vezeteknev AS sajat_vezeteknev,
          me.keresztnev AS sajat_keresztnev
     FROM berlet b
     JOIN rendeles   r  ON r.rendeles_id = b.rendeles_id
     JOIN csoport    c  ON c.csoport_id  = r.csoport_id
     JOIN felhasznalo v  ON v.felhasznalo_id  = c.vezeto_felhasznalo_id
     JOIN felhasznalo me ON me.felhasznalo_id = ?
    WHERE b.berlet_id = ?
      AND (c.vezeto_felhasznalo_id = ?
           OR EXISTS (SELECT 1 FROM felhasznalo_berlet fb
                       WHERE fb.berlet_id = b.berlet_id AND fb.felhasznalo_id = ?))`,
  [req.user.id, req.params.id, req.user.id, req.user.id]
);
    if (!sorok.length) return res.status(404).json({ error: "Nincs ilyen bérlet" });
    const berlet = sorok[0];

    const [teruletek] = await pool.query(
      `SELECT l.latvanyossag_id, l.megnevezes AS latvanyossag,
              t.terulet_id, t.terulet_megnevezes, t.terulet_ar
         FROM rendeles_teruletei rt
         JOIN latvanyossag_terulet t ON t.terulet_id      = rt.terulet_id
         JOIN latvanyossag         l ON l.latvanyossag_id = t.latvanyossag_id
        WHERE rt.rendeles_id = ?
        ORDER BY l.megnevezes, t.terulet_megnevezes`,
      [berlet.rendeles_id]
    );

    let birtokosok;
    if (berlet.vezeto_felhasznalo_id === req.user.id) {
      [birtokosok] = await pool.query(
        `SELECT f.felhasznalo_id, f.vezeteknev, f.keresztnev, ${MEG_TAG_SQL} AS meg_tag
           FROM felhasznalo_berlet fb
           JOIN felhasznalo f ON f.felhasznalo_id = fb.felhasznalo_id
           JOIN berlet   b ON b.berlet_id   = fb.berlet_id
           JOIN rendeles r ON r.rendeles_id = b.rendeles_id
           JOIN csoport  c ON c.csoport_id  = r.csoport_id
          WHERE fb.berlet_id = ?
          ORDER BY f.vezeteknev, f.keresztnev`,
        [berlet.berlet_id]
      );
    }

    res.json({ ...berlet, teruletek, birtokosok });
  } catch (err) {
    hibaValasz(res, err);
  }
});

// ---------- SAJÁT QR TOKEN ----------
// A frontend rajzolja ki belőle a QR kódot.
router.get("/:id/qr", async (req, res) => {
  try {
    if (!joId(req.params.id)) return res.status(400).json({ error: "Hibás azonosító" });

    await allapotFrissites();

    const [sorok] = await pool.query(
      `SELECT fb.qr_token, b.allapot, ${MEG_TAG_SQL} AS meg_tag
         FROM felhasznalo_berlet fb
         JOIN berlet   b ON b.berlet_id   = fb.berlet_id
         JOIN rendeles r ON r.rendeles_id = b.rendeles_id
         JOIN csoport  c ON c.csoport_id  = r.csoport_id
        WHERE fb.berlet_id = ? AND fb.felhasznalo_id = ?`,
      [req.params.id, req.user.id]
    );
    if (!sorok.length) return res.status(404).json({ error: "Nincs ilyen bérleted" });

    const sor = sorok[0];
    if (!sor.meg_tag) return res.status(403).json({ error: "Kiléptél a csoportból, a bérlet nem használható" });
    if (sor.allapot === "lejart") return res.status(403).json({ error: "A bérlet lejárt" });

    res.json({ qr_token: sor.qr_token, allapot: sor.allapot });
  } catch (err) {
    hibaValasz(res, err);
  }
});

module.exports = router;
module.exports.berletLetrehozas = berletLetrehozas;
module.exports.qrEmailekKuldese = qrEmailekKuldese;