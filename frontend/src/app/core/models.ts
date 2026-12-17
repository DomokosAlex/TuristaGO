// A választható kedvezmények (ugyanezek vannak a backendben is)

/*extends Omit<Latvanyossag, 'leiras'>   KIHAGYJA AZ ELEMET*/
/** extends Pick<Latvanyossag, 'latvanyossag_id' | 'megnevezes'> KIVALASSZA AZ ELEMET */

export const KEDVEZMENYEK = ['Felnőtt', 'Diák', 'Szociális'] as const;
export type Kedvezmeny = (typeof KEDVEZMENYEK)[number];

// Amit a regisztrációnál a backendnek küldünk (POST /api/auth/register)
export interface RegisztracioAdat {
  vezeteknev: string;
  keresztnev: string;
  email: string;
  jelszo: string;
  lakcim: string;
  preferalt_kedvezmeny?: Kedvezmeny;
}

// Amit a backend siker esetén visszaad (201)
export interface RegisztracioValasz {
  id: number;
  email: string;
  csoport_id: number;
}

// A felhasználó szerepköre (a backend szerepkor tábla megnevezései)
export type Szerepkor = 'turista' | 'dolgozo' | 'fo_admin' | 'latvanyossag_admin';

export interface FelhasznaloReszletes {
  felhasznalo_id: number;
  vezeteknev: string;
  keresztnev: string;
  email: string;
  lakcim: string;
  foto_url: string;
  foto_public_id: string | null;
  preferalt_kedvezmeny: Kedvezmeny | null;
  regisztracio_ideje: string;
  szerepkor_id: number;
  szerepkor: Szerepkor;
  latvanyossag_id: number | null;
  latvanyossag: string | null;
  aktiv: number;
  torles_datum: string;
}
// A bejelentkezeskor megadott felhasználó adatai
export interface Felhasznalo {
  id: number;
  vezeteknev: string;
  keresztnev: string;
  email: string;
  szerepkor: Szerepkor;
}

// Amit a backend belépéskor visszaad (POST /api/auth/login)
export interface BelepesValasz {
  accessToken: string;
  refreshToken: string;
  user: Felhasznalo;
}

// A GET /api/felhasznalo/profil válasza
export interface ProfilValasz {
  felhasznalo_id: number;
  vezeteknev: string;
  keresztnev: string;
  email: string;
  lakcim: string;
  foto_url: string;
  preferalt_kedvezmeny: Kedvezmeny | null;
  regisztracio_ideje: string;
  szerepkor: Szerepkor;
  latvanyossag_id: number | null;
  latvanyossag: string | null;
}

// PATCH /api/latvanyossag/:id/megjelenes
export interface MegjelenesKeres {
  megjelenhet: boolean;
  megjelenes_kezdete?: string; // "2026-12-01 09:00", ha nincs: azonnal
}

export interface MegjelenesValasz {
  message: string;
  megjelenhet: number;
  megjelenes_kezdete: string | null;
}

//backend latvanyossagok lekeres
export interface LatvanyossagAlapAdatok {
  latvanyossag_id: number;
  megnevezes: string;
  tartozkodasi_cim: string;
  leiras: string;
  megjelenhet: number; // 0 a nem jelenhet meg
  megjelenes_kezdete: string; // csak akkor valtozik meg ha
  letrehozva_datum: string;
}
/*ALTER TABLE latvanyossag
 "latvanyossag_id": 1,
    "megnevezes": "Fehérgyarmati templom",
    "tartozkodasi_cim": "...",
    "leiras": "...",
    "megjelenhet": 1,
    "megjelenes_kezdete": "2026-12-01T00:00:00.000Z",
    "kep_id": 4,
    "kep_url": "https://res.cloudinary.com/..."
*/

export interface Latvanyosag_keppel
  extends LatvanyossagAlapAdatok, Omit<LatvanyossagKep, 'latvanyossag_id'> {}

