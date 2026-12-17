// Az időszak a fizetésindító POST body-ból jön:
//   { ervenyes_kezdet: "2026-12-20", ervenyes_vege: "2026-12-23" }   (mindkét nap beleszámít)
// A fizetes táblába kerül, onnan lesz belőle a bérlet és a végösszeg.
const DATUM = /^\d{4}-\d{2}-\d{2}$/;
const MAX_NAP = 30; // állítsd be, ahogy kell

// Siker: { kezdet, vege, napok }   Hiba: { hiba: "üzenet" }
async function idoszakEllenorzes(db, body) {
  const { ervenyes_kezdet: kezdet, ervenyes_vege: vege } = body || {};
  if (!DATUM.test(kezdet || "") || !DATUM.test(vege || "")) {
    return { hiba: "Hibás vagy hiányzó dátum (ervenyes_kezdet, ervenyes_vege: YYYY-MM-DD)" };
  }
  // A dátumműveletet a MySQL végzi: érvénytelen dátumra (pl. 02-31) NULL jön vissza
  const [[d]] = await db.query(
    "SELECT DATEDIFF(?, ?) + 1 AS napok, DATEDIFF(?, CURDATE()) AS kezdet_naptol",
    [vege, kezdet, kezdet]
  );
  if (d.napok == null || d.kezdet_naptol == null || d.napok < 1) return { hiba: "Érvénytelen időszak" };
  if (d.kezdet_naptol < 0) return { hiba: "A kezdet nem lehet a múltban" };
  if (d.napok > MAX_NAP) return { hiba: `Legfeljebb ${MAX_NAP} napra vehető bérlet` };
  return { kezdet, vege, napok: Number(d.napok) };
}

module.exports = { idoszakEllenorzes, MAX_NAP };