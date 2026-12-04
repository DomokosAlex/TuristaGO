// =====================================================================
//  routes/csoport.js - Csoportok, tagok, meghívók (turista)
//
//  GET    /api/csoport                          saját csoportjaim (vezető vagy aktív tag)
//  GET    /api/csoport/meghivok                 függőben lévő meghívóim
//  GET    /api/csoport/:id                      csoport adatai + tagok
//  POST   /api/csoport                          új csoport (a létrehozó a vezető)
//  PUT    /api/csoport/:id                      átnevezés                     (vezető)
//  PUT    /api/csoport/:id/archivalas           archiválás                    (vezető)
//  DELETE /api/csoport/:id                      megszüntetés: állapot 'torolt' (vezető, fo_admin)
//  POST   /api/csoport/:id/tagok                tag meghívása email alapján   (vezető)
//  DELETE /api/csoport/:id/tagok/:felhasznaloId tag kiléptetése               (vezető)
//  PUT    /api/csoport/:id/meghivo              meghívó elfogadása / elutasítása (meghívott, az alkalmazásból)
//  GET    /api/csoport/meghivo/valasz           válasz a meghívó LEVÉLBŐL (nyilvános, token a linkben)
//  POST   /api/csoport/meghivo/valasz           ugyanez megerősítő oldalról (csak MEGHIVO_MEGEROSITES=igen esetén)
//  PUT    /api/csoport/:id/kilepes              saját kilépés                 (tag)
//  PUT    /api/csoport/:id/vezeto               vezetői szerep átadása        (vezető)
//
//  Áttekintés:
//   - A vezető kezeli a csoportot: átnevezés, tagok meghívása / kiléptetése,
//     vezetői szerep átadása egy aktív tagnak, rendelés (látványosság, terület).
//   - A tagok csak a saját kedvezménytípusukat választják (felhasznalo.preferalt_kedvezmeny),
//     és maguk is kiléphetnek. A meghívott elfogadhatja vagy elutasíthatja a meghívót.
//   - Csoport állapotai: aktiv / archivalt / torolt;
//     tagság állapotai: aktiv / fuggoben / kilepett / elutasitott.
//
//  E-mailes meghívó:
//   - Meghíváskor a meghívott levelet kap "Elfogadom" / "Elutasítom" gombbal
//     (services/emailek.js → meghivoEmail, háttérben).
//   - A gombok egy egyszer használatos, MEGHIVO_LEJARAT_NAP napig (alap: 7) érvényes
//     tokent visznek; az adatbázisban csak a hash-e van (csoport_tagok.meghivo_token_hash).
//   - A levélből adott válasz UGYANAZOKAT a szabályokat követi, mint az alkalmazásból
//     adott (meghivoValaszRogzites), az eredményt a backend egy HTML oldalon mutatja.
//   - Bármelyik úton születik válasz, illetve kiléptetéskor / megszüntetéskor a token
//     érvénytelen lesz. Újrameghívás új tokent (és új levelet) ad.
//   - MEGHIVO_MEGEROSITES=igen: a link előbb egy megerősítő oldalt nyit, és csak az ott
//     megnyomott gomb (POST) rögzíti a választ – ha egy levelező linkellenőrzője
//     "megnyomná" helyetted a gombot. Alapból kikapcsolva: a gomb egyből válaszol.
//
//  Szabályok:
//   - A vezető NEM szerepel a csoport_tagok táblában (a csoport.vezeto_felhasznalo_id jelöli).
//   - Semmi nem törlődik: a csoport és a tagság csak állapotot vált.
//     Kivétel: vezetés átadásakor az új vezető csoport_tagok sora törlődik.
//   - A 'torolt' csoportot senki nem látja, de az adatbázisban megmarad.
//   - 'egyeni' csoportba nem lehet meghívni senkit.
//   - 'egyeni' csoportot csak a regisztráció hoz létre (auth.js), a POST csak 'csoportos'-t.
//   - Amíg a csoportnak ÉLŐ bérlete van, nem lehet új tagot felvenni.
//   - A vezető nem léphet ki: előbb átadja a vezetést vagy megszünteti a csoportot.
//   - A kedvezményt a felhasznalo.preferalt_kedvezmeny adja,
//     a látványosság/terület választás a rendeles.js-ben, a fizetés a rendeles_fizetes.js-ben van.
// =====================================================================
const express = require("express");
const crypto = require("crypto");
const pool = require("../config/db");
const auth = require("../middleware/auth");
const authorize = require("../middleware/authorize");
const { hibaValasz } = require("../utils/hiba");
const { joId, joEmail } = require("../utils/ellenorzes");
const { hash } = require("../utils/token");
const { meghivoEmail, hatterben } = require("../services/emailek");
const { eredmenyOldal, megerositoOldal } = require("../services/htmlOldalak");