export const NAPOK = [
  'Hétfő',
  'Kedd',
  'Szerda',
  'Csütörtök',
  'Péntek',
  'Szombat',
  'Vasárnap',
] as const;
export type Nap = (typeof NAPOK)[number];

export interface LatvanyossagKep {
  kep_id: number;
  latvanyossag_id: number;
  kep_url: string;
}

export interface KedvezmenyTipus {
  kedvezmeny_id: number;
  latvanyossag_id: number;
  kedvezmeny_nev: Kedvezmeny;
  kedvezmeny_merteke: number | string;
}

export interface Nyitvatartas {
  nyitvatartas_id: number;
  latvanyossag_id: number;
  nap_neve: Nap;
  kezdet_ora: string | null; // "09:00:00", zárva napon null
  vege_ora: string | null;
  allapot: 'nyitva' | 'zárva';
}

export interface ZarvaTartas {
  zarvatartas_id: number;
  latvanyossag_id: number;
  kezdo_datum: string;
  vege_datum: string;
  indok: string | null;
}


export type Allapot_Csoport = 'aktiv'| 'archivalt'| 'torolt';

export type Allapot_Berlet = 'inaktiv'| 'aktiv'| 'lejart';

export type Csoport_kategoria ='egyeni'| 'csoportos';

export interface Berletek {
  berlet_id: number;
  rendeles_id: number;
  vasarlas_datum: string;
  ervenyes_kezdet: string;
  ervenyes_vege: string;
  allapot: Allapot_Berlet;
}

export interface felhasznalo_berlet {
  felhasznalo_berlet_id: number;
  felhasznalo_id: number;
  berlet_id: number;
  qr_token: string;
}

export type Rendeles_allapot = 'folyamatban'| 'kifizetve'| 'torolt';

export interface Rendeles {
  rendeles_id: number;
  csoport_id: number;
  allapot: Rendeles_allapot;
  osszeg: number; // decimal (10,2)
}



export interface BerletBirtokos {
  felhasznalo_id: number;
  vezeteknev: string;
  keresztnev: string;
  meg_tag: number | boolean;
}

export interface BerletReszletek extends Berletek {
  csoport_id: number;
  csoport_nev: string;
  vezeto_felhasznalo_id: number;
  vezeto_vezeteknev: string;
  vezeto_keresztnev: string;
  sajat_vezeteknev: string;
  sajat_keresztnev: string;
  teruletek: RendelesTerulet[];
  birtokosok?: BerletBirtokos[]; // csak a vezetőnek jön
}
export interface CsoportAdatok {
  vezeto_felhasznalo_id: number;
  csoport_id: number;
  csoport_nev: string;
  csoport_kategoria: Csoport_kategoria;
  letrehozva_datum: string;
  allapot: Allapot_Csoport;
}

export type Tag_allapot = 'aktiv' | 'fuggoben' | 'kilepett' | 'elutasitott';

export interface CsoportTagok {
  csoport_tagok_id: number;
  csoport_id: number;
  felhasznalo_id: number;
  csatlakozasi_ido: string;
  tag_allapot: Tag_allapot;
  meghivo_token_hash: string;
  meghivo_lejarat: string;
}

// ---------- Csoport részletek (GET /api/csoport/:id) ----------
export interface CsoportTag {
  felhasznalo_id: number;
  vezeteknev: string;
  keresztnev: string;
  email?: string;
  preferalt_kedvezmeny: Kedvezmeny;
  tag_allapot: Tag_allapot;
  csatlakozasi_ido: string;
}

export interface CsoportVezeto {
  felhasznalo_id: number;
  vezeteknev: string;
  keresztnev: string;
  email?: string;
  preferalt_kedvezmeny: Kedvezmeny;
}

export interface CsoportReszletek {
  //GET /api/csoport/:id
  csoport_id: number;
  vezeto_felhasznalo_id: number;
  csoport_nev: string;
  csoport_kategoria: Csoport_kategoria;
  allapot: Allapot_Csoport;
  letrehozva_datum: string;
  szerepem: 'vezeto' | 'tag';
  vezeto: CsoportVezeto;
  tagok: CsoportTag[];
}

