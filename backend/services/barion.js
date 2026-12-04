// =====================================================================
//  services/barion.js – kapcsolat a Barion fizetési rendszerrel
//
//  Csak a HTTP hívásokat végzi, az adatbázishoz nem nyúl.
//    fizetesInditas(adat)        → Payment/Start (v2)        { PaymentId, GatewayUrl, Status, ... }
//    fizetesAllapot(paymentId)   → GetPaymentState (v4)      { PaymentId, Status, Total, Currency, ... }
//    gatewayUrl(paymentId)       → a fizetőoldal címe (folytatáshoz)
//
//  Beállítások a .env-ben:
//    BARION_KORNYEZET = test | eles     (test = sandbox, alapértelmezett)
//    BARION_POS_KEY   = a Barion bolt titkos kulcsa (POSKey)
//    BARION_PAYEE     = a Barion fiók e-mail címe, ahová a pénz érkezik
//
//  A Node 18+ beépített fetch()-ét használja, nem kell hozzá új csomag.
// =====================================================================

const KORNYEZETEK = {
  test: { api: "https://api.test.barion.com", secure: "https://secure.test.barion.com" },
  eles: { api: "https://api.barion.com", secure: "https://secure.barion.com" },
};

function kornyezet() {
  return KORNYEZETEK[process.env.BARION_KORNYEZET] || KORNYEZETEK.test;
}
// ---------------------------------------------------------------------
// Barion HTTP hívás naplózással
// ---------------------------------------------------------------------
async function barionHivas(url, beallitas) {
  const requestId = beallitas.body
    ? JSON.parse(beallitas.body).PaymentRequestId
    : null;

  console.log("\n========== BARION HTTP REQUEST ==========");
  console.log("Időpont:", new Date().toISOString());
  console.log("URL:", url);
  console.log("Method:", beallitas.method);
  console.log("PaymentRequestId:", requestId);
  console.log("=========================================\n");

  let valasz;

  try {
    valasz = await fetch(url, {
      ...beallitas,
      headers: {
        "Content-Type": "application/json",
        "x-pos-key": process.env.BARION_POS_KEY,
        ...(beallitas.headers || {}),
      },
    });
  } catch (err) {
    console.error("[BARION] Hálózati hiba:", {
      message: err.message,
      code: err.code,
      cause: err.cause?.message,
      paymentRequestId: requestId,
    });
    throw err;
  }

  let adat;

  try {
    adat = await valasz.json();
  } catch (err) {
    console.error("[BARION] Nem sikerült JSON-ként feldolgozni a választ:", {
      status: valasz.status,
      message: err.message,
      paymentRequestId: requestId,
    });
    adat = {};
  }

  console.log("\n========== BARION HTTP RESPONSE ==========");
  console.log("PaymentRequestId:", requestId);
  console.log("HTTP status:", valasz.status);
  console.log("HTTP ok:", valasz.ok);
  console.log("Response:", JSON.stringify(adat, null, 2));
  console.log("===========================================\n");

  if (!valasz.ok || (Array.isArray(adat.Errors) && adat.Errors.length)) {
    const uzenet = (adat.Errors || [])
      .map((e) => `${e.ErrorCode}: ${e.Description}`)
      .join("; ");

    const hiba = new Error(`Barion hiba (${valasz.status}) ${uzenet}`);
    hiba.code = "BARION_HIBA";
    hiba.barion = adat.Errors;
    throw hiba;
  }

  return adat;
}

// ---------------------------------------------------------------------
// Fizetés indítása
// ---------------------------------------------------------------------
async function fizetesInditas(adat) {
  console.log("\n========== BARION PAYMENT START ==========");
  console.log("PaymentRequestId:", adat.paymentRequestId);
  console.log("Összeg:", adat.osszeg, adat.penznem);
  console.log("Payer:", adat.payerEmail);
  console.log("Környezet:", process.env.BARION_KORNYEZET);
  console.log("==========================================\n");

  try {
    const valasz = await barionHivas(
      `${kornyezet().api}/v2/Payment/Start`,
      {
        method: "POST",
        body: JSON.stringify({
          POSKey: process.env.BARION_POS_KEY,
          PaymentType: "Immediate",
          GuestCheckOut: true,
          FundingSources: ["All"],
          PaymentRequestId: adat.paymentRequestId,
          PayerHint: adat.payerEmail,
          PaymentWindow: "00:30:00",
          Locale: "hu-HU",
          Currency: adat.penznem,
          RedirectUrl: adat.redirectUrl,
          CallbackUrl: adat.callbackUrl,
          Transactions: [
            {
              POSTransactionId: `${adat.paymentRequestId}-1`,
              Payee: process.env.BARION_PAYEE,
              Total: adat.osszeg,
              Items: [
                {
                  Name: adat.megnevezes,
                  Description: adat.leiras,
                  Quantity: 1,
                  Unit: "db",
                  UnitPrice: adat.osszeg,
                  ItemTotal: adat.osszeg,
                },
              ],
            },
          ],
        }),
      }
    );

    console.log("\n========== BARION START SUCCESS ==========");
    console.log("PaymentId:", valasz.PaymentId);
    console.log("GatewayUrl:", valasz.GatewayUrl);
    console.log("Status:", valasz.Status);
    console.log("==========================================\n");

    return valasz;

  } catch (err) {
    console.error("\n========== BARION START FAILED ==========");
    console.error("PaymentRequestId:", adat.paymentRequestId);
    console.error("Error:", err.message);
    console.error("Code:", err.code);
    console.error("Barion errors:", err.barion);
    console.error("=========================================\n");

    throw err;
  }
}

// ---------------------------------------------------------------------
//  Fizetés állapotának lekérdezése (a callbacknek sosem hiszünk vakon,
//  mindig innen kérdezzük le a valódi állapotot)
// ---------------------------------------------------------------------
async function fizetesAllapot(paymentId) {
  return barionHivas(`${kornyezet().api}/v4/payment/${encodeURIComponent(paymentId)}/paymentstate`, {
    method: "GET",
  });
}

function gatewayUrl(paymentId) {
  return `${kornyezet().secure}/Pay?Id=${encodeURIComponent(paymentId)}&lang=hu_HU`;
}


module.exports = { fizetesInditas, fizetesAllapot, gatewayUrl };
