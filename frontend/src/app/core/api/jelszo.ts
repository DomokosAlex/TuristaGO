import { Service, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_URL } from '../api-url';
import { JelszoLinkAllapot, UzenetValasz } from '../models';

// Elfelejtett jelszó + új munkatárs meghívója (backend: routes/jelszo.js)
@Service()
export class JelszoApi {
  private readonly http = inject(HttpClient);

  // POST /api/jelszo/elfelejtett – mindig ugyanaz a válasz (nem derül ki, létezik-e a cím)
  elfelejtett(email: string): Observable<UzenetValasz> {
    return this.http.post<UzenetValasz>(`${API_URL}/jelszo/elfelejtett`, { email });
  }

  // GET /api/jelszo/ellenorzes?token=
  ellenorzes(token: string): Observable<JelszoLinkAllapot> {
    return this.http.get<JelszoLinkAllapot>(`${API_URL}/jelszo/ellenorzes`, { params: { token } });
  }

  // POST /api/jelszo/uj
  ujJelszo(token: string, jelszo: string): Observable<UzenetValasz> {
    return this.http.post<UzenetValasz>(`${API_URL}/jelszo/uj`, { token, jelszo });
  }

  // POST /api/jelszo/meghivo/:id – uj: most vették fel (a fiók "függőben" lesz)
  meghivo(felhasznaloId: number, uj = false): Observable<UzenetValasz> {
    return this.http.post<UzenetValasz>(`${API_URL}/jelszo/meghivo/${felhasznaloId}`, { uj });
  }

  // GET /api/jelszo/fuggoben – a még jelszót nem állított munkatársak id-jai
  fuggoben(): Observable<number[]> {
    return this.http.get<number[]>(`${API_URL}/jelszo/fuggoben`);
  }
}

// A munkatárs felvételéhez véletlen jelszó: senki nem ismeri, a munkatárs a
// meghívó linken állítja be a sajátját (a felvételi végpont jelszót vár).
export function veletlenJelszo(): string {
  const tomb = new Uint8Array(24);
  crypto.getRandomValues(tomb);
  return Array.from(tomb, (b) => b.toString(16).padStart(2, '0')).join('');
}
