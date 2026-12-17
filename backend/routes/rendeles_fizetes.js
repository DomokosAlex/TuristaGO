// =====================================================================
//  routes/rendeles_fizetes.js – Fizetés Barionnal (a fizetést a csoport vezetője indítja)
//
//  POST /api/fizetes/rendeles/:rendelesId   fizetés indítása → Barion fizetőoldal címe (vezető)
//  GET  /api/fizetes/rendeles/:rendelesId   a rendelés fizetési kísérletei (vezető, aktív tag)
//  GET  /api/fizetes/:id/allapot            állapot frissítése a Barionból       (vezető)
//  POST /api/fizetes/callback               a Barion értesít az állapotváltozásról (nyilvános)
//  GET  /api/fizetes/vissza                 ide irányít vissza a Barion fizetés után (nyilvános)
//                                            → továbbirányít: FRONTEND_URL/fizetes/:rendeles_id
//
//  Folyamat:
//   1. A vezető elindítja a fizetést → új sor a `fizetes` táblában ('Prepared'),
//      a válaszban kapott gateway_url-re kell átirányítani a böngészőt.
//   2. A Barion a callback címre szól, ha változott az állapot; mi ekkor
//      lekérdezzük a valódi állapotot a Bariontól (a callbacknek nem hiszünk vakon).
//   3. Sikeres fizetésnél egy tranzakcióban:
//        fizetes.statusz = 'Succeeded', rendeles.allapot = 'kifizetve', új `szamla` sor,
//        és automatikusan létrejön a bérlet (berlet.js → berletLetrehozas).
//        Az érvényesség a fizetésindításkor kapott két dátum (fizetes.ervenyes_kezdet / ervenyes_vege).
//   4. A tranzakció COMMIT-ja UTÁN, háttérben (services/emailek.js):
//        - a vezető "Sikeres vásárlás" levelet kap tételes számlaösszesítővel
//          (tételek: utils/osszeg.js, számla: szamla tábla),
//        - a bérlet minden birtokosa megkapja a saját QR-kódját (berlet.js → qrEmailekKuldese).
//      Csak egyszer mennek ki: amikor az állapot először vált 'Succeeded'-re.
//      Ha a levél nem megy ki, a fizetés ettől még rendben van (csak naplózzuk).
//
//  Szabályok:
//   - Rendelésenként több fizetési kísérlet lehet (pl. egy sikertelen után új).
//   - Ha van még le nem zárt kísérlet, nem indul új: a régi fizetőoldal címét kapod vissza
//     (így nem lehet ugyanazt a rendelést kétszer kifizetni).
//   - A már 'Succeeded' fizetés állapota nem változik vissza.
//   - Indítás előtt a rendelés összegét újraszámoljuk (utils/osszeg.js).
//   - A rendelést és a területeit a rendeles.js kezeli.
// =====================================================================
const express = require("express");
const pool = require("../config/db");
const auth = require("../middleware/auth");
const authorize = require("../middleware/authorize");
const { hibaValasz } = require("../utils/hiba");
const { joId } = require("../utils/ellenorzes");
const { osszegekSzamitas, rendelesTetelek } = require("../utils/osszeg");
const barion = require("../services/barion");
const { vasarlasEmail, hatterben } = require("../services/emailek");
const { berletLetrehozas, qrEmailekKuldese } = require("./berlet");
const crypto = require("crypto");

const router = express.Router();

// A fizetes.statusz ENUM értékei (megegyeznek a Barion állapotaival)
const STATUSZOK = [
  "Prepared",
  "Started",
  "InProgress",
  "Waiting",
  "Reserved",
  "Authorized",
  "Succeeded",
  "PartiallySucceeded",
  "Canceled",
  "Expired",
  "Failed",
];
// Ezek még nem végleges állapotok, a fizetés még befejeződhet
const NYITOTT_STATUSZOK = [
  "Prepared",
  "Started",
  "InProgress",
  "Waiting",
  "Reserved",
  "Authorized",
  "PartiallySucceeded",
];

const AFA_KULCS = 27;

function backendUrl() {
  return (
    process.env.BACKEND_URL || `http://localhost:${process.env.PORT || 3000}`
  );
}

