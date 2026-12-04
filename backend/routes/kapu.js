// =====================================================================
//  routes/kapu.js – a kapurendszer kiegészítései (a beolvasas.js mellé)
//
//  A belépés / kilépés továbbra is a meglévő végpontokkal megy:
//    GET  /api/beolvasas/qr/:qrToken   ellenőrzés
//    POST /api/beolvasas               belépés
//    PUT  /api/beolvasas/kilepes       kilépés
//  Ez a fájl csak azt adja hozzá, ami még hiányzott:
//
//  GET  /api/kapu/allapot              dolgozo, LA: a saját látványosság + nyitva van-e most
//  POST /api/kapu/belepes-utan         dolgozo: { naplo_id } sikeres belépés után – ha a
//                                      látogató MÁSIK látványosságnál még bent volt, ott
//                                      automatikusan kiléptetjük (és megjegyezzük)
//  POST /api/kapu/illetektelen         dolgozo: { qr_token } kilépési kísérlet ott, ahol a
//                                      látogató nincs bent → "Illetéktelen QR használat" sor
//  POST /api/kapu/elutasitas           dolgozo: { qr_token, ok } a dolgozó elutasítja a belépést
//                                      (pl. nem tudja igazolni a kedvezményt) – az ok rögzül
//  GET  /api/kapu/bent                 dolgozo, LA: aki most bent van (+ zárás után jelzés)
//  PUT  /api/kapu/:naploId/kezi-kilepes dolgozo, LA: { indok } kézi kiléptetés (engedélyezés)
//  GET  /api/kapu/figyelmeztetesek     dolgozo, LA: illetéktelen használat, automatikus
//                                      kiléptetések (mindkét érintett látványosság látja)
//
//  A látványosság MINDIG a bejelentkezett felhasználó aktív beosztásából jön.
//  Adatbázis-változás nincs: a megjegyzések a meglévő elutasitas_oka mezőbe kerülnek.
// =====================================================================
const express = require("express");
const pool = require("../config/db");
const auth = require("../middleware/auth");
const authorize = require("../middleware/authorize");
const { hibaValasz } = require("../utils/hiba");
const { joId } = require("../utils/ellenorzes");

const router = express.Router();
router.use(auth, authorize("dolgozo", "latvanyossag_admin"));

const ILLETEKTELEN = "Illetéktelen QR használat";
const AUTOMATIKUS = "Automatikusan kiléptetve";
const KEZI = "Kézi kiléptetés";

// A bejelentkezett felhasználó aktív beosztása (vagy undefined)
async function sajatBeosztas(felhasznaloId) {
  const [sorok] = await pool.query(
    `SELECT b.beosztas_id, b.latvanyossag_id, l.megnevezes AS latvanyossag, l.tartozkodasi_cim
       FROM beosztas b JOIN latvanyossag l ON l.latvanyossag_id = b.latvanyossag_id
      WHERE b.felhasznalo_id = ? AND b.kilepett_datum IS NULL LIMIT 1`,
    [felhasznaloId]
  );
  return sorok[0];
}

async function beosztasKell(req, res) {
  const b = await sajatBeosztas(req.user.id);
  if (!b) res.status(403).json({ error: "Nincs aktív látványosság beosztásod" });
  return b;
}

// A mai nap nyitvatartása és hogy most nyitva van-e
async function maiAllapot(latvanyossagId) {
  const [zarva] = await pool.query(
    `SELECT indok, kezdo_datum, vege_datum FROM zarva_tartas
      WHERE latvanyossag_id = ? AND NOW() BETWEEN kezdo_datum AND vege_datum LIMIT 1`,
    [latvanyossagId]
  );
  const [nap] = await pool.query(
    `SELECT nap_neve, allapot, TIME_FORMAT(kezdet_ora, '%H:%i') AS kezdet, TIME_FORMAT(vege_ora, '%H:%i') AS vege,
            CURTIME() BETWEEN kezdet_ora AND vege_ora AS nyitva_most,
            CURTIME() > vege_ora AS zaras_utan
       FROM nyitvatartas
      WHERE latvanyossag_id = ?
        AND nap_neve = ELT(WEEKDAY(NOW()) + 1, 'Hétfő','Kedd','Szerda','Csütörtök','Péntek','Szombat','Vasárnap')`,
    [latvanyossagId]
  );
  const mai = nap[0] || null;
  let nyitva = true;
  let ok = null;
  if (zarva.length) {
    nyitva = false;
    ok = `Rendkívüli zárva tartás${zarva[0].indok ? `: ${zarva[0].indok}` : ""}`;
  } else if (mai && mai.allapot === "zárva") {
    nyitva = false;
    ok = "Ma zárva tart";
  } else if (mai && mai.kezdet && mai.vege && !mai.nyitva_most) {
    nyitva = false;
    ok = "Nyitvatartási időn kívül";
  }
  return {
    nyitva,
    ok,
    mai_nyitvatartas: mai ? { nap: mai.nap_neve, allapot: mai.allapot, kezdet: mai.kezdet, vege: mai.vege } : null,
    zarva_tartas: zarva[0] || null,
    // zárás után vagyunk-e (a bent maradtak jelzéséhez)
    zaras_utan: Boolean(zarva.length || (mai && (mai.allapot === "zárva" || mai.zaras_utan))),
  };
}