const router = express.Router();

const KATEGORIAK = ["egyeni", "csoportos"];
const VALASZOK = ["elfogad", "elutasit"];

// ---------------------------------------------------------------------
//  Segédfüggvények
// ---------------------------------------------------------------------

// A csoport (ha nem törölt), különben undefined
async function csoportBetolt(csoportId) {
  const [sorok] = await pool.query(
    "SELECT * FROM csoport WHERE csoport_id = ? AND allapot <> 'torolt'",
    [csoportId]
  );
  return sorok[0];
}

// A felhasználó tagsági állapota a csoportban (pl. 'aktiv'), vagy null
async function tagAllapot(csoportId, felhasznaloId) {
  const [sorok] = await pool.query(
    "SELECT tag_allapot FROM csoport_tagok WHERE csoport_id = ? AND felhasznalo_id = ?",
    [csoportId, felhasznaloId]
  );
  return sorok.length ? sorok[0].tag_allapot : null;
}

// Van-e a csoportnak éppen érvényes (élő) bérlete?
async function vanEloBerlet(csoportId) {
  const [sorok] = await pool.query(
    `SELECT 1
       FROM berlet b
       JOIN rendeles r ON r.rendeles_id = b.rendeles_id
      WHERE r.csoport_id = ?
        AND b.allapot <> 'lejart'
        AND NOW() BETWEEN b.ervenyes_kezdet AND b.ervenyes_vege
      LIMIT 1`,
    [csoportId]
  );
  return sorok.length > 0;
}

// Új meghívó token: a nyers token a levélbe megy, az adatbázisba csak a hash-e
function ujMeghivoToken() {
  const token = crypto.randomBytes(32).toString("hex");
  const napok = Number(process.env.MEGHIVO_LEJARAT_NAP) || 7;
  const lejarat = new Date(Date.now() + napok * 24 * 60 * 60 * 1000);
  return { token, tokenHash: hash(token), lejarat };
}

// ---------------------------------------------------------------------
//  A meghívóra adott válasz rögzítése – KÖZÖS az alkalmazásból (PUT /:id/meghivo)
//  és a levélből (GET/POST /meghivo/valasz) érkező válasznak.
//  Visszaad: { status, message } siker esetén, { status, error } hibánál.
//  Sikeres válasz után a meghívó token érvénytelen lesz.
// ---------------------------------------------------------------------
async function meghivoValaszRogzites(csoportId, felhasznaloId, valasz) {
  const csoport = await csoportBetolt(csoportId);
  if (!csoport || csoport.allapot !== "aktiv") {
    return { status: 404, error: "Ez a csoport már nem aktív, a meghívó nem érvényes." };
  }
  if ((await tagAllapot(csoport.csoport_id, felhasznaloId)) !== "fuggoben") {
    return { status: 404, error: "Nincs függőben lévő meghívód ebbe a csoportba (lehet, hogy már válaszoltál)." };
  }

  if (valasz === "elutasit") {
    await pool.query(
      `UPDATE csoport_tagok
          SET tag_allapot = 'elutasitott', meghivo_token_hash = NULL, meghivo_lejarat = NULL
        WHERE csoport_id = ? AND felhasznalo_id = ?`,
      [csoport.csoport_id, felhasznaloId]
    );
    return { status: 200, message: "Meghívó elutasítva", csoport_nev: csoport.csoport_nev };
  }

  if (await vanEloBerlet(csoport.csoport_id)) {
    return { status: 409, error: "Amíg a csoport bérlete érvényes, nem lehet csatlakozni" };
  }

  await pool.query(
    `UPDATE csoport_tagok
        SET tag_allapot = 'aktiv', csatlakozasi_ido = NOW(), meghivo_token_hash = NULL, meghivo_lejarat = NULL
      WHERE csoport_id = ? AND felhasznalo_id = ?`,
    [csoport.csoport_id, felhasznaloId]
  );
  return { status: 200, message: "Csatlakoztál a csoporthoz", csoport_nev: csoport.csoport_nev };
}

// =====================================================================
//  NYILVÁNOS: VÁLASZ A MEGHÍVÓ LEVÉLBŐL (nem kell bejelentkezni,
//  a jogosultságot a linkben lévő egyszer használatos token adja)
// =====================================================================