// A frontend fizetés oldala egy rendeléshez: FRONTEND_URL/fizetes/12 (null, ha nincs beállítva)
function frontendFizetesUrl(rendelesId) {
  if (!process.env.FRONTEND_URL) return null;
  return `${process.env.FRONTEND_URL.replace(/\/+$/, "")}/fizetes/${rendelesId}`;
}

// ---------------------------------------------------------------------
//  Segédfüggvények
// ---------------------------------------------------------------------

// Új, véletlenszerű, egyedi azonosító: TG-PR-20261130-{UUID}
function ujPaymentRequestId() {
  const most = new Date();

  const datum =
    most.getFullYear() +
    String(most.getMonth() + 1).padStart(2, "0") +
    String(most.getDate()).padStart(2, "0");

  return `TG-PR-${datum}-${crypto.randomUUID()}`;
}

// Számla kiállítása a sikeres fizetéshez (a hívó tranzakciójában)
// Számlaszám: TG-2026-a1b2c3d4-e5f6-...
async function szamlaKiallitas(kapcsolat, fizetes) {
  const [vevo] = await kapcsolat.query(
    `SELECT CONCAT(f.vezeteknev, ' ', f.keresztnev) AS nev, f.lakcim
       FROM rendeles r
       JOIN csoport c     ON c.csoport_id     = r.csoport_id
       JOIN felhasznalo f ON f.felhasznalo_id = c.vezeto_felhasznalo_id
      WHERE r.rendeles_id = ?`,
    [fizetes.rendeles_id],
  );

  if (!vevo.length) {
    throw new Error(`Nem található vevő a rendeléshez: ${fizetes.rendeles_id}`);
  }

  const ev = new Date().getFullYear();
  const uuid = crypto.randomUUID();

  const szamlaszam = `TG-${ev}-${uuid}`;

  const brutto = Number(fizetes.vegosszeg);
  const netto = Math.round((brutto / (1 + AFA_KULCS / 100)) * 100) / 100;

  await kapcsolat.query(
    `INSERT INTO szamla
       (fizetes_id, szamlaszam, netto_osszeg, afa_kulcs, brutto_osszeg, penznem, vevo_nev, vevo_lakcim)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      fizetes.fizetes_id,
      szamlaszam,
      netto,
      AFA_KULCS,
      brutto,
      fizetes.penznem,
      vevo[0].nev,
      vevo[0].lakcim,
    ],
  );

  return szamlaszam;
}

// Sikeres fizetés után a bérlet létrehozása (a hívó tranzakciójában).
async function berletAutomatikusan(kapcsolat, fizetes) {
  // Ha már létezik bérlet ehhez a rendeléshez, nem hozunk létre újat.
  const [van] = await kapcsolat.query(
    "SELECT 1 FROM berlet WHERE rendeles_id = ?",
    [fizetes.rendeles_id],
  );
  if (van.length) return null;

  // A fizetésindításkor elmentett időszak. DATE_FORMAT → sima szöveg, nincs időzóna-átalakítás.
  const [idok] = await kapcsolat.query(
    `SELECT DATE_FORMAT(ervenyes_kezdet, '%Y-%m-%d 00:00:00') AS kezdet,
            DATE_FORMAT(ervenyes_vege,   '%Y-%m-%d 23:59:59') AS vege
       FROM fizetes
      WHERE fizetes_id = ?`,
    [fizetes.fizetes_id],
  );
  if (!idok.length || !idok[0].kezdet || !idok[0].vege) {
    throw new Error(
      `Hiányzó bérlet-érvényességi adatok: fizetes_id=${fizetes.fizetes_id}`,
    );
  }

  return berletLetrehozas(
    fizetes.rendeles_id,
    idok[0].kezdet,
    idok[0].vege,
    kapcsolat,
  );
}
// ---------------------------------------------------------------------
//  "Sikeres vásárlás" levél a csoport vezetőjének (a tranzakció UTÁN hívjuk).
//  Minden adatot a backend állít elő:
//    - rendelés, csoport, vezető, bérlet  → adatbázis
//    - tételes bontás                      → utils/osszeg.js (ugyanaz a számítás, mint az összegnél)
//    - számla (nettó, ÁFA, bruttó, eladó, vevő) → szamla tábla
//  Hibát dob, ha nem sikerül – a hívó a hatterben()-nel naplózza.
// ---------------------------------------------------------------------
async function vasarlasEmailKuldes(fizetes) {
  const [adat] = await pool.query(
    `SELECT f.email, CONCAT(f.vezeteknev, ' ', f.keresztnev) AS nev, c.csoport_nev,
            b.ervenyes_kezdet, b.ervenyes_vege
       FROM rendeles r
       JOIN csoport c     ON c.csoport_id     = r.csoport_id
       JOIN felhasznalo f ON f.felhasznalo_id = c.vezeto_felhasznalo_id
       LEFT JOIN berlet b ON b.rendeles_id    = r.rendeles_id
      WHERE r.rendeles_id = ?`,
    [fizetes.rendeles_id],
  );
  if (!adat.length || !adat[0].email) return;
  const v = adat[0];

  const [szamlak] = await pool.query(
    `SELECT szamlaszam, kiallitas_datuma, netto_osszeg, afa_kulcs, brutto_osszeg, penznem,
            vevo_nev, vevo_lakcim, elado_nev, elado_adoszam, elado_lakcim
       FROM szamla WHERE fizetes_id = ?`,
    [fizetes.fizetes_id],
  );

  // A "Rendelésem megtekintése" gomb csak akkor jelenik meg, ha van frontend cím
  const rendelesUrl = frontendFizetesUrl(fizetes.rendeles_id);

  const [[np]] = await pool.query(
    "SELECT DATEDIFF(ervenyes_vege, ervenyes_kezdet) + 1 AS napok FROM fizetes WHERE fizetes_id = ?",
    [fizetes.fizetes_id],
  );
  const napok = np && np.napok ? Number(np.napok) : 1;
  await vasarlasEmail({
    email: v.email,
    nev: v.nev,
    rendelesszam: fizetes.payment_request_id,
    rendelesId: fizetes.rendeles_id,
    csoportNev: v.csoport_nev,
    fizetesIdeje: fizetes.utolso_frissites || new Date(),
    barionAzonosito: fizetes.barion_payment_id,
    berlet: v.ervenyes_kezdet
      ? { kezdet: v.ervenyes_kezdet, vege: v.ervenyes_vege }
      : null,
    tetelek: await rendelesTetelek(pool, fizetes.rendeles_id, napok),
    szamla: szamlak[0] || null,
    fizetettOsszeg: Number(fizetes.vegosszeg),
    rendelesUrl,
  });
}

// ---------------------------------------------------------------------
//  A Barionból lekérdezett állapot átvezetése az adatbázisba.
//  Ezt használja a callback, a visszairányítás és a kézi frissítés is.
//  Visszaadja a frissített fizetes sort (vagy null-t, ha nincs ilyen).
// ---------------------------------------------------------------------

async function allapotFeldolgozas(paymentId) {
  const allapot = await barion.fizetesAllapot(paymentId);
  const ujStatusz = STATUSZOK.includes(allapot.Status) ? allapot.Status : null;

  const kapcsolat = await pool.getConnection();
  let berlet = null;
  let szamlaszam = null;
  let eredmeny = null;
  let elsoSikeresFizetes = false;
  let masodikSikeresFizetes = false;

  try {
    await kapcsolat.beginTransaction();

    const [sorok] = await kapcsolat.query(
      "SELECT * FROM fizetes WHERE barion_payment_id = ? FOR UPDATE",
      [String(paymentId)],
    );

    const fizetes = sorok[0];

    if (!fizetes || !ujStatusz) {
      await kapcsolat.commit();
      return fizetes || null;
    }

    // A Barion által visszaadott azonosítók ellenőrzése:
    // PaymentId: annak ellenőrzése, hogy valóban a korábban elmentett Barion-fizetésről van-e szó.
    // PaymentRequestId: annak ellenőrzése, hogy a Barion-fizetés ahhoz az eredeti fizetési kérelemhez tartozik-e, amelyet mi indítottunk.
    if (String(allapot.PaymentId) !== String(fizetes.barion_payment_id)) {
      throw new Error(`Barion PaymentId eltérés: ${paymentId}`);
    }

    if (
      String(allapot.PaymentRequestId) !== String(fizetes.payment_request_id)
    ) {
      throw new Error(`Barion PaymentRequestId eltérés: ${paymentId}`);
    }

    // Sikeres fizetés esetén az összeg és a pénznem kötelező ellenőrzése
    if (ujStatusz === "Succeeded") {
      const barionOsszeg = Number(allapot.Total);
      const sajatOsszeg = Number(fizetes.vegosszeg);

      const barionPenznem = String(allapot.Currency || "").toUpperCase();
      const sajatPenznem = String(fizetes.penznem || "").toUpperCase();

      if (
        allapot.Total == null ||
        !Number.isFinite(barionOsszeg) ||
        barionOsszeg !== sajatOsszeg ||
        !barionPenznem ||
        barionPenznem !== sajatPenznem
      ) {
        throw new Error(
          `Barion összeg/pénznem eltérés: fizetes_id=${fizetes.fizetes_id}`,
        );
      }
    }

    // Már sikeres fizetést nem dolgozunk fel újra
    if (fizetes.statusz === "Succeeded" || fizetes.statusz === ujStatusz) {
      await kapcsolat.commit();
      return fizetes;
    }

    if (ujStatusz === "Succeeded") {
      // A rendelés sorának zárolása: külön fizetési kísérletek
      // sikeressége sem futhat át párhuzamosan.
      const [rendelesSorok] = await kapcsolat.query(
        "SELECT rendeles_id, allapot FROM rendeles WHERE rendeles_id = ? FOR UPDATE",
        [fizetes.rendeles_id],
      );

      const rendeles = rendelesSorok[0];

      if (!rendeles) {
        throw new Error(`Nem található rendelés: ${fizetes.rendeles_id}`);
      }

      // A fizetés Barion-oldalon sikeres, ezt rögzítjük akkor is,
      // ha a rendelést egy korábbi fizetési kísérlet már kifizette.
      await kapcsolat.query(
        "UPDATE fizetes SET statusz = 'Succeeded', utolso_frissites = NOW() WHERE fizetes_id = ?",
        [fizetes.fizetes_id],
      );

      if (rendeles.allapot === "folyamatban") {
        await kapcsolat.query(
          "UPDATE rendeles SET allapot = 'kifizetve' WHERE rendeles_id = ?",
          [fizetes.rendeles_id],
        );

        szamlaszam = await szamlaKiallitas(kapcsolat, fizetes);
        berlet = await berletAutomatikusan(kapcsolat, fizetes);
        elsoSikeresFizetes = true;
      } else if (rendeles.allapot === "kifizetve") {
        // Második sikeres terhelés: nincs új számla és bérlet.
        // A második sikeres fizetés külön naplózva marad.
        masodikSikeresFizetes = true;
      } else {
        // A Barion sikeres fizetést igazolt, ezért ezt az adatbázisban
        // akkor is rögzítjük, ha a rendelés állapota váratlan.
        console.error(
          `FIGYELEM: sikeres fizetés váratlan rendelésállapotban! ` +
            `rendeles_id=${fizetes.rendeles_id}, ` +
            `fizetes_id=${fizetes.fizetes_id}, ` +
            `rendeles_allapot=${rendeles.allapot}`,
        );
      }
    } else {
      await kapcsolat.query(
        "UPDATE fizetes SET statusz = ?, utolso_frissites = NOW() WHERE fizetes_id = ?",
        [ujStatusz, fizetes.fizetes_id],
      );
    }

    await kapcsolat.commit();

    eredmeny = {
      ...fizetes,
      statusz: ujStatusz,
      utolso_frissites: new Date(),
      berlet_id: berlet ? berlet.berlet_id : null,
    };
  } catch (err) {
    await kapcsolat.rollback();
    throw err;
  } finally {
    kapcsolat.release();
  }

  if (masodikSikeresFizetes) {
    console.error(
      `FIGYELEM: második sikeres Barion terhelés! ` +
        `rendeles_id=${eredmeny.rendeles_id}, fizetes_id=${eredmeny.fizetes_id}`,
    );
  }

  if (elsoSikeresFizetes) {
    hatterben(
      vasarlasEmailKuldes(eredmeny),
      `vásárlás: fizetes_id=${eredmeny.fizetes_id}, számla ${szamlaszam}`,
    );

    if (berlet) {
      hatterben(
        qrEmailekKuldese(berlet.berlet_id),
        `QR-kódok: berlet_id=${berlet.berlet_id}`,
      );
    }
  }

  return eredmeny;
}

// A rendelés + csoport adatai, ha a csoport nem törölt
async function rendelesBetolt(rendelesId) {
  const [sorok] = await pool.query(
    `SELECT r.rendeles_id, r.allapot, r.osszeg, r.csoport_id,
            c.csoport_nev, c.vezeto_felhasznalo_id, f.email AS vezeto_email
       FROM rendeles r
       JOIN csoport c     ON c.csoport_id     = r.csoport_id
       JOIN felhasznalo f ON f.felhasznalo_id = c.vezeto_felhasznalo_id
      WHERE r.rendeles_id = ? AND c.allapot <> 'torolt'`,
    [rendelesId],
  );
  return sorok[0];
}

// ---------- FIZETÉS INDÍTÁSA (csak a vezető) ----------
// Válasz: { fizetes_id, payment_request_id, payment_id, gateway_url }
// A frontend a gateway_url-re irányítja a felhasználót.
router.post(
  "/rendeles/:rendelesId",
  auth,
  authorize("turista"),
  async (req, res) => {
    let lockKapcsolat = null;
    let lockNev = null;

    try {
      const rendelesId = Number(req.params.rendelesId);
      if (!joId(rendelesId))
        return res.status(400).json({ error: "Hibás rendelés azonosító" });

      const idoszak = req.idoszak; // a fizetes_zarva.js middleware tölti ki
      if (!idoszak)
        return res.status(500).json({ error: "Hiányzó időszak-ellenőrzés" });
      // Rendelésenként csak egy fizetésindítás futhat egyszerre.
      lockKapcsolat = await pool.getConnection();
      lockNev = `turistago_fizetes_${rendelesId}`;

      const [lockSorok] = await lockKapcsolat.query(
        "SELECT GET_LOCK(?, 10) AS sikeres",
        [lockNev],
      );

      if (Number(lockSorok[0].sikeres) !== 1) {
        return res.status(409).json({
          error: "A rendelés fizetése már folyamatban van.",
        });
      }
      let rendeles = await rendelesBetolt(rendelesId);
      if (!rendeles)
        return res.status(404).json({ error: "Nincs ilyen rendelés" });
      if (rendeles.vezeto_felhasznalo_id !== req.user.id) {
        return res
          .status(403)
          .json({ error: "Csak a csoport vezetője indíthatja a fizetést" });
      }

      // A nyitott kísérletek állapotát előbb frissítjük a Barionból
      const [nyitottak] = await pool.query(
        `SELECT fizetes_id, barion_payment_id, payment_request_id
     FROM fizetes
    WHERE rendeles_id = ? AND statusz IN (?)
    ORDER BY kiserlet_idopontja DESC`,
        [rendelesId, NYITOTT_STATUSZOK],
      );
      for (const ny of nyitottak) {
        // Nem tudjuk, hogy a Barion létrehozta-e a fizetést,
        // ha a szerver az azonosító mentése előtt leállt.
        if (!ny.barion_payment_id) {
          await pool.query(
            `UPDATE fizetes SET statusz = 'Failed', utolso_frissites = NOW()
        WHERE fizetes_id = ? AND barion_payment_id IS NULL AND statusz = 'Prepared'`,
            [ny.fizetes_id],
          );
          continue;
        }

        try {
          await allapotFeldolgozas(ny.barion_payment_id);
        } catch (err) {
          console.error("Korábbi fizetés frissítési hiba:", err);
        }
      }
      rendeles = await rendelesBetolt(rendelesId);
      if (rendeles.allapot === "kifizetve")
        return res.status(409).json({ error: "A rendelés már ki van fizetve" });
      if (rendeles.allapot === "torolt")
        return res.status(409).json({ error: "A rendelés törölve van" });

      // Ha még van le nem zárt kísérlet, azt folytatja (nem indul új → nincs dupla fizetés)
      const [meglevo] = await pool.query(
        `SELECT fizetes_id, payment_request_id, barion_payment_id, vegosszeg,
          DATE_FORMAT(ervenyes_kezdet, '%Y-%m-%d') AS kezdet,
          DATE_FORMAT(ervenyes_vege,   '%Y-%m-%d') AS vege
     FROM fizetes
    WHERE rendeles_id = ? AND barion_payment_id IS NOT NULL AND statusz IN (?)
    ORDER BY kiserlet_idopontja DESC LIMIT 1`,
        [rendelesId, NYITOTT_STATUSZOK],
      );
      if (meglevo.length) {
        const m = meglevo[0];
        if (m.kezdet !== idoszak.kezdet || m.vege !== idoszak.vege) {
          return res.status(409).json({
            error: "Már van folyamatban lévő fizetés egy másik időszakra",
            meglevo_idoszak: {
              ervenyes_kezdet: m.kezdet,
              ervenyes_vege: m.vege,
            },
            gateway_url: barion.gatewayUrl(m.barion_payment_id),
          });
        }
        return res.json({
          fizetes_id: m.fizetes_id,
          payment_request_id: m.payment_request_id,
          payment_id: m.barion_payment_id,
          gateway_url: barion.gatewayUrl(m.barion_payment_id),
          ervenyes_kezdet: m.kezdet,
          ervenyes_vege: m.vege,
          napok: idoszak.napok,
          osszeg: Number(m.vegosszeg),
        });
      }

      // Az összeget fizetés előtt újraszámoljuk (a csoport tagjai közben változhattak)
      const { teljesOsszeg } = await osszegekSzamitas(
        pool,
        rendelesId,
        idoszak.napok,
      ); 
      
      // HUF: egész forint
      if (teljesOsszeg <= 0)
        return res
          .status(409)
          .json({ error: "A rendelés összege 0, nincs mit fizetni" });

      // Megvásárolt területek a tétel leírásához
      const [teruletek] = await pool.query(
        `SELECT CONCAT(l.megnevezes, ' – ', t.terulet_megnevezes) AS nev
         FROM rendeles_teruletei rt
         JOIN latvanyossag_terulet t ON t.terulet_id      = rt.terulet_id
         JOIN latvanyossag         l ON l.latvanyossag_id = t.latvanyossag_id
        WHERE rt.rendeles_id = ?
        ORDER BY l.megnevezes, t.terulet_megnevezes`,
        [rendelesId],
      );
      const leiras = (
        teruletek.map((t) => t.nev).join(", ") || rendeles.csoport_nev
      ).slice(0, 250);

      const paymentRequestId = ujPaymentRequestId();

      const [uj] = await pool.query(
        `INSERT INTO fizetes (rendeles_id, payment_request_id, vegosszeg, penznem, ervenyes_kezdet, ervenyes_vege, statusz)
   VALUES (?, ?, ?, 'HUF', ?, ?, 'Prepared')`,
        [rendelesId, paymentRequestId, teljesOsszeg, idoszak.kezdet, idoszak.vege],
      );

      const fizetesId = uj.insertId;

      const valasz = await barion.fizetesInditas({
        paymentRequestId,
        osszeg: teljesOsszeg,
        penznem: "HUF",
        payerEmail: rendeles.vezeto_email,
        megnevezes: `TuristaGo rendelés #${rendelesId} (${idoszak.kezdet} – ${idoszak.vege})`,
        leiras,
        redirectUrl: `${backendUrl()}/api/fizetes/vissza`,
        callbackUrl: `${backendUrl()}/api/fizetes/callback`,
      });

      if (!valasz?.PaymentId || !valasz?.GatewayUrl) {
        throw new Error(
          `Hiányos Barion válasz: fizetes_id=${fizetesId}, payment_request_id=${paymentRequestId}`,
        );
      }

      await pool.query(
        "UPDATE fizetes SET barion_payment_id = ?, utolso_frissites = NOW() WHERE fizetes_id = ?",
        [valasz.PaymentId, fizetesId],
      );

      res.status(201).json({
        fizetes_id: fizetesId,
        payment_request_id: paymentRequestId,
        payment_id: valasz.PaymentId,
        gateway_url: valasz.GatewayUrl,
        ervenyes_kezdet: idoszak.kezdet,
        ervenyes_vege: idoszak.vege,
        napok: idoszak.napok,
        teljesOsszeg,
      });
    } catch (err) {
      hibaValasz(res, err);
    } finally {
      if (lockKapcsolat) {
        try {
          if (lockNev) {
            await lockKapcsolat.query("SELECT RELEASE_LOCK(?)", [lockNev]);
          }
        } catch (err) {
          console.error("Fizetési lock feloldási hiba:", err);
        } finally {
          lockKapcsolat.release();
        }
      }
    }
  },
);

