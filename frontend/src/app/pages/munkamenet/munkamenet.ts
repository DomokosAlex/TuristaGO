import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { API_URL } from '../../core/api-url';
import { RouterLink } from '@angular/router';
import { KapuApi } from '../../core/api/kapu';
import { Felhasznalo } from '../../core/api/felhasznalo';
import { UzenetApi } from '../../core/api/uzenet';
import { hibaSzoveg } from '../../core/hiba';
import { BentLevo, KedvezmenyTipus, QrEllenorzes } from '../../core/models';
import { QrKameraBemenet } from '../../shared/qr-kamera-bemenet/qr-kamera-bemenet';
import { UzenetIras } from '../../shared/uzenet-iras/uzenet-iras';
import { form, FormField, FormRoot, maxLength, required } from '@angular/forms/signals';

type Irany = 'be' | 'ki';

interface Eredmeny {
  tipus: 'siker' | 'hiba' | 'figyelmeztetes';
  szoveg: string;
}


@Component({
  imports: [DatePipe, RouterLink, QrKameraBemenet, UzenetIras, FormField, FormRoot],
  selector: 'app-munkamenet',
  styleUrl: './munkamenet.css',
  templateUrl: './munkamenet.html',
})
export class Munkamenet {
  private readonly kapu = inject(KapuApi);
  protected readonly profil = inject(Felhasznalo).profiladatok;

  protected readonly allapot = this.kapu.allapot();
  protected readonly bent = this.kapu.bent();
  protected readonly figyelmeztetesek = this.kapu.figyelmeztetesek();
  protected readonly naplo = this.kapu.maiNaplo();

  // A saját látványosság kedvezménytáblája: melyik kedvezményt fogadja el
  protected readonly kedvezmenyek = httpResource<KedvezmenyTipus[]>(
    () => {
      const id = this.allapot.hasValue() ? this.allapot.value()?.latvanyossag_id : null;
      return id ? `${API_URL}/latvanyossag/${id}/kedvezmenyek` : undefined;
    },
    { defaultValue: [] },
  );

  // ---------- Kapu ----------
  protected readonly irany = signal<Irany>('be');
  protected readonly dolgozik = signal(false);
  protected readonly ellenorzott = signal<QrEllenorzes | null>(null);
  private aktualisKod = '';
  protected readonly eredmeny = signal<Eredmeny | null>(null);
  private readonly elutasitasModell = signal({ ok: '' });


    protected readonly elutasitasForm = form(
    this.elutasitasModell,
    (schema) => {
      required(schema.ok);
      maxLength(schema.ok, 255);
    },
    { submission: { action: async () => this.elutasit() } },
  );
  // A beolvasott látogató kedvezménye és hogy itt elfogadják-e
  protected readonly kedvezmenyInfo = computed(() => {
    const e = this.ellenorzott();
    if (!e) return null;
    const nev = e.birtokos.kedvezmeny || 'Felnőtt';
    if (nev === 'Felnőtt') return { nev, kedvezmenyes: false, elfogadott: true };
    const sor = (this.kedvezmenyek.value() ?? []).find(
      (k) => k.kedvezmeny_nev === nev && Number(k.kedvezmeny_merteke) > 0,
    );
    return { nev, kedvezmenyes: true, elfogadott: !!sor, mertek: sor ? Number(sor.kedvezmeny_merteke) : 0 };
  });

  protected iranyValtas(i: Irany): void {
    this.irany.set(i);
    this.ellenorzott.set(null);
    this.eredmeny.set(null);
  }

  // A QR bemenetből (bármelyik forrásból) érkező kód feldolgozása
  protected feldolgoz(kod: string): void {
    this.aktualisKod = kod;
    this.eredmeny.set(null);
    this.ellenorzott.set(null);
    this.elutasitasModell.set({ ok: '' });
    this.elutasitasForm().reset();
    this.dolgozik.set(true);

    if (this.irany() === 'ki') {
      this.kileptet(kod);
      return;
    }
    this.kapu.qrEllenorzes(kod).subscribe({
      next: (e) => {
        this.dolgozik.set(false);
        this.ellenorzott.set(e);
      },
      error: (err) => this.hiba(err),
    });
  }