// A token alapján a meghívó; hibánál { status, cim, uzenet } az oldalhoz
async function meghivoTokenKeres(token) {
  if (typeof token !== "string" || !/^[0-9a-f]{64}$/.test(token)) {
    return { status: 400, cim: "Hibás link", uzenet: "A meghívó link hibás vagy hiányos. Nyisd meg újra a levélből." };
  }
  const [sorok] = await pool.query(
    `SELECT ct.csoport_id, ct.felhasznalo_id, c.csoport_nev, ct.meghivo_lejarat > NOW() AS ervenyes
       FROM csoport_tagok ct
       JOIN csoport c ON c.csoport_id = ct.csoport_id
      WHERE ct.meghivo_token_hash = ?`,
    [hash(token)]
  );
  if (!sorok.length) {
    return {
      status: 404,
      cim: "A link már nem érvényes",
      uzenet: "Erre a meghívóra már válaszoltál, vagy a csoport vezetője visszavonta.",
    };
  }
  if (!sorok[0].ervenyes) {
    return {
      status: 410,
      cim: "A meghívó lejárt",
      uzenet: "Ez a meghívó lejárt. Az alkalmazásban még válaszolhatsz rá, vagy kérj új meghívót a csoport vezetőjétől.",
    };
  }
  return sorok[0];
}

async function levelesValasz(token, valasz, res) {
  const frontend = process.env.FRONTEND_URL || null;
  try {
    if (!VALASZOK.includes(valasz)) {
      return res.status(400).send(eredmenyOldal({ cim: "Hibás link", uzenet: "Ismeretlen válasz.", siker: false, gombUrl: frontend }));
    }
    const meghivo = await meghivoTokenKeres(token);
    if (meghivo.cim) {
      return res.status(meghivo.status).send(eredmenyOldal({ ...meghivo, siker: false, gombUrl: frontend }));
    }

    const eredmeny = await meghivoValaszRogzites(meghivo.csoport_id, meghivo.felhasznalo_id, valasz);
    if (eredmeny.error) {
      return res.status(eredmeny.status).send(
        eredmenyOldal({ cim: "Nem sikerült", uzenet: eredmeny.error, siker: false, gombUrl: frontend })
      );
    }

    const elfogadva = valasz === "elfogad";
    res.send(
      eredmenyOldal({
        cim: elfogadva ? "Csatlakoztál!" : "Meghívó elutasítva",
        uzenet: elfogadva
          ? `Mostantól a(z) ${meghivo.csoport_nev} csoport tagja vagy.`
          : `Elutasítottad a(z) ${meghivo.csoport_nev} csoport meghívóját.`,
        siker: true,
        gombUrl: frontend,
      })
    );
  } catch (err) {
    console.error("Meghívó válasz hiba:", err);
    res.status(500).send(eredmenyOldal({ cim: "Szerverhiba", uzenet: "Próbáld újra később.", siker: false, gombUrl: frontend }));
  }
}



// ---------- A LEVÉL GOMBJA (GET) ----------
// ?token=…&valasz=elfogad|elutasit
// Alapból egyből rögzíti a választ; MEGHIVO_MEGEROSITES=igen esetén megerősítő oldalt ad.
router.get("/meghivo/valasz", async (req, res) => {
  const { token, valasz } = req.query;
  if (process.env.MEGHIVO_MEGEROSITES !== "igen") return levelesValasz(token, valasz, res);

  const frontend = process.env.FRONTEND_URL || null;
  if (!VALASZOK.includes(valasz)) {
    return res.status(400).send(eredmenyOldal({ cim: "Hibás link", uzenet: "Ismeretlen válasz.", siker: false, gombUrl: frontend }));
  }
  try {
    const meghivo = await meghivoTokenKeres(token);
    if (meghivo.cim) return res.status(meghivo.status).send(eredmenyOldal({ ...meghivo, siker: false, gombUrl: frontend }));
    res.send(
      megerositoOldal({
        cim: valasz === "elfogad" ? "Meghívó elfogadása" : "Meghívó elutasítása",
        uzenet: `Biztosan ${valasz === "elfogad" ? "csatlakozol" : "elutasítod"}: ${meghivo.csoport_nev}?`,
        token,
        valasz,
      })
    );
  } catch (err) {
    console.error("Meghívó válasz hiba:", err);
    res.status(500).send(eredmenyOldal({ cim: "Szerverhiba", uzenet: "Próbáld újra később.", siker: false, gombUrl: frontend }));
  }
});

