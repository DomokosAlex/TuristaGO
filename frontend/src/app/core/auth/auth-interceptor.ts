import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthStore } from './auth-store';
import { API_URL } from '../api-url';

const tokennel = (req: HttpRequest<unknown>, token: string) =>
  req.clone({ setHeaders: { Authorization: `Bearer ${token}` } });

// Nyilvános oldalak: itt a lejárt munkamenet miatt NEM visszük a bejelentkezésre
const NYILVANOS = ['/latvanyossag', '/login', '/regisztracio', '/elfelejtett-jelszo', '/uj-jelszo'];
const nyilvanosOldal = (url: string) => {
  const ut = url.split('?')[0];
  return ut === '/' || ut === '' || NYILVANOS.some((n) => ut === n || ut.startsWith(n + '/'));
};

// - A saját backendünk kérései megkapják az access tokent.
// - Ha a token lejárt (401), egyszer megpróbálunk újat kérni a refresh tokennel,
//   és megismételjük a kérést. Ha ez sem megy, a munkamenet lejárt: kiléptetünk,
//   és – ha védett oldalon van – a bejelentkezésre visszük. Nyilvános oldalon
//   (pl. a főoldalon) marad, csak vendégként.
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthStore);
  const router = inject(Router);
  const token = auth.accessToken();

  if (!token || !req.url.startsWith(API_URL)) {
    return next(req);
  }

  const authVegpont = req.url.startsWith(`${API_URL}/auth/`);

  return next(tokennel(req, token)).pipe(
    catchError((err: unknown) => {
      if (!(err instanceof HttpErrorResponse) || err.status !== 401 || authVegpont || !auth.vanRefreshToken()) {
        return throwError(() => err);
      }
      return auth.tokenFrissites().pipe(
        switchMap((uj) => next(tokennel(req, uj))),
        catchError((frissitesHiba: unknown) => {
          auth.helyiKilepes();
          if (!nyilvanosOldal(router.url)) {
            router.navigate(['/login'], { queryParams: { vissza: router.url } });
          }
          return throwError(() => frissitesHiba);
        }),
      );
    }),
  );
};
