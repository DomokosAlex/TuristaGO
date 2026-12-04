import { Component, ElementRef, computed, inject, input, signal, viewChild } from '@angular/core';
import { ReactiveFormsModule, NonNullableFormBuilder, Validators } from '@angular/forms';
import { rxResource } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { form, FormField, FormRoot, required, email, minLength } from '@angular/forms/signals';
import { firstValueFrom, Observable} from 'rxjs';

import { Dashboard } from '../../core/api/dashboard';
import { Latvanyossag } from '../../core/api/latvanyossag';
import { JelszoApi, veletlenJelszo } from '../../core/api/jelszo';

import {
  UjLatvanyossagAdminKeres,
  MunkatarsModositasKeres,
  OsszesDolgozo,
} from '../../core/models';

@Component({
  selector: 'app-munkatars',
  imports: [FormField, FormRoot],
  templateUrl: './munkatars.html',
  styleUrl: './munkatars.css',
})
export class Munkatars {
  protected readonly http = inject(Dashboard);
  private readonly jelszoApi = inject(JelszoApi);
  private readonly fb = inject(NonNullableFormBuilder);

  // Munkatársak
  readonly nev = input.required<OsszesDolgozo[]>();
  protected readonly munkatarsak = this.nev;

  protected readonly latvanyosagok = inject(Latvanyossag).latvanyossagadatok;

  // Függőben lévő meghívók
  protected readonly fuggoben = rxResource({
    stream: () => this.jelszoApi.fuggoben(),
    defaultValue: [] as number[],
  });

  // Üzenetek
  protected readonly uzenet = signal<string | null>(null);
  protected readonly hiba_admin = signal<string | null>(null);

  // Szűrők
  protected readonly kategoria = signal('mind');
  protected readonly kereses = signal('');

  protected readonly szurtLista = computed(() => {
    const kategoria = this.kategoria();
    const keres = this.kereses().trim().toLowerCase();

    return this.munkatarsak().filter(
      (m) =>
        (kategoria === 'mind' || m.szerepkor === kategoria) &&
        ((m.latvanyossag ?? '').toLowerCase().includes(keres) ||
          m.vezeteknev.toLowerCase().includes(keres) ||
          m.keresztnev.toLowerCase().includes(keres)),
    );
  });

  // Modal
  protected readonly adminModal = signal<'uj' | 'szerkeszt'>('uj');
  private readonly szerkesztettId = signal<number | null>(null);

  // Űrlap
  // Űrlap
  private readonly bezar = viewChild.required<ElementRef<HTMLButtonElement>>('bezar');

  private readonly modell = signal({
    latvanyossag_id: '',
    vezeteknev: '',
    keresztnev: '',
    email: '',
    jelszo: '',
    lakcim: '',
  });

  protected readonly urlap = form(
    this.modell,
    (p) => {
      required(p.latvanyossag_id);
      required(p.vezeteknev);
      required(p.keresztnev);
      required(p.email);
      email(p.email);
      required(p.lakcim);
      minLength(p.jelszo, 6);
    },
    {
      submission: {
        action: async () => {
          this.hiba_admin.set(null);
          const nyers = this.modell();
          const latvanyossag_id = Number(nyers.latvanyossag_id);

          try {
            if (this.adminModal() === 'uj') {
              const adat: UjLatvanyossagAdminKeres = {
                ...nyers,
                latvanyossag_id,
                jelszo: veletlenJelszo(),
              };
              const uj = await firstValueFrom(this.http.Latvanyossag_admin_felvetel(adat));

              try {
                await firstValueFrom(this.jelszoApi.meghivo(uj.felhasznalo_id, true));
                this.uzenet.set(`Az admin felvéve. A meghívót elküldtük ide: ${adat.email}`);
              } catch {
                this.uzenet.set(
                  'Az admin felvéve, de a meghívót nem sikerült elküldeni. Küldd újra a listából.',
                );
              }
              this.fuggoben.reload();
            } else {
              const id = this.szerkesztettId();
              if (id === null) {
                this.hiba_admin.set('Nincs kiválasztott munkatárs.');
                return;
              }

              const adat: MunkatarsModositasKeres = { ...nyers, latvanyossag_id };
              if (!adat.jelszo) {
                delete adat.jelszo;
              }
              await firstValueFrom(this.http.Dolgozo_Modositasa(id, adat));
            }

            this.modalBezar();
            this.http.munkatarsak.reload();
          } catch (err) {
            this.hiba_admin.set(
              err instanceof HttpErrorResponse
                ? (err.error?.error ?? err.message)
                : 'Nem sikerült menteni a munkatársat.',
            );
          }
        },
      },
    },
  );
  // ================= MEGHÍVÓ =================

  meghivoUjra(id: number) {
    this.jelszoApi.meghivo(id).subscribe({
      next: (v) => this.uzenet.set(v.message),
      error: (err) => this.uzenet.set(err),
    });
  }

  // ================= MODAL =================

  adminMegnyit() {
    this.adminModal.set('uj');
    this.szerkesztettId.set(null);
    this.hiba_admin.set(null);

    this.modell.set({
      latvanyossag_id: '',
      vezeteknev: '',
      keresztnev: '',
      email: '',
      jelszo: '',
      lakcim: '',
    });
    this.urlap().reset();
  }

  adminSzerkeszt(m: OsszesDolgozo) {
    const latvanyossag = (this.latvanyosagok.value() ?? []).find(
      (l) => l.megnevezes === m.latvanyossag,
    );

    this.adminModal.set('szerkeszt');
    this.szerkesztettId.set(m.felhasznalo_id);
    this.hiba_admin.set(null);

    this.modell.set({
      vezeteknev: m.vezeteknev,
      keresztnev: m.keresztnev,
      email: m.email,
      lakcim: m.lakcim,
      latvanyossag_id: latvanyossag ? String(latvanyossag.latvanyossag_id) : '',
      jelszo: '',
    });
    this.urlap().reset();
  }
  
  private adminTorles() {
    const id = this.szerkesztettId();

    if (id === null) return;

    if (!confirm('Biztosan törlöd ezt a munkatársat? Ez nem vonható vissza.')) {
      return;
    }

    this.http.Dolgozo_Torlese(id).subscribe({
      next: () => {
        this.modalBezar();
        this.http.munkatarsak.reload();
      },
      error: (err: HttpErrorResponse) => {
        this.hiba_admin.set(err.error?.error ?? 'Nem sikerült törölni a munkatársat.');
      },
    });
  }


  // ================= MODAL BEZÁRÁS =================

  private modalBezar() {
    this.bezar().nativeElement.click();
    this.szerkesztettId.set(null);
    this.hiba_admin.set(null);
  }
}
