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

async function osszegFrissites(db, rendelesId) {
  const [sorok] = await db.query(
    `SELECT COALESCE(SUM(ROUND(t.terulet_ar * (1 - COALESCE(k.kedvezmeny_merteke, 0) / 100), 0)), 0) AS osszeg
 ${RESZTVEVOK_SQL}`,
    [rendelesId]
  );
  const osszeg = Number(sorok[0].osszeg);

  await db.query("UPDATE rendeles SET osszeg = ? WHERE rendeles_id = ?", [osszeg, rendelesId]);
  return osszeg;
}

// Tételek: [{ latvanyossag, terulet, kedvezmeny_nev, kedvezmeny_szazalek,
//             egysegar, darab, fizetendo }]
async function rendelesTetelek(db, rendelesId) {
  const [sorok] = await db.query(
    `SELECT l.megnevezes                               AS latvanyossag,
            t.terulet_megnevezes                       AS terulet,
            COALESCE(f.preferalt_kedvezmeny, 'Felnőtt') AS kedvezmeny_nev,
            COALESCE(k.kedvezmeny_merteke, 0)          AS kedvezmeny_szazalek,
            t.terulet_ar                               AS egysegar,
            COUNT(*)                                   AS darab,
            SUM(
  ROUND(t.terulet_ar * (1 - COALESCE(k.kedvezmeny_merteke, 0) / 100), 0)
) AS fizetendo
     ${RESZTVEVOK_SQL}
      GROUP BY l.latvanyossag_id, l.megnevezes, t.terulet_id, t.terulet_megnevezes, t.terulet_ar,
               COALESCE(f.preferalt_kedvezmeny, 'Felnőtt'), k.kedvezmeny_merteke
      ORDER BY l.megnevezes, t.terulet_megnevezes, kedvezmeny_nev`,
    [rendelesId]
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

module.exports = { osszegFrissites, rendelesTetelek };
