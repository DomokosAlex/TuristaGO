// =====================================================================
//  services/emailSablonok.js – a TuristaGo levelek kinézete (sötét téma)
//
//  Csak HTML-t és szöveget állít elő, nem küld és nem ér el adatbázist.
//  Minden adatot a hívó (services/emailek.js ← route-ok) ad át készen.
//
//    regisztracioSablon(adat)   → { targy, html, szoveg }
//    vasarlasSablon(adat)       → { targy, html, szoveg }   tételes számlaösszesítővel
//    qrSablon(adat)             → { targy, html, szoveg }   a QR kép cid:qr-ként
//    meghivoSablon(adat)        → { targy, html, szoveg }   csoportmeghívó Elfogadom / Elutasítom gombbal
//    visszajelzesSablon(adat)   → { targy, html, szoveg }   az üzemeltetőnek
//
//  Közös keret: logó (cid:logo, images/logo.png), cím, tartalom, lábléc.
//  Ha a logó fájl hiányzik, a helyén  "TuristaGo" felirat jelenik meg.
// =====================================================================
const fs = require("fs");
const path = require("path");

const LOGO_UT = path.join(__dirname, "..", "images", "logo.png");

// Színek (sötét téma)
const C = {
  page: "#0d1117",
  card: "#161b22",
  box: "#1f2630",
  border: "#2a313c",
  text: "#e6edf3",
  muted: "#9aa4b2",
  green: "#2fbf71",
  link: "#58a6ff",
};

// ---------------------------------------------------------------------
//  Segédek
// ---------------------------------------------------------------------

// Felhasználói adat HTML-be írása előtt (név, terület neve stb.)
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const ft = (n) =>
  new Intl.NumberFormat("hu-HU", { maximumFractionDigits: 2 }).format(Number(n) || 0) + " Ft";

// Dátum (Date vagy szöveg) → "2026. 11. 14. 21:04"
function datumSzoveg(d) {
  if (!d) return "";
  const datum = d instanceof Date ? d : new Date(d);
  if (isNaN(datum)) return String(d);
  return datum.toLocaleString("hu-HU", {
    timeZone: "Europe/Budapest",
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  });
}

function logoCsatolmany() {
  return fs.existsSync(LOGO_UT) ? [{ filename: "logo.png", path: LOGO_UT, cid: "logo" }] : [];
}

// "címke: érték" sorok a részletek dobozba (az üres értékű sorok kimaradnak)
function adatSorok(parok) {
  return parok
    .filter(([, ertek]) => ertek != null && ertek !== "")
    .map(
      ([cimke, ertek]) => `
      <tr>
        <td style="padding:6px 0;color:${C.muted};font-size:14px;width:45%;">${esc(cimke)}:</td>
        <td style="padding:6px 0;color:${C.text};font-size:14px;font-weight:bold;">${esc(ertek)}</td>
      </tr>`
    )
    .join("");
}

function doboz(tartalom) {
  return `
        <tr><td style="padding:0 32px 16px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
                 style="background:${C.box};border-radius:8px;" bgcolor="${C.box}">
            <tr><td style="padding:18px 22px;">${tartalom}</td></tr>
          </table>
        </td></tr>`;
}

function gomb(url, felirat) {
  if (!url) return "";
  return `
        <tr><td align="center" style="padding:10px 32px 24px;">
          <a href="${esc(url)}"
             style="display:inline-block;background:${C.green};color:#0d1117;font-weight:bold;font-size:15px;
                    padding:12px 24px;border-radius:6px;text-decoration:none;">${esc(felirat)}</a>
        </td></tr>`;
}

