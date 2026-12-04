import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { form, FormField, FormRoot, required } from '@angular/forms/signals';
import { Observable, firstValueFrom } from 'rxjs';
import { Dashboard } from '../../core/api/dashboard';
import { Latvanyossag } from '../../core/api/latvanyossag';
import { hibaSzoveg } from '../../core/hiba';
import { Munkatars } from '../munkatars/munkatars';
import { UzenetIras } from '../../shared/uzenet-iras/uzenet-iras';

// Egy sor a látványosság-táblázatban: az alapadatok + a hozzá tartozó dolgozók/adminok nevei
interface LatvanyossagSor {
  latvanyossag_id: number;
  latvanyossagNev: string;
  tartozkodasi_cim: string;
  letrehozva_datum: string;
  megjelenhet: number;
  kep_url: string;
  dolgozok: string[];
  adminok: string[];
}

@Component({
  imports: [RouterLink, DatePipe, FormField, FormRoot, Munkatars, UzenetIras],  selector: 'app-dashboard-admin',
  styleUrl: './dashboard-admin.css',
  templateUrl: './dashboard-admin.html',
})
export class DashboardAdmin {
  private readonly dashboardApi = inject(Dashboard);
  private readonly latvanyossagApi = inject(Latvanyossag);

  protected readonly munkatarsak = this.dashboardApi.munkatarsak;
  protected readonly latvanyosagok = this.latvanyossagApi.latvanyossagadatok;
  protected readonly felhasznalok = this.dashboardApi.Minden_felhasznalo;

  /* ================= Látványosság-lista (keresés + létszámok) ================= */

  protected readonly latvanyossagKereses = signal('');

  // Látványosságonként a dolgozók / adminok nevei a munkatárs-listából
  private readonly latvanyossagSorok = computed<LatvanyossagSor[]>(() => {
    const munkatarsak = this.munkatarsak.value() ?? [];
    const nev = (m: { vezeteknev: string; keresztnev: string }) =>
      `${m.vezeteknev} ${m.keresztnev}`;

    return (this.latvanyosagok.value() ?? []).map((l) => {
      const itt = munkatarsak.filter((m) => m.latvanyossag === l.megnevezes);
      return {
        latvanyossag_id: l.latvanyossag_id,
        latvanyossagNev: l.megnevezes,
        tartozkodasi_cim: l.tartozkodasi_cim,
        letrehozva_datum: l.letrehozva_datum,
        megjelenhet: l.megjelenhet,
        kep_url: l.kep_url,
        dolgozok: itt.filter((m) => m.szerepkor === 'dolgozo').map(nev),
        adminok: itt.filter((m) => m.szerepkor === 'latvanyossag_admin').map(nev),
      };
    });
  });

  protected readonly szurtLatvanyossagok = computed(() => {
    const q = this.latvanyossagKereses().trim().toLowerCase();
    return this.latvanyossagSorok().filter(
      (l) =>
        l.latvanyossagNev.toLowerCase().includes(q) ||
        l.tartozkodasi_cim.toLowerCase().includes(q),
    );
  });

  /* ================= Látványosság felvétele / módosítása / törlése ================= */

  private readonly latvanyossagModell = signal({
    megnevezes: '',
    tartozkodasi_cim: '',
    leiras: '',
  });

  protected readonly latvanyossagForm = form(
    this.latvanyossagModell,
    (schema) => {
      required(schema.megnevezes);
      required(schema.tartozkodasi_cim);
      required(schema.leiras);
    },
    {
      submission: {
        // Felvétel VAGY módosítás — a szerkesztett ID dönt, melyik kérés menjen.
        action: async () => {
          const adat = this.latvanyossagModell();
          const id = this.szerkesztettLatvanyossagId();

          if (id === null) {
            await this.latvanyossagKerdesKuldes(
              this.dashboardApi.Latvanyossag_felvetel(adat),
              'A látványosság felvéve.',
            );
          } else {
            await this.latvanyossagKerdesKuldes(
              this.dashboardApi.latvanyossagModositas(id, adat),
              'A látványosság módosítva.',
            );
          }
        },
      },
    },
  );

