import { Service, Signal, inject } from '@angular/core';
import { HttpClient, httpResource } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_URL } from '../api-url';
import {
  UjDolgozoKeres,
  UjDolgozoValasz,
  OsszesDolgozo,
  UjLatvanyossagAdminKeres,
  UjLatvanyossagKeres,
  UjLatvanyossagValasz,
  LatvanyossagTorles,
  LatvanyossagModositasKeres,
  UzenetValasz,
  Dolgozo_Torles,
  MunkatarsModositasKeres,
  FelhasznaloReszletes,
  Munkatars,
  LatvanyossagKep,
  KepFeltoltesValasz,
  KepCsereValasz,
  Terulet,
  TeruletKeres,
  TeruletFelvetelValasz,
  MegjelenesKeres,
  MegjelenesValasz,
} from '../models';

@Service()
export class Dashboard {
  readonly http = inject(HttpClient);

  readonly munkatarsak = httpResource<OsszesDolgozo[]>(() => `${API_URL}/felhasznalo/dolgozok`, {
    defaultValue: [],
  });
 // Létre kell hozni egy külön komponenst mert eltérőség van  Dolgozok-kell
  readonly Latvanyossag_dolgozo = httpResource<Munkatars[]>(() => `${API_URL}/beosztas`, {
    defaultValue: [],
  });

  readonly Minden_felhasznalo = httpResource<FelhasznaloReszletes[]>(
    () => `${API_URL}/felhasznalo?szerepkor=turista`,
    { defaultValue: [] },
  );


  // GET /api/latvanyossag/:id/kepek
  Latvanyossag_kepek(latvanyossagId: Signal<number | null>) {
    return httpResource<LatvanyossagKep[]>(
      () => {
        const id = latvanyossagId();
        return id ? `${API_URL}/latvanyossag/${id}/kepek` : undefined;
      },
      { defaultValue: [] },
    );
  }

  // GET /api/latvanyossag/:id/teruletek
  Latvanyossag_teruletek(latvanyossagId: Signal<number | null>) {
    return httpResource<Terulet[]>(
      () => {
        const id = latvanyossagId();
        return id ? `${API_URL}/latvanyossag/${id}/teruletek` : undefined;
      },
      { defaultValue: [] },
    );
  }

  // ---------- Képek (multipart/form-data, a fájl a "kep" mezőben) ----------

  // POST /api/latvanyossag/:id/kepek
  Kep_feltoltes(latvanyossagId: number, fajl: File): Observable<KepFeltoltesValasz> {
    const adat = new FormData();
    adat.append('kep', fajl);
    return this.http.post<KepFeltoltesValasz>(`${API_URL}/latvanyossag/${latvanyossagId}/kepek`, adat);
  }

  // PUT /api/latvanyossag/:id/kepek/:kepId
  Kep_csere(latvanyossagId: number, kepId: number, fajl: File): Observable<KepCsereValasz> {
    const adat = new FormData();
    adat.append('kep', fajl);
    return this.http.put<KepCsereValasz>(
      `${API_URL}/latvanyossag/${latvanyossagId}/kepek/${kepId}`,
      adat,
    );
  }

  // DELETE /api/latvanyossag/:id/kepek/:kepId
  Kep_torles(latvanyossagId: number, kepId: number): Observable<UzenetValasz> {
    return this.http.delete<UzenetValasz>(`${API_URL}/latvanyossag/${latvanyossagId}/kepek/${kepId}`);
  }

  // ---------- Területek ----------

  // POST /api/latvanyossag/:id/teruletek
  Terulet_felvetel(latvanyossagId: number, adat: TeruletKeres): Observable<TeruletFelvetelValasz> {
    return this.http.post<TeruletFelvetelValasz>(
      `${API_URL}/latvanyossag/${latvanyossagId}/teruletek`,
      adat,
    );
  }

  // PUT /api/latvanyossag/:id/teruletek/:teruletId
  Terulet_modositas(latvanyossagId: number, teruletId: number, adat: TeruletKeres): Observable<UzenetValasz> {
    return this.http.put<UzenetValasz>(
      `${API_URL}/latvanyossag/${latvanyossagId}/teruletek/${teruletId}`,
      adat,
    );
  }

  // DELETE /api/latvanyossag/:id/teruletek/:teruletId
  Terulet_torles(latvanyossagId: number, teruletId: number): Observable<UzenetValasz> {
    return this.http.delete<UzenetValasz>(
      `${API_URL}/latvanyossag/${latvanyossagId}/teruletek/${teruletId}`,
    );
  }


  

  // =====================================================================
  //  Felhasználók / dolgozók
  // =====================================================================

  Turista_Torlese(id: number): Observable<UzenetValasz> {
    return this.http.delete<UzenetValasz>(`${API_URL}/felhasznalo/turista_torles/${id}`);
  }
  Turista_Torlese_visszaallitas(id: number): Observable<UzenetValasz> {
    return this.http.delete<UzenetValasz>(`${API_URL}/felhasznalo/turista_torles_viszaalitas/${id}`);
  }

  Munkatars_felvetel(adat: UjDolgozoKeres): Observable<UjDolgozoValasz> {
    return this.http.post<UjDolgozoValasz>(`${API_URL}/beosztas`, adat);
  }
  Latvanyossag_admin_felvetel(adat: UjLatvanyossagAdminKeres): Observable<UjDolgozoValasz> {
    return this.http.post<UjDolgozoValasz>(`${API_URL}/felhasznalo/felvetel/latvanyossag-admin`, adat);
  }

  Latvanyossag_felvetel(adat: UjLatvanyossagKeres): Observable<UjLatvanyossagValasz> {
    return this.http.post<UjLatvanyossagValasz>(`${API_URL}/latvanyossag`, adat);
  }

  Dolgozo_Modositasa(id: number, adat: MunkatarsModositasKeres): Observable<UzenetValasz> {
    return this.http.put<UzenetValasz>(`${API_URL}/beosztas/modositas/${id}`, adat);
  }
  Dolgozo_Torlese(id: number): Observable<Dolgozo_Torles> {
    return this.http.delete<Dolgozo_Torles>(`${API_URL}/felhasznalo/torles/${id}`);
  }

  // PUT /api/latvanyossag/:id
  latvanyossagModositas(id: number, adatok: LatvanyossagModositasKeres): Observable<UzenetValasz> {
    return this.http.put<UzenetValasz>(`${API_URL}/latvanyossag/${id}`, adatok);
  }

  // PATCH /api/latvanyossag/:id/megjelenes   (feltétel / levétel)
  Latvanyossag_megjelenes(id: number, adat: MegjelenesKeres): Observable<MegjelenesValasz> {
    return this.http.put<MegjelenesValasz>(`${API_URL}/latvanyossag/${id}/megjelenes`, adat);
  }

  Latvanyossag_Torles(id: number): Observable<LatvanyossagTorles> {
    return this.http.delete<LatvanyossagTorles>(`${API_URL}/latvanyossag/${id}`);
  }

  munkatars_Torlese(id: number): Observable<Dolgozo_Torles> {
    return this.http.delete<Dolgozo_Torles>(`${API_URL}/beosztas/${id}`);
  }

  Munkatars_reszletek(id: number): Observable<Munkatars> {
    return this.http.get<Munkatars>(`${API_URL}/beosztas/${id}`);
  }
}