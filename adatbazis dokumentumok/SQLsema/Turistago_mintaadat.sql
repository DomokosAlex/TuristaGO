-- ============================================================
-- TuristaGo – MINTA ADATOK
-- Adatbázis: `turistago`
--
-- Csak INSERT-eket tartalmaz, a táblaszerkezetet (turistago.sql)
-- előbb be kell importálni. Az adatok egymásra hivatkoznak
-- (idegen kulcsok), ezért a sorrendjük nem módosítható.
--
-- Felhasználók:
--   Teszt Elek (turistago01@gmail.com) – az eredeti marad (fo_admin)
--   A többi mintafelhasználó jelszava: Minta1234!
--
-- A `csoport_tagok` és a `refresh_token` tábla szándékosan üres
-- (az előbbi az eredetiben is üres volt, az utóbbi futásidőben keletkezik).
-- ============================================================

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";
SET NAMES utf8mb4;

-- Ha a táblákban már van adat, először töröld (kikommentezve, szándékosan):
-- SET FOREIGN_KEY_CHECKS = 0;
-- TRUNCATE `beolvasas_naplozas`; TRUNCATE `szamla`; TRUNCATE `fizetes`;
-- TRUNCATE `felhasznalo_berlet`; TRUNCATE `berlet`; TRUNCATE `rendeles_teruletei`;
-- TRUNCATE `rendeles`; TRUNCATE `beosztas`; TRUNCATE `zarva_tartas`;
-- TRUNCATE `nyitvatartas`; TRUNCATE `kedvezmenytipus`; TRUNCATE `latvanyossag_terulet`;
-- TRUNCATE `latvanyossag_kep`; TRUNCATE `latvanyossag`; TRUNCATE `csoport_tagok`;
-- TRUNCATE `csoport`; TRUNCATE `refresh_token`; TRUNCATE `felhasznalo`; TRUNCATE `szerepkor`;
-- SET FOREIGN_KEY_CHECKS = 1;

-- --------------------------------------------------------
--
-- szerepkor
--

INSERT INTO `szerepkor` (`szerepkor_id`, `megnevezes`) VALUES
(1, 'turista'),
(2, 'dolgozo'),
(3, 'fo_admin'),
(4, 'latvanyossag_admin');


-- --------------------------------------------------------
--
-- felhasznalo
--