// ---------- A RENDELÉS FIZETÉSI KÍSÉRLETEI ----------
router.get(
  "/rendeles/:rendelesId",
  auth,
  authorize("turista"),
  async (req, res) => {
    try {
      const rendelesId = Number(req.params.rendelesId);
      if (!joId(rendelesId))
        return res.status(400).json({ error: "Hibás rendelés azonosító" });

      let rendeles = await rendelesBetolt(rendelesId);
      if (!rendeles)
        return res.status(404).json({ error: "Nincs ilyen rendelés" });

      if (rendeles.vezeto_felhasznalo_id !== req.user.id) {
        const [tag] = await pool.query(
          `SELECT 1 FROM csoport_tagok
          WHERE csoport_id = ? AND felhasznalo_id = ? AND tag_allapot = 'aktiv'`,
          [rendeles.csoport_id, req.user.id],
        );
        if (!tag.length)
          return res.status(404).json({ error: "Nincs ilyen rendelés" });
      }

      // A nyitott kísérleteket előbb frissítjük a Barionból (a callback helyi gépen nem érkezik meg),
      // így a frontendnek elég ezt a végpontot újratölteni a valódi állapotért.
      const [nyitottak] = await pool.query(
        `SELECT barion_payment_id FROM fizetes
        WHERE rendeles_id = ? AND barion_payment_id IS NOT NULL AND statusz IN (?)`,
        [rendelesId, NYITOTT_STATUSZOK],
      );
      for (const ny of nyitottak) {
        try {
          await allapotFeldolgozas(ny.barion_payment_id);
        } catch (err) {
          console.error(err); // a Barion nem érhető el → a tárolt állapotot mutatjuk
        }
      }
      // sikeres fizetésnél a rendelés 'kifizetve' lett → újraolvassuk
      if (nyitottak.length) rendeles = await rendelesBetolt(rendelesId);

      const [sorok] = await pool.query(
        `SELECT f.fizetes_id, f.payment_request_id, f.barion_payment_id, f.vegosszeg, f.penznem,
              f.statusz, f.kiserlet_idopontja, f.utolso_frissites, sz.szamlaszam
         FROM fizetes f
         LEFT JOIN szamla sz ON sz.fizetes_id = f.fizetes_id
        WHERE f.rendeles_id = ?
        ORDER BY f.kiserlet_idopontja DESC`,
        [rendelesId],
      );
      res.json({
        rendeles_id: rendelesId,
        rendeles_allapot: rendeles.allapot,
        fizetesek: sorok,
      });
    } catch (err) {
      hibaValasz(res, err);
    }
  },
);