// ---------- ÁLLAPOT ----------
router.get("/allapot", async (req, res) => {
  try {
    const b = await beosztasKell(req, res);
    if (!b) return;
    res.json({
      latvanyossag_id: b.latvanyossag_id,
      latvanyossag: b.latvanyossag,
      tartozkodasi_cim: b.tartozkodasi_cim,
      ...(await maiAllapot(b.latvanyossag_id)),
    });
  } catch (err) {
    hibaValasz(res, err);
  }
});

// ---------- SIKERES BELÉPÉS UTÁN: kiléptetés a MÁSIK látványosságból ----------
// Body: { naplo_id }  – a POST /api/beolvasas válaszában kapott azonosító
router.post("/belepes-utan", authorize("dolgozo"), async (req, res) => {
  try {
    const b = await beosztasKell(req, res);
    if (!b) return;
    const naploId = (req.body || {}).naplo_id;
    if (!joId(naploId)) return res.status(400).json({ error: "Hibás naplo_id" });

    const [sajat] = await pool.query(
      `SELECT felhasznalo_berlet_id FROM beolvasas_naplozas
        WHERE naplo_id = ? AND latvanyossag_id = ? AND validalas_eredmeny_QR = 'elfogadva'`,
      [naploId, b.latvanyossag_id]
    );
    if (!sajat.length) return res.status(404).json({ error: "Nincs ilyen belépés ennél a látványosságnál" });

    // A látogató más látványosságnál nyitva maradt belépései
    const [nyitottak] = await pool.query(
      `SELECT n.naplo_id, n.latvanyossag_id, l.megnevezes AS latvanyossag
         FROM beolvasas_naplozas n JOIN latvanyossag l ON l.latvanyossag_id = n.latvanyossag_id
        WHERE n.felhasznalo_berlet_id = ? AND n.latvanyossag_id <> ?
          AND n.validalas_eredmeny_QR = 'elfogadva' AND n.kilepes_ideje IS NULL`,
      [sajat[0].felhasznalo_berlet_id, b.latvanyossag_id]
    );
    for (const ny of nyitottak) {
      await pool.query(
        `UPDATE beolvasas_naplozas
            SET kilepes_ideje = NOW(),
                elutasitas_oka = CONCAT(?, ' – belépett ide: ', ?, ' (', DATE_FORMAT(NOW(), '%Y-%m-%d %H:%i'), ')')
          WHERE naplo_id = ? AND kilepes_ideje IS NULL`,
        [AUTOMATIKUS, b.latvanyossag, ny.naplo_id]
      );
    }
    res.json({
      kileptetve: nyitottak.map((n) => n.latvanyossag),
      message: nyitottak.length
        ? `A látogató automatikusan kiléptetve innen: ${nyitottak.map((n) => n.latvanyossag).join(", ")}`
        : "Nem volt nyitott belépése máshol",
    });
  } catch (err) {
    hibaValasz(res, err);
  }
});