INSERT INTO `felhasznalo` (`felhasznalo_id`, `szerepkor_id`, `vezeteknev`, `keresztnev`, `email`, `jelszo_hash`, `foto_url`, `foto_public_id`, `regisztracio_ideje`, `preferalt_kedvezmeny`, `lakcim`, `aktiv`, `inaktivalva`) VALUES
(1, 3, 'Teszt', 'Elek', 'turistago01@gmail.com', '$2b$10$ko3q5Y6hdxB0xKoQd1.g4e6jW96wZ1U2aTO21LxMi.eWOKKX21NR.', 'https://res.cloudinary.com/nfptgbka/image/authenticated/s--MinPX1EH--/c_limit,h_500,w_500/f_auto,q_auto/v1794742967/turistago/felhasznalok/1/profil/td3nuvd5cjzcvbrlmunq?_a=BAMAROUu0', 'turistago/felhasznalok/1/profil/td3nuvd5cjzcvbrlmunq', '2026-03-10 13:00:00', NULL, '4931 Tarpa, Teszt utca 9.', 1, NULL),
(2, 1, 'Kovács', 'Anna', 'kovacs.anna@example.com', '$2b$10$WKbu4Keq3arWDmA9HQM3w.RXRS6IU15Sl9jeiyIlW.GDuFhIym9uO', 'https://res.cloudinary.com/nfptgbka/image/authenticated/s--Gf7ONrIA--/c_limit,h_500,w_500/f_auto,q_auto/v1794734569/turistago-demo/hakxlxjq9q1dm5aar22k?_a=BAMAROUu0', NULL, '2026-08-20 09:00:00', 'Felnőtt', '4900 Fehérgyarmat, Kossuth utca 21.', 1, NULL),
(3, 1, 'Tóth', 'Gergely', 'toth.gergely@example.com', '$2b$10$WKbu4Keq3arWDmA9HQM3w.RXRS6IU15Sl9jeiyIlW.GDuFhIym9uO', 'https://res.cloudinary.com/nfptgbka/image/authenticated/s--Gf7ONrIA--/c_limit,h_500,w_500/f_auto,q_auto/v1794734569/turistago-demo/hakxlxjq9q1dm5aar22k?_a=BAMAROUu0', NULL, '2026-09-10 18:30:00', 'Felnőtt', '4941 Tarpa, Petőfi utca 8.', 1, NULL),
(4, 1, 'Fekete', 'Dávid', 'fekete.david@example.com', '$2b$10$WKbu4Keq3arWDmA9HQM3w.RXRS6IU15Sl9jeiyIlW.GDuFhIym9uO', 'https://res.cloudinary.com/nfptgbka/image/authenticated/s--Gf7ONrIA--/c_limit,h_500,w_500/f_auto,q_auto/v1794734569/turistago-demo/hakxlxjq9q1dm5aar22k?_a=BAMAROUu0', NULL, '2026-11-20 16:45:00', 'Diák', '4764 Túristvándi, Fő utca 12.', 1, NULL),
(5, 4, 'Varga', 'Katalin', 'varga.katalin@turistago.hu', '$2b$10$WKbu4Keq3arWDmA9HQM3w.RXRS6IU15Sl9jeiyIlW.GDuFhIym9uO', 'https://res.cloudinary.com/nfptgbka/image/authenticated/s--Gf7ONrIA--/c_limit,h_500,w_500/f_auto,q_auto/v1794734569/turistago-demo/hakxlxjq9q1dm5aar22k?_a=BAMAROUu0', NULL, '2026-03-11 08:00:00', NULL, '4941 Tarpa, Kossuth utca 30.', 1, NULL),
(6, 4, 'Farkas', 'Zsuzsanna', 'farkas.zsuzsanna@turistago.hu', '$2b$10$WKbu4Keq3arWDmA9HQM3w.RXRS6IU15Sl9jeiyIlW.GDuFhIym9uO', 'https://res.cloudinary.com/nfptgbka/image/authenticated/s--Gf7ONrIA--/c_limit,h_500,w_500/f_auto,q_auto/v1794734569/turistago-demo/hakxlxjq9q1dm5aar22k?_a=BAMAROUu0', NULL, '2026-03-11 08:10:00', NULL, '4900 Fehérgyarmat, Szent István utca 15.', 1, NULL),
(7, 2, 'Nagy', 'Péter', 'nagy.peter@turistago.hu', '$2b$10$WKbu4Keq3arWDmA9HQM3w.RXRS6IU15Sl9jeiyIlW.GDuFhIym9uO', 'https://res.cloudinary.com/nfptgbka/image/authenticated/s--Gf7ONrIA--/c_limit,h_500,w_500/f_auto,q_auto/v1794734569/turistago-demo/hakxlxjq9q1dm5aar22k?_a=BAMAROUu0', NULL, '2026-03-12 09:00:00', NULL, '4941 Tarpa, Petőfi utca 4.', 1, NULL),
(8, 2, 'Szabó', 'Anna', 'szabo.anna@turistago.hu', '$2b$10$WKbu4Keq3arWDmA9HQM3w.RXRS6IU15Sl9jeiyIlW.GDuFhIym9uO', 'https://res.cloudinary.com/nfptgbka/image/authenticated/s--Gf7ONrIA--/c_limit,h_500,w_500/f_auto,q_auto/v1794734569/turistago-demo/hakxlxjq9q1dm5aar22k?_a=BAMAROUu0', NULL, '2026-03-12 09:05:00', NULL, '4764 Túristvándi, Fő utca 18.', 1, NULL),
(9, 2, 'Kiss', 'Balázs', 'kiss.balazs@turistago.hu', '$2b$10$WKbu4Keq3arWDmA9HQM3w.RXRS6IU15Sl9jeiyIlW.GDuFhIym9uO', 'https://res.cloudinary.com/nfptgbka/image/authenticated/s--Gf7ONrIA--/c_limit,h_500,w_500/f_auto,q_auto/v1794734569/turistago-demo/hakxlxjq9q1dm5aar22k?_a=BAMAROUu0', NULL, '2026-03-12 09:20:00', NULL, '4931 Szamosújlak, Rákóczi utca 11.', 1, NULL);


-- --------------------------------------------------------
--
-- csoport
--

INSERT INTO `csoport` (`csoport_id`, `vezeto_felhasznalo_id`, `csoport_nev`, `csoport_kategoria`, `letrehozva_datum`, `allapot`) VALUES
(1, 2, 'Kovács Anna - egyéni', 'egyeni', '2026-08-20 09:00:00', 'aktiv'),
(2, 3, 'Tóth Gergely - egyéni', 'egyeni', '2026-09-10 18:30:00', 'aktiv'),
(3, 4, 'Fekete Dávid - egyéni', 'egyeni', '2026-11-20 16:45:00', 'aktiv');