// ---------------------------------------------------------------------
//  Közös keret
// ---------------------------------------------------------------------
function keret({ cim, bevezeto, torzs, labjegyzet }) {
  const vanLogo = fs.existsSync(LOGO_UT);
  return `<!doctype html>
<html lang="hu">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="dark">
  <meta name="supported-color-schemes" content="dark">
  <title>${esc(cim)}</title>
</head>
<body style="margin:0;padding:0;background:${C.page};" bgcolor="${C.page}">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${C.page}" style="background:${C.page};">
    <tr><td align="center" style="padding:24px 12px;">

      <table role="presentation" width="600" cellpadding="0" cellspacing="0"
             style="width:100%;max-width:600px;background:${C.card};border:1px solid ${C.border};border-radius:8px;font-family:Arial,Helvetica,sans-serif;"
             bgcolor="${C.card}">

        <!-- Logó: világos, lekerekített "kártyán", mert a logó háttere világos -->
        <tr><td align="center" style="padding:28px 24px 12px;">
          ${vanLogo ? `
          <table role="presentation" cellpadding="0" cellspacing="0" bgcolor="#f7f6f2"
                 style="background:#f7f6f2;border-radius:12px;">
            <tr><td style="padding:10px;">
              <img src="cid:logo" width="220" alt="TuristaGo"
                   style="display:block;width:220px;max-width:100%;height:auto;border:0;border-radius:8px;">
            </td></tr>
          </table>` : `
          <span style="font-size:40px;font-weight:bold;color:${C.green};letter-spacing:-1px;">TuristaGo</span>`}
        </td></tr>

        <!-- Cím -->
        <tr><td align="center" style="padding:8px 24px 20px;">
          <h1 style="margin:0;font-size:22px;color:${C.green};">${esc(cim)}</h1>
        </td></tr>

        <!-- Bevezető szöveg (már HTML) -->
        <tr><td style="padding:0 32px 8px;color:${C.text};font-size:15px;line-height:1.6;">
          ${bevezeto}
        </td></tr>

        ${torzs || ""}

        <!-- Lábléc -->
        <tr><td style="padding:8px 32px 28px;color:${C.muted};font-size:13px;line-height:1.6;">
          ${labjegyzet || ""}
          <p style="margin:0;">Ez egy automatikus üzenet, kérjük, ne válaszolj rá.</p>
        </td></tr>

      </table>

      <p style="font-family:Arial,Helvetica,sans-serif;color:${C.muted};font-size:12px;margin:16px 0 0;">
        © TuristaGo
      </p>
    </td></tr>
  </table>
</body>
</html>`;
}

// =====================================================================
//  1. SIKERES REGISZTRÁCIÓ
//  adat: { nev, belepesUrl? }
// =====================================================================
function regisztracioSablon({ nev, belepesUrl }) {
  const html = keret({
    cim: "Sikeres regisztráció",
    bevezeto: `
          <p style="margin:0 0 12px;">Kedves ${esc(nev)}!</p>
          <p style="margin:0 0 16px;">
            Köszönjük, hogy regisztráltál a TuristaGo-ra. A fiókod elkészült, most már bejelentkezhetsz,
            böngészheted a látványosságokat és csoportot is szervezhetsz.
          </p>`,
    torzs: gomb(belepesUrl, "Megnyitom a TuristaGo-t"),
  });

  const szoveg = [
    `Kedves ${nev}!`,
    "",
    "Köszönjük, hogy regisztráltál a TuristaGo-ra. A fiókod elkészült, most már bejelentkezhetsz.",
    belepesUrl ? `\nBelépés: ${belepesUrl}` : "",
  ].join("\n");

  return { targy: "Sikeres regisztráció – TuristaGo", html, szoveg };
}

