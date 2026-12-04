// =====================================================================
//  middleware/kepFeltolto.js – képfájl fogadása (multer)
//
//  A képet memóriában tartja, a route egyből továbbküldi a Cloudinaryra
//  (services/cloudinary.js). Lemezre semmi nem kerül.
//
//  Használat:  router.put("/profil", auth, kepFeltolto.single("kep"), ...)
//              → a fájl a req.file-ban, a többi mező a req.body-ban
//                (multipart kérésnél MINDEN mező szövegként jön, pl. "5").
//
//  Ha a kérés nem multipart (pl. sima JSON), a multer nem csinál semmit,
//  a req.body-t az express.json() tölti ki – így a kép nélküli JSON kérések
//  ugyanúgy működnek, mint eddig.
//
//  Hibák (a middleware/hibakezelo.js fordítja le):
//    túl nagy fájl  → 413     nem kép → 400
// =====================================================================
const multer = require("multer");

const MAX_MERET_MB = 10; // a Cloudinary ingyenes csomag képenkénti limitje

const kepFeltolto = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_MERET_MB * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith("image/")) return cb(null, true);
    const hiba = new Error("Csak képfájl tölthető fel.");
    hiba.code = "NEM_KEP";
    cb(hiba);
  },
});

module.exports = { kepFeltolto, MAX_MERET_MB };
