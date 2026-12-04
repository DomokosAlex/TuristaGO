
const pool = require('../config/db');
const {allapotFeldolgozas, NYITOTT_STATUSZOK} = require('../routes/rendeles_fizetes');
//2 perc a szerver inditasa utan megkerdezi bariont, hogy van e olyan fizetes ami mar ki lett fizetve,
//de a lokalis adatb-ben meg nincs frissitve
const KIVARAS_PERC = 2;

async function fuggoFizetesekEllenorzese() {
  const [sorok] = await pool.query(
    `SELECT fizetes_id, barion_payment_id FROM fizetes
      WHERE barion_payment_id IS NOT NULL
        AND statusz IN (?)
        AND COALESCE(utolso_frissites, kiserlet_idopontja) < NOW() - INTERVAL ? MINUTE
      ORDER BY kiserlet_idopontja ASC
      LIMIT 50`,
    [NYITOTT_STATUSZOK, KIVARAS_PERC]
  );

  console.log(`Egyeztetes fut: ${sorok}`);
  for (const s of sorok) {
    try {
      await allapotFeldolgozas(s.barion_payment_id);
    } catch (err) {
      console.error(`Egyeztetés hiba: fizetes_id=${s.fizetes_id}`, err.message);
    }
  }
}

let fut = false;
function egyeztetoInditas() {
  setInterval(async () => {
    if (fut) return;            // ne fusson ketszer
    fut = true;
    try { await fuggoFizetesekEllenorzese(); }
    finally { fut = false; }
  }, 2 * 60 * 1000);
}

module.exports = { egyeztetoInditas };