-- --------------------------------------------------------
--
-- latvanyossag
--

INSERT INTO `latvanyossag` (`latvanyossag_id`, `megnevezes`, `tartozkodasi_cim`, `leiras`, `megjelenhet`, `megjelenes_kezdete`, `letrehozva_datum`) VALUES
(1, 'Tarpai Tájház és Kiállítás', '4941 Tarpa, Kossuth utca 12.', 'A szatmári falu hagyományos életét bemutató tájház, állandó kiállítással, gyerekfoglalkoztatóval és kovácsműhely-bemutatóval.', 1, '2026-03-15 08:00:00', '2026-03-10 13:00:00'),
(2, 'Szamosháti Malom Élménypark', '4764 Túristvándi, Szabadság út 5.', 'Működő vízimalom gépházzal és vezetett túrákkal, ahol a lisztőrlés teljes folyamata megismerhető.', 1, '2026-03-15 08:00:00', '2026-03-10 13:00:00'),
(3, 'Fehérgyarmati Várkert Kalandpark', '4900 Fehérgyarmat, Május 14. tér 3.', 'Családbarát kalandpark kötélpályákkal, kilátóval és mini állatsimogatóval a város szívében.', 1, '2026-03-15 08:00:00', '2026-03-10 13:00:00'),
(4, 'Szamos-menti Tanösvény', '4931 Szamosújlak, Szamos-part 0.', 'Kényelmes sétaútvonal a folyó mentén, madármegfigyelő toronnyal és ismertető táblákkal.', 1, '2026-03-15 08:00:00', '2026-03-10 13:00:00');


-- --------------------------------------------------------
--
-- latvanyossag_kep
--

INSERT INTO `latvanyossag_kep` (`kep_id`, `latvanyossag_id`, `kep_url`, `kep_public_id`) VALUES
(1, 1, 'https://res.cloudinary.com/nfptgbka/image/authenticated/s--X1woOIY2--/c_limit,h_500,w_500/f_auto,q_auto/v1794842693/turistago-demo/t5rtjpu9tnus1yigltbt?_a=BAMAROUu0', NULL),
(2, 1, 'https://res.cloudinary.com/nfptgbka/image/authenticated/s--X1woOIY2--/c_limit,h_500,w_500/f_auto,q_auto/v1794842693/turistago-demo/t5rtjpu9tnus1yigltbt?_a=BAMAROUu0', NULL),
(3, 2, 'https://res.cloudinary.com/nfptgbka/image/authenticated/s--X1woOIY2--/c_limit,h_500,w_500/f_auto,q_auto/v1794842693/turistago-demo/t5rtjpu9tnus1yigltbt?_a=BAMAROUu0', NULL),
(4, 2, 'https://res.cloudinary.com/nfptgbka/image/authenticated/s--X1woOIY2--/c_limit,h_500,w_500/f_auto,q_auto/v1794842693/turistago-demo/t5rtjpu9tnus1yigltbt?_a=BAMAROUu0', NULL),
(5, 3, 'https://res.cloudinary.com/nfptgbka/image/authenticated/s--X1woOIY2--/c_limit,h_500,w_500/f_auto,q_auto/v1794842693/turistago-demo/t5rtjpu9tnus1yigltbt?_a=BAMAROUu0', NULL),
(6, 3, 'https://res.cloudinary.com/nfptgbka/image/authenticated/s--X1woOIY2--/c_limit,h_500,w_500/f_auto,q_auto/v1794842693/turistago-demo/t5rtjpu9tnus1yigltbt?_a=BAMAROUu0', NULL),
(7, 4, 'https://res.cloudinary.com/nfptgbka/image/authenticated/s--X1woOIY2--/c_limit,h_500,w_500/f_auto,q_auto/v1794842693/turistago-demo/t5rtjpu9tnus1yigltbt?_a=BAMAROUu0', NULL),
(8, 4, 'https://res.cloudinary.com/nfptgbka/image/authenticated/s--X1woOIY2--/c_limit,h_500,w_500/f_auto,q_auto/v1794842693/turistago-demo/t5rtjpu9tnus1yigltbt?_a=BAMAROUu0', NULL);


-- --------------------------------------------------------
--
-- latvanyossag_terulet
--

