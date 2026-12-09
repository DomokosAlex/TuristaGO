import { Component, inject, input, numberAttribute, effect, computed, signal } from '@angular/core';

import { form, FormField, FormRoot, required, email, pattern } from '@angular/forms/signals';

import { firstValueFrom } from 'rxjs';
import { Csoport } from '../../../core/api/csoport';
import { Rendeles } from '../../../core/api/rendeles';
import { DatePipe } from '@angular/common';
import { hibaSzoveg } from '../../../core/hiba';
import { Router, RouterLink } from '@angular/router';

@Component({
  imports: [DatePipe, FormField, FormRoot, RouterLink],
  selector: 'app-csoportadatok',
  styleUrl: './csoportadatok.css',
  templateUrl: './csoportadatok.html',
})
export class Csoportadatok {
  private readonly csoportApi = inject(Csoport);
  private readonly rendelesApi = inject(Rendeles);
  private readonly router = inject(Router);

  readonly id = input.required<number, string>({
    transform: numberAttribute,
  });

  protected readonly csoportTagok = this.csoportApi.BetoltCsoportTagok(this.id);

  protected readonly hiba = computed(() => hibaSzoveg(this.csoportTagok.error()));

  protected readonly mentesHiba = signal<string | null>(null);

  /* ---------- Csoport átnevezése ---------- */

  private readonly csoportModell = signal({
    csoportnev: '',
  });

  protected readonly urlap = form(
    this.csoportModell,
    (schema) => {
      required(schema.csoportnev);
    },
    {
      submission: {
        action: async (field) => {
          this.mentesHiba.set(null);

          try {
            const nev = field().value().csoportnev.trim();

            await firstValueFrom(this.csoportApi.AtnevezCsoport(nev, this.id));

            this.csoportTagok.reload();
          } catch (err) {
            this.mentesHiba.set(hibaSzoveg(err));
          }
        },
      },
    },
  );
  protected readonly csoportNevSzinkronizalas = effect(() => {
    const csoport = this.csoportTagok.value();

    if (csoport) {
      this.urlap().reset({
        csoportnev: csoport.csoport_nev,
      });
    }
  });

  /* ---------- Tag meghívása ---------- */

  private readonly meghivoModell = signal({
    email: '',
  });

  protected readonly meghivoUrlap = form(
    this.meghivoModell,
    (schema) => {
      required(schema.email);
      email(schema.email);
    },
    {
      submission: {
        action: async (field) => {
          this.mentesHiba.set(null);

          try {
            await firstValueFrom(this.csoportApi.Meghivas(this.id, field().value().email));

            this.csoportTagok.reload();

            this.meghivoUrlap().reset({
              email: '',
            });
          } catch (err) {
            this.mentesHiba.set(hibaSzoveg(err));
          }
        },
      },
    },
  );

  /* ---------- Vezetői szerep átadása ---------- */

  private readonly vezetoModell = signal({
    ujVezetoId: '',
  });

  protected readonly vezetoUrlap = form(
    this.vezetoModell,
    (schema) => {
      required(schema.ujVezetoId);
      pattern(schema.ujVezetoId, /^[1-9]\d*$/);
    },
    {
      submission: {
        action: async (field) => {
          this.mentesHiba.set(null);

          try {
            const ujVezetoId = Number(field().value().ujVezetoId);

            await firstValueFrom(this.csoportApi.VezetoSzerepAtad(this.id, ujVezetoId));

            this.csoportTagok.reload();

            this.vezetoUrlap().reset({
              ujVezetoId: '',
            });
          } catch (err) {
            this.mentesHiba.set(hibaSzoveg(err));
          }
        },
      },
    },
  );

  /* ---------- Jogosultságok ---------- */

  protected readonly vezetoE = computed(() => this.csoportTagok.value()?.szerepem === 'vezeto');

  protected readonly egyeniE = computed(
    () => this.csoportTagok.value()?.csoport_kategoria === 'egyeni',
  );

  protected allapotSzin(allapot: string): string {
    const szinek: Record<string, string> = {
      aktiv: 'text-bg-success',
      fuggoben: 'text-bg-warning',
      kilepett: 'text-bg-secondary',
      elutasitott: 'text-bg-danger',
    };

    return szinek[allapot] ?? 'text-bg-secondary';
  }

  protected readonly vasarolhato = computed(() => {
    const cs = this.csoportTagok.value();

    if (!cs) return false;
    if (cs.csoport_kategoria === 'egyeni') return true;

    return cs.tagok.some((t) => t.tag_allapot === 'aktiv');
  });

  /* ---------- Meghívó visszavonása ---------- */

  MeghivoVisszavon(felhasznaloid: number) {
    this.csoportApi.MeghivoVisszavonas(this.id, felhasznaloid).subscribe({
      next: () => this.csoportTagok.reload(),
      error: (err) => {
        this.mentesHiba.set(hibaSzoveg(err));
      },
    });
  }

  /* ---------- Kilépés a csoportból ---------- */

  KilepCsoportbol() {
    const csoportId = this.id();

    this.csoportApi.KilepCsoport(csoportId).subscribe({
      next: () => this.router.navigate(['/csoport']),
      error: (err) => {
        this.mentesHiba.set(hibaSzoveg(err));
      },
    });
  }

  /* ---------- Rendelések ---------- */

  protected readonly toroltis = signal(false);

  protected readonly rendelesek = this.rendelesApi.RendelesekLeker(this.id, this.toroltis);

  RendelesInditas() {
    const csoport_id = this.id();

    this.rendelesApi.RendelesInditas(csoport_id).subscribe({
      next: () => this.rendelesek.reload(),
      error: (err) => {
        this.mentesHiba.set(hibaSzoveg(err));
      },
    });
  }

  protected readonly folyamatbanId = computed(
    () => this.rendelesek.value()?.find((r) => r.allapot === 'folyamatban')?.rendeles_id ?? null,
  );

  protected readonly aktivRendeles = this.rendelesApi.EgyRendelesLeker(this.folyamatbanId);

  RendelesTorol(rendeles_id: number) {
    this.rendelesApi.RendelesTorol(rendeles_id).subscribe({
      next: () => this.rendelesek.reload(),
      error: (err) => {
        this.mentesHiba.set(hibaSzoveg(err));
      },
    });
  }

  TeruletTorol(rendeles_id: number, terulet_id: number) {
    this.rendelesApi.TeruletTorol(rendeles_id, terulet_id).subscribe({
      next: () => this.aktivRendeles.reload(),
      error: (err) => {
        this.mentesHiba.set(hibaSzoveg(err));
      },
    });
  }
}
