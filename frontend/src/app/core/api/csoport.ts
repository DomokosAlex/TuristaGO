import { Service, inject } from '@angular/core';
import { httpResource, HttpClient } from '@angular/common/http';
import { API_URL } from '../api-url';
import {
  CsoportAdatok,
  CsoportReszletek,
  CsoportLetrehozasaValasz,
  CsoportMeghivo,
  CsoportAtnevezesValasz,
  CsoportArchivalasValasz,
  CsoportTorolValasz,
  CsoportTagMeghivasValasz,
  MeghivoVelemeny,
  CsoportMeghivoVelemenyValasz,
  CsoportTagKilepValasz,
  CsoportVezetoSzerepatadValasz,
} from '../models';
import { Observable } from 'rxjs';

@Service()
export class Csoport {
  protected readonly httpClient = inject(HttpClient);

  // GET /api/csoport       saját csoportjaim (vezető vagy aktív tag)
  BetoltCsoportAdatok() {
    return httpResource<CsoportAdatok[]>(() => `${API_URL}/csoport`);
  }

  // GET /api/csoport/:id   csoport adatai + tagok
  BetoltCsoportTagok(id: () => number) {
    return httpResource<CsoportReszletek>(() => `${API_URL}/csoport/${id()}`);
  }

  //POST /api/csoport       új csoport (a létrehozó a vezető)
  UjCsoportLetrehozasa(csoport_nev: string) {
    return this.httpClient.post<CsoportLetrehozasaValasz>(`${API_URL}/csoport`, {
      csoport_nev,
      csoport_kategoria: 'csoportos',
    });
  }

  // GET /api/csoport/meghivok  függőben lévő meghívóim
  BetoltMeghivok(aktiv: () => boolean) {
    return httpResource<CsoportMeghivo[]>(
      () => (aktiv() ? `${API_URL}/csoport/meghivok` : undefined),
      { defaultValue: [] },
    );
  }

  //PUT /api/csoport/:id    átnevezés
  AtnevezCsoport(nev: string, id: () => number) {
    return this.httpClient.put<CsoportAtnevezesValasz>(`${API_URL}/csoport/${id()}`, {
      csoport_nev: nev,
    });
  }

  //PUT /api/csoport/:id/archivalas    archiválás (vezető)
  ArchivalVisszaallitCsoport(id: number) {
    return this.httpClient.put<CsoportArchivalasValasz>(
      `${API_URL}/csoport/${id}/archivalas`,
      null,
    );
  }

  //DELETE /api/csoport/:id  megszüntetés: állapot 'torolt' (vezető, fo_admin)
  CsoportTorol(id: number) {
    return this.httpClient.delete<CsoportTorolValasz>(`${API_URL}/csoport/${id}`);
  }

  //POST /api/csoport/:id/tagok tag meghívása email alapján   (vezető)
  Meghivas(id: () => number, email: string): Observable<CsoportTagMeghivasValasz> {
    return this.httpClient.post<CsoportTagMeghivasValasz>(`${API_URL}/csoport/${id()}/tagok`, {
      email: email,
    });
  }

  // DELETE api/csoport/:id/tagok/:felhasznaloId
  MeghivoVisszavonas(csoportId: () => number, felhasznaloId: number) {
    return this.httpClient.delete(`${API_URL}/csoport/${csoportId()}/tagok/${felhasznaloId}`);
  }

  //PUT /api/csoport/:id/meghivo
  //{ valasz: 'elfogad' | 'elutasit' }
  MeghivoVelemeny(id: number, Velemeny: MeghivoVelemeny): Observable<CsoportMeghivoVelemenyValasz> {
    return this.httpClient.put<CsoportMeghivoVelemenyValasz>(`${API_URL}/csoport/${id}/meghivo`, { valasz: Velemeny });
  }


  //PUT /api/csoport/:id/kilepes
  KilepCsoport(id: number): Observable<CsoportTagKilepValasz>{
    return this.httpClient.put<CsoportTagKilepValasz>(`${API_URL}/csoport/${id}/kilepes`, null)

  }

  //PUT /api/csoport/:id/vezeto   vezetői szerep átadása  (vezető)
  //Body: { uj_vezeto_id }  – csak aktív tagnak adható át.
  VezetoSzerepAtad(id: () => number, vezetoId: number): Observable<CsoportVezetoSzerepatadValasz>{
    return this.httpClient.put<CsoportVezetoSzerepatadValasz>(`${API_URL}/csoport/${id()}/vezeto`, {uj_vezeto_id: vezetoId});
  }

}
