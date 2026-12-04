import { Routes } from '@angular/router';

import { FoKeret } from './layouts/fo-keret/fo-keret';
import { TisztaKeret } from './layouts/tiszta-keret/tiszta-keret';
import { szerepkorGuard, bejelentkezettGuard, vendegGuard } from './core/auth/guards';

import { Fooldal } from './pages/fooldal/fooldal';
import { Regisztracio } from './pages/regisztracio/regisztracio';
import { Belepes } from './pages/belepes/belepes';
import { Latvanyossagok } from './pages/latvanyossagok/latvanyossagok';
import { Profil } from './pages/profil/profil';
import { Latvanyossagreszletek } from './pages/pages_reszletek/latvanyossagreszletek/latvanyossagreszletek';
import { Csoportok } from './pages/csoportok/csoportok';
import { Berletek } from './pages/berletek/berletek';
import { Berletadatok } from './pages/pages_reszletek/berletadatok/berletadatok';
import { Csoportadatok } from './pages/pages_reszletek/csoportadatok/csoportadatok';
import { DashboardAdmin } from './pages/dashboard-admin/dashboard-admin';
import { Fizetes } from './pages/fizetes/fizetes';
import { DashboardLatvanyossagAdmin } from './pages/dashboard-latvanyossag-admin/dashboard-latvanyossag-admin';
import { NincsOldal } from './pages/nincs-oldal/nincs-oldal';
import { ElfelejtettJelszo } from './pages/elfelejtett-jelszo/elfelejtett-jelszo';
import { UjJelszo } from './pages/uj-jelszo/uj-jelszo';
import { Uzenetek } from './pages/uzenetek/uzenetek';

export const routes: Routes = [
  {
    path: '',
    component: FoKeret,
    children: [
      // Indításkor a FŐOLDAL jön be (nem a belépés)
      { path: '', component: Fooldal, pathMatch: 'full' },
      { path: 'latvanyossag', component: Latvanyossagok },
      { path: 'latvanyossag/:id', component: Latvanyossagreszletek },

      { path: 'felhasznalo/profil', component: Profil, canActivate: [bejelentkezettGuard] },

      { path: 'csoport', component: Csoportok, canActivate: [szerepkorGuard('turista')] },
      { path: 'csoport/:id', component: Csoportadatok, canActivate: [szerepkorGuard('turista')] },
      { path: 'berlet', component: Berletek, canActivate: [szerepkorGuard('turista')] },
      { path: 'berlet/:id', component: Berletadatok, canActivate: [szerepkorGuard('turista')] },
      {path: 'fizetes/:rendeles_id',component: Fizetes,canActivate: [szerepkorGuard('turista')]},
      { path: 'dashboard', component: DashboardAdmin, canActivate: [szerepkorGuard('fo_admin')] },
      {path: 'dashboard_Latvany',component: DashboardLatvanyossagAdmin,canActivate: [szerepkorGuard('latvanyossag_admin')]},
      { path: 'uzenetek', component: Uzenetek, canActivate: [bejelentkezettGuard] },
      { path: '404', component: NincsOldal },
      {
        path: 'munkamenet',
        loadComponent: () => import('./pages/munkamenet/munkamenet').then((m) => m.Munkamenet),
        canActivate: [szerepkorGuard('dolgozo')],
      },
    ],
  },
  {
    path: '',
    component: TisztaKeret,
    children: [
      { path: 'regisztracio', component: Regisztracio, canActivate: [vendegGuard] },
      { path: 'login', component: Belepes, canActivate: [vendegGuard] },
      { path: 'elfelejtett-jelszo', component: ElfelejtettJelszo },
      { path: 'uj-jelszo', component: UjJelszo },
    ],
  },
  // Minden más: 404 (a fő kerettel, hogy a menü is látsszon)
  {
    path: '**',
    component: FoKeret,
    children: [{ path: '', component: NincsOldal }],
  },
];
