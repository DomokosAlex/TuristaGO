import { Component, inject, DestroyRef, computed, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthStore } from '../../core/auth/auth-store';
import { Csoport } from '../../core/api/csoport';
import { UzenetApi } from '../../core/api/uzenet';
import { BeerkezettUzenet, MeghivoVelemeny } from '../../core/models';
import { Felhasznalo } from '../../core/api/felhasznalo';

@Component({
  imports: [RouterLink, RouterLinkActive, DatePipe],
  selector: 'app-navbar',
  styleUrl: './navbar.css',
  templateUrl: './navbar.html',
})
export class Navbar {
  protected readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  private readonly felhasznaloApi = inject(Felhasznalo);
  private readonly csoportApi = inject(Csoport);
  private readonly uzenetApi = inject(UzenetApi);

  private readonly megjelenodnev = signal<string | undefined>('af');
  protected readonly profilAdat = this.felhasznaloApi.profiladatok;
  private readonly destroyRef = inject(DestroyRef);

  protected readonly automatikusFrissites = (() => {
    const idozito = setInterval(() => {
      this.ertesitesek.reload();
      this.uzenetek.reload();
    }, 60_000);

    this.destroyRef.onDestroy(() => clearInterval(idozito));
  })();

  // Turista: csoportmeghívók
  protected readonly ertesitesek = this.csoportApi.BetoltMeghivok(
    () => this.auth.felhasznalo()?.szerepkor === 'turista',
  );

  // Mindenki (bejelentkezve): körlevelek, üzenetek
  protected readonly uzenetek = this.uzenetApi.beerkezett(() => this.auth.bejelentkezett());
  protected readonly olvasatlan = computed(
    () => (this.uzenetek.value() ?? []).filter((u) => !u.olvasva).length,
  );
  protected readonly osszesErtesites = computed(
    () =>
      (this.auth.szerepkor() === 'turista' ? (this.ertesitesek.value() ?? []).length : 0) +
      this.olvasatlan(),
  );
  protected readonly kinyitott = signal<number | null>(null);

  protected harangMegnyitas(): void {
    this.ertesitesek.reload();
    this.uzenetek.reload();
  }

  protected uzenetMegnyit(u: BeerkezettUzenet): void {
    this.kinyitott.set(this.kinyitott() === u.id ? null : u.id);
    if (!u.olvasva) {
      this.uzenetApi
        .olvasva(u.id)
        .subscribe({ next: () => this.uzenetek.reload(), error: () => undefined });
    }
  }

  protected kilepes(): void {
    this.auth.kilepes();
    this.router.navigateByUrl('/');
  }

  protected MeghivoVelemenyMetod(vel: MeghivoVelemeny, id: number) {
    this.csoportApi.MeghivoVelemeny(id, vel).subscribe({
      next: () => {
        this.ertesitesek.reload();
      },
      error: (err: string) => {
        console.log(err);
      },
    });
  }
}