// ---------- A MEGERŐSÍTŐ OLDAL GOMBJA (POST, űrlap) ----------
router.post("/meghivo/valasz", express.urlencoded({ extended: false }), (req, res) => {
  const { token, valasz } = req.body || {};
  return levelesValasz(token, valasz, res);
});

// =====================================================================
//  INNENTŐL MINDEN VÉGPONTHOZ BEJELENTKEZÉS KELL
// =====================================================================
router.use(auth);

// ---------- SAJÁT CSOPORTJAIM ----------
router.get("/", authorize("turista"), async (req, res) => {
  try {
    const [sorok] = await pool.query(
      `SELECT c.csoport_id, c.csoport_nev, c.csoport_kategoria, c.allapot, c.letrehozva_datum,
              c.vezeto_felhasznalo_id,
              IF(c.vezeto_felhasznalo_id = ?, 'vezeto', 'tag') AS szerepem,
              (SELECT COUNT(*) FROM csoport_tagok t
                WHERE t.csoport_id = c.csoport_id AND t.tag_allapot = 'aktiv'
                  AND t.felhasznalo_id <> c.vezeto_felhasznalo_id) + 1 AS letszam
         FROM csoport c
        WHERE c.allapot <> 'torolt'
          AND (c.vezeto_felhasznalo_id = ?
               OR EXISTS (SELECT 1 FROM csoport_tagok t
                           WHERE t.csoport_id = c.csoport_id
                             AND t.felhasznalo_id = ? AND t.tag_allapot = 'aktiv'))
        ORDER BY c.letrehozva_datum DESC`,
      [req.user.id, req.user.id, req.user.id]
    );
    res.json(sorok);
  } catch (err) {
    hibaValasz(res, err);
  }
});

// ---------- FÜGGŐBEN LÉVŐ MEGHÍVÓIM ----------
router.get("/meghivok", authorize("turista"), async (req, res) => {
  try {
    const [sorok] = await pool.query(
      `SELECT c.csoport_id, c.csoport_nev, c.csoport_kategoria,
              v.vezeteknev AS vezeto_vezeteknev, v.keresztnev AS vezeto_keresztnev
         FROM csoport_tagok t
         JOIN csoport c     ON c.csoport_id = t.csoport_id
         JOIN felhasznalo v ON v.felhasznalo_id = c.vezeto_felhasznalo_id
        WHERE t.felhasznalo_id = ? AND t.tag_allapot = 'fuggoben' AND c.allapot = 'aktiv'
        ORDER BY c.csoport_nev`,
      [req.user.id]
    );
    res.json(sorok);
  } catch (err) {
    hibaValasz(res, err);
  }
});

// ---------- EGY CSOPORT + TAGOK ----------
// A vezető minden tagot lát (minden állapottal), a tag csak az aktív tagokat.
router.get("/:id", authorize("turista"), async (req, res) => {
  try {
    if (!joId(req.params.id)) return res.status(400).json({ error: "Hibás azonosító" });

    const csoport = await csoportBetolt(req.params.id);
    if (!csoport) return res.status(404).json({ error: "Nincs ilyen csoport" });

    const vezeto = csoport.vezeto_felhasznalo_id === req.user.id;
    if (!vezeto && (await tagAllapot(csoport.csoport_id, req.user.id)) !== "aktiv") {
      return res.status(403).json({ error: "Nem vagy tagja ennek a csoportnak" });
    }

    const [vezetoAdat] = await pool.query(
      `SELECT felhasznalo_id, vezeteknev, keresztnev, email, preferalt_kedvezmeny
         FROM felhasznalo WHERE felhasznalo_id = ?`,
      [csoport.vezeto_felhasznalo_id]
    );

    const [tagok] = await pool.query(
      `SELECT f.felhasznalo_id, f.vezeteknev, f.keresztnev, f.email, f.preferalt_kedvezmeny,
              t.tag_allapot, t.csatlakozasi_ido
         FROM csoport_tagok t
         JOIN felhasznalo f ON f.felhasznalo_id = t.felhasznalo_id
        WHERE t.csoport_id = ?
          AND t.felhasznalo_id <> ?
          AND (? OR t.tag_allapot = 'aktiv')
        ORDER BY t.tag_allapot, f.vezeteknev, f.keresztnev`,
      [csoport.csoport_id, csoport.vezeto_felhasznalo_id, vezeto]
    );

    // E-mail címet csak a vezető lát; a tagok egymásét (és a vezetőét) nem kapják meg.
    if (!vezeto) {
      delete vezetoAdat[0]?.email;
      tagok.forEach((t) => delete t.email);
    }

    res.json({ ...csoport, szerepem: vezeto ? "vezeto" : "tag", vezeto: vezetoAdat[0], tagok });
  } catch (err) {
    hibaValasz(res, err);
  }
});

