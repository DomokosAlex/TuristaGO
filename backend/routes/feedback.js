// =====================================================================
//  routes/feedback.js – visszajelzés küldése az üzemeltetőnek
//
//  POST /api/feedback     bejelentkezett felhasználó
//    Body: { subject, message }   (message ≤ 5000 karakter)
//    15 percenként legfeljebb 5 kérés (express-rate-limit)
//
//  A levél a MAIL_TO címre megy, a válaszcím a felhasználó e-mailje.
//  Az e-mail címet az adatbázisból olvassuk ki, mert a tokenben csak az id
//  és a szerepkör van (korábban itt req.user.email állt, ami mindig undefined volt).
// =====================================================================
const express = require("express");
const rateLimit = require("express-rate-limit");
const pool = require("../config/db");
const auth = require("../middleware/auth");
const { hibaValasz } = require("../utils/hiba");
const { visszajelzesEmail } = require("../services/emailek");

const router = express.Router();

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: { error: "Túl sok visszajelzés, próbáld újra később" },
});

router.post("/", auth, limiter, async (req, res) => {
  try {
    const { subject, message } = req.body || {};
    if (!subject || !message || String(subject).length > 200 || String(message).length > 5000) {
      return res.status(400).json({ error: "Hiányzó vagy túl hosszú adat (tárgy ≤ 200, üzenet ≤ 5000 karakter)" });
    }

    const [sorok] = await pool.query(
      "SELECT email, CONCAT(vezeteknev, ' ', keresztnev) AS nev FROM felhasznalo WHERE felhasznalo_id = ?",
      [req.user.id]
    );
    if (!sorok.length) return res.status(404).json({ error: "Nincs ilyen felhasználó" });

    try {
      await visszajelzesEmail({
        felhasznaloId: req.user.id,
        nev: sorok[0].nev,
        email: sorok[0].email,
        targy: String(subject),
        uzenet: String(message),
      });
    } catch (err) {
      console.error("Visszajelzés e-mail hiba:", err.message);
      return res.status(502).json({ error: "Nem sikerült elküldeni" });
    }
    res.json({ ok: true });
  } catch (err) {
    hibaValasz(res, err);
  }
});

module.exports = router;