// ---------- ÁLLAPOT FRISSÍTÉSE A BARIONBÓL (vezető) ----------
// Ha a callback nem érkezett meg (pl. helyi gépen fut a szerver), ezzel kézzel is frissíthető.
router.get("/:id/allapot", auth, authorize("turista"), async (req, res) => {
  try {
    if (!joId(req.params.id))
      return res.status(400).json({ error: "Hibás azonosító" });

    const [sorok] = await pool.query(
      `SELECT f.*, c.vezeto_felhasznalo_id
         FROM fizetes f
         JOIN rendeles r ON r.rendeles_id = f.rendeles_id
         JOIN csoport  c ON c.csoport_id  = r.csoport_id
        WHERE f.fizetes_id = ?`,
      [req.params.id],
    );
    const fizetes = sorok[0];
    if (!fizetes || fizetes.vezeto_felhasznalo_id !== req.user.id) {
      return res.status(404).json({ error: "Nincs ilyen fizetés" });
    }

    let statusz = fizetes.statusz;
    if (fizetes.barion_payment_id) {
      const frissitett = await allapotFeldolgozas(fizetes.barion_payment_id);
      if (frissitett) statusz = frissitett.statusz;
    }

    const [r] = await pool.query(
      `SELECT r.allapot, b.berlet_id
         FROM rendeles r LEFT JOIN berlet b ON b.rendeles_id = r.rendeles_id
        WHERE r.rendeles_id = ?`,
      [fizetes.rendeles_id],
    );
    res.json({
      fizetes_id: fizetes.fizetes_id,
      rendeles_id: fizetes.rendeles_id,
      statusz,
      rendeles_allapot: r[0].allapot,
      berlet_id: r[0].berlet_id,
    });
  } catch (err) {
    hibaValasz(res, err);
  }
});

