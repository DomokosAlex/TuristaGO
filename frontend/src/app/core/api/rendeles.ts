import { Service, inject } from "@angular/core";
import { HttpClient, httpResource } from "@angular/common/http";
import { API_URL } from "../api-url";
import {
  RendelesInditasValasz,
  RendelesekLeker,
  RendelesTetel,
  TeruletHozzaadasValasz,
  BovithetoRendeles,
  RendelesTorol,
  TeruletTorol,
} from "../models";
import { Observable } from "rxjs";
@Service()
export class Rendeles {
  private readonly http = inject(HttpClient);

  //POST   /api/rendeles új rendelés a csoporthoz        (vezető)
  //Body: { csoport_id }
  RendelesInditas(id: number): Observable<RendelesInditasValasz> {
    return this.http.post<RendelesInditasValasz>(`${API_URL}/rendeles`, {
      csoport_id: id,
    });
  }

  //GET /api/rendeles?csoport_id=5   (?mind=1 → torolt rendelesek is)
  RendelesekLeker(id: () => number, torolt: () => boolean = () => false) {
    return httpResource<RendelesekLeker[]>(
      () =>
        `${API_URL}/rendeles?csoport_id=${id()}${torolt() ? "&mind=1" : ""}`,
    );
  }

  // GET /api/rendeles/:id – rendelés + területek + időszakos ár (vezető, aktív tag)
  EgyRendelesLeker(
    id: () => number | null,
    datumok?: () => {
      ervenyes_kezdet: string | null;
      ervenyes_vege: string | null;
    },
  ) {
    return httpResource<RendelesTetel>(() => {
      const rid = id();

      if (!rid) return undefined;

      const { ervenyes_kezdet, ervenyes_vege } = datumok?.() ?? {
        ervenyes_kezdet: null,
        ervenyes_vege: null,
      };

      const params = new URLSearchParams();

      if (ervenyes_kezdet && ervenyes_vege) {
        params.set("ervenyes_kezdet", ervenyes_kezdet);
        params.set("ervenyes_vege", ervenyes_vege);
      }

      const query = params.toString();

      return `${API_URL}/rendeles/${rid}${query ? `?${query}` : ""}`;
    });
  }

  //POST /api/rendeles/:id/teruletek  terület hozzáadása (vezető)
  //Body: { terulet_id }
  TeruletHozzaad(rendelesId: number, teruletId: number) {
    return this.http.post<TeruletHozzaadasValasz>(
      `${API_URL}/rendeles/${rendelesId}/teruletek`,
      {
        terulet_id: teruletId,
      },
    );
  }

  //GET /api/rendeles/sajat-folyamatban
  SajatFolyamatban() {
    return httpResource<BovithetoRendeles[]>(
      () => `${API_URL}/rendeles/sajat-folyamatban`,
      {
        defaultValue: [],
      },
    );
  }

  //DELETE /api/rendeles/:id/teruletek/:teruletId     terület eltávolítása (vezető)
  TeruletTorol(
    rendeles_id: number,
    terulet_id: number,
  ): Observable<TeruletTorol> {
    return this.http.delete<TeruletTorol>(
      `${API_URL}/rendeles/${rendeles_id}/teruletek/${terulet_id}`,
    );
  }

  //DELETE /api/rendeles/:id   rendelés törlése: 'torolt' (vezető)
  RendelesTorol(rendeles_id: number): Observable<RendelesTorol> {
    return this.http.delete<RendelesTorol>(
      `${API_URL}/rendeles/${rendeles_id}`,
    );
  }
}
