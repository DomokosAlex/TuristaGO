import {
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
  effect
} from "@angular/core";
import { DatePipe, DecimalPipe } from "@angular/common";
import { RouterLink } from "@angular/router";
import { Latvanyossag } from "../../../core/api/latvanyossag";
import { KEDVEZMENYEK, NAPOK ,LatvanyossagKep } from "../../../core/models";
import { hibaSzoveg } from "../../../core/hiba";
import { Rendeles } from "../../../core/api/rendeles";
import { AuthStore } from "../../../core/auth/auth-store";

@Component({
  imports: [RouterLink, DatePipe, DecimalPipe],
  selector: 'app-latvanyossagreszletek',
  styleUrl: './latvanyossagreszletek.css',
  templateUrl: './latvanyossagreszletek.html',
})
export class Latvanyossagreszletek {
  private readonly latvanyossagApi = inject(Latvanyossag);
  private readonly rendelesApi = inject(Rendeles);
  protected readonly auth = inject(AuthStore);

  // Az URL-ből jön (latvanyossag/:id) – a withComponentInputBinding miatt
  readonly id = input.required<string>();

  protected readonly adat = this.latvanyossagApi.egy(this.id);
  protected readonly kepek = this.latvanyossagApi.kepek(this.id);
  protected readonly teruletek = this.latvanyossagApi.teruletek(this.id);
  protected readonly kedvezmenyek = this.latvanyossagApi.kedvezmenyek(this.id);
  protected readonly nyitvatartas = this.latvanyossagApi.nyitvatartas(this.id);
  protected readonly zarvaTartas = this.latvanyossagApi.zarvaTartas(this.id);

  protected readonly hiba = computed(() => hibaSzoveg(this.adat.error()));
  // A nagy kép: alapból az első, kattintásra a kiválasztott
  protected readonly nagyKep = linkedSignal(() => this.kepek.value()[0]?.kep_url ?? null);

  // Hétfőtől vasárnapig, nem ábécérendben
  protected readonly nyitvatartasRendezve = computed(() =>
    [...this.nyitvatartas.value()].sort(
      (a, b) => NAPOK.indexOf(a.nap_neve) - NAPOK.indexOf(b.nap_neve),
    ),
  );

  // Felnőtt, Diák, Szociális sorrendben
  protected readonly kedvezmenyekRendezve = computed(() =>
    [...this.kedvezmenyek.value()].sort(
      (a, b) => KEDVEZMENYEK.indexOf(a.kedvezmeny_nev) - KEDVEZMENYEK.indexOf(b.kedvezmeny_nev),
    ),
  );

  // Csak a még le nem járt zárva tartások
  protected readonly kozelgoZarvak = computed(() => {
    const most = Date.now();
    return this.zarvaTartas.value().filter((z) => new Date(z.vege_datum).getTime() >= most);
  });

  protected kedvezmenyesAr(ar: number | string, mertek: number | string): number {
    return Math.round(Number(ar) * (1 - Number(mertek) / 100));
  }

  // "09:00:00" → "09:00"
  protected ora(ido: string | null): string {
    return ido ? ido.slice(0, 5) : "";
  }

  // ---------- Terület hozzáadása egy folyamatban lévő rendeléshez ----------
  // Csak turistának (a csoport vezetője rendel; a backend ezt is ellenőrzi)
  protected readonly turista = computed(() => this.auth.szerepkor() === "turista");

  protected readonly kivalasztottTerulet = signal<number | null>(null);
  protected readonly hozzaadasUzenet = signal<string | null>(null);
  protected readonly bovithetoRendelesek = this.turista()
    ? this.rendelesApi.SajatFolyamatban()
    : undefined;

  protected teruletKivalaszt(teruletId: number): void {
    this.kivalasztottTerulet.set(teruletId);
    this.hozzaadasUzenet.set(null);
  }

  protected teruletHozzaad(rendelesId: number): void {
    const teruletId = this.kivalasztottTerulet();
    if (!teruletId) return;
    this.rendelesApi.TeruletHozzaad(rendelesId, teruletId).subscribe({
      next: () => {
        this.hozzaadasUzenet.set("Hozzáadva a rendeléshez!");
        this.bovithetoRendelesek?.reload(); // frissül a terület-darabszám és az összeg
      },
      error: (err) => this.hozzaadasUzenet.set(hibaSzoveg(err)),
    });
  }



   // ===================================================================
  //  2/b. KÉP CAROUSEL 
  // ===================================================================

  protected readonly carouselKepek = computed<LatvanyossagKep[]>(() =>
    this.kepek.error() ? [] : (this.kepek.value() ?? []),
  );

  private readonly carouselIndex = signal(0);
  protected readonly carouselSzunet = signal(false); // egér fölötte → megáll

  // A középső kép indexe (ha törlés után kevesebb kép maradt, nem lóg ki)
  protected readonly carouselKozep = computed(() => {
    const n = this.carouselKepek().length;
    return n ? Math.min(this.carouselIndex(), n - 1) : 0;
  });

  // Automatikus léptetés 5 mp-ként. Kézi lépésnél az időzítő újraindul.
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

  carouselKovetkezo() {
    const n = this.carouselKepek().length;
    if (n) this.carouselIndex.set((this.carouselKozep() + 1) % n);
  }

  carouselElozo() {
    const n = this.carouselKepek().length;
    if (n) this.carouselIndex.set((this.carouselKozep() - 1 + n) % n);
  }

  carouselUgras(i: number) {
    this.carouselIndex.set(i);
  }

  carouselSzelsoKattintas(i: number) {
    const p = this.carouselPoz(i);
    if (p === 1) this.carouselKovetkezo();
    else if (p === -1) this.carouselElozo();
  }

  carouselSzunetel(allj: boolean) {
    this.carouselSzunet.set(allj);
  }
}
