import { Component, computed, inject, input, resource } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { forkJoin, of } from 'rxjs';
import { rxResource } from '@angular/core/rxjs-interop';
import { API_URL } from '../../../core/api-url';
import QRCode from 'qrcode';
import { DatePipe } from '@angular/common';
import { KedvezmenyTipus } from '../../../core/models';
import { Berlet } from '../../../core/api/berlet';

@Component({
  imports: [DatePipe],
  selector: 'app-berletadatok',
  styleUrl: './berletadatok.css',
  templateUrl: './berletadatok.html',
})
export class Berletadatok {
  protected readonly berlet = inject(Berlet);
  private readonly http = inject(HttpClient);
  readonly id = input.required<string>();

  protected readonly adat = this.berlet.sajat(this.id);
  protected readonly qr = this.berlet.berlet_adatok(this.id);

  //protected readonly lehetosegek =signal<Kedvezmeny[]>(['Felnőtt', 'Diák', 'Szociális']);

  protected readonly jegykedvezmeny = computed(
    () => this.berlet.profil.value()?.preferalt_kedvezmeny,
  );

  // A bérlet látványosságai (egyszer mindegyik)
  private readonly latvanyossagIdk = computed(() => [...new Set((this.adat.value()?.teruletek ?? []).map((t) => t.latvanyossag_id))]);

  // Minden látványosság kedvezménytáblája (nyilvános végpont)
  private readonly kedvezmenyTablak = rxResource({
    params: () => this.latvanyossagIdk(),
    stream: ({ params }) =>
      params.length
        ? forkJoin(params.map((id) => this.http.get<KedvezmenyTipus[]>(`${API_URL}/latvanyossag/${id}/kedvezmenyek`)))
        : of([] as KedvezmenyTipus[][]),
  });

  // Látványosságonként: kedvezményes (narancs) vagy teljes árú (kék)?
  // Kedvezményes, ha a tulajdonos kedvezménye (Diák / Szociális) ennél a látványosságnál 0%-nál nagyobb.
  protected readonly jegytipusok = computed(() => {
    const sajat = this.jegykedvezmeny() || 'Felnőtt';
    const tablak = this.kedvezmenyTablak.value() ?? [];
    const eredmeny = new Map<number, { kedvezmenyes: boolean; mertek: number }>();
    this.latvanyossagIdk().forEach((id, i) => {
      const sor = (tablak[i] ?? []).find((k) => k.kedvezmeny_nev === sajat && Number(k.kedvezmeny_merteke) > 0);
      eredmeny.set(id, { kedvezmenyes: sajat !== 'Felnőtt' && !!sor, mertek: sor ? Number(sor.kedvezmeny_merteke) : 0 });
    });
    return eredmeny;
  });

  protected readonly qrKep = resource({
    params: () => this.qr.value()?.qr_token,
    loader: ({ params }) => QRCode.toDataURL(params, { width: 256, margin: 1 }),
  });
}
