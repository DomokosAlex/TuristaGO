// =====================================================================
//  routes/uzenet.js – körlevél és üzenet a Fő adminnak (CSAK e-mail)
//
//  POST /api/uzenet/korlevel     fo_admin, latvanyossag_admin
//       Body: { targy, szoveg, cimzettek? }
//       - fo_admin: cimzettek = 'latvanyossag_admin' | 'dolgozo' | 'mindketto'
//       - latvanyossag_admin: a címzett MINDIG a saját látványossága aktív dolgozói
//  POST /api/uzenet/fo-adminnak  latvanyossag_admin, dolgozo
//       Body: { targy, szoveg }  → minden Fő admin megkapja
//
//  Semmi nem tárolódik: nincs fájl, nincs új tábla. Az e-mail a Brevón
//  keresztül (services/mailer) megy ki, a válasz megmondja, hány sikerült.
// =====================================================================
const express = require("express");
const pool = require("../config/db");
const auth = require("../middleware/auth");
const authorize = require("../middleware/authorize");
const { hibaValasz } = require("../utils/hiba");
const { uzenetEmail } = require("../services/emailek");
const router = express.Router();
router.use(auth);


// ---------------------------------------------------------------------
//  Segédek
// ---------------------------------------------------------------------
async function felhasznaloAdat(id) {
  const [sorok] = await pool.query(
    "SELECT felhasznalo_id, CONCAT(vezeteknev, ' ', keresztnev) AS nev FROM felhasznalo WHERE felhasznalo_id = ?",
    [id]
  );
  return sorok[0];
}

async function sajatLatvanyossag(felhasznaloId) {
  const [sorok] = await pool.query(
    `SELECT b.latvanyossag_id, l.megnevezes
       FROM beosztas b JOIN latvanyossag l ON l.latvanyossag_id = b.latvanyossag_id
      WHERE b.felhasznalo_id = ? AND b.kilepett_datum IS NULL LIMIT 1`,
    [felhasznaloId]
  );
  return sorok[0];
}

function ellenorzes(body) {
  const targy = typeof body.targy === "string" ? body.targy.trim() : "";
  const szoveg = typeof body.szoveg === "string" ? body.szoveg.trim() : "";
  if (!targy || !szoveg) return { hiba: "A tárgy és az üzenet szövege kötelező" };
  if (targy.length > 200 || szoveg.length > 5000) return { hiba: "Túl hosszú (tárgy ≤ 200, üzenet ≤ 5000 karakter)" };
  return { targy, szoveg };
}

// Minden címzettnek kimegy az e-mail; egy hiba nem állítja meg a többit.
// Visszaadja, hány levél ment ki, és hány nem.
// Minden címzettnek kimegy az e-mail; egy hiba nem állítja meg a többit.
// Visszaadja, hány levél ment ki, és hány nem.
async function emailKuldes({ kuldo, targy, szoveg, cimzettek }) {
  const eredmenyek = await Promise.allSettled(
    cimzettek.map((c) =>
      uzenetEmail({
        email: c.email,
        nev: c.nev,
        kuldoNev: kuldo.nev,
        kuldoSzerep: kuldo.szerepkor,
        targy,
        szoveg,
      })
    )
  );

  let elkuldve = 0;
  eredmenyek.forEach((e, i) => {
    if (e.status === "fulfilled") elkuldve++;
    else console.error(`Üzenet e-mail hiba (${cimzettek[i].email}):`, e.reason && e.reason.message);
  });
  return { elkuldve, sikertelen: cimzettek.length - elkuldve };
}

function valasz(res, eredmeny, sikerSzoveg) {
  if (eredmeny.elkuldve === 0) {
    return res.status(502).json({ error: "Az e-mail küldése nem sikerült, próbáld újra később." });
  }
  const resz = eredmeny.sikertelen ? ` (${eredmeny.sikertelen} címzettnek nem sikerült)` : "";
  res.status(201).json({ ...eredmeny, message: `${sikerSzoveg}${resz}` });
}

