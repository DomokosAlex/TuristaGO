import { inject, Service } from '@angular/core';
import { HttpClient, httpResource } from '@angular/common/http';
import { API_URL } from '../api-url';
import { Berletek, felhasznalo_berlet, BerletReszletek,ProfilValasz } from '../models';

@Service()
export class Berlet {
  private readonly http = inject(HttpClient);

  readonly berletek = httpResource<Berletek[]>(() => `${API_URL}/berlet`, { defaultValue: [] });

profil = httpResource<ProfilValasz>(() => `${API_URL}/felhasznalo/profil`);

  berlet_adatok(id: () => string) {
    return httpResource<felhasznalo_berlet>(() => `${API_URL}/berlet/${id()}/qr`);
  }

  sajat(id: () => string) {
  return httpResource<BerletReszletek>(() => `${API_URL}/berlet/${id()}`);
}

 
}
