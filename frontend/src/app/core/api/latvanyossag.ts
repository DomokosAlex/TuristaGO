import { Service, Signal } from '@angular/core';
import { httpResource } from '@angular/common/http';
import { API_URL } from '../api-url';
import {
  LatvanyossagAlapAdatok,
  LatvanyossagKep,
  Terulet,
  KedvezmenyTipus,
  Nyitvatartas,
  ZarvaTartas,
  Latvanyosag_keppel,
} from '../models';
@Service()
export class Latvanyossag {
  //GET ALAPADATOK, PUBLIKUS
  readonly latvanyossagadatok = httpResource<Latvanyosag_keppel[]>(
    () => `${API_URL}/latvanyossag/latvany_adatok`,
    { defaultValue: [] },
  );

  //EGY LÁTVÁNYOSSÁG (nyilvános)

  // Egy látványosság adatai – az id egy függvény, így ha változik, újratölt
  egy(id: () => string) {
    return httpResource<LatvanyossagAlapAdatok>(() => `${API_URL}/latvanyossag/${id()}`);
  } 
  // api/latvanyossag/boritok

  readonly Latvanyossag_boritok = httpResource<LatvanyossagKep[]>(
    () => `${API_URL}/latvanyossag/boritok`,
    {
      defaultValue: [],
    },
  );
    readonly sajat_latvanyossag = httpResource<Latvanyosag_keppel>(
    () => `${API_URL}/latvanyossag/sajat`,
    
  );

  kepek(id: () => string) {
    return httpResource<LatvanyossagKep[]>(() => `${API_URL}/latvanyossag/${id()}/kepek`, {
      defaultValue: [],
    });
  }
  teruletek(id: () => string|number) {
    return httpResource<Terulet[]>(() => `${API_URL}/latvanyossag/${id()}/teruletek`, {
      defaultValue: [],
    });
  }
  kedvezmenyek(id: () => string) {
    return httpResource<KedvezmenyTipus[]>(() => `${API_URL}/latvanyossag/${id()}/kedvezmenyek`, {
      defaultValue: [],
    });
  }

    sajat_kedvezmenyek(latvanyossagId: Signal<number | null>) {
    return httpResource<KedvezmenyTipus[]>(
      () =>{
        const id = latvanyossagId();
         return  `${API_URL}/latvanyossag/${id}/kedvezmenyek`}, {
      defaultValue: [],
    });
  }

  
  nyitvatartas(id: () => string) {
    return httpResource<Nyitvatartas[]>(() => `${API_URL}/latvanyossag/${id()}/nyitvatartas`, {
      defaultValue: [],
    });
  }
  zarvaTartas(id: () => string) {
    return httpResource<ZarvaTartas[]>(() => `${API_URL}/latvanyossag/${id()}/zarva-tartas`, {
      defaultValue: [],
    });
  }


}
