import { Latvanyossag } from "../../core/api/latvanyossag";

import { RouterLink } from "@angular/router";
import { Component, computed, inject, signal } from "@angular/core";
import { hibaSzoveg } from "../../core/hiba";
@Component({
  imports: [RouterLink],
  selector: "app-latvanyossagok",
  styleUrl: "./latvanyossagok.css",
  templateUrl: "./latvanyossagok.html",
})
export class Latvanyossagok {
  protected readonly latvanyossagapi = inject(Latvanyossag);
  protected readonly boritok_kep= this.latvanyossagapi.Latvanyossag_boritok;

  protected readonly latvanyossagokAdat = this.latvanyossagapi.latvanyossagadatok;

  // ---------- Keresés név alapján (kis-/nagybetű és ékezet nem számít) ----------
  protected readonly kereses = signal("");

  protected readonly talalatok = computed(() => {
    const q = normalizal(this.kereses().trim());
    return (this.latvanyossagokAdat.value() ?? []).filter(
      (l) => l.megjelenhet && (!q || normalizal(l.megnevezes).includes(q)),
    );
  });

  protected readonly hiba = computed(() =>
    hibaSzoveg(this.latvanyossagokAdat.error()),
  );


  Szoveg_megjelenes(megjelenesKezdete: string | null): boolean {
  if (!megjelenesKezdete) return false;

  const kezdet = new Date(megjelenesKezdete).getTime();
  const most = Date.now();
  const hetNap = 7 * 24 * 60 * 60 * 1000;   // 7 nap milliszekundumban

  return kezdet <= most && most - kezdet <= hetNap;
}
}

function normalizal(szoveg: string): string {
  return (szoveg ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}