// ---------- ÚJ CSOPORT ----------
// Body: { csoport_nev, csoport_kategoria? (csak 'csoportos' lehet, ez az alap) }
// Az egyéni csoportot a regisztráció hozza létre (auth.js), kézzel nem lehet.
router.post("/", authorize("turista"), async (req, res) => {
  try {
    const { csoport_nev, csoport_kategoria } = req.body || {};

    if (typeof csoport_nev !== "string" || !csoport_nev.trim()) {
      return res.status(400).json({ error: "Hiányzik a csoport neve" });
    }
    if (csoport_nev.length > 100) {
      return res.status(400).json({ error: "A csoport neve legfeljebb 100 karakter lehet" });
    }
    if (csoport_kategoria === "egyeni") {
      return res.status(403).json({ error: "Egyéni csoportot nem lehet létrehozni, a regisztrációkor automatikusan készül" });
    }
    if (csoport_kategoria && !KATEGORIAK.includes(csoport_kategoria)) {
      return res.status(400).json({ error: "Érvénytelen kategória (csak csoportos)" });
    }

    const [eredmeny] = await pool.query(
      "INSERT INTO csoport (vezeto_felhasznalo_id, csoport_nev, csoport_kategoria) VALUES (?, ?, 'csoportos')",
      [req.user.id, csoport_nev.trim()]
    );
    res.status(201).json({ csoport_id: eredmeny.insertId });
  } catch (err) {
    hibaValasz(res, err);
  }
});

// ---------- ÁTNEVEZÉS (vezető) ----------
// Body: { csoport_nev }
router.put("/:id", authorize("turista"), async (req, res) => {
  try {
    if (!joId(req.params.id)) return res.status(400).json({ error: "Hibás azonosító" });

    const { csoport_nev } = req.body || {};
    if (typeof csoport_nev !== "string" || !csoport_nev.trim()) {
      return res.status(400).json({ error: "Hiányzik a csoport neve" });
    }
    if (csoport_nev.length > 100) {
      return res.status(400).json({ error: "A csoport neve legfeljebb 100 karakter lehet" });
    }

    if (csoport_nev.length < 1) {
      return res.status(400).json({ error: "A csoport neve minimum 1 karakter lehet" });
    }

    const csoport = await csoportBetolt(req.params.id);
    if (!csoport) return res.status(404).json({ error: "Nincs ilyen csoport" });
    if (csoport.vezeto_felhasznalo_id !== req.user.id) {
      return res.status(403).json({ error: "Csak a vezető nevezheti át a csoportot" });
    }
    if (csoport.allapot !== "aktiv") return res.status(409).json({ error: "Az archivált csoport nem módosítható" });

    await pool.query("UPDATE csoport SET csoport_nev = ? WHERE csoport_id = ?", [
      csoport_nev.trim(),
      csoport.csoport_id,
    ]);
    res.json({ message: "Átnevezve" });
  } catch (err) {
    hibaValasz(res, err);
  }
});

// ---------- ARCHIVÁLÁS / VISSZAÁLLÍTÁS (vezető) ----------
router.put("/:id/archivalas", authorize("turista"), async (req, res) => {
  try {
    if (!joId(req.params.id)) return res.status(400).json({ error: "Hibás azonosító" });

    const csoport = await csoportBetolt(req.params.id);
    if (!csoport) return res.status(404).json({ error: "Nincs ilyen csoport" });
    if (csoport.vezeto_felhasznalo_id !== req.user.id) {
      return res.status(403).json({ error: "Csak a vezető archiválhatja a csoportot" });
    }

    const archivalt = csoport.allapot === "archivalt";
    const ujAllapot = archivalt ? "aktiv" : "archivalt"; // archivált → aktív, aktív → archivált

    await pool.query("UPDATE csoport SET allapot = ? WHERE csoport_id = ?", [
      ujAllapot,
      csoport.csoport_id,
    ]);
    res.json({ message: archivalt ? "Visszaállítva" : "Archiválva", allapot: ujAllapot });
  } catch (err) {
    hibaValasz(res, err);
  }
});

