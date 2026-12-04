import { Service, inject } from '@angular/core';
import { FizetesValasz, FizetesKiserletek, FizetesAllapotFrissites } from '../models';
import { HttpClient, httpResource } from '@angular/common/http';
import { API_URL } from '../api-url';
import { Observable } from 'rxjs';
@Service()
export class Fizetesbarion {

  //POST /api/fizetes/rendeles/:rendelesId   fizetés indítása → Barion fizetőoldal címe (vezető)
  //{ fizetes_id, payment_request_id, payment_id, gateway_url }
  private readonly http = inject(HttpClient);
  FizetesInditas(rendelesid: number): Observable<FizetesValasz> {
    return this.http.post<FizetesValasz>(`${API_URL}/fizetes/rendeles/${rendelesid}`, null);
  }

  //GET  /api/fizetes/rendeles/:rendelesId   a rendelés fizetési kísérletei (vezető, aktív tag)
  FizetesKiserlet(rendelesid: () => number){
    return httpResource<FizetesKiserletek>(() => `${API_URL}/fizetes/rendeles/${rendelesid()}`);
  }
  
  
  //GET  /api/fizetes/:id/allapot  állapot frissítése a Barionból (vezető)
  FizetesAllapotFrissites(id: number){
    return httpResource<FizetesAllapotFrissites>(()=> `${API_URL}/fizetes/${id}/allapot`)
  }

}
