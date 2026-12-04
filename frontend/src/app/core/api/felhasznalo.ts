import { Service, inject } from '@angular/core';
import { HttpClient, httpResource } from '@angular/common/http';
import { ProfilValasz } from '../models';
import { API_URL } from '../api-url';

@Service()
export class Felhasznalo {
  private readonly http = inject(HttpClient);

  // GET /api/felhasznalo/profil – saját adatok (bejelentkezett)
  readonly profiladatok = httpResource<ProfilValasz>(() => `${API_URL}/felhasznalo/profil`);

  // PUT /api/felhasznalo/profil – multipart: adatok + regi_jelszo (+ opcionális "kep" fájl)
  profilModositas(adatok: FormData) {
    return this.http.put<{ message: string; foto_url: string }>(
      `${API_URL}/felhasznalo/profil`,
      adatok
    );
  }
 
  // DELETE /api/felhasznalo/profil/kep – profilkép visszaállítása (jelszóval)
  profilkepVisszaallitas(regiJelszo: string) {
    return this.http.delete<{ message: string; foto_url: string }>(
      `${API_URL}/felhasznalo/profil/kep`,
      { body: { regi_jelszo: regiJelszo } }
    );
  }
}