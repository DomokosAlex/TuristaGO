import {
  Component,
  inject,
  numberAttribute,
  signal,
  input,
  computed,
  effect,
} from "@angular/core";
import { Fizetesbarion } from "../../core/api/fizetesbarion";
import { FizetesStatuszok } from "../../core/models";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { hibaSzoveg } from "../../core/hiba";
import { DestroyRef } from "@angular/core";
import { DecimalPipe, DatePipe } from "@angular/common";

import { ActivatedRoute } from "@angular/router";

const NYITOTT_STATUSZOK: FizetesStatuszok[] = [
  "Prepared",
  "Started",
  "InProgress",
  "Waiting",
  "Reserved",
  "Authorized",
];

const STATUSZ_FELIRAT: Record<
  FizetesStatuszok,
  { szoveg: string; szin: string }
> = {
  Prepared: { szoveg: "Előkészítve", szin: "secondary" },
  Started: { szoveg: "Elindítva", szin: "info" },
  InProgress: { szoveg: "Folyamatban", szin: "info" },
  Waiting: { szoveg: "Várakozik", szin: "warning" },
  Reserved: { szoveg: "Foglalva", szin: "warning" },
  Authorized: { szoveg: "Engedélyezve", szin: "warning" },
  Succeeded: { szoveg: "Sikeres", szin: "success" },
  PartiallySucceeded: { szoveg: "Részben sikeres", szin: "warning" },
  Canceled: { szoveg: "Megszakítva", szin: "danger" },
  Expired: { szoveg: "Lejárt", szin: "danger" },
  Failed: { szoveg: "Sikertelen", szin: "danger" },
};

const FRISSITES_MS = 3000; // mig fizetesikiserlet nyitva van, 3 mp-kent ujraprobalkozik
const MAX_FRISSITES = 10; // kb 30 masodperc, utanna a felhasznalo megnyomja, hogy frissites

@Component({
  imports: [
    DecimalPipe,
    DatePipe,
  ],
  selector: "app-fizetes",
  styleUrl: "./fizetes.css",
  templateUrl: "./fizetes.html",
})
export class Fizetes {
  private readonly fizetesApi = inject(Fizetesbarion);
  private readonly route = inject(ActivatedRoute);
  protected readonly hiba = signal<string | null>(null);
  protected readonly inditasFolyamatban = signal(false);

  protected readonly destroyRef = inject(DestroyRef);
  readonly rendeles_id = input.required<number, string>({
    transform: numberAttribute,
  });

  protected readonly kiserletek = this.fizetesApi.FizetesKiserlet(() =>
    this.rendeles_id(),
  );
  protected readonly kiserletekHiba = computed(() =>
    hibaSzoveg(this.kiserletek.error()),
  );

  protected readonly fizetesek = computed(
    () => this.kiserletek.value()?.fizetesek ?? [],
  );
  protected readonly rendelesAllapot = computed(
    () => this.kiserletek.value()?.rendeles_allapot,
  );
  protected readonly kifizetve = computed(
    () => this.rendelesAllapot() === "kifizetve",
  );
  protected readonly torolt = computed(
    () => this.rendelesAllapot() === "torolt",
  );
  protected readonly nyitottKiserlet = computed(() =>
    this.fizetesek().find((f) => NYITOTT_STATUSZOK.includes(f.statusz)),
  );

  protected readonly felirat = (s: FizetesStatuszok) =>
    STATUSZ_FELIRAT[s] ?? { szoveg: s, szin: "secondary" };
  protected readonly nyitott = (s: FizetesStatuszok) =>
    NYITOTT_STATUSZOK.includes(s);

  private frissitesekSzama = 0;

  // Amíg van folyamatban lévő fizetési kísérlet, néhány másodpercenként újratölti a listát
  // (legfeljebb MAX_FRISSITES alkalommal).
  protected readonly automatikusFrissites = effect((onCleanup) => {
    if (
      !this.nyitottKiserlet() ||
      this.kiserletek.isLoading() ||
      this.kifizetve() ||
      this.torolt()
    )
      return;
    if (this.frissitesekSzama >= MAX_FRISSITES) return;

    const idozito = setTimeout(() => {
      this.frissitesekSzama++;
      this.kiserletek.reload();
    }, FRISSITES_MS);
    onCleanup(() => clearTimeout(idozito));
  });

  // Manualis frissitesi gomb: frissits es kezd ujra az auto ellenorzest
  protected frissites(): void {
    this.frissitesekSzama = 0;
    this.kiserletek.reload();
  }

  protected fizetesInditasa(): void {
    this.hiba.set(null);

    // Read the dates passed from Csoportadatok through query parameters
    const ervenyes_kezdet =
      this.route.snapshot.queryParamMap.get("ervenyes_kezdet");

    const ervenyes_vege =
      this.route.snapshot.queryParamMap.get("ervenyes_vege");

    if (!ervenyes_kezdet || !ervenyes_vege) {
      this.hiba.set(
        "Hiányzó érvényességi dátumok. Lépj vissza, és válassz időszakot!",
      );
      return;
    }

    const body = {
      ervenyes_kezdet,
      ervenyes_vege,
    };

    this.inditasFolyamatban.set(true);

    this.fizetesApi
      .FizetesInditas(this.rendeles_id(), body)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (v) => (window.location.href = v.gateway_url),
        error: (err) => {
          this.hiba.set(hibaSzoveg(err));
          this.inditasFolyamatban.set(false);
          this.kiserletek.reload();
        },
      });
  }
}