export interface CsoportLetrehozasaValasz {
  csoport_id: number;
}

export interface CsoportMeghivo {
  csoport_id: number;
  csoport_nev: string;
  csoport_kategoria: Csoport_kategoria;
  vezeto_vezeteknev: string;
  vezeto_keresztnev: string;
}

export interface CsoportAtnevezesValasz {
  message: string;
}

export interface CsoportArchivalasValasz {
  message: string;
  allapot: string;
}

export interface CsoportTorolValasz {
  message: string;
  kileptetett_tagok: number;
}

export interface CsoportTagMeghivasValasz {
  message: string;
  felhasznalo_id: number;
  meghivo_lejarat: string;
}

export interface CsoportTagKilepValasz {
  message: string;
}

export interface CsoportMeghivoVelemenyValasz {
  message: MeghivoVelemeny;
}

// PUT /api/csoport/:id/vezeto – vezetői szerep átadása
export interface CsoportVezetoSzerepatadValasz {
  message: string;
  uj_vezeto_id: number;
}
export type MeghivoVelemeny = 'elfogad' | 'elutasit';

// ---------- Admin dashboard ----------
export interface Munkatars {
  beosztas_id: number;
  felhasznalo_id: number;
  csatlakozas_datum: string;
  kilepett_datum: string;
  vezeteknev: string;
  keresztnev: string;
  email: string;
  lakcim: string;
}

export type UjDolgozoKeres = Omit<RegisztracioAdat, 'preferalt_kedvezmeny'>;

export interface UjDolgozoValasz {
  felhasznalo_id: number;
  beosztas_id: number;
}

export interface HibaValasz {
  error: string;
}
export interface Dolgozo_Torles {
  message: string;
  lezart_beosztasok: number;
}

export interface OsszesDolgozo {
  beosztas_id: number;
  felhasznalo_id: number;
  vezeteknev: string;
  keresztnev: string;
  email: string;
  lakcim: string;
  latvanyossag: string;
  szerepkor: 'dolgozo' | 'latvanyossag_admin';
}

export interface UjLatvanyossagAdminKeres extends UjDolgozoKeres {
  latvanyossag_id: number;
}

export interface UjLatvanyossagValasz {
  latvanyossag_id_valasz: number;
  kep_id: string;
} // res.status(201).json({ id: latvanyossagId, kep_id: kepEredmeny.insertId });

export interface UjLatvanyossagKeres {
  megnevezes: string;
  tartozkodasi_cim: string;
  leiras: string;
}

// vezeteknev, keresztnev, email, lakcim , jelszo
export interface LatvanyossagTorles {
  message: string;
  torolt_kepek: number;
}

export interface LatvanyossagModositasKeres {
  megnevezes: string;
  tartozkodasi_cim: string;
  leiras: string;
}

export interface UzenetValasz {
  message: string;
}
export interface MunkatarsModositasKeres {
  vezeteknev: string;
  keresztnev: string;
  email: string;
  lakcim: string;
  latvanyossag_id: number;
  jelszo?: string; // csak akkor küldjük, ha tényleg változik
}


// ---------- Látványosság admin: képek, területek ----------

// POST /api/latvanyossag/:id/kepek válasza
export interface KepFeltoltesValasz {
  kep_id: number;
  kep_url: string;
}

// PUT /api/latvanyossag/:id/kepek/:kepId válasza
export interface KepCsereValasz extends KepFeltoltesValasz {
  message: string;
}

// Amit a terület felvételénél / módosításánál küldünk
export interface TeruletKeres {
  terulet_megnevezes: string;
  terulet_leiras: string;
  terulet_ar: number;
}

// POST /api/latvanyossag/:id/teruletek válasza
export interface TeruletFelvetelValasz {
  terulet_id: number;
}

/*SELECT b.beosztas_id, b.felhasznalo_id, b.csatlakozas_datum, b.kilepett_datum,
              f.vezeteknev, f.keresztnev, f.email*/

