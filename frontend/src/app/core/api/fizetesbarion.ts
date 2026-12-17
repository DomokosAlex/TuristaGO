import { Service, inject } from "@angular/core";
import {
  FizetesValasz,
  FizetesKiserletek,
  FizetesAllapotFrissites,
} from "../models";
import { HttpClient, httpResource } from "@angular/common/http";
import { API_URL } from "../api-url";
import { Observable } from "rxjs";
@Service()
export class Fizetesbarion {
  //{ fizetes_id, payment_request_id, payment_id, gateway_url }
  private readonly http = inject(HttpClient);

  //POST /api/fizetes/rendeles/:rendelesId   fizetés indítása → Barion fizetőoldal címe (vezető)
  FizetesInditas(rendelesid: number,
    body: {
      ervenyes_kezdet: string;
      ervenyes_vege: string;
    },): Observable<FizetesValasz> {
    return this.http.post<FizetesValasz>(
      `${API_URL}/fizetes/rendeles/${rendelesid}`,
      body,
    );
  }

  //GET  /api/fizetes/rendeles/:rendelesId   a rendelés fizetési kísérletei (vezető, aktív tag)
  FizetesKiserlet(rendelesid: () => number) {
    return httpResource<FizetesKiserletek>(
      () => `${API_URL}/fizetes/rendeles/${rendelesid()}`,
    );
  }

  //GET  /api/fizetes/:id/allapot  állapot frissítése a Barionból (vezető)
  FizetesAllapotFrissites(id: number) {
    return httpResource<FizetesAllapotFrissites>(
      () => `${API_URL}/fizetes/${id}/allapot`,
    );
  }
}