// ---------- MEGSZÜNTETÉS (vezető vagy fo_admin) ----------
// Nem valódi törlés: a csoport 'torolt' lesz, a tagok és a függő meghívók 'kilepett'-re állnak.
// Az 'egyeni' csoportot csak a fo_admin szüntetheti meg.
router.delete("/:id", authorize("turista", "fo_admin"), async (req, res) => {
  if (!joId(req.params.id)) return res.status(400).json({ error: "Hibás azonosító" });

  let kapcsolat;
  try {
    const csoport = await csoportBetolt(req.params.id);
    if (!csoport) return res.status(404).json({ error: "Nincs ilyen csoport" });

    const foAdmin = req.user.szerepkor === "fo_admin";

    if (csoport.csoport_kategoria === "egyeni" && !foAdmin) {
      return res.status(400).json({ error: "Egyéni csoport nem szüntethető meg" });
    }

    if (!foAdmin && csoport.vezeto_felhasznalo_id !== req.user.id) {
      return res.status(403).json({ error: "Csak a vezető szüntetheti meg a csoportot" });
    }

    kapcsolat = await pool.getConnection();
    await kapcsolat.beginTransaction();

    await kapcsolat.query("UPDATE csoport SET allapot = 'torolt' WHERE csoport_id = ?", [csoport.csoport_id]);
    const [kileptetett] = await kapcsolat.query(
      `UPDATE csoport_tagok
          SET tag_allapot = 'kilepett', meghivo_token_hash = NULL, meghivo_lejarat = NULL
        WHERE csoport_id = ? AND tag_allapot IN ('aktiv', 'fuggoben')`,
      [csoport.csoport_id]
    );

    await kapcsolat.commit();
    res.json({ message: "A csoport megszűnt", kileptetett_tagok: kileptetett.affectedRows });
  } catch (err) {
    if (kapcsolat) await kapcsolat.rollback();
    hibaValasz(res, err);
  } finally {
    if (kapcsolat) kapcsolat.release();
  }
});

// ---------- TAG MEGHÍVÁSA (vezető) ----------
// Body: { email }
// Ha a felhasználó korábban kilépett / elutasított, a meglévő sor újra 'fuggoben' lesz.
// A meghívott e-mailt kap "Elfogadom" / "Elutasítom" gombbal (háttérben; ha a levél
// nem megy ki, a meghívó attól még él, és az alkalmazásban is elfogadható).
router.post("/:id/tagok", authorize("turista"), async (req, res) => {
  try {
    if (!joId(req.params.id)) return res.status(400).json({ error: "Hibás azonosító" });

    const { email } = req.body || {};
    if (!joEmail(email)) {
      return res.status(400).json({ error: "Érvényes email cím kell" });
    }

    const csoport = await csoportBetolt(req.params.id);
    if (!csoport) return res.status(404).json({ error: "Nincs ilyen csoport" });
    if (csoport.vezeto_felhasznalo_id !== req.user.id) {
      return res.status(403).json({ error: "Csak a vezető hívhat meg tagot" });
    }
    if (csoport.allapot !== "aktiv") return res.status(409).json({ error: "Az archivált csoportba nem lehet meghívni" });
    if (csoport.csoport_kategoria === "egyeni") {
      return res.status(409).json({ error: "Egyéni csoportba nem lehet tagot meghívni" });
    }
    if (await vanEloBerlet(csoport.csoport_id)) {
      return res.status(409).json({ error: "Amíg a csoport bérlete érvényes, nem vehető fel új tag" });
    }

    const [meghivott] = await pool.query(
      `SELECT f.felhasznalo_id, f.email, CONCAT(f.vezeteknev, ' ', f.keresztnev) AS nev
         FROM felhasznalo f JOIN szerepkor s ON s.szerepkor_id = f.szerepkor_id
        WHERE f.email = ? AND s.megnevezes = 'turista'`,
      [email]
    );
    if (!meghivott.length) return res.status(404).json({ error: "Nincs ilyen email című turista" });

    const meghivottId = meghivott[0].felhasznalo_id;
    if (meghivottId === csoport.vezeto_felhasznalo_id) {
      return res.status(400).json({ error: "A vezetőt nem lehet tagként meghívni" });
    }

    const allapot = await tagAllapot(csoport.csoport_id, meghivottId);
    if (allapot === "aktiv") return res.status(409).json({ error: "Már a csoport tagja" });
    if (allapot === "fuggoben") return res.status(409).json({ error: "Már meg van hívva" });

    // Egyszer használatos token a levél gombjaihoz (az adatbázisba csak a hash-e kerül)
    const { token, tokenHash, lejarat } = ujMeghivoToken();

    if (allapot) {
      // korábban kilépett vagy elutasított → újrameghívás (új token, a régi link érvénytelen)
      await pool.query(
        `UPDATE csoport_tagok
            SET tag_allapot = 'fuggoben', csatlakozasi_ido = NULL,
                meghivo_token_hash = ?, meghivo_lejarat = ?
          WHERE csoport_id = ? AND felhasznalo_id = ?`,
        [tokenHash, lejarat, csoport.csoport_id, meghivottId]
      );
    } else {
      await pool.query(
        `INSERT INTO csoport_tagok (csoport_id, felhasznalo_id, meghivo_token_hash, meghivo_lejarat)
         VALUES (?, ?, ?, ?)`,
        [csoport.csoport_id, meghivottId, tokenHash, lejarat]
      );
    }

    const [vezeto] = await pool.query(
      "SELECT CONCAT(vezeteknev, ' ', keresztnev) AS nev FROM felhasznalo WHERE felhasznalo_id = ?",
      [req.user.id]
    );
    hatterben(
      meghivoEmail({
        email: meghivott[0].email,
        nev: meghivott[0].nev,
        vezetoNev: vezeto[0].nev,
        csoportNev: csoport.csoport_nev,
        token,
        lejarat,
      }),
      `meghívó: csoport_id=${csoport.csoport_id} → ${meghivott[0].email}`
    );

    res.status(201).json({ message: "Meghívó elküldve", felhasznalo_id: meghivottId, meghivo_lejarat: lejarat });
  } catch (err) {
    hibaValasz(res, err);
  }
});