export interface Dolgozok {
  beosztas_id: number;
  felhasznalo_id: number;
  csatlakozas_datum: string;
  kilepett_datum: string;
  vezeteknev: string;
  keresztnev: string;
  email: string;
}

// =====================================================================
//  ÚJ: jelszó, körlevél, kapu, statisztika (a backend új route-jai)
// =====================================================================

// GET /api/jelszo/ellenorzes
export interface JelszoLinkAllapot {
  ervenyes: boolean;
  cel?: 'meghivo' | 'jelszo';
  email?: string;
  nev?: string;
}

// ---------- Körlevél / üzenet (harang) ----------
export type KorlevelCimzett = 'latvanyossag_admin' | 'dolgozo' | 'mindketto';

export interface UzenetKuldes {
  targy: string;
  szoveg: string;
  cimzettek?: KorlevelCimzett; // csak a Fő adminnál
}
export interface UzenetKuldes_adminnak {
  targy: string;
  szoveg: string;
}

export interface BeerkezettUzenet {
  id: number;
  letrehozva: string;
  tipus: 'korlevel' | 'fo_adminnak';
  targy: string;
  szoveg: string;
  kuldo_nev: string;
  kuldo_szerepkor: Szerepkor;
  latvanyossag: string | null;
  olvasva: string | null;
}

export interface ElkuldottUzenet {
  id: number;
  letrehozva: string;
  tipus: 'korlevel' | 'fo_adminnak';
  cimzett_csoport: string;
  targy: string;
  szoveg: string;
  cimzettek: {
    id: number;
    nev: string;
    olvasva: string | null;
    email_allapot: 'kuldes' | 'elkuldve' | 'sikertelen';
  }[];
}

// ---------- Kapu ----------
export interface KapuAllapot {
  latvanyossag_id: number;
  latvanyossag: string;
  tartozkodasi_cim: string;
  nyitva: boolean;
  ok: string | null;
  mai_nyitvatartas: {
    nap: string;
    allapot: string;
    kezdet: string | null;
    vege: string | null;
  } | null;
  zarva_tartas: { indok: string | null; kezdo_datum: string; vege_datum: string } | null;
  zaras_utan: boolean;
}

// GET /api/beolvasas/qr/:qrToken
export interface QrEllenorzes {
  latvanyossag_id: number;
  latvanyossag: string;
  birtokos: {
    felhasznalo_id: number;
    vezeteknev: string;
    keresztnev: string;
    foto_url: string;
    kedvezmeny: Kedvezmeny;
  };
  berlet: {
    berlet_id: number;
    csoport_nev: string;
    ervenyes_kezdet: string;
    ervenyes_vege: string;
  };
  teruletek: { terulet_id: number; terulet_megnevezes: string }[];
  kovetkezo: 'belepes' | 'kilepes' | 'elutasitva';
  bent_naplo_id: number | null;
  elutasitas_oka: string | null;
}

export interface BelepesEredmeny {
  naplo_id: number;
  eredmeny: 'elfogadva' | 'elutasitva';
  elutasitas_oka: string | null;
  birtokos: string;
  latvanyossag: string;
}

export interface BentLevo {
  naplo_id: number;
  belepes_ideje: string;
  vezeteknev: string;
  keresztnev: string;
  preferalt_kedvezmeny: Kedvezmeny | null;
  zaras_utan_bent: boolean;
}

export interface BentValasz {
  latvanyossag: string;
  zaras_utan: boolean;
  figyelmeztetes: string | null;
  bent: BentLevo[];
}

export interface Figyelmeztetes {
  naplo_id: number;
  belepes_ideje: string;
  kilepes_ideje: string | null;
  elutasitas_oka: string;
  latvanyossag_id: number;
  latvanyossag: string;
  vezeteknev: string;
  keresztnev: string;
  tipus: 'illetektelen' | 'automatikus' | 'kezi';
}