// =====================================================================
//  2. SIKERES VÁSÁRLÁS + TÉTELES SZÁMLAÖSSZESÍTŐ (a csoport vezetőjének)
//
//  adat: {
//    nev, rendelesszam (payment_request_id), rendelesId, csoportNev,
//    fizetesIdeje, barionAzonosito,
//    berlet: { kezdet, vege } | null,
//    tetelek: [{ latvanyossag, terulet, kedvezmeny_nev, kedvezmeny_szazalek,
//                egysegar, darab, fizetendo }],          ← utils/osszeg.js
//    szamla: { szamlaszam, kiallitas_datuma, netto_osszeg, afa_kulcs, brutto_osszeg,
//              penznem, vevo_nev, vevo_lakcim, elado_nev, elado_adoszam, elado_lakcim }
//            | null,                                     ← szamla tábla
//    fizetettOsszeg, rendelesUrl?, supportEmail?
//  }
// =====================================================================
function vasarlasSablon(adat) {
  const sz = adat.szamla;
  const tetelek = adat.tetelek || [];

  // --- Rendelés adatai ---
  const reszletek = adatSorok([
    ["Rendelésszám", adat.rendelesszam],
    ["Csoport", adat.csoportNev],
    ["Fizetés ideje", datumSzoveg(adat.fizetesIdeje)],
    ["Fizetés módja", "Bankkártya (Barion)"],
    ["Barion azonosító", adat.barionAzonosito],
    ["Bérlet érvényes", adat.berlet ? `${datumSzoveg(adat.berlet.kezdet)} – ${datumSzoveg(adat.berlet.vege)}` : null],
  ]);

  // --- Tételes táblázat ---
  const th = (szoveg, igazitas = "right") =>
    `<th style="padding:8px 6px;text-align:${igazitas};color:${C.muted};font-size:12px;font-weight:normal;border-bottom:1px solid ${C.border};">${szoveg}</th>`;
  const td = (tartalom, igazitas = "right") =>
    `<td style="padding:8px 6px;text-align:${igazitas};color:${C.text};font-size:13px;border-bottom:1px solid ${C.border};vertical-align:top;">${tartalom}</td>`;

  const tetelSorok = tetelek
    .map(
      (t) => `<tr>
        ${td(`${esc(t.latvanyossag)}<br><span style="color:${C.muted};font-size:12px;">${esc(t.terulet)}</span>`, "left")}
        ${td(`${esc(t.kedvezmeny_nev)}${t.kedvezmeny_szazalek ? `<br><span style="color:${C.green};font-size:12px;">-${esc(t.kedvezmeny_szazalek)}%</span>` : ""}`, "left")}
        ${td(`${esc(t.darab)} × ${ft(t.egysegar)}`)}
        ${td(`<b>${ft(t.fizetendo)}</b>`)}
      </tr>`
    )
    .join("");

  const osszesitoSor = (cimke, ertek, kiemelt = false) => `<tr>
        <td colspan="3" style="padding:6px;text-align:right;color:${kiemelt ? C.text : C.muted};font-size:${kiemelt ? 15 : 13}px;">${cimke}</td>
        <td style="padding:6px;text-align:right;color:${kiemelt ? C.green : C.text};font-size:${kiemelt ? 16 : 13}px;font-weight:bold;">${ertek}</td>
      </tr>`;

  const afaOsszeg = sz ? Number(sz.brutto_osszeg) - Number(sz.netto_osszeg) : null;
  const vegosszeg = sz ? sz.brutto_osszeg : adat.fizetettOsszeg;

  const tablazat = `
          <p style="margin:0 0 10px;color:${C.text};font-size:15px;font-weight:bold;">Tételes összesítő</p>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
            <tr>${th("Látványosság / terület", "left")}${th("Jegytípus", "left")}${th("Ár")}${th("Fizetett")}</tr>
            ${tetelSorok || `<tr>${td("Nincs tétel", "left")}<td colspan="3"></td></tr>`}
            ${sz ? osszesitoSor("Nettó összeg:", ft(sz.netto_osszeg)) : ""}
            ${sz ? osszesitoSor(`ÁFA (${esc(Number(sz.afa_kulcs))}%):`, ft(afaOsszeg)) : ""}
            ${osszesitoSor("Fizetett összesen:", ft(vegosszeg), true)}
          </table>`;

  // --- Számla adatai (eladó / vevő) ---
  const szamlaBlokk = sz
    ? `
          <p style="margin:0 0 10px;color:${C.text};font-size:15px;font-weight:bold;">Számla adatai</p>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
            ${adatSorok([
              ["Számlaszám", sz.szamlaszam],
              ["Kiállítva", datumSzoveg(sz.kiallitas_datuma)],
              ["Pénznem", sz.penznem],
            ])}
          </table>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:12px;">
            <tr>
              <td width="50%" style="vertical-align:top;padding-right:8px;color:${C.text};font-size:13px;line-height:1.5;">
                <span style="color:${C.muted};font-size:12px;">ELADÓ</span><br>
                <b>${esc(sz.elado_nev)}</b><br>${esc(sz.elado_lakcim)}<br>Adószám: ${esc(sz.elado_adoszam)}
              </td>
              <td width="50%" style="vertical-align:top;padding-left:8px;color:${C.text};font-size:13px;line-height:1.5;">
                <span style="color:${C.muted};font-size:12px;">VEVŐ</span><br>
                <b>${esc(sz.vevo_nev)}</b><br>${esc(sz.vevo_lakcim)}
              </td>
            </tr>
          </table>`
    : "";

  const html = keret({
    cim: "Sikeres vásárlás",
    bevezeto: `
          <p style="margin:0 0 12px;">Kedves ${esc(adat.nev)}!</p>
          <p style="margin:0 0 16px;">
            Köszönjük a vásárlást! A fizetésed sikeresen megérkezett. A csoport minden tagja
            (te is) külön e-mailben kapja meg a saját belépő QR-kódját.
          </p>`,
    torzs:
      doboz(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${reszletek}</table>`) +
      doboz(tablazat) +
      (szamlaBlokk ? doboz(szamlaBlokk) : "") +
      gomb(adat.rendelesUrl, "Rendelésem megtekintése"),
    labjegyzet: `
          ${adat.supportEmail ? `<p style="margin:0 0 10px;">Ha nem te vásároltál, kérjük,
            <a href="mailto:${esc(adat.supportEmail)}" style="color:${C.link};">írj nekünk</a> mihamarabb.</p>` : ""}
          <p style="margin:0 0 10px;">Ez a levél egy fizetési visszaigazolás és számlaösszesítő, nem hivatalos (adóügyi) számla.</p>`,
  });

  const szoveg = [
    `Kedves ${adat.nev}!`,
    "",
    "Köszönjük a vásárlást! A fizetésed sikeresen megérkezett.",
    "",
    `Rendelésszám: ${adat.rendelesszam}`,
    adat.csoportNev && `Csoport: ${adat.csoportNev}`,
    `Fizetés ideje: ${datumSzoveg(adat.fizetesIdeje)}`,
    adat.barionAzonosito && `Barion azonosító: ${adat.barionAzonosito}`,
    adat.berlet && `Bérlet érvényes: ${datumSzoveg(adat.berlet.kezdet)} – ${datumSzoveg(adat.berlet.vege)}`,
    "",
    "TÉTELEK",
    ...tetelek.map(
      (t) =>
        `- ${t.latvanyossag} / ${t.terulet} – ${t.kedvezmeny_nev}` +
        `${t.kedvezmeny_szazalek ? ` (-${t.kedvezmeny_szazalek}%)` : ""}: ${t.darab} × ${ft(t.egysegar)} = ${ft(t.fizetendo)}`
    ),
    "",
    sz && `Nettó: ${ft(sz.netto_osszeg)}`,
    sz && `ÁFA (${Number(sz.afa_kulcs)}%): ${ft(afaOsszeg)}`,
    `Fizetett összesen: ${ft(vegosszeg)}`,
    "",
    sz && `Számlaszám: ${sz.szamlaszam} (kiállítva: ${datumSzoveg(sz.kiallitas_datuma)})`,
    sz && `Eladó: ${sz.elado_nev}, ${sz.elado_lakcim}, adószám: ${sz.elado_adoszam}`,
    sz && `Vevő: ${sz.vevo_nev}, ${sz.vevo_lakcim}`,
    "",
    adat.rendelesUrl && `Rendelésed: ${adat.rendelesUrl}`,
    "Ez a levél egy fizetési visszaigazolás és számlaösszesítő, nem hivatalos (adóügyi) számla.",
  ]
    .filter((sor) => sor !== false && sor != null)
    .join("\n");

  return { targy: `Sikeres vásárlás – ${adat.rendelesszam}`, html, szoveg };
}

// =====================================================================
//  3. BELÉPŐ QR-KÓD (minden birtokos a sajátját kapja)
//  adat: { nev, csoportNev, berlet: { kezdet, vege }, teruletek: ['Látv. – Terület', ...] }
//  A QR kép a levélbe ágyazva (cid:qr) ÉS csatolmányként is megérkezik.
// =====================================================================
function qrSablon({ nev, csoportNev, berlet, teruletek = [] }) {
  const ervenyes = berlet ? `${datumSzoveg(berlet.kezdet)} – ${datumSzoveg(berlet.vege)}` : null;

  const qrBlokk = `
        <tr><td align="center" style="padding:0 32px 16px;">
          <table role="presentation" cellpadding="0" cellspacing="0" bgcolor="#ffffff" style="background:#ffffff;border-radius:12px;">
            <tr><td style="padding:14px;">
              <img src="cid:qr" width="260" height="260" alt="Belépő QR-kód"
                   style="display:block;width:260px;height:260px;border:0;">
            </td></tr>
          </table>
        </td></tr>`;

  const html = keret({
    cim: "A belépő QR-kódod",
    bevezeto: `
          <p style="margin:0 0 12px;">Kedves ${esc(nev)}!</p>
          <p style="margin:0 0 16px;">
            Elkészült a bérleted. Az alábbi QR-kódot mutasd fel a belépésnél (a kód csatolmányként is megtalálható).
            Ez a kód csak a <b>te</b> belépésedet igazolja, ne add tovább.
          </p>`,
    torzs:
      qrBlokk +
      doboz(`
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
            ${adatSorok([["Csoport", csoportNev], ["Érvényes", ervenyes]])}
          </table>
          ${teruletek.length ? `
          <p style="margin:12px 0 6px;color:${C.muted};font-size:14px;">Belépésre jogosít:</p>
          <p style="margin:0;color:${C.text};font-size:14px;line-height:1.7;">${teruletek.map(esc).join("<br>")}</p>` : ""}`),
    labjegyzet: `<p style="margin:0 0 10px;">A QR-kódot az alkalmazásban, a bérleteid között is bármikor megnézheted.</p>`,
  });

  const szoveg = [
    `Kedves ${nev}!`,
    "",
    "Elkészült a bérleted. A csatolt QR-kódot mutasd fel a belépésnél. Ne add tovább!",
    "",
    csoportNev && `Csoport: ${csoportNev}`,
    ervenyes && `Érvényes: ${ervenyes}`,
    teruletek.length ? `Területek:\n${teruletek.map((t) => `- ${t}`).join("\n")}` : null,
  ]
    .filter((sor) => sor != null && sor !== false)
    .join("\n");

  return { targy: "A TuristaGo belépő QR-kódod", html, szoveg };
}

// =====================================================================
//  4. CSOPORTMEGHÍVÓ – a válasz egyből a levélből adható le
//  adat: { nev, vezetoNev, csoportNev, elfogadUrl, elutasitUrl, lejarat }
//  A két gomb egy-egy link a backendre (GET /api/csoport/meghivo/valasz?token=…&valasz=…),
//  a backend rögzíti a választ és egy eredményoldalt mutat.
// =====================================================================
function meghivoSablon({ nev, vezetoNev, csoportNev, elfogadUrl, elutasitUrl, lejarat }) {
  const gombok = `
        <tr><td align="center" style="padding:10px 32px 24px;">
          <table role="presentation" cellpadding="0" cellspacing="0"><tr>
            <td style="padding:0 6px;">
              <a href="${esc(elfogadUrl)}"
                 style="display:inline-block;background:${C.green};color:#0d1117;font-weight:bold;font-size:15px;
                        padding:12px 26px;border-radius:6px;text-decoration:none;">Elfogadom</a>
            </td>
            <td style="padding:0 6px;">
              <a href="${esc(elutasitUrl)}"
                 style="display:inline-block;background:${C.box};color:${C.text};font-weight:bold;font-size:15px;
                        padding:11px 25px;border-radius:6px;text-decoration:none;border:1px solid ${C.border};">Elutasítom</a>
            </td>
          </tr></table>
        </td></tr>`;

  const html = keret({
    cim: "Meghívtak egy csoportba",
    bevezeto: `
          <p style="margin:0 0 12px;">Kedves ${esc(nev)}!</p>
          <p style="margin:0 0 16px;">
            <b>${esc(vezetoNev)}</b> meghívott a(z) <b>${esc(csoportNev)}</b> csoportba a TuristaGo-n.
            Ha elfogadod, a csoport következő bérletét te is megkapod, saját QR-kóddal.
          </p>`,
    torzs:
      doboz(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
            ${adatSorok([["Csoport", csoportNev], ["Csoportvezető", vezetoNev], ["A meghívó érvényes", datumSzoveg(lejarat) + "-ig"]])}
          </table>`) + gombok,
    labjegyzet: `
          <p style="margin:0 0 10px;">A gombok egyszer használhatók. A meghívóra az alkalmazásban, a meghívóid között is válaszolhatsz.</p>
          <p style="margin:0 0 10px;">Ha nem ismered a feladót, egyszerűen hagyd figyelmen kívül ezt a levelet.</p>`,
  });

  const szoveg = [
    `Kedves ${nev}!`,
    "",
    `${vezetoNev} meghívott a(z) ${csoportNev} csoportba a TuristaGo-n.`,
    "",
    `Elfogadom: ${elfogadUrl}`,
    `Elutasítom: ${elutasitUrl}`,
    "",
    `A meghívó érvényes: ${datumSzoveg(lejarat)}-ig. A linkek egyszer használhatók.`,
  ].join("\n");

  return { targy: `Meghívó a(z) ${csoportNev} csoportba – TuristaGo`, html, szoveg };
}