INSERT INTO `latvanyossag_terulet` (`terulet_id`, `latvanyossag_id`, `terulet_megnevezes`, `terulet_leiras`, `terulet_ar`) VALUES
(1, 1, 'Állandó kiállítás', 'A régi szatmári paraszti élet tárgyai, viseletek és használati eszközök.', 1200.0),
(2, 1, 'Gyerek foglalkoztató szoba', 'Interaktív játékok és kézműves foglalkozások a legkisebbeknek.', 800.0),
(3, 1, 'Kovácsműhely-bemutató', 'Élő kovácsmesterség-bemutató, kipróbálási lehetőséggel.', 1000.0),
(4, 2, 'Malomépület és gépház', 'A felújított malomépület, a vízikerék és az őrlőgépek megtekintése.', 1800.0),
(5, 2, 'Vezetett malomtúra', 'Szakvezetéssel, liszt-kóstolóval egybekötött túra.', 2500.0),
(6, 3, 'Kalandpark pálya', 'Kötélpálya és akadályok különböző nehézségi szinteken.', 3200.0),
(7, 3, 'Kilátó', 'Panorámás kilátó a város és a Szamos-völgy fölött.', 900.0),
(8, 3, 'Mini állatsimogató', 'Háziállatok simogatása, etetése gondozói felügyelettel.', 1100.0),
(9, 4, 'Teljes tanösvény', 'A teljes, kb. 4 km hosszú ismeretterjesztő sétaút.', 700.0),
(10, 4, 'Madármegfigyelő torony', 'Kilátótorony a folyó menti madárvilág megfigyeléséhez.', 600.0);


-- --------------------------------------------------------
--
-- kedvezmenytipus
--

INSERT INTO `kedvezmenytipus` (`kedvezmeny_id`, `latvanyossag_id`, `kedvezmeny_nev`, `kedvezmeny_merteke`) VALUES
(1, 1, 'Felnőtt', 0.0),
(2, 1, 'Diák', 50.0),
(3, 1, 'Szociális', 30.0),
(4, 2, 'Felnőtt', 0.0),
(5, 2, 'Diák', 50.0),
(6, 2, 'Szociális', 30.0),
(7, 3, 'Felnőtt', 0.0),
(8, 3, 'Diák', 40.0),
(9, 3, 'Szociális', 25.0),
(10, 4, 'Felnőtt', 0.0),
(11, 4, 'Diák', 50.0),
(12, 4, 'Szociális', 50.0);


-- --------------------------------------------------------
--
-- nyitvatartas
--

INSERT INTO `nyitvatartas` (`nyitvatartas_id`, `latvanyossag_id`, `nap_neve`, `kezdet_ora`, `vege_ora`, `allapot`) VALUES
(1, 1, 'Hétfő', NULL, NULL, 'zárva'),
(2, 1, 'Kedd', '09:00:00', '17:00:00', 'nyitva'),
(3, 1, 'Szerda', '09:00:00', '17:00:00', 'nyitva'),
(4, 1, 'Csütörtök', '09:00:00', '17:00:00', 'nyitva'),
(5, 1, 'Péntek', '09:00:00', '17:00:00', 'nyitva'),
(6, 1, 'Szombat', '09:00:00', '18:00:00', 'nyitva'),
(7, 1, 'Vasárnap', '10:00:00', '16:00:00', 'nyitva'),
(8, 2, 'Hétfő', NULL, NULL, 'zárva'),
(9, 2, 'Kedd', '10:00:00', '18:00:00', 'nyitva'),
(10, 2, 'Szerda', '10:00:00', '18:00:00', 'nyitva'),
(11, 2, 'Csütörtök', '10:00:00', '18:00:00', 'nyitva'),
(12, 2, 'Péntek', '10:00:00', '18:00:00', 'nyitva'),
(13, 2, 'Szombat', '10:00:00', '19:00:00', 'nyitva'),
(14, 2, 'Vasárnap', '10:00:00', '19:00:00', 'nyitva'),
(15, 3, 'Hétfő', '09:00:00', '18:00:00', 'nyitva'),
(16, 3, 'Kedd', '09:00:00', '18:00:00', 'nyitva'),
(17, 3, 'Szerda', '09:00:00', '18:00:00', 'nyitva'),
(18, 3, 'Csütörtök', '09:00:00', '18:00:00', 'nyitva'),
(19, 3, 'Péntek', '09:00:00', '18:00:00', 'nyitva'),
(20, 3, 'Szombat', '09:00:00', '20:00:00', 'nyitva'),
(21, 3, 'Vasárnap', '09:00:00', '20:00:00', 'nyitva'),
(22, 4, 'Hétfő', '08:00:00', '19:00:00', 'nyitva'),
(23, 4, 'Kedd', '08:00:00', '19:00:00', 'nyitva'),
(24, 4, 'Szerda', '08:00:00', '19:00:00', 'nyitva'),
(25, 4, 'Csütörtök', '08:00:00', '19:00:00', 'nyitva'),
(26, 4, 'Péntek', '08:00:00', '19:00:00', 'nyitva'),
(27, 4, 'Szombat', '08:00:00', '19:00:00', 'nyitva'),
(28, 4, 'Vasárnap', '08:00:00', '19:00:00', 'nyitva');


