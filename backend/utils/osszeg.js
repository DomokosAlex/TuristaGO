// =====================================================================
//  utils/osszeg.js – a rendelés összegének és tételeinek kiszámítása
//
//  Összeg = minden résztvevőre (vezető + aktív tagok) a rendelés területeinek
//  ára, az adott látványosság kedvezményével csökkentve. A kedvezményt a
//  résztvevő felhasznalo.preferalt_kedvezmeny mezője adja (üres = Felnőtt).
//
//  Példa (mintaadat, 4. rendelés): 2 felnőtt × 2800 + 1 szociális (30%) × 2800
//                                  = 2800 + 2800 + 1960 = 7560 Ft
//
//    osszegFrissites(db, rendelesId)   kiszámolja és elmenti a rendeles.osszeg-be
//    rendelesTetelek(db, rendelesId)   tételes bontás (a vásárlási e-mail számla-
//                                      összesítőjéhez): területenként és
//                                      kedvezménytípusonként egy sor
//
//  Mindkettő UGYANAZT a számítást használja (RESZTVEVOK_SQL), így a tételek
//  összege megegyezik a rendelés összegével.
//  Az összeget mindig a szerver számolja, a kliens nem küldheti be.
//  A db lehet a pool vagy egy tranzakció kapcsolata is.
// =====================================================================

// Ár-szorzó a bérlet napjainak számára (a kezdő és a záró nap is beleszámít).
// 1. nap: 100%, 2.: 95%, 3.: 90%, 4.: 85%, 5.: 80%, a 6. naptól minden nap 75%.
// Az értékek 0.05 többszörösei, a kerekítés csak a lebegőpontos zajt szedi le.
// A db.query() a számot literálként illeszti az SQL-be, így a MySQL pontos decimálisként
// számol vele (db.execute()-tal ez nem lenne igaz).
function idotartamSzorzo(napok) {
  if (!Number.isInteger(napok) || napok < 1)
    throw new Error(`Érvénytelen napok száma: ${napok}`);
  const szorzo =
    napok <= 5
      ? napok - (0.05 * napok * (napok - 1)) / 2
      : 4.5 + 0.75 * (napok - 5);
  return Math.round(szorzo * 100) / 100;
}

// Rendelés területei × résztvevők × az adott látványosság kedvezménye
const RESZTVEVOK_SQL = `
       FROM rendeles_teruletei rt
       JOIN latvanyossag_terulet t ON t.terulet_id      = rt.terulet_id
       JOIN latvanyossag         l ON l.latvanyossag_id = t.latvanyossag_id
       JOIN rendeles r             ON r.rendeles_id     = rt.rendeles_id
       JOIN csoport  c             ON c.csoport_id      = r.csoport_id
       JOIN felhasznalo f
         ON f.felhasznalo_id = c.vezeto_felhasznalo_id
         OR f.felhasznalo_id IN (SELECT ct.felhasznalo_id FROM csoport_tagok ct
                                  WHERE ct.csoport_id = c.csoport_id AND ct.tag_allapot = 'aktiv')
       LEFT JOIN kedvezmenytipus k
         ON k.latvanyossag_id = t.latvanyossag_id
        AND k.kedvezmeny_nev  = COALESCE(f.preferalt_kedvezmeny, 'Felnőtt')
      WHERE rt.rendeles_id = ?`;

// napok: alapból 1 (egynapos alapár), hogy a rendeles.js hívásai változatlanul működjenek
// Közös számítás: egynapos alapár + kiválasztott időszak teljes ára
async function osszegekLekerdezese(db, rendelesId, napok = 1) {
  const szorzo = idotartamSzorzo(napok);

  const [sorok] = await db.query(
    `SELECT
       COALESCE(
         SUM(
           ROUND(
             t.terulet_ar
             * (1 - COALESCE(k.kedvezmeny_merteke, 0) / 100),
             0
           )
         ),
         0
       ) AS alap_osszeg,

       COALESCE(
         SUM(
           ROUND(
             t.terulet_ar
             * ?
             * (1 - COALESCE(k.kedvezmeny_merteke, 0) / 100),
             0
           )
         ),
         0
       ) AS teljes_osszeg

     ${RESZTVEVOK_SQL}`,
    [szorzo, rendelesId],
  );

  return {
    alapOsszeg: Number(sorok[0].alap_osszeg),
    teljesOsszeg: Number(sorok[0].teljes_osszeg),
  };
}

// Csak kiszámolja az összegeket, nem módosítja az adatbázist.
async function osszegekSzamitas(db, rendelesId, napok = 1) {
  return await osszegekLekerdezese(db, rendelesId, napok);
}

// Kiszámolja az összegeket, és elmenti az egynapos alapárat.
async function osszegekFrissites(db, rendelesId, napok = 1) {
  const osszegek = await osszegekLekerdezese(db, rendelesId, napok);

  await db.query("UPDATE rendeles SET osszeg = ? WHERE rendeles_id = ?", [
    osszegek.alapOsszeg,
    rendelesId,
  ]);

  return osszegek;
}


// Tételek: [{ latvanyossag, terulet, kedvezmeny_nev, kedvezmeny_szazalek,
//             egysegar, darab, fizetendo }]
async function rendelesTetelek(db, rendelesId, napok = 1) {
  const szorzo = idotartamSzorzo(napok);
  const [sorok] = await db.query(
    `SELECT l.megnevezes AS latvanyossag,
            t.terulet_megnevezes AS terulet,
            COALESCE(f.preferalt_kedvezmeny, 'Felnőtt') AS kedvezmeny_nev,
            COALESCE(k.kedvezmeny_merteke, 0) AS kedvezmeny_szazalek,
            ROUND(t.terulet_ar * ?, 0) AS egysegar,
            COUNT(*) AS darab,
            SUM(ROUND(t.terulet_ar * ? * (1 - COALESCE(k.kedvezmeny_merteke, 0) / 100), 0)) AS fizetendo
     ${RESZTVEVOK_SQL}
     GROUP BY ... (unchanged)
     ORDER BY ...`,
    [szorzo, szorzo, rendelesId],
  );

  return sorok.map((s) => ({
    latvanyossag: s.latvanyossag,
    terulet: s.terulet,
    kedvezmeny_nev: s.kedvezmeny_nev,
    kedvezmeny_szazalek: Number(s.kedvezmeny_szazalek),
    egysegar: Number(s.egysegar),
    darab: Number(s.darab),
    fizetendo: Number(s.fizetendo),
  }));
}
module.exports = {
  osszegekSzamitas,
  osszegekFrissites,
  rendelesTetelek,
};