// =====================================================================
//  5. VISSZAJELZÉS (az üzemeltetőnek, egyszerű szöveges levél)
//  adat: { felhasznaloId, nev, email, targy, uzenet }
// =====================================================================
function visszajelzesSablon({ felhasznaloId, nev, email, targy, uzenet }) {
  const szoveg = `Felhasználó: ${nev} <${email}> (id: ${felhasznaloId})\n\n${uzenet}`;
  const html = `<div style="font-family:Arial,sans-serif;font-size:14px;">
    <p><b>Felhasználó:</b> ${esc(nev)} &lt;${esc(email)}&gt; (id: ${esc(felhasznaloId)})</p>
    <p style="white-space:pre-wrap;">${esc(uzenet)}</p></div>`;
  return { targy: `[Visszajelzés] ${targy}`, html, szoveg };
}


// =====================================================================
//  6. KÖRLEVÉL / ÜZENET (routes/uzenet.js)
//  adat: { cimzettNev, kuldoNev, kuldoSzerep, targy, szoveg }
//  kuldoSzerep: 'fo_admin' | 'latvanyossag_admin' | 'dolgozo'
// =====================================================================
const SZEREP_NEV = { fo_admin: "Fő admin", latvanyossag_admin: "Látványosság admin", dolgozo: "Dolgozó" };

function uzenetSablon({ cimzettNev, kuldoNev, kuldoSzerep, targy, szoveg }) {
  const szerep = SZEREP_NEV[kuldoSzerep] || kuldoSzerep;

  const html = keret({
    cim: targy,
    bevezeto: `<p style="margin:0 0 16px;">Kedves ${esc(cimzettNev)}!</p>`,
    torzs: doboz(
      `<div style="color:${C.text};font-size:15px;line-height:1.6;white-space:pre-wrap;">${esc(szoveg)}</div>`
    ),
    labjegyzet: `<p style="margin:0 0 10px;">Küldő: ${esc(kuldoNev)} (${esc(szerep)})</p>`,
  });

  const szovegesVerzio = [
    targy,
    "",
    `Kedves ${cimzettNev}!`,
    "",
    szoveg,
    "",
    `Küldő: ${kuldoNev} (${szerep})`,
  ].join("\n");

  return { targy: `TuristaGo – ${targy}`, html, szoveg: szovegesVerzio };
}

module.exports = {
  regisztracioSablon,
  vasarlasSablon,
  qrSablon,
  meghivoSablon,
  visszajelzesSablon,
  logoCsatolmany,
  uzenetSablon
};