-- --------------------------------------------------------
--
-- zarva_tartas
--

INSERT INTO `zarva_tartas` (`zarvatartas_id`, `latvanyossag_id`, `kezdo_datum`, `vege_datum`, `indok`) VALUES
(1, 1, '2026-12-24 00:00:00', '2027-01-01 23:59:59', 'Téli szünet'),
(2, 2, '2026-11-02 00:00:00', '2026-11-15 23:59:59', 'Gépészeti karbantartás'),
(3, 3, '2026-12-24 00:00:00', '2026-12-26 23:59:59', 'Ünnepi zárás'),
(4, 4, '2026-10-12 00:00:00', '2026-10-14 23:59:59', 'Áradás miatti ideiglenes zárás');


-- --------------------------------------------------------
--
-- beosztas
--

INSERT INTO `beosztas` (`beosztas_id`, `felhasznalo_id`, `latvanyossag_id`, `csatlakozas_datum`, `kilepett_datum`) VALUES
(1, 5, 1, '2026-03-12 08:00:00', NULL),
(2, 6, 3, '2026-03-12 08:00:00', NULL),
(3, 7, 1, '2026-03-15 08:00:00', NULL),
(4, 8, 2, '2026-03-15 08:00:00', NULL),
(5, 9, 4, '2026-03-15 08:00:00', NULL);


-- --------------------------------------------------------
--
-- rendeles
--

INSERT INTO `rendeles` (`rendeles_id`, `csoport_id`, `allapot`, `osszeg`) VALUES
(1, 1, 'kifizetve', 2000.0),
(2, 1, 'kifizetve', 1300.0),
(3, 2, 'kifizetve', 4300.0),
(4, 1, 'kifizetve', 4100.0),
(5, 2, 'kifizetve', 5200.0);


-- --------------------------------------------------------
--
-- rendeles_teruletei
--

INSERT INTO `rendeles_teruletei` (`rendeles_terulet_id`, `rendeles_id`, `terulet_id`) VALUES
(1, 1, 1),
(2, 1, 2),
(3, 2, 9),
(4, 2, 10),
(5, 3, 4),
(6, 3, 5),
(7, 4, 6),
(8, 4, 7),
(9, 5, 6),
(10, 5, 7),
(11, 5, 8);


-- --------------------------------------------------------
--
-- berlet
--

INSERT INTO `berlet` (`berlet_id`, `rendeles_id`, `vasarlas_datum`, `ervenyes_kezdet`, `ervenyes_vege`, `allapot`) VALUES
(1, 1, '2026-09-01 10:15:00', '2026-09-05 00:00:00', '2026-09-12 23:59:59', 'lejart'),
(2, 2, '2026-10-01 14:30:00', '2026-10-03 00:00:00', '2026-10-10 23:59:59', 'lejart'),
(3, 3, '2026-10-05 09:30:00', '2026-10-10 00:00:00', '2026-10-17 23:59:59', 'lejart'),
(4, 4, '2026-11-30 18:20:00', '2026-12-14 00:00:00', '2026-12-21 23:59:59', 'inaktiv'),
(5, 5, '2026-12-03 10:00:00', '2026-12-03 10:00:00', '2026-12-10 23:59:59', 'aktiv');


-- --------------------------------------------------------
--
-- felhasznalo_berlet
--

INSERT INTO `felhasznalo_berlet` (`felhasznalo_berlet_id`, `felhasznalo_id`, `berlet_id`, `qr_token`) VALUES
(1, 2, 1, '50a885df-3baf-4399-8e3b-e285f7437b80'),
(2, 2, 2, 'c5bd69f3-961a-433d-b0f7-fb3dff23cba5'),
(3, 3, 3, '240f92e6-e8e3-4d1c-8ea9-42e53b12beeb'),
(4, 2, 4, '3ae03ebc-cd19-4146-bda4-d0675bc3020d'),
(5, 3, 5, '8492c2b1-c1a9-4022-8e36-88e887911f0d');