// ---------- TAG KILÉPTETÉSE (vezető) ----------
// Nem törlés: a tag (vagy a függő meghívó) 'kilepett' lesz.
router.delete("/:id/tagok/:felhasznaloId", authorize("turista"), async (req, res) => {
  try {
    if (!joId(req.params.id) || !joId(req.params.felhasznaloId)) {
      return res.status(400).json({ error: "Hibás azonosító" });
    }

    const csoport = await csoportBetolt(req.params.id);
    if (!csoport) return res.status(404).json({ error: "Nincs ilyen csoport" });
    if (csoport.vezeto_felhasznalo_id !== req.user.id) {
      return res.status(403).json({ error: "Csak a vezető léptethet ki tagot" });
    }
    if (Number(req.params.felhasznaloId) === req.user.id) {
      return res.status(400).json({ error: "Saját magadat nem léptetheted ki, add át a vezetést" });
    }

    const [eredmeny] = await pool.query(
      `UPDATE csoport_tagok
          SET tag_allapot = 'kilepett', meghivo_token_hash = NULL, meghivo_lejarat = NULL
        WHERE csoport_id = ? AND felhasznalo_id = ? AND tag_allapot IN ('aktiv', 'fuggoben')`,
      [csoport.csoport_id, req.params.felhasznaloId]
    );
    if (eredmeny.affectedRows === 0) return res.status(404).json({ error: "Nincs ilyen aktív tag vagy meghívott" });
    res.json({ message: "Kiléptetve" });
  } catch (err) {
    hibaValasz(res, err);
  }
});

// ---------- MEGHÍVÓ ELFOGADÁSA / ELUTASÍTÁSA (meghívott, az alkalmazásból) ----------
// Body: { valasz: 'elfogad' | 'elutasit' }
// Ugyanaz a logika, mint a levélből adott válasznál (meghivoValaszRogzites).
router.put("/:id/meghivo", authorize("turista"), async (req, res) => {
  try {
    if (!joId(req.params.id)) return res.status(400).json({ error: "Hibás azonosító" });

    const { valasz } = req.body || {};
    if (!VALASZOK.includes(valasz)) {
      return res.status(400).json({ error: "A valasz értéke 'elfogad' vagy 'elutasit' lehet" });
    }

    const eredmeny = await meghivoValaszRogzites(req.params.id, req.user.id, valasz);
    if (eredmeny.error) return res.status(eredmeny.status).json({ error: eredmeny.error });
    res.json({ message: eredmeny.message });
  } catch (err) {
    hibaValasz(res, err);
  }
});