  // A modal "Mégsem" gombja (data-bs-dismiss="modal"). A nyitást és zárást a Bootstrap kezeli;
  // egyedül a szerver válasza utáni bezáráshoz "nyomjuk meg" ezt a gombot.
  private readonly latvanyossagBezar =
    viewChild.required<ElementRef<HTMLElement>>('latvanyossagBezar');

  // Melyik látványosságot szerkesztjük — null = új felvétel
  protected readonly szerkesztettLatvanyossagId = signal<number | null>(null);

  protected readonly latvanyossagHiba = signal<string | null>(null);
  protected readonly latvanyossagSiker = signal<string | null>(null);

  protected latvanyossagSzerkeszt(l: LatvanyossagSor): void {
    const teljes = (this.latvanyosagok.value() ?? []).find(
      (x) => x.latvanyossag_id === l.latvanyossag_id,
    );

    this.latvanyossagModell.set({
      megnevezes: l.latvanyossagNev,
      tartozkodasi_cim: l.tartozkodasi_cim,
      leiras: teljes?.leiras ?? '',
    });
    this.latvanyossagForm().reset();
    this.szerkesztettLatvanyossagId.set(l.latvanyossag_id);
    this.latvanyossagSiker.set(null);
  }

  // (hidden.bs.modal) esemény: Esc / X / Mégsem / háttérkattintás / mentés után is lefut
  protected latvanyossagAlaphelyzet(): void {
    this.latvanyossagModell.set({ megnevezes: '', tartozkodasi_cim: '', leiras: '' });
    this.latvanyossagForm().reset();
    this.szerkesztettLatvanyossagId.set(null);
    this.latvanyossagHiba.set(null);
  }

  protected latvanyossagTorles(): void {
    const id = this.szerkesztettLatvanyossagId();
    if (id === null) return;
    if (!confirm('Biztosan törlöd ezt a látványosságot? Ez nem vonható vissza.')) return;

    this.latvanyossagKerdesKuldes(
      this.dashboardApi.Latvanyossag_Torles(id),
      'A látványosság törölve.',
    );
  }

  /** Közös kérés-küldő a felvételhez, módosításhoz és törléshez — csak a kérés és a siker-üzenet tér el. */
  private async latvanyossagKerdesKuldes(kerdes: Observable<unknown>, sikerUzenet: string): Promise<void> {
    this.latvanyossagHiba.set(null);

    try {
      await firstValueFrom(kerdes);
      this.latvanyossagBezar().nativeElement.click();
      this.latvanyossagSiker.set(sikerUzenet);
      this.latvanyosagok.reload();
      this.munkatarsak.reload(); // a dolgozók a látványosság nevére hivatkoznak
    } catch (err) {
      this.latvanyossagHiba.set(hibaSzoveg(err) ?? 'Nem sikerült végrehajtani a műveletet.');
    }
  }

  /* ================= Turisták törlése / visszaállítása ================= */

  protected readonly turistaHiba = signal<string | null>(null);
  protected readonly turistaKereses = signal('');

  protected readonly szurtTuristak = computed(() => {
    const q = this.turistaKereses().trim().toLowerCase();
    return (this.felhasznalok.value() ?? []).filter((f) => {
      const nev = `${f.vezeteknev} ${f.keresztnev}`.toLowerCase();
      const forditott = `${f.keresztnev} ${f.vezeteknev}`.toLowerCase();
      return nev.includes(q) || forditott.includes(q);
    });
  });

  protected turistaTorles(id: number): void {
    if (!confirm('Biztosan törlöd ezt a felhasználót?')) return;
    this.turistaMuvelet(this.dashboardApi.Turista_Torlese(id));
  }

  protected turistaVisszaallit(id: number): void {
    if (!confirm('Biztosan visszaállítod ezt a felhasználót?')) return;
    this.turistaMuvelet(this.dashboardApi.Turista_Torlese_visszaallitas(id));
  }

  private turistaMuvelet(kerdes: Observable<unknown>): void {
    this.turistaHiba.set(null);
    kerdes.subscribe({
      next: () => this.felhasznalok.reload(),
      error: (err) => this.turistaHiba.set(hibaSzoveg(err) ?? 'Hiba történt a művelet közben.'),
    });
  }
}