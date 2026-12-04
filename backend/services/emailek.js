// =====================================================================
//  services/emailek.js – a TuristaGo levelei (küldő függvények)
//
//    regisztracioEmail({ email, nev })                        sikeres regisztráció
//    vasarlasEmail({ email, nev, ...adat })                   sikeres vásárlás + számlaösszesítő
//    qrEmail({ email, nev, qrToken, csoportNev, berlet, teruletek })   belépő QR-kód
//    meghivoEmail({ email, nev, vezetoNev, csoportNev, token, lejarat }) csoportmeghívó gombokkal
//    visszajelzesEmail({ felhasznaloId, nev, email, targy, uzenet })   visszajelzés az üzemeltetőnek
//    hatterben(igeret, leiras)                                hibatűrő, háttérben futó küldés
//
//  Adatbázist NEM ér el: a route-ok adják át a kész adatokat, így a levél
//  nem függ a táblák felépítésétől. A kinézet a services/emailSablonok.js-ben,
//  a küldés a services/mailer.js-ben van.
// =====================================================================
const QRCode = require("qrcode");
const { levelKuldes } = require("./mailer");
const sablon = require("./emailSablonok");

// 1. Sikeres regisztráció
async function regisztracioEmail({ email, nev }) {
  const { targy, html, szoveg } = sablon.regisztracioSablon({
    nev,
    belepesUrl: process.env.FRONTEND_URL || null,
  });
  return levelKuldes({
    cimzett: email,
    nev,
    targy,
    html,
    szoveg,
    csatolmanyok: sablon.logoCsatolmany(),
  });
}

// 2. Sikeres vásárlás + tételes számlaösszesítő (a csoport vezetőjének)
//    Az adatok leírása: services/emailSablonok.js → vasarlasSablon
async function vasarlasEmail({ email, nev, ...adat }) {
  const { targy, html, szoveg } = sablon.vasarlasSablon({
    nev,
    supportEmail: process.env.SUPPORT_EMAIL || null,
    ...adat,
  });
  return levelKuldes({
    cimzett: email,
    nev,
    targy,
    html,
    szoveg,
    csatolmanyok: sablon.logoCsatolmany(),
  });
}

// 3. QR-kód (minden birtokos a sajátját kapja).
//    A QR-ba ugyanaz a qr_token kerül, amit a beolvasas.js a kapunál ellenőriz.
//    A kép a levélbe ágyazva (cid:qr) és letölthető csatolmányként is megy.
async function qrEmail({ email, nev, qrToken, csoportNev, berlet, teruletek }) {
  const png = await QRCode.toBuffer(qrToken, { width: 400, margin: 2 });
  const { targy, html, szoveg } = sablon.qrSablon({
    nev,
    csoportNev,
    berlet,
    teruletek,
  });
  return levelKuldes({
    cimzett: email,
    nev,
    targy,
    html,
    szoveg,
    csatolmanyok: [
      ...sablon.logoCsatolmany(),
      {
        filename: "turistago-qr.png",
        content: png,
        contentType: "image/png",
        cid: "qr",
      },
    ],
  });
}

// 4. Csoportmeghívó: az "Elfogadom" / "Elutasítom" gomb a backendre mutat
//    (BACKEND_URL/api/csoport/meghivo/valasz?token=…&valasz=elfogad|elutasit)
async function meghivoEmail({
  email,
  nev,
  vezetoNev,
  csoportNev,
  token,
  lejarat,
}) {
  const alap =
    process.env.BACKEND_URL || `http://localhost:${process.env.PORT || 3000}`;
  const link = (valasz) => {
    const url = new URL("/api/csoport/meghivo/valasz", alap);
    url.searchParams.set("token", token);
    url.searchParams.set("valasz", valasz);
    return url.toString();
  };
  const { targy, html, szoveg } = sablon.meghivoSablon({
    nev,
    vezetoNev,
    csoportNev,
    lejarat,
    elfogadUrl: link("elfogad"),
    elutasitUrl: link("elutasit"),
  });
  return levelKuldes({
    cimzett: email,
    nev,
    targy,
    html,
    szoveg,
    csatolmanyok: sablon.logoCsatolmany(),
  });
}

// 5. Visszajelzés az üzemeltetőnek (MAIL_TO), válaszcím a felhasználó
async function visszajelzesEmail({ felhasznaloId, nev, email, targy, uzenet }) {
  const level = sablon.visszajelzesSablon({
    felhasznaloId,
    nev,
    email,
    targy,
    uzenet,
  });
  return levelKuldes({
    cimzett: process.env.MAIL_TO,
    targy: level.targy,
    html: level.html,
    szoveg: level.szoveg,
    valaszCim: email,
  });
}

// 6. Körlevél / üzenet egy címzettnek (routes/uzenet.js hívja címzettenként)
async function uzenetEmail({
  email,
  nev,
  kuldoNev,
  kuldoSzerep,
  targy,
  szoveg,
}) {
  const level = sablon.uzenetSablon({
    cimzettNev: nev,
    kuldoNev,
    kuldoSzerep,
    targy,
    szoveg,
  });
  return levelKuldes({
    cimzett: email,
    nev,
    targy: level.targy,
    html: level.html,
    szoveg: level.szoveg,
    csatolmanyok: sablon.logoCsatolmany(),
  });
}

// Hibatűrő hívás: ha a levél nem megy ki, a regisztráció / vásárlás attól még
// sikeres. Nincs await → a felhasználónak (és a Barion callbacknek) nem kell
// megvárnia a küldést.
function hatterben(igeret, leiras) {
  Promise.resolve(igeret)
    .then(() => console.log(`E-mail elküldve (${leiras})`))
    .catch((hiba) => console.error(`E-mail hiba (${leiras}):`, hiba.message));
}

module.exports = {
  regisztracioEmail,
  vasarlasEmail,
  qrEmail,
  meghivoEmail,
  visszajelzesEmail,
  uzenetEmail,
  hatterben,
};
