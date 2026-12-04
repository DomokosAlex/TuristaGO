// =====================================================================
//  services/mailer.js – e-mail küldés Brevo SMTP-n keresztül (Nodemailer)
//
//  Ez az EGYETLEN hely, ami az SMTP szerverrel beszél.
//    levelKuldes({ cimzett, nev, targy, html, szoveg, csatolmanyok, valaszCim })
//    kapcsolatEllenorzes()   → a szerver indulásakor (index.js)
//
//  A levelek tartalma a services/emailSablonok.js-ben, a küldő függvények
//  a services/emailek.js-ben vannak.
//
//  Beállítások a .env-ben:
//    SMTP_HOST (smtp-relay.brevo.com), SMTP_PORT (587), SMTP_USER, SMTP_PASS,
//    MAIL_FROM ("TuristaGo <noreply@sajatdomain.hu>" – a Brevóban hitelesített cím!)
// =====================================================================
const nodemailer = require("nodemailer");

const port = Number(process.env.SMTP_PORT) || 587;

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port,
  secure: port === 465, // 587-en STARTTLS
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
});

// csatolmanyok: nodemailer formátum, pl.
//   { filename: 'qr.png', content: <Buffer>, cid: 'qr' }   (cid = a HTML-ben <img src="cid:qr">)
async function levelKuldes({ cimzett, nev, targy, html, szoveg, csatolmanyok = [], valaszCim }) {
  return transporter.sendMail({
    from: process.env.MAIL_FROM,
    to: nev ? { name: nev, address: cimzett } : cimzett,
    subject: targy,
    text: szoveg,
    html,
    attachments: csatolmanyok,
    replyTo: valaszCim,
  });
}

async function kapcsolatEllenorzes() {
  try {
    await transporter.verify();
    console.log("SMTP kapcsolat rendben (Brevo)");
  } catch (err) {
    console.error("SMTP kapcsolat hiba – az e-mailek nem fognak kimenni:", err.message);
  }
}

module.exports = { levelKuldes, kapcsolatEllenorzes, transporter };
