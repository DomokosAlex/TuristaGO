import { Component, effect, inject, signal, computed } from '@angular/core';
import { form, FormField, FormRoot, required, email, minLength } from '@angular/forms/signals';
import { Observable } from 'rxjs';
import { Felhasznalo } from '../../core/api/felhasznalo';
import { KEDVEZMENYEK, Kedvezmeny } from '../../core/models';
import { DatePipe } from '@angular/common';
import { hibaSzoveg } from '../../core/hiba';
import { AuthStore } from '../../core/auth/auth-store';

@Component({
  imports: [FormField, FormRoot, DatePipe],
  selector: 'app-profil',
  styleUrl: './profil.css',
  templateUrl: './profil.html',
})
export class Profil {
  protected readonly auth = inject(AuthStore);

  private readonly felhasznaloApi = inject(Felhasznalo);

  protected readonly profilAdat = this.felhasznaloApi.profiladatok;
  protected readonly kedvezmenyek = KEDVEZMENYEK;

  protected readonly betoltesHiba = computed(() => hibaSzoveg(this.profilAdat.error()));

  protected readonly kuldes = signal(false);
  protected readonly hiba = signal<string | null>(null);
  protected readonly siker = signal<string | null>(null);

  // Az űrlap adatainak modellje
  private readonly profilModell = signal({
    vezeteknev: '',
    keresztnev: '',
    email: '',
    lakcim: '',
    regi_jelszo: '',
    uj_jelszo: '',
    preferalt_kedvezmeny: '' as Kedvezmeny | ''
  });

  // Signal Forms + validáció
  protected readonly urlap = form(this.profilModell, (schema) => {
    required(schema.vezeteknev);
    required(schema.keresztnev);
    required(schema.email);
    email(schema.email);
    required(schema.lakcim);
    required(schema.regi_jelszo);
    minLength(schema.uj_jelszo, 6);
  });

  constructor() {
    // Ha megjöttek a profiladatok, beírjuk őket az űrlap modelljébe
    effect(() => {
      const p = this.profilAdat.value();

      if (p) {
        this.profilModell.update((adatok) => ({
          ...adatok,
          vezeteknev: p.vezeteknev,
          keresztnev: p.keresztnev,
          email: p.email,
          lakcim: p.lakcim,
          preferalt_kedvezmeny: p.preferalt_kedvezmeny ?? '',
        }));
      }
    });
  }

  // Megnézi, hogy egy mező hibás-e és a felhasználó már érintette-e
  protected hibas(
    mezo: 'vezeteknev' | 'keresztnev' | 'email' | 'lakcim' | 'regi_jelszo' | 'uj_jelszo',
  ): boolean {
    const mezoAllapot = this.urlap[mezo]();
    return mezoAllapot.touched() && mezoAllapot.invalid();
  }

  // Minden mező érintetté tétele
  private mindenMezoErintese(): void {
    this.urlap.vezeteknev().markAsTouched();
    this.urlap.keresztnev().markAsTouched();
    this.urlap.email().markAsTouched();
    this.urlap.lakcim().markAsTouched();
    this.urlap.regi_jelszo().markAsTouched();
    this.urlap.uj_jelszo().markAsTouched();
  }

  // Adatok (és opcionálisan új jelszó) mentése
  protected mentes(): void {
    this.hiba.set(null);
    this.siker.set(null);

    if (this.urlap().invalid()) {
      this.mindenMezoErintese();
      return;
    }

    this.kuld(
      this.felhasznaloApi.profilModositas(this.adatokOsszeallitasa(true)),
      'A profil mentése sikerült.',
    );
  }

  // Új profilkép kiválasztása és feltöltése
  protected kepValasztas(event: Event): void {
    const input = event.target as HTMLInputElement;
    const fajl = input.files?.[0];

    input.value = '';

    if (!fajl) return;

    if (this.urlap().invalid()) {
      this.mindenMezoErintese();
      this.hiba.set(
        'A kép feltöltéséhez add meg a jelenlegi jelszavad, és javítsd a hibás mezőket.',
      );
      return;
    }

    const adatok = this.adatokOsszeallitasa(false);
    adatok.append('kep', fajl);

    this.kuld(this.felhasznaloApi.profilModositas(adatok), 'A profilkép frissült.');
  }

  // Profilkép visszaállítása az alapképre
  protected kepVisszaallitas(): void {
    const jelszoMezo = this.urlap.regi_jelszo();

    if (jelszoMezo.invalid()) {
      jelszoMezo.markAsTouched();
      this.hiba.set('A visszaállításhoz add meg a jelenlegi jelszavad.');
      return;
    }

    if (!confirm('Biztosan visszaállítod az alap profilképet?')) return;

    this.kuld(
      this.felhasznaloApi.profilkepVisszaallitas(this.profilModell().regi_jelszo),
      'A profilkép visszaállítva az alapképre.',
    );
  }

  // Az űrlapból FormData-t készít a backend mezőneveivel
  private adatokOsszeallitasa(ujJelszoval: boolean): FormData {
    const a = this.profilModell();
    const adatok = new FormData();

    adatok.append('vezeteknev', a.vezeteknev);
    adatok.append('keresztnev', a.keresztnev);
    adatok.append('email', a.email);
    adatok.append('lakcim', a.lakcim);
    adatok.append('regi_jelszo', a.regi_jelszo);

    if (a.preferalt_kedvezmeny) {
      adatok.append('preferalt_kedvezmeny', a.preferalt_kedvezmeny);
    }

    if (ujJelszoval && a.uj_jelszo) {
      adatok.append('jelszo', a.uj_jelszo);
    }

    return adatok;
  }

  // Közös küldés: mentés, képfeltöltés és kép-visszaállítás
  private kuld(keres: Observable<unknown>, sikerUzenet: string): void {
    this.kuldes.set(true);
    this.hiba.set(null);
    this.siker.set(null);

    keres.subscribe({
      next: () => {
        this.kuldes.set(false);
        this.siker.set(sikerUzenet);

        this.profilModell.update((a) => ({
          ...a,
          regi_jelszo: '',
          uj_jelszo: '',
        }));

        this.urlap.regi_jelszo().reset();
        this.urlap.uj_jelszo().reset();

        this.profilAdat.reload();
      },
      error: (err) => {
        this.kuldes.set(false);
        this.hiba.set(hibaSzoveg(err));
      },
    });
  }
}
