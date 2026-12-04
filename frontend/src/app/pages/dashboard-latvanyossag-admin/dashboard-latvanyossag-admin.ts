import { Component, computed, effect, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { email, form, FormField, FormRoot, maxLength, min, required, validate } from '@angular/forms/signals';
import { Observable, firstValueFrom } from 'rxjs';
import { rxResource } from '@angular/core/rxjs-interop';
import { JelszoApi, veletlenJelszo } from '../../core/api/jelszo';
import { hibaSzoveg } from '../../core/hiba';
import { UzenetIras } from '../../shared/uzenet-iras/uzenet-iras';
import { NyitvatartasKezelo } from '../../shared/nyitvatartas-kezelo/nyitvatartas-kezelo';
import { Dashboard } from '../../core/api/dashboard';
import { Latvanyossag } from '../../core/api/latvanyossag';
import {
  KepFeltoltesValasz,
  KedvezmenyTipus,
  LatvanyossagKep,
  MegjelenesKeres,
  Munkatars,
  MunkatarsModositasKeres,
  Terulet,
} from '../../core/models';

const URES_LATV = { megnevezes: '', tartozkodasi_cim: '', leiras: '' };
const URES_TERULET = { terulet_megnevezes: '', terulet_leiras: '', terulet_ar: 0 };
const URES_DOLGOZO = { vezeteknev: '', keresztnev: '', email: '', jelszo: '', lakcim: '' };

@Component({
  selector: 'app-dashboard-latvanyossag-admin',
  imports: [DatePipe, DecimalPipe, FormField, FormRoot, UzenetIras, NyitvatartasKezelo],
  templateUrl: './dashboard-latvanyossag-admin.html',
  styleUrl: './dashboard-latvanyossag-admin.css',
})
export class DashboardLatvanyossagAdmin {
  protected readonly http = inject(Dashboard);
  protected readonly Latvany_http = inject(Latvanyossag);
  private readonly jelszoApi = inject(JelszoApi);

  /* ---------- Adatok ---------- */

  protected readonly sajatom = this.Latvany_http.sajat_latvanyossag;

  protected readonly latvanyossagId = computed(() =>
    this.sajatom.error() ? null : (this.sajatom.value()?.latvanyossag_id ?? null),
  );

  protected readonly kepek = this.http.Latvanyossag_kepek(this.latvanyossagId);
  protected readonly teruletek = this.http.Latvanyossag_teruletek(this.latvanyossagId);
  protected readonly kedvezmenyek = this.Latvany_http.sajat_kedvezmenyek(this.latvanyossagId);
  protected readonly munkatarsak = this.http.Latvanyossag_dolgozo;
  protected readonly fuggoben = rxResource({
    stream: () => this.jelszoApi.fuggoben(),
    defaultValue: [] as number[],
  });

  // Modal bezárása
  private bezar(id: string): void {
    document.querySelector<HTMLElement>(`#${id} [data-bs-dismiss="modal"]`)?.click();
  }

  /* ---------- 1. Látványosság adatai ---------- */

  private readonly latvModell = signal({ ...URES_LATV });

  protected readonly latvForm = form(
    this.latvModell,
    (schema) => {
      required(schema.megnevezes);
      required(schema.tartozkodasi_cim);
      required(schema.leiras);
    },
    {
      submission: {
        action: async () => {
          const id = this.latvanyossagId();
          if (!id) return;
          this.latvHiba.set(null);

          try {
            await firstValueFrom(this.http.latvanyossagModositas(id, this.latvModell()));
            this.latvSzerkesztes.set(false);
            this.latvSiker.set('A látványosság adatai elmentve.');
            this.sajatom.reload();
          } catch (err) {
            this.latvHiba.set(hibaSzoveg(err));
          }
        },
      },
    },
  );

  protected readonly latvSzerkesztes = signal(false);
  protected readonly latvHiba = signal<string | null>(null);
  protected readonly latvSiker = signal<string | null>(null);

  protected latvSzerkesztesInditasa(): void {
    const l = this.sajatom.value();
    if (!l) return;

    this.latvModell.set({
      megnevezes: l.megnevezes ?? '',
      tartozkodasi_cim: l.tartozkodasi_cim ?? '',
      leiras: l.leiras ?? '',
    });
    this.latvForm().reset();
    this.latvHiba.set(null);
    this.latvSiker.set(null);
    this.latvSzerkesztes.set(true);
  }

  protected latvMegse(): void {
    this.latvSzerkesztes.set(false);
    this.latvHiba.set(null);
  }

  /* ---------- 1/b. Feltétel / levétel ---------- */

  protected readonly megjKuldes = signal(false);
  protected readonly megjHiba = signal<string | null>(null);
  protected readonly megjKezdete = signal('');

  protected readonly megjelenesAllapot = computed<'rejtett' | 'utemezett' | 'lathato'>(() => {
    const l = this.sajatom.error() ? null : this.sajatom.value();
    if (!l || !Number(l.megjelenhet)) return 'rejtett';
    const kezdet = l.megjelenes_kezdete ? new Date(l.megjelenes_kezdete) : null;
    return kezdet && kezdet > new Date() ? 'utemezett' : 'lathato';
  });

  protected latvanyossagFeltetel(): void {
    const id = this.latvanyossagId();
    if (!id) return;
    const adat: MegjelenesKeres = { megjelenhet: true };
    const kezdet = this.megjKezdete();
    if (kezdet) adat.megjelenes_kezdete = kezdet.replace('T', ' ');
    this.megjelenesKuldes(id, adat);
  }

  protected latvanyossagLevetel(): void {
    const id = this.latvanyossagId();
    if (!id) return;
    if (!confirm('Biztosan leveszed? A turisták nem fogják látni, de semmi nem törlődik.')) return;
    this.megjelenesKuldes(id, { megjelenhet: false });
  }

  private megjelenesKuldes(id: number, adat: MegjelenesKeres): void {
    this.megjKuldes.set(true);
    this.megjHiba.set(null);
    this.latvSiker.set(null);

    this.http.Latvanyossag_megjelenes(id, adat).subscribe({
      next: (valasz) => {
        this.megjKuldes.set(false);
        this.megjKezdete.set('');
        this.latvSiker.set(valasz.message);
        this.sajatom.reload();
      },
      error: (err) => {
        this.megjKuldes.set(false);
        this.megjHiba.set(hibaSzoveg(err));
      },
    });
  }

  /* ---------- 2. Képek ---------- */

  protected readonly kepKuldes = signal(false);
  protected readonly kepHiba = signal<string | null>(null);
  private csereKepId: number | null = null; // null = új feltöltés

  protected kepValasztoMegnyit(fajlInput: HTMLInputElement, kepId: number | null = null): void {
    this.csereKepId = kepId;
    this.kepHiba.set(null);
    fajlInput.value = '';
    fajlInput.click();
  }

  protected kepKivalasztva(fajlInput: HTMLInputElement): void {
    const fajl = fajlInput.files?.[0];
    const id = this.latvanyossagId();
    if (!fajl || !id) return;

    if (!fajl.type.startsWith('image/')) {
      this.kepHiba.set('Csak képfájlt tölthetsz fel.');
      return;
    }

    this.kepKuldes.set(true);
    const keres: Observable<KepFeltoltesValasz> =
      this.csereKepId === null
        ? this.http.Kep_feltoltes(id, fajl)
        : this.http.Kep_csere(id, this.csereKepId, fajl);

    keres.subscribe({
      next: () => this.kepekFrissitese(),
      error: (err) => {
        this.kepKuldes.set(false);
        this.kepHiba.set(hibaSzoveg(err));
      },
    });
  }

  protected kepTorles(k: LatvanyossagKep): void {
    const id = this.latvanyossagId();
    if (!id || !confirm('Biztosan törlöd ezt a képet?')) return;

    this.kepKuldes.set(true);
    this.kepHiba.set(null);

    this.http.Kep_torles(id, k.kep_id).subscribe({
      next: () => this.kepekFrissitese(),
      error: (err) => {
        this.kepKuldes.set(false);
        this.kepHiba.set(hibaSzoveg(err));
      },
    });
  }

  private kepekFrissitese(): void {
    this.kepKuldes.set(false);
    this.csereKepId = null;
    this.kepek.reload();
    this.sajatom.reload();
  }

  /* ---------- 2/b. Kép carousel ---------- */

  protected readonly carouselKepek = computed<LatvanyossagKep[]>(() =>
    this.kepek.error() ? [] : (this.kepek.value() ?? []),
  );

  private readonly carouselIndex = signal(0);
  protected readonly carouselSzunet = signal(false);

  protected readonly carouselKozep = computed(() => {
    const n = this.carouselKepek().length;
    return n ? Math.min(this.carouselIndex(), n - 1) : 0;
  });

  private readonly carouselAuto = effect((onCleanup) => {
    this.carouselKozep();
    if (this.carouselKepek().length < 2 || this.carouselSzunet()) return;
    const id = setInterval(() => this.carouselKovetkezo(), 5000);
    onCleanup(() => clearInterval(id));
  });

  /** -1 = bal, 0 = közép, 1 = jobb, egyéb = rejtett */
  protected carouselPoz(i: number): number {
    const n = this.carouselKepek().length;
    let d = (((i - this.carouselKozep()) % n) + n) % n;
    if (d > n / 2) d -= n;
    return d;
  }

  protected carouselKovetkezo(): void {
    const n = this.carouselKepek().length;
    if (n) this.carouselIndex.set((this.carouselKozep() + 1) % n);
  }

  protected carouselElozo(): void {
    const n = this.carouselKepek().length;
    if (n) this.carouselIndex.set((this.carouselKozep() - 1 + n) % n);
  }

  protected carouselUgras(i: number): void {
    this.carouselIndex.set(i);
  }

  protected carouselSzelsoKattintas(i: number): void {
    const p = this.carouselPoz(i);
    if (p === 1) this.carouselKovetkezo();
    else if (p === -1) this.carouselElozo();
  }

  protected carouselSzunetel(allj: boolean): void {
    this.carouselSzunet.set(allj);
  }

  /* ---------- 3.1 Területek ---------- */

  private readonly teruletModell = signal({ ...URES_TERULET });

  protected readonly teruletForm = form(
    this.teruletModell,
    (schema) => {
      required(schema.terulet_megnevezes);
      maxLength(schema.terulet_megnevezes, 100);
      required(schema.terulet_leiras);
      required(schema.terulet_ar);
      min(schema.terulet_ar, 0);
    },
    {
      submission: {
        action: async () => {
          const latvId = this.latvanyossagId();
          if (!latvId) return;
          const id = this.szerkesztettTeruletId();
          this.teruletHiba.set(null);

          try {
            if (id === null) {
              await firstValueFrom(this.http.Terulet_felvetel(latvId, this.teruletModell()));
            } else {
              await firstValueFrom(this.http.Terulet_modositas(latvId, id, this.teruletModell()));
            }
            this.teruletSiker.set(id === null ? 'A terület felvéve.' : 'A terület módosítva.');
            this.teruletek.reload();
            this.bezar('teruletModal');
          } catch (err) {
            this.teruletHiba.set(hibaSzoveg(err));
          }
        },
      },
    },
  );

  protected readonly szerkesztettTeruletId = signal<number | null>(null); 
  protected readonly teruletHiba = signal<string | null>(null);
  protected readonly teruletSiker = signal<string | null>(null);

  protected teruletSzerkeszt(t: Terulet): void {
    this.teruletModell.set({
      terulet_megnevezes: t.terulet_megnevezes ?? '',
      terulet_leiras: t.terulet_leiras ?? '',
      terulet_ar: Number(t.terulet_ar), 
    });
    this.teruletForm().reset();
    this.szerkesztettTeruletId.set(t.terulet_id);
    this.teruletSiker.set(null);
  }

  // (hidden.bs.modal)
  protected teruletAlaphelyzet(): void {
    this.teruletModell.set({ ...URES_TERULET });
    this.teruletForm().reset();
    this.szerkesztettTeruletId.set(null);
    this.teruletHiba.set(null);
  }

  protected async teruletTorles(): Promise<void> {
    const latvId = this.latvanyossagId();
    const id = this.szerkesztettTeruletId();
    if (!latvId || id === null || !confirm('Biztosan törlöd ezt a területet?')) return;
    this.teruletHiba.set(null);

    try {
      await firstValueFrom(this.http.Terulet_torles(latvId, id));
      this.teruletSiker.set('A terület törölve.');
      this.teruletek.reload();
      this.bezar('teruletModal');
    } catch (err) {
      this.teruletHiba.set(hibaSzoveg(err)); 
    }
  }

  /* ---------- 3.2 Kedvezmények ---------- */

  protected kedvezmenySzerkeszt(k: KedvezmenyTipus): void {
    // TODO
  }

  /* ---------- 4. Dolgozók ---------- */

  protected readonly kereses = signal('');

  protected readonly szurtLista = computed(() => {
    if (this.munkatarsak.error()) return [];
    const q = this.kereses().trim().toLowerCase();
    return (this.munkatarsak.value() ?? []).filter((m) =>
      `${m.vezeteknev ?? ''} ${m.keresztnev ?? ''} ${m.email ?? ''}`.toLowerCase().includes(q),
    );
  });

  private readonly dolgozoModell = signal({ ...URES_DOLGOZO });

  protected readonly dolgozoForm = form(
    this.dolgozoModell,
    (schema) => {
      required(schema.vezeteknev);
      required(schema.keresztnev);
      required(schema.email);
      email(schema.email);
      validate(schema.jelszo, ({ value }) =>
        value() && value().length < 6 ? { kind: 'minlength', message: 'Legalább 6 karakter legyen.' } : undefined,
      );
      required(schema.lakcim);
    },
    {
      submission: {
        action: async () => {
          this.hiba_admin.set(null);
          if (this.szerkesztettBeosztasId() === null) await this.felvesz();
          else await this.modosit();
        },
      },
    },
  );

  protected readonly szerkesztettBeosztasId = signal<number | null>(null); 
  protected readonly betoltes_admin = signal(false);
  protected readonly hiba_admin = signal<string | null>(null);
  protected readonly siker_admin = signal<string | null>(null);

  // POST /api/beosztas 
  private async felvesz(): Promise<void> {
    const a = this.dolgozoModell();

    try {
      const uj = await firstValueFrom(
        this.http.Munkatars_felvetel({
          vezeteknev: a.vezeteknev,
          keresztnev: a.keresztnev,
          email: a.email,
          jelszo: veletlenJelszo(),
          lakcim: a.lakcim,
        }),
      );

      try {
        await firstValueFrom(this.jelszoApi.meghivo(uj.felhasznalo_id, true));
        this.dolgozoSikeres(`A dolgozó felvéve. A meghívót elküldtük ide: ${a.email}`);
      } catch {
        this.dolgozoSikeres('A dolgozó felvéve, de a meghívót nem sikerült elküldeni – küldd újra a listából.');
      }
    } catch (err) {
      this.hiba_admin.set(hibaSzoveg(err));
    }
  }

  // PUT /api/beosztas/modositas/:beosztas_id
  private async modosit(): Promise<void> {
    const id = this.szerkesztettBeosztasId();
    const latvanyossagId = this.latvanyossagId();
    if (id === null || !latvanyossagId) return;

    const { jelszo, ...tobbi } = this.dolgozoModell();
    const adat: MunkatarsModositasKeres = { ...tobbi, latvanyossag_id: latvanyossagId };
    if (jelszo) adat.jelszo = jelszo; // üres jelszó → a régi marad

    try {
      await firstValueFrom(this.http.Dolgozo_Modositasa(id, adat));
      this.dolgozoSikeres('A dolgozó adatai módosítva.');
    } catch (err) {
      this.hiba_admin.set(hibaSzoveg(err));
    }
  }

  protected async adminSzerkeszt(m: Munkatars): Promise<void> {
    this.szerkesztettBeosztasId.set(m.beosztas_id);
    this.siker_admin.set(null);
    this.dolgozoModell.set({
      ...URES_DOLGOZO,
      vezeteknev: m.vezeteknev ?? '',
      keresztnev: m.keresztnev ?? '',
      email: m.email ?? '',
    });
    this.dolgozoForm().reset();

    // A lakcím nincs a listában → GET /api/beosztas/:id
    this.betoltes_admin.set(true);
    try {
      const r = await firstValueFrom(this.http.Munkatars_reszletek(m.beosztas_id));
      if (this.szerkesztettBeosztasId() !== m.beosztas_id) return; 
      this.dolgozoModell.update((a) => ({ ...a, lakcim: r.lakcim ?? '' }));
    } catch (err) {
      this.hiba_admin.set(hibaSzoveg(err));
    } finally {
      this.betoltes_admin.set(false);
    }
  }

  // (hidden.bs.modal)
  protected adminAlaphelyzet(): void {
    this.dolgozoModell.set({ ...URES_DOLGOZO });
    this.dolgozoForm().reset();
    this.szerkesztettBeosztasId.set(null);
    this.hiba_admin.set(null);
    this.betoltes_admin.set(false);
  }

  // DELETE /api/beosztas/:beosztas_id
  protected async adminTorles(): Promise<void> {
    const id = this.szerkesztettBeosztasId();
    if (id === null || !confirm('Biztosan törlöd ezt a munkatársat? Ez nem vonható vissza.')) return;
    this.hiba_admin.set(null);

    try {
      await firstValueFrom(this.http.munkatars_Torlese(id));
      this.dolgozoSikeres('A dolgozó beosztása lezárva.');
    } catch (err) {
      this.hiba_admin.set(hibaSzoveg(err));
    }
  }

  private dolgozoSikeres(uzenet: string): void {
    this.siker_admin.set(uzenet);
    this.munkatarsak.reload();
    this.fuggoben.reload();
    this.bezar('adminModal');
  }

  /* ---------- 5. Meghívó újraküldése ---------- */

  protected meghivoUjra(m: Munkatars): void {
    this.jelszoApi.meghivo(m.felhasznalo_id).subscribe({
      next: (v) => this.siker_admin.set(v.message),
      error: (err) => this.siker_admin.set(hibaSzoveg(err)),
    });
  }
}