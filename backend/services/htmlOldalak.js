// =====================================================================
//  services/htmlOldalak.js – egyszerű HTML oldalak, amiket a backend maga
//  szolgál ki (nem a frontend). Jelenleg: az e-mailes meghívó válaszoldala.
//
//    eredmenyOldal({ cim, uzenet, siker, gombUrl?, gombFelirat? })
//    megerositoOldal({ cim, uzenet, token, valasz })   POST űrlap (csak ha
//                                                      MEGHIVO_MEGEROSITES=igen)
//
//  Kinézet: a levelekkel azonos sötét téma. A logó a /kepek/logo.png címről
//  jön (index.js → express.static az images mappára).
// =====================================================================

const C = {
  page: "#0d1117",
  card: "#161b22",
  border: "#2a313c",
  text: "#e6edf3",
  muted: "#9aa4b2",
  green: "#2fbf71",
  red: "#f0716b",
};

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function oldal(cim, tartalom) {
  return `<!doctype html>
<html lang="hu">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex">
  <title>${esc(cim)} – TuristaGo</title>
  <style>
    body { margin:0; min-height:100vh; display:flex; align-items:center; justify-content:center;
           background:${C.page}; color:${C.text}; font-family:Arial,Helvetica,sans-serif; }
    .kartya { width:100%; max-width:480px; margin:24px; padding:32px 28px; text-align:center;
              background:${C.card}; border:1px solid ${C.border}; border-radius:10px; }
    .logo { display:inline-block; background:#f7f6f2; border-radius:12px; padding:8px; margin-bottom:18px; }
    .logo img { display:block; width:160px; height:auto; border-radius:8px; }
    h1 { margin:0 0 12px; font-size:22px; }
    p  { margin:0 0 20px; line-height:1.6; color:${C.text}; }
    .gomb { display:inline-block; padding:12px 24px; border-radius:6px; border:0; cursor:pointer;
            font-weight:bold; font-size:15px; text-decoration:none; background:${C.green}; color:#0d1117; }
    .masodlagos { background:transparent; color:${C.muted}; border:1px solid ${C.border}; }
  </style>
</head>
<body>
  <main class="kartya">
    <div class="logo"><img src="/kepek/logo.png" alt="TuristaGo"></div>
    ${tartalom}
  </main>
</body>
</html>`;
}

function eredmenyOldal({ cim, uzenet, siker, gombUrl, gombFelirat = "Tovább a TuristaGo-ra" }) {
  return oldal(
    cim,
    `<h1 style="color:${siker ? C.green : C.red};">${esc(cim)}</h1>
    <p>${esc(uzenet)}</p>
    ${gombUrl ? `<a class="gomb" href="${esc(gombUrl)}">${esc(gombFelirat)}</a>` : ""}`
  );
}

// Megerősítő oldal: a választ csak a gomb (POST) rögzíti, így a levelezők
// linkellenőrzői (amik megnyitják a linkeket) nem tudnak helyetted válaszolni.
function megerositoOldal({ cim, uzenet, token, valasz }) {
  const elfogad = valasz === "elfogad";
  return oldal(
    cim,
    `<h1 style="color:${C.green};">${esc(cim)}</h1>
    <p>${esc(uzenet)}</p>
    <form method="post" action="/api/csoport/meghivo/valasz">
      <input type="hidden" name="token" value="${esc(token)}">
      <input type="hidden" name="valasz" value="${esc(valasz)}">
      <button class="gomb${elfogad ? "" : " masodlagos"}" type="submit">
        ${elfogad ? "Igen, elfogadom" : "Igen, elutasítom"}
      </button>
    </form>`
  );
}

module.exports = { eredmenyOldal, megerositoOldal };
