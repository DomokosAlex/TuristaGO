// =====================================================================
//  services/cloudinary.js – képek tárolása a Cloudinaryn
//
//  Csak a Cloudinaryval beszél, az adatbázishoz nem nyúl: a route-ok mentik
//  el a visszakapott { url, publicId } párost.
//
//    profilkepFeltoltes(buffer, felhasznaloId)       védett (aláírt link)
//    latvanyossagKepFeltoltes(buffer, latvanyossagId) nyilvános
//    kepTorles(publicId, tipus)                       régi kép törlése (hibát nem dob)
//
//  Mappák a Cloudinaryn:
//    turistago/oldal/alap-profilkep.png               ← kézzel feltöltve, sosem törlődik
//    turistago/felhasznalok/<felhasznalo_id>/profil/  ← profilképek  (type: authenticated)
//    turistago/latvanyossagok/<latvanyossag_id>/      ← galéria      (type: upload)
//
//  Miért kell a public_id az adatbázisban?  Csere / törlés esetén ezzel
//  töröljük a régi képet a Cloudinaryból. Ha NULL, az az alapkép (vagy egy
//  régi, nem Cloudinarys kép) – azt soha nem töröljük.
//
//  Beállítás a .env-ben:  CLOUDINARY_URL=cloudinary://API_KEY:API_SECRET@CLOUD_NAME
//  (az SDK magától beolvassa)
// =====================================================================
const { v2: cloudinary } = require("cloudinary");

cloudinary.config({ secure: true });

const TIPUS = {
  VEDETT: "authenticated", // csak aláírt linkkel érhető el
  NYILVANOS: "upload",
};

// A Cloudinary hibáit egységes kódra fordítjuk (utils/hiba.js → 502)
function cloudinaryHiba(eredeti) {
  const hiba = new Error(`Cloudinary hiba: ${eredeti && eredeti.message ? eredeti.message : eredeti}`);
  hiba.code = "CLOUDINARY_HIBA";
  hiba.eredeti = eredeti;
  return hiba;
}

// Feltöltés a memóriában lévő képből (buffer)
function feltoltes(buffer, mappa, tipus) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: mappa,
        type: tipus,
        resource_type: "image",
        // tároláskor max 1600 px, hogy kevesebb kreditet fogyasszon
        transformation: [{ width: 1600, height: 1600, crop: "limit" }],
      },
      (hiba, eredmeny) => (hiba ? reject(cloudinaryHiba(hiba)) : resolve(eredmeny))
    );
    stream.end(buffer);
  });
}

// Megjelenítő link: max 500×500 px, automatikus formátum és minőség.
// Védett képnél aláírt link (az ingyenes csomagban nem jár le, így elmenthető).
function linkKeszites(publicId, version, tipus) {
  return cloudinary.url(publicId, {
    type: tipus,
    version,
    sign_url: tipus === TIPUS.VEDETT,
    secure: true,
    transformation: [
      { width: 500, height: 500, crop: "limit" },
      { fetch_format: "auto", quality: "auto" },
    ],
  });
}

// Profilkép: védett, a felhasználó saját mappájába.
// A felhasznaloId MINDIG a tokenből jöjjön (req.user.id), ne a klienstől.
async function profilkepFeltoltes(buffer, felhasznaloId) {
  const e = await feltoltes(buffer, `turistago/felhasznalok/${felhasznaloId}/profil`, TIPUS.VEDETT);
  return { url: linkKeszites(e.public_id, e.version, TIPUS.VEDETT), publicId: e.public_id };
}

// Látványosság kép: nyilvános, a látványosság mappájába
async function latvanyossagKepFeltoltes(buffer, latvanyossagId) {
  const e = await feltoltes(buffer, `turistago/latvanyossagok/${latvanyossagId}`, TIPUS.NYILVANOS);
  return { url: linkKeszites(e.public_id, e.version, TIPUS.NYILVANOS), publicId: e.public_id };
}

// Régi kép törlése. NULL public_id = alapkép / nincs kép → nem csinál semmit.
// Hibát nem dob tovább: egy beragadt kép miatt nem állítjuk meg a kérést.
async function kepTorles(publicId, tipus) {
  if (!publicId) return;
  try {
    await cloudinary.uploader.destroy(publicId, { type: tipus, invalidate: true, resource_type: "image" });
  } catch (hiba) {
    console.error(`Cloudinary törlési hiba (${publicId}):`, hiba.message || hiba);
  }
}

module.exports = { TIPUS, profilkepFeltoltes, latvanyossagKepFeltoltes, kepTorles };