// ---------- ILLETÉKTELEN HASZNÁLAT: kilépés ott, ahol nincs bent ----------
// Body: { qr_token }
router.post("/illetektelen", authorize("dolgozo"), async (req, res) => {
  try {
    const b = await beosztasKell(req, res);
    if (!b) return;
    const qr = (req.body || {}).qr_token;
    if (!qr) return res.status(400).json({ error: "Hiányzó QR token" });

    const [fb] = await pool.query("SELECT felhasznalo_berlet_id FROM felhasznalo_berlet WHERE qr_token = ?", [qr]);
    if (!fb.length) return res.status(404).json({ error: "Ismeretlen QR kód" });
    const fbId = fb[0].felhasznalo_berlet_id;

    // Hol volt / van bent a látogató? (a kivizsgáláshoz)
    const [elozo] = await pool.query(
      `SELECT n.latvanyossag_id, l.megnevezes AS latvanyossag, n.kilepes_ideje, n.elutasitas_oka
         FROM beolvasas_naplozas n JOIN latvanyossag l ON l.latvanyossag_id = n.latvanyossag_id
        WHERE n.felhasznalo_berlet_id = ? AND n.validalas_eredmeny_QR = 'elfogadva'
        ORDER BY n.belepes_ideje DESC LIMIT 1`,
      [fbId]
    );
    let reszlet = "kilépési kísérlet nyitott belépés nélkül";
    if (elozo.length) {
      const e = elozo[0];
      reszlet += e.kilepes_ideje
        ? `; utolsó belépése: ${e.latvanyossag}${e.elutasitas_oka && e.elutasitas_oka.startsWith(AUTOMATIKUS) ? ` (${e.elutasitas_oka})` : ""}`
        : `; jelenleg bent van itt: ${e.latvanyossag}`;
    }

    const [uj] = await pool.query(
      `INSERT INTO beolvasas_naplozas
         (felhasznalo_berlet_id, latvanyossag_id, kilepes_ideje, validalas_eredmeny_QR, beosztas_id, elutasitas_oka)
       VALUES (?, ?, NOW(), 'elutasitva', ?, ?)`,
      [fbId, b.latvanyossag_id, b.beosztas_id, `${ILLETEKTELEN}: ${reszlet}`]
    );
    res.status(201).json({ naplo_id: uj.insertId, message: `${ILLETEKTELEN} rögzítve`, reszlet });
  } catch (err) {
    hibaValasz(res, err);
  }
});

// ---------- A DOLGOZÓ ELUTASÍTJA A BELÉPÉST (pl. nem tudja igazolni a kedvezményt) ----------
// Body: { qr_token, ok }  → 'elutasitva' sor a megadott okkal
router.post("/elutasitas", authorize("dolgozo"), async (req, res) => {
  try {
    const b = await beosztasKell(req, res);
    if (!b) return;
    const { qr_token, ok } = req.body || {};
    const indok = typeof ok === "string" ? ok.trim() : "";
    if (!qr_token) return res.status(400).json({ error: "Hiányzó QR token" });
    if (!indok) return res.status(400).json({ error: "Az elutasítás okát meg kell adni" });
    if (indok.length > 255) return res.status(400).json({ error: "Az ok legfeljebb 255 karakter lehet" });

    const [fb] = await pool.query("SELECT felhasznalo_berlet_id FROM felhasznalo_berlet WHERE qr_token = ?", [qr_token]);
    if (!fb.length) return res.status(404).json({ error: "Ismeretlen QR kód" });

    const [uj] = await pool.query(
      `INSERT INTO beolvasas_naplozas (felhasznalo_berlet_id, latvanyossag_id, validalas_eredmeny_QR, beosztas_id, elutasitas_oka)
       VALUES (?, ?, 'elutasitva', ?, ?)`,
      [fb[0].felhasznalo_berlet_id, b.latvanyossag_id, b.beosztas_id, `Dolgozó elutasította: ${indok}`]
    );
    res.status(201).json({ naplo_id: uj.insertId, message: "Az elutasítás rögzítve" });
  } catch (err) {
    hibaValasz(res, err);
  }
});

// ---------- AKIK MOST BENT VANNAK ----------
router.get("/bent", async (req, res) => {
  try {
    const b = await beosztasKell(req, res);
    if (!b) return;
    const allapot = await maiAllapot(b.latvanyossag_id);
    const [sorok] = await pool.query(
      `SELECT n.naplo_id, n.belepes_ideje, f.vezeteknev, f.keresztnev, f.preferalt_kedvezmeny,
              DATE(n.belepes_ideje) < CURDATE() AS korabbi_nap
         FROM beolvasas_naplozas n
         JOIN felhasznalo_berlet fb ON fb.felhasznalo_berlet_id = n.felhasznalo_berlet_id
         JOIN felhasznalo f         ON f.felhasznalo_id         = fb.felhasznalo_id
        WHERE n.latvanyossag_id = ? AND n.validalas_eredmeny_QR = 'elfogadva' AND n.kilepes_ideje IS NULL
        ORDER BY n.belepes_ideje`,
      [b.latvanyossag_id]
    );
    const zarasUtanBent = sorok.filter((s) => allapot.zaras_utan || s.korabbi_nap).length;
    res.json({
      latvanyossag: b.latvanyossag,
      zaras_utan: allapot.zaras_utan,
      figyelmeztetes: zarasUtanBent
        ? `${zarasUtanBent} látogató zárás után is bent van (nem léptették ki). Ellenőrizd, és engedélyezéssel léptesd ki.`
        : null,
      bent: sorok.map((s) => ({ ...s, zaras_utan_bent: Boolean(allapot.zaras_utan || s.korabbi_nap) })),
    });
  } catch (err) {
    hibaValasz(res, err);
  }
});

