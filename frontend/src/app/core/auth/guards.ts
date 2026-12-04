import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthStore } from './auth-store';
import { Szerepkor } from '../models';

// Az oldalakat csak a megfelelő szerepkör nyithatja meg.
// (Kényelmi réteg: a jogosultságot a backend is minden kérésnél ellenőrzi.)
//  - nincs bejelentkezve → /login (utána visszahozzuk ide)
//  - rossz szerepkör     → a saját kezdőoldalára
export function szerepkorGuard(...szerepkorok: Szerepkor[]): CanActivateFn {
  return (_route, state) => {
    const auth = inject(AuthStore);
    const router = inject(Router);

    if (!auth.bejelentkezett()) {
      return router.createUrlTree(['/login'], { queryParams: { vissza: state.url } });
    }
    const sz = auth.szerepkor();
    if (szerepkorok.length && (!sz || !szerepkorok.includes(sz))) {
      return router.parseUrl(auth.kezdolap);
    }
    return true;
  };
}

// Bármely bejelentkezett felhasználó
export const bejelentkezettGuard: CanActivateFn = szerepkorGuard();

// A belépés / regisztráció oldalt bejelentkezve nem kell látni
export const vendegGuard: CanActivateFn = () => {
  const auth = inject(AuthStore);
  return auth.bejelentkezett() ? inject(Router).parseUrl(auth.kezdolap) : true;
};
