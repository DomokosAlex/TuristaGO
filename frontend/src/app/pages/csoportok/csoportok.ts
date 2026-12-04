import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { form, FormField, FormRoot, required, maxLength } from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { Csoport } from '../../core/api/csoport';
import { hibaSzoveg } from '../../core/hiba';

@Component({
  imports: [DatePipe, RouterLink, FormField, FormRoot],
  selector: 'app-csoportok',
  styleUrl: './csoportok.css',
  templateUrl: './csoportok.html',
})
export class Csoportok {
  private readonly csoportApi = inject(Csoport);

  protected readonly csoportAdatok = this.csoportApi.BetoltCsoportAdatok();

  // A lista betöltésének hibája (GET)
  protected readonly listaHiba = computed(() => hibaSzoveg(this.csoportAdatok.error()));

  // Új csoport létrehozásának hibája
  protected readonly hiba = signal<string | null>(null);

  // Archiválás / visszaállítás / törlés hibája
  protected readonly muveletHiba = signal<string | null>(null);

  /* ---------- Új csoport ---------- */

  private readonly modell = signal({
    csoportNeve: '',
  });

  protected readonly form = form(
    this.modell,
    (schema) => {
      required(schema.csoportNeve);
      maxLength(schema.csoportNeve, 99);
    },
    {
      submission: {
        action: async () => {
          this.hiba.set(null);

          try {
            const nev = this.modell().csoportNeve.trim();

            await firstValueFrom(this.csoportApi.UjCsoportLetrehozasa(nev));

            this.csoportAdatok.reload();

            this.modell.set({
              csoportNeve: '',
            });

            this.form().reset();

           
          } catch (err) {
            this.hiba.set(hibaSzoveg(err));
          }
        },
      },
    },
  );

  protected megse(): void {
    this.modell.set({
      csoportNeve: '',
    });

    this.form().reset();
    this.hiba.set(null);
  }

  /* ---------- Lista: aktív / archivált ---------- */

  protected readonly selectedTab = signal<'aktiv' | 'archivalt'>('aktiv');

  protected readonly szurtCsoportok = computed(() =>
    (this.csoportAdatok.value() ?? []).filter((csoport) => csoport.allapot === this.selectedTab()),
  );

  protected Archival(id: number): void {
    this.muveletHiba.set(null);

    this.csoportApi.ArchivalVisszaallitCsoport(id).subscribe({
      next: () => this.csoportAdatok.reload(),
      error: (err) => this.muveletHiba.set(hibaSzoveg(err)),
    });
  }

  /* ---------- Törlés ---------- */

  protected readonly torlendoCsoportId = signal(0);

  protected Torol(): void {
    const csoportId = this.torlendoCsoportId();

    if (csoportId <= 0) return;

    this.muveletHiba.set(null);

    this.csoportApi.CsoportTorol(csoportId).subscribe({
      next: () => {
        this.csoportAdatok.reload();
        this.torlendoCsoportId.set(0);
      },
      error: (err) => this.muveletHiba.set(hibaSzoveg(err)),
    });
  }
}