// ---------- KÉZI KILÉPTETÉS (engedélyezéssel) ----------
// Body: { indok }  – pl. "Elfelejtett kilépni, a kapunál távozott"
router.put("/:naploId/kezi-kilepes", async (req, res) => {
  try {
    const b = await beosztasKell(req, res);
    if (!b) return;
    if (!joId(req.params.naploId)) return res.status(400).json({ error: "Hibás azonosító" });
    const indok = typeof (req.body || {}).indok === "string" ? req.body.indok.trim() : "";
    if (!indok) return res.status(400).json({ error: "A kézi kiléptetéshez indoklás kell" });
    if (indok.length > 255) return res.status(400).json({ error: "Az indoklás legfeljebb 255 karakter lehet" });

    const [en] = await pool.query(
      "SELECT CONCAT(vezeteknev, ' ', keresztnev) AS nev FROM felhasznalo WHERE felhasznalo_id = ?",
      [req.user.id]
    );
    const [eredmeny] = await pool.query(
      `UPDATE beolvasas_naplozas
          SET kilepes_ideje = NOW(), elutasitas_oka = ?
        WHERE naplo_id = ? AND latvanyossag_id = ?
          AND validalas_eredmeny_QR = 'elfogadva' AND kilepes_ideje IS NULL`,
      [`${KEZI} (${en[0] ? en[0].nev : "?"}): ${indok}`, req.params.naploId, b.latvanyossag_id]
    );
    if (!eredmeny.affectedRows) return res.status(404).json({ error: "Nincs ilyen nyitott belépés ennél a látványosságnál" });
    res.json({ message: "A látogató kiléptetve" });
  } catch (err) {
    hibaValasz(res, err);
  }
});

// ---------- FIGYELMEZTETÉSEK (utolsó 7 nap) ----------
// Mindkét érintett látványosság látja: ahol történt, és ahol a látogató aznap volt.
router.get("/figyelmeztetesek", async (req, res) => {
  try {
    const b = await beosztasKell(req, res);
    if (!b) return;
    const [sorok] = await pool.query(
      `SELECT n.naplo_id, n.belepes_ideje, n.kilepes_ideje, n.elutasitas_oka, n.latvanyossag_id,
              l.megnevezes AS latvanyossag, f.vezeteknev, f.keresztnev,
              CASE WHEN n.elutasitas_oka LIKE ? THEN 'illetektelen'
                   WHEN n.elutasitas_oka LIKE ? THEN 'automatikus'
                   ELSE 'kezi' END AS tipus
         FROM beolvasas_naplozas n
         JOIN latvanyossag l        ON l.latvanyossag_id        = n.latvanyossag_id
         JOIN felhasznalo_berlet fb ON fb.felhasznalo_berlet_id = n.felhasznalo_berlet_id
         JOIN felhasznalo f         ON f.felhasznalo_id         = fb.felhasznalo_id
        WHERE n.belepes_ideje >= NOW() - INTERVAL 7 DAY
          AND (n.elutasitas_oka LIKE ? OR n.elutasitas_oka LIKE ? OR n.elutasitas_oka LIKE ?)
          AND (n.latvanyossag_id = ?
               OR (n.elutasitas_oka LIKE ? AND EXISTS (
                     SELECT 1 FROM beolvasas_naplozas m
                      WHERE m.felhasznalo_berlet_id = n.felhasznalo_berlet_id
                        AND m.latvanyossag_id = ?
                        AND DATE(m.belepes_ideje) = DATE(n.belepes_ideje))))
        ORDER BY n.belepes_ideje DESC
        LIMIT 200`,
      [`${ILLETEKTELEN}%`, `${AUTOMATIKUS}%`, `${ILLETEKTELEN}%`, `${AUTOMATIKUS}%`, `${KEZI}%`, b.latvanyossag_id, `${ILLETEKTELEN}%`, b.latvanyossag_id]
    );
    res.json(sorok);
  } catch (err) {
    hibaValasz(res, err);
  }
});

module.exports = router;
