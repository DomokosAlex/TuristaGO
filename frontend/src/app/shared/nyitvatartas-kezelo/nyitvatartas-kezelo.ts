import { Component, inject, input, linkedSignal, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpClient, httpResource } from '@angular/common/http';
import { Observable, forkJoin, of } from 'rxjs';
import { API_URL } from '../../core/api-url';
import { hibaSzoveg } from '../../core/hiba';
import { NAPOK, Nap, Nyitvatartas, ZarvaTartas } from '../../core/models';

type NapAllapot = 'nincs' | 'nyitva' | 'zárva';

interface NapSor {
  nap: Nap;
  id: number | null; // a meglévő sor azonosítója (null = még nincs megadva)
  allapot: NapAllapot;
  kezdet: string; // "09:00"
  vege: string; // "17:00"
}

// A "határozatlan ideig" zárás vége (az adatbázisban a vége kötelező, ezért egy távoli dátum jelzi)
export const HATAROZATLAN = '9999-12-31 23:59';
export const hatarozatlan = (vege: string) => new Date(vege).getFullYear() >= 9999;

const kettos = (n: number) => String(n).padStart(2, '0');
const datumIdo = (d: Date) =>
  `${d.getFullYear()}-${kettos(d.getMonth() + 1)}-${kettos(d.getDate())} ${kettos(d.getHours())}:${kettos(d.getMinutes())}`;

@Component({
  imports: [DatePipe],
  selector: 'app-nyitvatartas-kezelo',
  styleUrl: './nyitvatartas-kezelo.css',
  templateUrl: './nyitvatartas-kezelo.html',
})
export class NyitvatartasKezelo {
  private readonly http = inject(HttpClient);
  readonly latvanyossagId = input<number | null>(null);

  protected readonly nyitvatartas = httpResource<Nyitvatartas[]>(
    () => (this.latvanyossagId() ? `${API_URL}/latvanyossag/${this.latvanyossagId()}/nyitvatartas` : undefined),
    { defaultValue: [] },
  );
  protected readonly zarvaTartas = httpResource<ZarvaTartas[]>(
    () => (this.latvanyossagId() ? `${API_URL}/latvanyossag/${this.latvanyossagId()}/zarva-tartas` : undefined),
    { defaultValue: [] },
  );

  // ---------- Heti nyitvatartás ----------
  // A betöltött adatból áll elő a 7 nap; a szerkesztés ezt írja felül (nem kell effect)
  protected readonly sorok = linkedSignal<NapSor[]>(() => {
    const adat = this.nyitvatartas.value() ?? [];
    return NAPOK.map((nap) => {
      const s = adat.find((x) => x.nap_neve === nap);
      return {
        nap,
        id: s?.nyitvatartas_id ?? null,
        allapot: s ? s.allapot : 'nincs',
        kezdet: s?.kezdet_ora?.slice(0, 5) ?? '09:00',
        vege: s?.vege_ora?.slice(0, 5) ?? '17:00',
      };
    });
  });
  protected readonly hetiKuldes = signal(false);
  protected readonly hetiHiba = signal<string | null>(null);
  protected readonly hetiSiker = signal<string | null>(null);

  protected modosit(i: number, mezo: 'allapot' | 'kezdet' | 'vege', ertek: string): void {
    this.sorok.update((lista) => lista.map((s, j) => (j === i ? { ...s, [mezo]: ertek } : s)));
    this.hetiSiker.set(null);
  }

  protected hetiMentes(): void {
    const id = this.latvanyossagId();
    if (!id) return;
    const hibas = this.sorok().find((s) => s.allapot === 'nyitva' && (!s.kezdet || !s.vege || s.kezdet >= s.vege));
    if (hibas) {
      this.hetiHiba.set(`${hibas.nap}: a nyitásnak a zárás előtt kell lennie.`);
      return;
    }
    const alap = `${API_URL}/latvanyossag/${id}/nyitvatartas`;
    const keresek: Observable<unknown>[] = this.sorok().map((s) => {
      const body = { nap_neve: s.nap, allapot: s.allapot, kezdet_ora: s.kezdet, vege_ora: s.vege };
      if (s.allapot === 'nincs') return s.id ? this.http.delete(`${alap}/${s.id}`) : of(null);
      return s.id ? this.http.put(`${alap}/${s.id}`, body) : this.http.post(alap, body);
    });
    this.hetiKuldes.set(true);
    this.hetiHiba.set(null);
    forkJoin(keresek).subscribe({
      next: () => {
        this.hetiKuldes.set(false);
        this.hetiSiker.set('A heti nyitvatartás elmentve.');
        this.nyitvatartas.reload();
      },
      error: (err) => {
        this.hetiKuldes.set(false);
        this.hetiHiba.set(hibaSzoveg(err));
        this.nyitvatartas.reload();
      },
    });
  }

