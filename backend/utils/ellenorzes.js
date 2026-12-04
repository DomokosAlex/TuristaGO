// =====================================================================
//  utils/ellenorzes.js – bemenő adatok ellenőrzése (közös segédek)
//
//  Korábban több route-ban külön-külön szerepeltek, most egy helyen vannak.
//    joId(ertek)          pozitív egész azonosító-e
//    szoveg(ertek, max)   nem üres szöveg, legfeljebb max karakter → levágott szöveg / null
//    nemNegativ(ertek)    nem negatív szám → szám / null
//    ido(ertek)           "09:00" vagy "09:00:00" → "09:00:00" / null
//    datum(ertek)         dátum szöveg → Date / null
//    joDatum(szoveg)      létező ÉÉÉÉ-HH-NN dátum-e
//    joEmail(ertek)       van-e benne @ (egyszerű ellenőrzés)
//    jelszoStimmel(felhasznaloId, jelszo)        Módositáskor helyes-e a jelszó
// =====================================================================

const KEDVEZMENYEK = ["Felnőtt", "Diák", "Szociális"];
const NAPOK = ["Hétfő", "Kedd", "Szerda", "Csütörtök", "Péntek", "Szombat", "Vasárnap"];
const pool = require('../config/db');
const bcrypt = require("bcryptjs");
function joId(ertek) {
  return Number.isInteger(Number(ertek)) && Number(ertek) > 0;
}

function szoveg(ertek, max) {
  if (typeof ertek !== "string" || !ertek.trim() || ertek.trim().length > max) return null;
  return ertek.trim();
}

function nemNegativ(ertek) {
  const szam = Number(ertek);
  return ertek !== "" && ertek !== null && ertek !== undefined && Number.isFinite(szam) && szam >= 0
    ? szam
    : null;
}

function ido(ertek) {
  if (typeof ertek !== "string") return null;
  const reszek = ertek.split(":");
  if (reszek.length < 2 || reszek.length > 3) return null;
  for (const resz of reszek) {
    if (resz.length !== 2) return null;
    for (const karakter of resz) if (karakter < "0" || karakter > "9") return null;
  }
  const [ora, perc, mp = 0] = reszek.map(Number);
  if (ora > 23 || perc > 59 || mp > 59) return null;
  return reszek.length === 2 ? `${ertek}:00` : ertek;
}

function datum(ertek) {
  if (typeof ertek !== "string" || !ertek.trim()) return null;
  const d = new Date(ertek);
  return isNaN(d) ? null : d;
}

// A nem létező napot is kiszűri (pl. 2026-02-31)
function joDatum(szoveg) {
  if (typeof szoveg !== "string") return false; // ?datum=a&datum=b esetén tömb jönne

  const reszek = szoveg.split("-");
  if (reszek.length !== 3) return false;
  if (reszek[0].length !== 4 || reszek[1].length !== 2 || reszek[2].length !== 2) return false;

  for (const resz of reszek) {
    for (const karakter of resz) {
      if (karakter < "0" || karakter > "9") return false;
    }
  }

  const [ev, ho, nap] = reszek.map(Number);
  const d = new Date(Date.UTC(ev, ho - 1, nap));
  return d.getUTCFullYear() === ev && d.getUTCMonth() === ho - 1 && d.getUTCDate() === nap;
}

function joEmail(ertek) {
  return typeof ertek === "string" && ertek.includes("@");
}


async function jelszoStimmel(felhasznaloId, jelszo) {
  if (!jelszo) return false;
  const [sorok] = await pool.query(
    "SELECT jelszo_hash FROM felhasznalo WHERE felhasznalo_id = ?",
    [felhasznaloId]
  );
  if (!sorok.length) return false;
  return bcrypt.compare(String(jelszo), sorok[0].jelszo_hash);
}


module.exports = { KEDVEZMENYEK, NAPOK, joId, szoveg, nemNegativ, ido, datum, joDatum, joEmail, jelszoStimmel };
