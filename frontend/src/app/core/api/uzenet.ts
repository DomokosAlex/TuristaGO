
import { Service, inject } from '@angular/core';
import { HttpClient, httpResource } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_URL } from '../api-url';
import { BeerkezettUzenet, ElkuldottUzenet, UzenetKuldes, UzenetValasz, UzenetKuldes_adminnak } from '../models';

// Körlevél, üzenet a Fő adminnak, harang (backend: routes/uzenet.js)
@Service()
export class UzenetApi {
  private readonly http = inject(HttpClient);

  // GET /api/uzenet/beerkezett – a harang ikon alatti üzenetek
  beerkezett(engedelyezett: () => boolean) {
    return httpResource<BeerkezettUzenet[]>(
      () => (engedelyezett() ? `${API_URL}/uzenet/beerkezett` : undefined),
      { defaultValue: [] },
    );
  }

  // GET /api/uzenet/elkuldott
  elkuldott(engedelyezett: () => boolean = () => true) {
    return httpResource<ElkuldottUzenet[]>(
      () => (engedelyezett() ? `${API_URL}/uzenet/elkuldott` : undefined),
      { defaultValue: [] },
    );
  }

  // POST /api/uzenet/korlevel
  korlevel(adat: UzenetKuldes): Observable<UzenetValasz> {
    return this.http.post<UzenetValasz>(`${API_URL}/uzenet/korlevel`, adat);
  }

  // POST /api/uzenet/fo-adminnak
  foAdminnak(adat: UzenetKuldes): Observable<UzenetValasz> {
    return this.http.post<UzenetValasz>(`${API_URL}/uzenet/fo-adminnak`, adat);
  }

  // PUT /api/uzenet/:id/olvasva
  olvasva(id: number): Observable<UzenetValasz> {
    return this.http.put<UzenetValasz>(`${API_URL}/uzenet/${id}/olvasva`, {});
  }
  latvanyossagAdminnak(adat:UzenetKuldes_adminnak): Observable<UzenetValasz> {
  return this.http.post<UzenetValasz>(`${API_URL}/uzenet/latvanyossag-adminnak`, adat);
}
}