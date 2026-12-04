-- ============================================================================
--  TuristaGo – adatbázis váz (csak szerkezet, adatok nélkül)
--  Cél: MariaDB 11.x / MySQL 8.x
--  Karakterkészlet: utf8mb4, ütköztetés: utf8mb4_hungarian_ci
--
--  Felépítés:
--    1. Adatbázis létrehozása
--    2. Táblák függőségi sorrendben (a hivatkozott tábla mindig előbb jön)
--       PRIMARY KEY, UNIQUE, indexek és FOREIGN KEY-ek közvetlenül a táblában
-- ============================================================================

CREATE DATABASE IF NOT EXISTS `turistago`
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_hungarian_ci;

USE `turistago`;

SET NAMES utf8mb4;
SET time_zone = '+00:00';


-- ============================================================================
--  1. ALAPTÁBLÁK (más táblára nem hivatkoznak)
-- ============================================================================

-- ----------------------------------------------------------------------------
--  szerepkor – felhasználói szerepkörök
-- ----------------------------------------------------------------------------
CREATE TABLE `szerepkor` (
  `szerepkor_id` INT(11)     NOT NULL AUTO_INCREMENT,
  `megnevezes`   VARCHAR(20) NOT NULL,
  PRIMARY KEY (`szerepkor_id`),
  UNIQUE KEY `uq_szerepkor_megnevezes` (`megnevezes`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_hungarian_ci;

-- ----------------------------------------------------------------------------
--  latvanyossag – látnivalók törzsadatai
-- ----------------------------------------------------------------------------
CREATE TABLE `latvanyossag` (
  `latvanyossag_id`    INT(11)      NOT NULL AUTO_INCREMENT,
  `megnevezes`         VARCHAR(150) NOT NULL,
  `tartozkodasi_cim`   VARCHAR(255) NOT NULL,
  `leiras`             TEXT         NOT NULL,
  `megjelenhet`        TINYINT(1)   NOT NULL DEFAULT 0,
  `megjelenes_kezdete` DATETIME              DEFAULT NULL,
  `letrehozva_datum`   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP(),
  PRIMARY KEY (`latvanyossag_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_hungarian_ci;


-- ============================================================================
--  2. FELHASZNÁLÓK
-- ============================================================================

-- ----------------------------------------------------------------------------
--  felhasznalo
-- ----------------------------------------------------------------------------
CREATE TABLE `felhasznalo` (
  `felhasznalo_id`       INT(11)      NOT NULL AUTO_INCREMENT,
  `szerepkor_id`         INT(11)      NOT NULL,
  `vezeteknev`           VARCHAR(50)  NOT NULL,
  `keresztnev`           VARCHAR(50)  NOT NULL,
  `email`                VARCHAR(100) NOT NULL,
  `jelszo_hash`          VARCHAR(255) NOT NULL,
  `foto_url`             VARCHAR(500) NOT NULL DEFAULT 'https://res.cloudinary.com/nfptgbka/image/authenticated/s--Gf7ONrIA--/c_limit,h_500,w_500/f_auto,q_auto/v1794734569/turistago-demo/hakxlxjq9q1dm5aar22k?_a=BAMAROUu0',
  `foto_public_id`       VARCHAR(255)          DEFAULT NULL,
  `regisztracio_ideje`   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP(),
  `preferalt_kedvezmeny` ENUM('Felnőtt','Diák','Szociális') DEFAULT NULL,
  `lakcim`               VARCHAR(255) NOT NULL,
  `aktiv`                TINYINT(1)   NOT NULL DEFAULT 1,
  `inaktivalva`          DATETIME              DEFAULT NULL,
  PRIMARY KEY (`felhasznalo_id`),
  UNIQUE KEY `uq_felhasznalo_email` (`email`),
  KEY `idx_felhasznalo_szerepkor` (`szerepkor_id`),
  CONSTRAINT `fk_felhasznalo_szerepkor`
    FOREIGN KEY (`szerepkor_id`) REFERENCES `szerepkor` (`szerepkor_id`)
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_hungarian_ci;

-- ----------------------------------------------------------------------------
--  refresh_token – bejelentkezési (refresh) tokenek
-- ----------------------------------------------------------------------------
CREATE TABLE `refresh_token` (
  `refresh_token_id` INT(11)  NOT NULL AUTO_INCREMENT,
  `felhasznalo_id`   INT(11)  NOT NULL,
  `token_hash`       CHAR(64) NOT NULL,
  `kliens_tipus`     ENUM('web','mobil') NOT NULL DEFAULT 'web',
  `lejarat`          DATETIME NOT NULL,
  `visszavonva`      TINYINT(1) NOT NULL DEFAULT 0,
  `letrehozva`       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP(),
  PRIMARY KEY (`refresh_token_id`),
  UNIQUE KEY `uq_refresh_token_hash` (`token_hash`),
  KEY `idx_refresh_felhasznalo` (`felhasznalo_id`),
  CONSTRAINT `fk_refresh_felhasznalo`
    FOREIGN KEY (`felhasznalo_id`) REFERENCES `felhasznalo` (`felhasznalo_id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_hungarian_ci;

-- ----------------------------------------------------------------------------
--  beosztas – munkatársak (ellenőrök) látványossághoz rendelése
-- ----------------------------------------------------------------------------
CREATE TABLE `beosztas` (
  `beosztas_id`       INT(11)  NOT NULL AUTO_INCREMENT,
  `felhasznalo_id`    INT(11)           DEFAULT NULL,
  `latvanyossag_id`   INT(11)  NOT NULL,
  `csatlakozas_datum` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP(),
  `kilepett_datum`    DATETIME          DEFAULT NULL,
  PRIMARY KEY (`beosztas_id`),
  KEY `idx_beosztas_felhasznalo`  (`felhasznalo_id`),
  KEY `idx_beosztas_latvanyossag` (`latvanyossag_id`),
  CONSTRAINT `fk_beosztas_felhasznalo`
    FOREIGN KEY (`felhasznalo_id`) REFERENCES `felhasznalo` (`felhasznalo_id`)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_beosztas_latvanyossag`
    FOREIGN KEY (`latvanyossag_id`) REFERENCES `latvanyossag` (`latvanyossag_id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_hungarian_ci;


-- ============================================================================
--  3. LÁTVÁNYOSSÁG RÉSZLETEK
-- ============================================================================

-- ----------------------------------------------------------------------------
--  latvanyossag_kep – képek
-- ----------------------------------------------------------------------------
CREATE TABLE `latvanyossag_kep` (
  `kep_id`          INT(11)      NOT NULL AUTO_INCREMENT,
  `latvanyossag_id` INT(11)      NOT NULL,
  `kep_url`         VARCHAR(500) NOT NULL DEFAULT 'https://res.cloudinary.com/nfptgbka/image/authenticated/s--X1woOIY2--/c_limit,h_500,w_500/f_auto,q_auto/v1794842693/turistago-demo/t5rtjpu9tnus1yigltbt?_a=BAMAROUu0',
  `kep_public_id`   VARCHAR(255)          DEFAULT NULL,
  PRIMARY KEY (`kep_id`),
  KEY `idx_kep_latvanyossag` (`latvanyossag_id`),
  CONSTRAINT `fk_kep_latvanyossag`
    FOREIGN KEY (`latvanyossag_id`) REFERENCES `latvanyossag` (`latvanyossag_id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_hungarian_ci;

-- ----------------------------------------------------------------------------
--  latvanyossag_terulet – megvásárolható területek / szekciók
-- ----------------------------------------------------------------------------
CREATE TABLE `latvanyossag_terulet` (
  `terulet_id`         INT(11)       NOT NULL AUTO_INCREMENT,
  `latvanyossag_id`    INT(11)       NOT NULL,
  `terulet_megnevezes` VARCHAR(100)  NOT NULL,
  `terulet_leiras`     TEXT          NOT NULL,
  `terulet_ar`         DECIMAL(10,2) NOT NULL,
  PRIMARY KEY (`terulet_id`),
  KEY `idx_terulet_latvanyossag` (`latvanyossag_id`),
  CONSTRAINT `fk_terulet_latvanyossag`
    FOREIGN KEY (`latvanyossag_id`) REFERENCES `latvanyossag` (`latvanyossag_id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_hungarian_ci;

-- ----------------------------------------------------------------------------
--  nyitvatartas – heti nyitvatartás
-- ----------------------------------------------------------------------------
CREATE TABLE `nyitvatartas` (
  `nyitvatartas_id` INT(11) NOT NULL AUTO_INCREMENT,
  `latvanyossag_id` INT(11) NOT NULL,
  `nap_neve`        ENUM('Hétfő','Kedd','Szerda','Csütörtök','Péntek','Szombat','Vasárnap') NOT NULL,
  `kezdet_ora`      TIME DEFAULT NULL,
  `vege_ora`        TIME DEFAULT NULL,
  `allapot`         ENUM('nyitva','zárva') NOT NULL,
  PRIMARY KEY (`nyitvatartas_id`),
  UNIQUE KEY `uq_nyitvatartas_latvanyossag_nap` (`latvanyossag_id`,`nap_neve`),
  CONSTRAINT `fk_nyitvatartas_latvanyossag`
    FOREIGN KEY (`latvanyossag_id`) REFERENCES `latvanyossag` (`latvanyossag_id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_hungarian_ci;

-- ----------------------------------------------------------------------------
--  kedvezmenytipus – látványosságonkénti kedvezmények
-- ----------------------------------------------------------------------------
CREATE TABLE `kedvezmenytipus` (
  `kedvezmeny_id`      INT(11)       NOT NULL AUTO_INCREMENT,
  `latvanyossag_id`    INT(11)       NOT NULL,
  `kedvezmeny_nev`     ENUM('Felnőtt','Diák','Szociális') NOT NULL,
  `kedvezmeny_merteke` DECIMAL(10,2) NOT NULL,
  PRIMARY KEY (`kedvezmeny_id`),
  UNIQUE KEY `uq_kedvezmeny_latvanyossag_nev` (`latvanyossag_id`,`kedvezmeny_nev`),
  CONSTRAINT `fk_kedvezmeny_latvanyossag`
    FOREIGN KEY (`latvanyossag_id`) REFERENCES `latvanyossag` (`latvanyossag_id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_hungarian_ci;

-- ----------------------------------------------------------------------------
--  zarva_tartas – ideiglenes zárvatartási időszakok
-- ----------------------------------------------------------------------------
CREATE TABLE `zarva_tartas` (
  `zarvatartas_id`  INT(11)  NOT NULL AUTO_INCREMENT,
  `latvanyossag_id` INT(11)  NOT NULL,
  `kezdo_datum`     DATETIME NOT NULL,
  `vege_datum`      DATETIME NOT NULL,
  `indok`           VARCHAR(255) DEFAULT NULL,
  PRIMARY KEY (`zarvatartas_id`),
  KEY `idx_zarva_latvanyossag_idoszak` (`latvanyossag_id`,`kezdo_datum`,`vege_datum`),
  CONSTRAINT `fk_zarva_latvanyossag`
    FOREIGN KEY (`latvanyossag_id`) REFERENCES `latvanyossag` (`latvanyossag_id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_hungarian_ci;


-- ============================================================================
--  4. CSOPORTOK
-- ============================================================================

-- ----------------------------------------------------------------------------
--  csoport
-- ----------------------------------------------------------------------------
CREATE TABLE `csoport` (
  `csoport_id`            INT(11)      NOT NULL AUTO_INCREMENT,
  `vezeto_felhasznalo_id` INT(11)      NOT NULL,
  `csoport_nev`           VARCHAR(100) NOT NULL,
  `csoport_kategoria`     ENUM('egyeni','csoportos') NOT NULL DEFAULT 'egyeni',
  `letrehozva_datum`      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP(),
  `allapot`               ENUM('aktiv','archivalt','torolt') NOT NULL DEFAULT 'aktiv',
  PRIMARY KEY (`csoport_id`),
  KEY `idx_csoport_vezeto` (`vezeto_felhasznalo_id`),
  CONSTRAINT `fk_csoport_vezeto`
    FOREIGN KEY (`vezeto_felhasznalo_id`) REFERENCES `felhasznalo` (`felhasznalo_id`)
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_hungarian_ci;

-- ----------------------------------------------------------------------------
--  csoport_tagok – csoporttagság és meghívók
-- ----------------------------------------------------------------------------
CREATE TABLE `csoport_tagok` (
  `csoport_tagok_id`   INT(11)  NOT NULL AUTO_INCREMENT,
  `csoport_id`         INT(11)  NOT NULL,
  `felhasznalo_id`     INT(11)  NOT NULL,
  `csatlakozasi_ido`   DATETIME DEFAULT NULL,
  `tag_allapot`        ENUM('aktiv','fuggoben','kilepett','elutasitott') NOT NULL DEFAULT 'fuggoben',
  `meghivo_token_hash` CHAR(64) DEFAULT NULL,
  `meghivo_lejarat`    DATETIME DEFAULT NULL,
  PRIMARY KEY (`csoport_tagok_id`),
  UNIQUE KEY `uq_csoport_tagok_csoport_felhasznalo` (`csoport_id`,`felhasznalo_id`),
  UNIQUE KEY `uq_csoport_tagok_meghivo_token` (`meghivo_token_hash`),
  KEY `idx_csoport_tagok_felhasznalo` (`felhasznalo_id`),
  CONSTRAINT `fk_csoport_tagok_csoport`
    FOREIGN KEY (`csoport_id`) REFERENCES `csoport` (`csoport_id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_csoport_tagok_felhasznalo`
    FOREIGN KEY (`felhasznalo_id`) REFERENCES `felhasznalo` (`felhasznalo_id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_hungarian_ci;


-- ============================================================================
--  5. RENDELÉS, FIZETÉS, SZÁMLA
-- ============================================================================

-- ----------------------------------------------------------------------------
--  rendeles
-- ----------------------------------------------------------------------------
CREATE TABLE `rendeles` (
  `rendeles_id` INT(11)       NOT NULL AUTO_INCREMENT,
  `csoport_id`  INT(11)       NOT NULL,
  `allapot`     ENUM('folyamatban','kifizetve','torolt') NOT NULL DEFAULT 'folyamatban',
  `osszeg`      DECIMAL(10,2) NOT NULL,
  PRIMARY KEY (`rendeles_id`),
  KEY `idx_rendeles_csoport` (`csoport_id`),
  KEY `idx_rendeles_allapot` (`allapot`),
  CONSTRAINT `fk_rendeles_csoport`
    FOREIGN KEY (`csoport_id`) REFERENCES `csoport` (`csoport_id`)
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_hungarian_ci;

-- ----------------------------------------------------------------------------
--  rendeles_teruletei – a rendeléshez tartozó területek
-- ----------------------------------------------------------------------------
CREATE TABLE `rendeles_teruletei` (
  `rendeles_terulet_id` INT(11) NOT NULL AUTO_INCREMENT,
  `rendeles_id`         INT(11) NOT NULL,
  `terulet_id`          INT(11) NOT NULL,
  PRIMARY KEY (`rendeles_terulet_id`),
  UNIQUE KEY `uq_rendeles_terulet` (`rendeles_id`,`terulet_id`),
  KEY `idx_rendeles_teruletei_terulet` (`terulet_id`),
  CONSTRAINT `fk_rendeles_teruletei_rendeles`
    FOREIGN KEY (`rendeles_id`) REFERENCES `rendeles` (`rendeles_id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_rendeles_teruletei_terulet`
    FOREIGN KEY (`terulet_id`) REFERENCES `latvanyossag_terulet` (`terulet_id`)
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_hungarian_ci;

-- ----------------------------------------------------------------------------
--  fizetes – Barion fizetési kísérletek
-- ----------------------------------------------------------------------------
CREATE TABLE `fizetes` (
  `fizetes_id`         INT(11)       NOT NULL AUTO_INCREMENT,
  `rendeles_id`        INT(11)       NOT NULL,
  `payment_request_id` VARCHAR(100)  NOT NULL,
  `barion_payment_id`  VARCHAR(100)           DEFAULT NULL,
  `vegosszeg`          DECIMAL(10,2) NOT NULL,
  `penznem`            VARCHAR(3)    NOT NULL,
  `statusz`            ENUM('Prepared','Succeeded','Canceled','Expired','Started','InProgress',
                            'Waiting','Reserved','Authorized','Failed','PartiallySucceeded')
                       NOT NULL DEFAULT 'Prepared',
  `utolso_frissites`   DATETIME               DEFAULT NULL,
  `kiserlet_idopontja` TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP(),
  PRIMARY KEY (`fizetes_id`),
  UNIQUE KEY `uq_fizetes_payment_request` (`payment_request_id`),
  UNIQUE KEY `uq_fizetes_barion_payment`  (`barion_payment_id`),
  KEY `idx_fizetes_rendeles` (`rendeles_id`),
  KEY `idx_fizetes_statusz`  (`statusz`),
  CONSTRAINT `fk_fizetes_rendeles`
    FOREIGN KEY (`rendeles_id`) REFERENCES `rendeles` (`rendeles_id`)
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_hungarian_ci;

-- ----------------------------------------------------------------------------
--  szamla – kiállított számlák
-- ----------------------------------------------------------------------------
CREATE TABLE `szamla` (
  `szamla_id`        INT(11)       NOT NULL AUTO_INCREMENT,
  `fizetes_id`       INT(11)       NOT NULL,
  `szamlaszam`       VARCHAR(50)   NOT NULL,
  `netto_osszeg`     DECIMAL(10,2) NOT NULL,
  `afa_kulcs`        DECIMAL(10,2) NOT NULL,
  `brutto_osszeg`    DECIMAL(10,2) NOT NULL,
  `penznem`          VARCHAR(3)    NOT NULL,
  `vevo_nev`         VARCHAR(110)  NOT NULL,
  `elado_nev`        VARCHAR(100)  NOT NULL DEFAULT 'TuristaGo Kft.',
  `elado_adoszam`    VARCHAR(13)   NOT NULL DEFAULT '12345678-1-15',
  `elado_lakcim`     VARCHAR(255)  NOT NULL DEFAULT '4900 Fehérgyarmat, Május 14. tér 16.',
  `vevo_lakcim`      VARCHAR(255)  NOT NULL,
  `kiallitas_datuma` DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP(),
  PRIMARY KEY (`szamla_id`),
  UNIQUE KEY `uq_szamla_fizetes`    (`fizetes_id`),
  UNIQUE KEY `uq_szamla_szamlaszam` (`szamlaszam`),
  CONSTRAINT `fk_szamla_fizetes`
    FOREIGN KEY (`fizetes_id`) REFERENCES `fizetes` (`fizetes_id`)
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_hungarian_ci;


-- ============================================================================
--  6. BÉRLETEK ÉS BELÉPÉSEK
-- ============================================================================

-- ----------------------------------------------------------------------------
--  berlet – a rendelésből létrejövő bérlet
-- ----------------------------------------------------------------------------
CREATE TABLE `berlet` (
  `berlet_id`       INT(11)  NOT NULL AUTO_INCREMENT,
  `rendeles_id`     INT(11)  NOT NULL,
  `vasarlas_datum`  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP(),
  `ervenyes_kezdet` DATETIME NOT NULL,
  `ervenyes_vege`   DATETIME NOT NULL,
  `allapot`         ENUM('inaktiv','aktiv','lejart') NOT NULL DEFAULT 'inaktiv',
  PRIMARY KEY (`berlet_id`),
  UNIQUE KEY `uq_berlet_rendeles` (`rendeles_id`),
  KEY `idx_berlet_allapot_vege` (`allapot`,`ervenyes_vege`),
  CONSTRAINT `fk_berlet_rendeles`
    FOREIGN KEY (`rendeles_id`) REFERENCES `rendeles` (`rendeles_id`)
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_hungarian_ci;

-- ----------------------------------------------------------------------------
--  felhasznalo_berlet – bérlet és felhasználó kapcsolata (QR-kóddal)
-- ----------------------------------------------------------------------------
CREATE TABLE `felhasznalo_berlet` (
  `felhasznalo_berlet_id` INT(11)      NOT NULL AUTO_INCREMENT,
  `felhasznalo_id`        INT(11)      NOT NULL,
  `berlet_id`             INT(11)      NOT NULL,
  `qr_token`              VARCHAR(255) NOT NULL,
  PRIMARY KEY (`felhasznalo_berlet_id`),
  UNIQUE KEY `uq_felhasznalo_berlet`    (`felhasznalo_id`,`berlet_id`),
  UNIQUE KEY `uq_felhasznalo_berlet_qr` (`qr_token`),
  KEY `idx_felhasznalo_berlet_berlet` (`berlet_id`),
  CONSTRAINT `fk_fb_berlet`
    FOREIGN KEY (`berlet_id`) REFERENCES `berlet` (`berlet_id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_fb_felhasznalo`
    FOREIGN KEY (`felhasznalo_id`) REFERENCES `felhasznalo` (`felhasznalo_id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_hungarian_ci;

-- ----------------------------------------------------------------------------
--  beolvasas_naplozas – QR-beolvasások naplója
-- ----------------------------------------------------------------------------
CREATE TABLE `beolvasas_naplozas` (
  `naplo_id`              INT(11)  NOT NULL AUTO_INCREMENT,
  `felhasznalo_berlet_id` INT(11)  NOT NULL,
  `latvanyossag_id`       INT(11)  NOT NULL,
  `belepes_ideje`         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP(),
  `kilepes_ideje`         DATETIME          DEFAULT NULL,
  `validalas_eredmeny_QR` ENUM('elfogadva','elutasitva') NOT NULL,
  `beosztas_id`           INT(11)  NOT NULL,
  `elutasitas_oka`        TEXT              DEFAULT NULL,
  PRIMARY KEY (`naplo_id`),
  KEY `idx_naplo_felhasznalo_berlet`   (`felhasznalo_berlet_id`),
  KEY `idx_naplo_latvanyossag_belepes` (`latvanyossag_id`,`belepes_ideje`),
  KEY `idx_naplo_beosztas`             (`beosztas_id`),
  CONSTRAINT `fk_naplo_felhasznalo_berlet`
    FOREIGN KEY (`felhasznalo_berlet_id`) REFERENCES `felhasznalo_berlet` (`felhasznalo_berlet_id`)
    ON UPDATE CASCADE,
  CONSTRAINT `fk_naplo_latvanyossag`
    FOREIGN KEY (`latvanyossag_id`) REFERENCES `latvanyossag` (`latvanyossag_id`)
    ON UPDATE CASCADE,
  CONSTRAINT `fk_naplo_beosztas`
    FOREIGN KEY (`beosztas_id`) REFERENCES `beosztas` (`beosztas_id`)
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_hungarian_ci;