  // BEFELÉ: a dolgozó jóváhagyta a belépést
  protected beleptet(): void {
    const kod = this.aktualisKod;
    this.dolgozik.set(true);
    this.kapu.belepes(kod).subscribe({
      next: (b) => {
        if (b.eredmeny !== 'elfogadva') {
          this.dolgozik.set(false);
          this.ellenorzott.set(null);
          this.eredmeny.set({ tipus: 'hiba', szoveg: `Elutasítva: ${b.elutasitas_oka ?? ''}` });
          this.frissit();
          return;
        }
        // Ha máshol még bent volt, ott automatikusan kiléptetjük
        this.kapu.belepesUtan(b.naplo_id).subscribe({
          next: (u) => this.kesz(`${b.birtokos} beléptetve.${u.kileptetve.length ? ' ' + u.message + '.' : ''}`, u.kileptetve.length ? 'figyelmeztetes' : 'siker'),
          error: () => this.kesz(`${b.birtokos} beléptetve.`, 'siker'),
        });
      },
      error: (err) => this.hiba(err),
    });
  }

  // BEFELÉ: a dolgozó elutasítja (pl. nem tudja igazolni a kedvezményt) – az ok rögzül
 private elutasit(): void {
    const ok = this.elutasitasModell().ok.trim();
    if (!ok) {
      this.eredmeny.set({ tipus: 'hiba', szoveg: 'Add meg az elutasítás okát.' });
      return;
    }
    this.dolgozik.set(true);
    this.kapu.elutasitas(this.aktualisKod, ok).subscribe({
      next: () => this.kesz(`Belépés elutasítva: ${ok}`, 'figyelmeztetes'),
      error: (err) => this.hiba(err),
    });
  }
  // Ha a rendszer szerint nem léphet be: az elutasítás naplózása a rendszer által adott okkal
  protected elutasitasRogzitese(): void {
    this.dolgozik.set(true);
    this.kapu.belepes(this.aktualisKod).subscribe({
      next: (b) => this.kesz(`Elutasítás rögzítve: ${b.elutasitas_oka ?? ''}`, 'figyelmeztetes'),
      error: (err) => this.hiba(err),
    });
  }

  // KIFELÉ (vagy befelé módban, ha a látogató már bent van)
  protected kileptet(kod = this.aktualisKod): void {
    this.dolgozik.set(true);
    this.kapu.kilepes(kod).subscribe({
      next: (v) => this.kesz(`${v.birtokos} kiléptetve.`, 'siker'),
      error: (err) => {
        // Nincs itt nyitott belépése → illetéktelen QR használat: mindkét látványosságnál jelezzük
        if (err?.status === 409) {
          this.kapu.illetektelen(kod).subscribe({
            next: (v) => this.kesz(`Illetéktelen QR használat! A látogató nincs bent ennél a látványosságnál. (${v.reszlet})`, 'hiba'),
            error: (e2) => this.hiba(e2),
          });
          return;
        }
        this.hiba(err);
      },
    });
  }

  protected megse(): void {
    this.ellenorzott.set(null);
    this.eredmeny.set(null);
  }

  // ---------- Kézi kiléptetés (zárás után bent maradtak) ----------
  protected keziKilepes(b: BentLevo): void {
    const indok = prompt(`Kézi kiléptetés: ${b.vezeteknev} ${b.keresztnev}\nIndoklás (kötelező):`, 'Elfelejtett kilépni');
    if (!indok || !indok.trim()) return;
    this.kapu.keziKilepes(b.naplo_id, indok.trim()).subscribe({
      next: () => this.kesz(`${b.vezeteknev} ${b.keresztnev} kiléptetve (kézi).`, 'siker'),
      error: (err) => this.hiba(err),
    });
  }

  // ---------- segédek ----------
  private kesz(szoveg: string, tipus: Eredmeny['tipus']): void {
    this.dolgozik.set(false);
    this.ellenorzott.set(null);
    this.eredmeny.set({ tipus, szoveg });
    this.frissit();
  }

  private hiba(err: unknown): void {
    this.dolgozik.set(false);
    this.eredmeny.set({ tipus: 'hiba', szoveg: hibaSzoveg(err) ?? 'Hiba történt.' });
  }

  protected frissit(): void {
    this.bent.reload();
    this.figyelmeztetesek.reload();
    this.naplo.reload();
    this.allapot.reload();
  }
}