// ---------- BARION CALLBACK (nyilvános) ----------
// A Barion POST-tal küldi a PaymentId-t (űrlap mezőben vagy a query stringben).
// 200 = feldolgoztuk; más válasznál a Barion később újrapróbálja.
router.post(
  "/callback",
  express.urlencoded({ extended: false }),
  async (req, res) => {
    const paymentId =
      (req.body && req.body.PaymentId) ||
      req.query.paymentId ||
      req.query.PaymentId;
    if (!paymentId) return res.status(400).send("Hiányzó PaymentId");

    try {
      await allapotFeldolgozas(String(paymentId));
      res.status(200).send("OK");
    } catch (err) {
      console.error("Barion callback hiba:", err);
      res.status(500).send("Hiba");
    }
  },
);

// ---------- VISSZAIRÁNYÍTÁS A FIZETÉS UTÁN (nyilvános) ----------
// A Barion ide küldi vissza a böngészőt: /api/fizetes/vissza?paymentId=...
// Frissítjük az állapotot, majd a frontend fizetés oldalára irányítunk: FRONTEND_URL/fizetes/:rendeles_id
// (az oldal maga tölti be az állapotot). Ha nincs FRONTEND_URL, JSON-t ad (teszteléshez).
router.get("/vissza", async (req, res) => {
  const paymentId = req.query.paymentId || req.query.PaymentId;
  if (!paymentId) return res.status(400).json({ error: "Hiányzó paymentId" });

  let fizetes = null;
  try {
    fizetes = await allapotFeldolgozas(String(paymentId));
  } catch (err) {
    console.error("Barion visszairányítás hiba:", err);
  }

  // Ha a Barion nem válaszolt, a rendelést a saját adatbázisunkból keressük meg
  if (!fizetes) {
    const [sorok] = await pool.query(
      "SELECT fizetes_id, rendeles_id, statusz FROM fizetes WHERE barion_payment_id = ?",
      [String(paymentId)],
    );
    fizetes = sorok[0] || null;
  }

  const cel = fizetes ? frontendFizetesUrl(fizetes.rendeles_id) : null;
  if (cel) return res.redirect(cel);
  if (process.env.FRONTEND_URL)
    return res.redirect(
      `${process.env.FRONTEND_URL.replace(/\/+$/, "")}/csoport`,
    );

  res.json({
    statusz: fizetes ? fizetes.statusz : "ismeretlen",
    rendeles_id: fizetes ? fizetes.rendeles_id : null,
    fizetes_id: fizetes ? fizetes.fizetes_id : null,
  });
});