// ---------- SAJÁT KILÉPÉS (tag) ----------
// Nem törlés: 'kilepett' lesz. A csoport bérletét ezután nem használhatja.
router.put("/:id/kilepes", authorize("turista"), async (req, res) => {
  try {
    if (!joId(req.params.id)) return res.status(400).json({ error: "Hibás azonosító" });

    const csoport = await csoportBetolt(req.params.id);
    if (!csoport) return res.status(404).json({ error: "Nincs ilyen csoport" });
    if (csoport.vezeto_felhasznalo_id === req.user.id) {
      return res.status(409).json({ error: "A vezető nem léphet ki: előbb add át a vezetést vagy szüntesd meg a csoportot" });
    }

    const [eredmeny] = await pool.query(
      `UPDATE csoport_tagok SET tag_allapot = 'kilepett'
        WHERE csoport_id = ? AND felhasznalo_id = ? AND tag_allapot = 'aktiv'`,
      [csoport.csoport_id, req.user.id]
    );
    if (eredmeny.affectedRows === 0) return res.status(404).json({ error: "Nem vagy aktív tagja ennek a csoportnak" });
    res.json({ message: "Kiléptél a csoportból" });
  } catch (err) {
    hibaValasz(res, err);
  }
});

// ---------- VEZETŐI SZEREP ÁTADÁSA (vezető) ----------
// Body: { uj_vezeto_id }  – csak aktív tagnak adható át.
// A régi vezető aktív tagként marad a csoportban, az új vezető tagsági sora
// törlődik (a vezetőt a csoport.vezeto_felhasznalo_id jelöli).
router.put("/:id/vezeto", authorize("turista"), async (req, res) => {
  if (!joId(req.params.id)) return res.status(400).json({ error: "Hibás azonosító" });

  const { uj_vezeto_id } = req.body || {};
  if (!joId(uj_vezeto_id)) return res.status(400).json({ error: "Hiányzó vagy hibás uj_vezeto_id" });

  let kapcsolat;
  try {
    const csoport = await csoportBetolt(req.params.id);
    if (!csoport) return res.status(404).json({ error: "Nincs ilyen csoport" });
    if (csoport.vezeto_felhasznalo_id !== req.user.id) {
      return res.status(403).json({ error: "Csak a vezető adhatja át a vezetést" });
    }
    if (csoport.allapot !== "aktiv") return res.status(409).json({ error: "Az archivált csoport nem módosítható" });
    if ((await tagAllapot(csoport.csoport_id, uj_vezeto_id)) !== "aktiv") {
      return res.status(400).json({ error: "Csak aktív tagnak adható át a vezetés" });
    }
    if (csoport.csoport_kategoria === "egyeni") {
      return res.status(409).json({ error: "Egyéni csoportnál a vezetés nem adható át" });
    }
    kapcsolat = await pool.getConnection();
    await kapcsolat.beginTransaction();

    // A WHERE a régi vezetőt is ellenőrzi: két egyszerre érkező átadás közül csak egy sikerül
    const [atadas] = await kapcsolat.query(
      "UPDATE csoport SET vezeto_felhasznalo_id = ? WHERE csoport_id = ? AND vezeto_felhasznalo_id = ?",
      [uj_vezeto_id, csoport.csoport_id, req.user.id]
    );
    if (!atadas.affectedRows) {
      await kapcsolat.rollback();
      return res.status(409).json({ error: "A csoport vezetője közben megváltozott" });
    }

    // Az új vezető tagsága törlődik: a vezető NEM szerepel a csoport_tagok táblában
    await kapcsolat.query("DELETE FROM csoport_tagok WHERE csoport_id = ? AND felhasznalo_id = ?", [
      csoport.csoport_id,
      uj_vezeto_id,
    ]);

    // A régi vezető aktív tag lesz. Ha még nincs sora, a csoport létrehozásától számít tagnak.
    await kapcsolat.query(
      `INSERT INTO csoport_tagok (csoport_id, felhasznalo_id, csatlakozasi_ido, tag_allapot)
       VALUES (?, ?, ?, 'aktiv')
       ON DUPLICATE KEY UPDATE tag_allapot = 'aktiv'`,
      [csoport.csoport_id, req.user.id, csoport.letrehozva_datum]
    );

    await kapcsolat.commit();
    res.json({ message: "A vezetés átadva", uj_vezeto_id: Number(uj_vezeto_id) });
  } catch (err) {
    if (kapcsolat) await kapcsolat.rollback();
    hibaValasz(res, err);
  } finally {
    if (kapcsolat) kapcsolat.release();
  }
});

module.exports = router;