  // ---------- Rendkívüli zárva tartás ----------
  protected readonly zKezdoNap = signal('');
  protected readonly zKezdoIdo = signal('00:00');
  protected readonly zVegeNap = signal('');
  protected readonly zVegeIdo = signal('23:59');
  protected readonly zHatarozatlan = signal(false);
  protected readonly zIndok = signal('');
  protected readonly zKuldes = signal(false);
  protected readonly zHiba = signal<string | null>(null);
  protected readonly zSiker = signal<string | null>(null);
  protected readonly hatarozatlan = hatarozatlan;

  protected zarvaFelvetel(): void {
    const id = this.latvanyossagId();
    if (!id) return;
    if (!this.zKezdoNap()) {
      this.zHiba.set('Add meg a zárás kezdetét.');
      return;
    }
    const kezdo = `${this.zKezdoNap()} ${this.zKezdoIdo() || '00:00'}`;
    let vege = HATAROZATLAN;
    if (!this.zHatarozatlan()) {
      if (!this.zVegeNap()) {
        this.zHiba.set('Add meg a zárás végét, vagy jelöld be: határozatlan ideig.');
        return;
      }
      vege = `${this.zVegeNap()} ${this.zVegeIdo() || '23:59'}`;
      if (vege < kezdo) {
        this.zHiba.set('A vége nem lehet a kezdet előtt.');
        return;
      }
    }
    this.zKuldes.set(true);
    this.zHiba.set(null);
    this.zSiker.set(null);
    this.http
      .post(`${API_URL}/latvanyossag/${id}/zarva-tartas`, { kezdo_datum: kezdo, vege_datum: vege, indok: this.zIndok().trim() || null })
      .subscribe({
        next: () => {
          this.zKuldes.set(false);
          this.zSiker.set('A zárva tartás felvéve. Ez idő alatt nem lehet jegyet venni és belépni.');
          this.zKezdoNap.set('');
          this.zVegeNap.set('');
          this.zIndok.set('');
          this.zHatarozatlan.set(false);
          this.zarvaTartas.reload();
        },
        error: (err) => {
          this.zKuldes.set(false);
          this.zHiba.set(hibaSzoveg(err));
        },
      });
  }

  // Határozatlan zárás lezárása: a vége mostantól (újranyitás)
  protected ujranyitas(z: ZarvaTartas): void {
    const id = this.latvanyossagId();
    if (!id || !confirm('Most újranyitod a látványosságot (a zárás vége: most)?')) return;
    const vege = datumIdo(new Date());
    const kezdo = datumIdo(new Date(z.kezdo_datum));
    this.http
      .put(`${API_URL}/latvanyossag/${id}/zarva-tartas/${z.zarvatartas_id}`, {
        kezdo_datum: kezdo,
        vege_datum: vege < kezdo ? kezdo : vege,
        indok: z.indok,
      })
      .subscribe({ next: () => this.zarvaTartas.reload(), error: (err) => this.zHiba.set(hibaSzoveg(err)) });
  }

  protected zarvaTorles(z: ZarvaTartas): void {
    const id = this.latvanyossagId();
    if (!id || !confirm('Biztosan törlöd ezt a zárva tartást?')) return;
    this.http.delete(`${API_URL}/latvanyossag/${id}/zarva-tartas/${z.zarvatartas_id}`).subscribe({
      next: () => this.zarvaTartas.reload(),
      error: (err) => this.zHiba.set(hibaSzoveg(err)),
    });
  }

  protected aktualis(z: ZarvaTartas): boolean {
    const most = Date.now();
    return new Date(z.kezdo_datum).getTime() <= most && new Date(z.vege_datum).getTime() >= most;
  }
}
