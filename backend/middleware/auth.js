// =====================================================================
//  middleware/auth.js – "KI VAGY?"  (bejelentkezés ellenőrzése)
//
//  Az Authorization: Bearer <accessToken> fejlécből kiolvassa a tokent,
//  ellenőrzi az aláírást és a lejáratot, majd kitölti a req.user-t:
//    req.user = { id, szerepkor, iat, exp }
//  (Az e-mail NINCS a tokenben – ha kell, az adatbázisból kell lekérni.)
//
//  401 = hiányzó / érvénytelen / lejárt token
// =====================================================================
const jwt = require("jsonwebtoken");

function auth(req, res, next) {
  const header = req.headers.authorization;
  const token = header && header.startsWith("Bearer ") ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ error: "Hiányzó token" });
  }

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: "Érvénytelen vagy lejárt token" });
  }
}

module.exports = auth;
