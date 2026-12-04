import { Service, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_URL } from '../api-url';
import { BelepesValasz, RegisztracioAdat, RegisztracioValasz } from '../models';

@Service()
export class AuthApi {
  private readonly http = inject(HttpClient);

  regisztracio(adat: RegisztracioAdat): Observable<RegisztracioValasz> {
    return this.http.post<RegisztracioValasz>(`${API_URL}/auth/register`, adat);
  }

  belepes(email: string, jelszo: string): Observable<BelepesValasz> {
    return this.http.post<BelepesValasz>(`${API_URL}/auth/login`, { email, jelszo });
  }

  // POST /api/auth/refresh – lejárt access token helyett újat kér
  frissites(refreshToken: string): Observable<{ accessToken: string }> {
    return this.http.post<{ accessToken: string }>(`${API_URL}/auth/refresh`, { refreshToken });
  }

  kilepes(refreshToken: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${API_URL}/auth/logout`, { refreshToken });
  }
}