// ---------- KÖRLEVÉL ----------
router.post("/korlevel", authorize("fo_admin", "latvanyossag_admin"), async (req, res) => {
  try {
    const adat = ellenorzes(req.body || {});
    if (adat.hiba) return res.status(400).json({ error: adat.hiba });

    const kuldo = await felhasznaloAdat(req.user.id);
    let cimzettek;

    if (req.user.szerepkor === "fo_admin") {
      const csoport = (req.body || {}).cimzettek;
      const szerepek = { latvanyossag_admin: ["latvanyossag_admin"], dolgozo: ["dolgozo"], mindketto: ["latvanyossag_admin", "dolgozo"] }[csoport];
      if (!szerepek) return res.status(400).json({ error: "Válaszd ki a címzetteket: latvanyossag_admin, dolgozo vagy mindketto" });
      [cimzettek] = await pool.query(
        `SELECT f.felhasznalo_id, f.email, CONCAT(f.vezeteknev, ' ', f.keresztnev) AS nev
           FROM felhasznalo f
           JOIN szerepkor s ON s.szerepkor_id = f.szerepkor_id
          WHERE s.megnevezes IN (?) AND f.aktiv = 1
            AND EXISTS (SELECT 1 FROM beosztas b WHERE b.felhasznalo_id = f.felhasznalo_id AND b.kilepett_datum IS NULL)`,
        [szerepek]
      );
    } else {
      // Látványosság admin: CSAK a saját látványossága dolgozói – a kliens nem választhat
      const latvanyossag = await sajatLatvanyossag(req.user.id);
      if (!latvanyossag) return res.status(403).json({ error: "Nincs aktív látványosság beosztásod" });
      [cimzettek] = await pool.query(
        `SELECT f.felhasznalo_id, f.email, CONCAT(f.vezeteknev, ' ', f.keresztnev) AS nev
           FROM beosztas b
           JOIN felhasznalo f ON f.felhasznalo_id = b.felhasznalo_id
           JOIN szerepkor s   ON s.szerepkor_id   = f.szerepkor_id
          WHERE b.latvanyossag_id = ? AND b.kilepett_datum IS NULL
            AND s.megnevezes = 'dolgozo' AND f.aktiv = 1`,
        [latvanyossag.latvanyossag_id]
      );
    }

    if (!cimzettek.length) return res.status(409).json({ error: "Nincs egy címzett sem a kiválasztott csoportban" });

    const eredmeny = await emailKuldes({
      kuldo: { nev: kuldo.nev, szerepkor: req.user.szerepkor },
      targy: adat.targy,
      szoveg: adat.szoveg,
      cimzettek,
    });
    valasz(res, eredmeny, `Körlevél elküldve ${eredmeny.elkuldve} címzettnek.`);
  } catch (err) {
    hibaValasz(res, err);
  }
});

// ---------- ÜZENET A FŐ ADMINNAK ----------
router.post("/fo-adminnak", authorize("latvanyossag_admin", "dolgozo"), async (req, res) => {
  try {
    const adat = ellenorzes(req.body || {});
    if (adat.hiba) return res.status(400).json({ error: adat.hiba });

    const kuldo = await felhasznaloAdat(req.user.id);
    const [cimzettek] = await pool.query(
      `SELECT f.felhasznalo_id, f.email, CONCAT(f.vezeteknev, ' ', f.keresztnev) AS nev
         FROM felhasznalo f JOIN szerepkor s ON s.szerepkor_id = f.szerepkor_id
        WHERE s.megnevezes = 'fo_admin' AND f.aktiv = 1`
    );
    if (!cimzettek.length) return res.status(409).json({ error: "Nincs Fő admin a rendszerben" });

    const eredmeny = await emailKuldes({
      kuldo: { nev: kuldo.nev, szerepkor: req.user.szerepkor },
      targy: adat.targy,
      szoveg: adat.szoveg,
      cimzettek,
    });
    valasz(res, eredmeny, "Az üzenet elküldve a Fő adminnak.");
  } catch (err) {
    hibaValasz(res, err);
  }
});

router.post("/latvanyossag-adminnak", authorize("dolgozo"), async (req, res) => {
  try {
    const adat = ellenorzes(req.body || {});
    if (adat.hiba) return res.status(400).json({ error: adat.hiba });

    const kuldo = await felhasznaloAdat(req.user.id);

    // A címzett MINDIG a dolgozó saját látványosságának admin(ja) – a kliens nem választhat
    const latvanyossag = await sajatLatvanyossag(req.user.id);
    if (!latvanyossag) return res.status(403).json({ error: "Nincs aktív látványosság beosztásod" });

    const [cimzettek] = await pool.query(
      `SELECT f.felhasznalo_id, f.email, CONCAT(f.vezeteknev, ' ', f.keresztnev) AS nev
         FROM beosztas b
         JOIN felhasznalo f ON f.felhasznalo_id = b.felhasznalo_id
         JOIN szerepkor s   ON s.szerepkor_id   = f.szerepkor_id
        WHERE b.latvanyossag_id = ? AND b.kilepett_datum IS NULL
          AND s.megnevezes = 'latvanyossag_admin' AND f.aktiv = 1`,
      [latvanyossag.latvanyossag_id]
    );
    if (!cimzettek.length) return res.status(409).json({ error: "Nincs látványosság admin a látványosságodnál" });

    const eredmeny = await emailKuldes({
      kuldo: { nev: kuldo.nev, szerepkor: req.user.szerepkor },
      targy: adat.targy,
      szoveg: adat.szoveg,
      cimzettek,
    });
    valasz(res, eredmeny, "Az üzenet elküldve a látványosság adminnak.");
  } catch (err) {
    hibaValasz(res, err);
  }
});
module.exports = router;