export interface NaploSor {
  naplo_id: number;
  belepes_ideje: string;
  kilepes_ideje: string | null;
  validalas_eredmeny_QR: 'elfogadva' | 'elutasitva';
  elutasitas_oka: string | null;
  latvanyossag_id?: number;
  latvanyossag?: string;
  vezeteknev: string;
  keresztnev: string;
  berlet_id: number;
  dolgozo_vezeteknev: string | null;
  dolgozo_keresztnev: string | null;
}


export interface PenzCsoport {
  db: number;
  osszeg: number;
}


// =====================================================================
//  Rendelés és fizetés (Barion) – csoport bérletvásárlás
// =====================================================================

// POST /api/rendeles
export interface RendelesInditasValasz {
  rendeles_id: number;
}

// GET /api/rendeles?csoport_id=...
export interface RendelesekLeker extends Rendeles {
  terulet_db: number;
  berlet_id: number | null;
}

export interface Terulet {
  terulet_id: number;
  latvanyossag_id: number;
  latvanyossag: string;
  terulet_megnevezes: string;
  terulet_leiras: string;
  terulet_ar: number | string; // a DECIMAL oszlopot a mysql2 szövegként küldi
}

// GET /api/rendeles/:id 
export interface RendelesTerulet extends Pick<
  Terulet,'latvanyossag_id' | 'terulet_id' | 'terulet_megnevezes' | 'terulet_ar'> {
  latvanyossag: string; // latvanyossag neve, csak itt van
}

// GET /api/rendeles/:id  – rendelés + területek + összeg
export interface RendelesTetel {
  rendeles_id: number;
  csoport_id: number;
  csoport_nev: string;
  allapot: Rendeles_allapot;

  alap_osszeg: number; // Egynapos alapár
  osszeg: number;      // A kiválasztott időszak teljes ára
  napok: number;       // A kiválasztott napok száma

  teruletek: RendelesTerulet[];
}

// POST /api/rendeles/:id/teruletek
export interface TeruletHozzaadasValasz {
  rendeles_id: number;
  terulet_id: number;
  osszeg: number | string;
}

// GET /api/rendeles/sajat-folyamatban
export interface BovithetoRendeles {
  rendeles_id: number;
  csoport_id: number;
  csoport_nev: string;
  osszeg: number;
  terulet_db: number;
}

// DELETE /api/rendeles/:id/teruletek/:teruletId
export interface TeruletTorol {
  rendeles_id: number;
  osszeg: number;
}

// DELETE /api/rendeles/:id
export interface RendelesTorol {
  message: string;
}

export type FizetesStatuszok =
  | 'Prepared'
  | 'Started'
  | 'InProgress'
  | 'Waiting'
  | 'Reserved'
  | 'Authorized'
  | 'Succeeded'
  | 'PartiallySucceeded'
  | 'Canceled'
  | 'Expired'
  | 'Failed';

export interface Fizetes {
  fizetes_id: number;
  payment_request_id: string;
  barion_payment_id: string | null;
  vegosszeg: number;
  penznem: string;
  statusz: FizetesStatuszok;
  kiserlet_idopontja: string;
  utolso_frissites: string;
  szamlaszam: string | null;
}

// GET /api/fizetes/rendeles/:rendelesId
export interface FizetesKiserletek {
  rendeles_id: number;
  rendeles_allapot: Rendeles_allapot;
  fizetesek: Fizetes[];
}

// POST /api/fizetes/rendeles/:rendelesId → a Barion fizetőoldal címe
export interface FizetesValasz {
  fizetes_id: number;
  payment_request_id: string;
  payment_id: string;
  gateway_url: string;

  ervenyes_kezdet: string;
  ervenyes_vege: string;
  napok: number;
  osszeg: number;
}

// GET /api/fizetes/:id/allapot
export interface FizetesAllapotFrissites {
  fizetes_id: number;
  rendeles_id: number;
  statusz: FizetesStatuszok;
  rendeles_allapot: Rendeles_allapot;
  berlet_id: number | null;
}