// ---------------------------------------------------------------------
//  Van-e a rendelésnek le nem zárt fizetése? (a rendeles.js használja)
//  A nyitott kísérleteket előbb frissíti a Barionból, így a régóta
//  'Prepared' (valójában lejárt) kísérletek nem zárják le a rendelést.
//  Ha a Barion nem érhető el, biztonságból nyitottnak tekinti.
// ---------------------------------------------------------------------
async function nyitottFizetesVan(rendelesId) {
  const [nyitottak] = await pool.query(
    "SELECT barion_payment_id FROM fizetes WHERE rendeles_id = ? AND statusz IN (?)",
    [rendelesId, NYITOTT_STATUSZOK],
  );

  for (const ny of nyitottak) {
    // Ha még nincs Barion PaymentId, a fizetés indítása félbeszakadhatott. Biztonságból nyitottnak tekintjük.
    if (!ny.barion_payment_id) return true;
    try {
      const frissitett = await allapotFeldolgozas(ny.barion_payment_id);
      if (frissitett && NYITOTT_STATUSZOK.includes(frissitett.statusz))
        return true;
    } catch (err) {
      console.error(err);
      return true;
    }
  }
  return false;
}

module.exports = router;
module.exports.allapotFeldolgozas = allapotFeldolgozas;
module.exports.nyitottFizetesVan = nyitottFizetesVan;
module.exports.NYITOTT_STATUSZOK = NYITOTT_STATUSZOK;