-- --------------------------------------------------------
--
-- fizetes
--

INSERT INTO `fizetes` (`fizetes_id`, `rendeles_id`, `payment_request_id`, `barion_payment_id`, `vegosszeg`, `penznem`, `statusz`, `utolso_frissites`, `kiserlet_idopontja`) VALUES
(1, 1, 'TG-PAY-20260901-0001', '40f8d09571fe920f91c2d64c0a886dbc', 2000.0, 'HUF', 'Succeeded', '2026-09-01 10:16:07', '2026-09-01 08:15:00'),
(2, 2, 'TG-PAY-20261001-0002', '7cb5fb5abb8b4e56b39ca78efd5aba3b', 1300.0, 'HUF', 'Succeeded', '2026-10-01 14:31:14', '2026-10-01 12:30:00'),
(3, 3, 'TG-PAY-20261005-0003', '01fc82c3fd683d96ff855bdac11a6114', 4300.0, 'HUF', 'Succeeded', '2026-10-05 09:31:21', '2026-10-05 07:30:00'),
(4, 4, 'TG-PAY-20261130-0004', '221f0a815f74e46b6f3dcd477032a310', 4100.0, 'HUF', 'Succeeded', '2026-11-30 18:21:28', '2026-11-30 17:20:00'),
(5, 5, 'TG-PAY-20261203-0005', '3c894d9516e12f51cb23eb403f89e054', 5200.0, 'HUF', 'Succeeded', '2026-12-03 10:01:35', '2026-12-03 09:00:00');


-- --------------------------------------------------------
--
-- szamla
--

INSERT INTO `szamla` (`szamla_id`, `fizetes_id`, `szamlaszam`, `netto_osszeg`, `afa_kulcs`, `brutto_osszeg`, `penznem`, `vevo_nev`, `elado_nev`, `elado_adoszam`, `elado_lakcim`, `vevo_lakcim`, `kiallitas_datuma`) VALUES
(1, 1, 'TG-2026-000001', 1574.8, 27.0, 2000.0, 'HUF', 'Kovács Anna', 'TuristaGo Kft.', '12345678-1-15', '4900 Fehérgyarmat, Május 14. tér 16.', '4900 Fehérgyarmat, Kossuth utca 21.', '2026-09-01 10:16:07'),
(2, 2, 'TG-2026-000002', 1023.62, 27.0, 1300.0, 'HUF', 'Kovács Anna', 'TuristaGo Kft.', '12345678-1-15', '4900 Fehérgyarmat, Május 14. tér 16.', '4900 Fehérgyarmat, Kossuth utca 21.', '2026-10-01 14:31:14'),
(3, 3, 'TG-2026-000003', 3385.83, 27.0, 4300.0, 'HUF', 'Tóth Gergely', 'TuristaGo Kft.', '12345678-1-15', '4900 Fehérgyarmat, Május 14. tér 16.', '4941 Tarpa, Petőfi utca 8.', '2026-10-05 09:31:21'),
(4, 4, 'TG-2026-000004', 3228.35, 27.0, 4100.0, 'HUF', 'Kovács Anna', 'TuristaGo Kft.', '12345678-1-15', '4900 Fehérgyarmat, Május 14. tér 16.', '4900 Fehérgyarmat, Kossuth utca 21.', '2026-11-30 18:21:28'),
(5, 5, 'TG-2026-000005', 4094.49, 27.0, 5200.0, 'HUF', 'Tóth Gergely', 'TuristaGo Kft.', '12345678-1-15', '4900 Fehérgyarmat, Május 14. tér 16.', '4941 Tarpa, Petőfi utca 8.', '2026-12-03 10:01:35');


-- --------------------------------------------------------
--
-- beolvasas_naplozas
--

INSERT INTO `beolvasas_naplozas` (`naplo_id`, `felhasznalo_berlet_id`, `latvanyossag_id`, `belepes_ideje`, `kilepes_ideje`, `validalas_eredmeny_QR`, `beosztas_id`, `elutasitas_oka`) VALUES
(1, 1, 1, '2026-09-06 10:12:40', '2026-09-06 10:58:03', 'elfogadva', 3, NULL),
(2, 5, 3, '2026-12-03 11:20:10', '2026-12-03 13:05:44', 'elfogadva', 2, NULL),
(3, 4, 3, '2026-12-04 09:05:00', NULL, 'elutasitva', 2, 'A bérlet még nem érvényes.');


COMMIT;