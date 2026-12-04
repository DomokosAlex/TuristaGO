import { Service, computed, inject, signal } from '@angular/core';
import { Observable, map, tap } from 'rxjs';
import { AuthApi } from '../api/auth-api';
import { BelepesValasz, Felhasznalo, Szerepkor } from '../models';

// Ezeken a neveken tároljuk az adatokat a böngésző localStorage-ában
const ACCESS = 'accessToken';
const REFRESH = 'refreshToken';
const FELHASZNALO = 'felhasznalo';


@Service()
export class AuthStore {
  private readonly authApi = inject(AuthApi);

  // privát, írható állapot – induláskor a localStorage-ból olvassuk vissza
  private readonly _felhasznalo = signal<Felhasznalo | null>(felhasznaloOlvasasa());

  // kifelé csak olvasható
  readonly felhasznalo = this._felhasznalo.asReadonly();
  readonly bejelentkezett = computed(() => this._felhasznalo() !== null);
  readonly szerepkor = computed(() => this._felhasznalo()?.szerepkor ?? null);

  // A szerepkörhöz tartozó kezdőoldal
  readonly kezdolap = '/'

  accessToken(): string | null {
    return localStorage.getItem(ACCESS);
  }

  belepes(email: string, jelszo: string): Observable<BelepesValasz> {
    return this.authApi.belepes(email, jelszo).pipe(
      tap((valasz) => {
        localStorage.setItem(ACCESS, valasz.accessToken);
        localStorage.setItem(REFRESH, valasz.refreshToken);
        localStorage.setItem(FELHASZNALO, JSON.stringify(valasz.user));
        this._felhasznalo.set(valasz.user);
      }),
    );
  }

  // Új access token a refresh tokennel (az interceptor hívja 401-nél)
  tokenFrissites(): Observable<string> {
    const refresh = localStorage.getItem(REFRESH);
    if (!refresh) throw new Error('Nincs refresh token');
    return this.authApi.frissites(refresh).pipe(
      tap((v) => localStorage.setItem(ACCESS, v.accessToken)),
      map((v) => v.accessToken),
    );
  }

  vanRefreshToken(): boolean {
    return !!localStorage.getItem(REFRESH);
  }

  kilepes(): void {
    // a backendnek szólunk, hogy a refresh token érvénytelen legyen (a hibát nem figyeljük)
    const refresh = localStorage.getItem(REFRESH);
    if (refresh) {
      this.authApi.kilepes(refresh).subscribe({ error: () => undefined });
    }
    this.helyiKilepes();
  }

  // Csak a böngészőből töröl (pl. ha a munkamenet lejárt)
  helyiKilepes(): void {
    localStorage.removeItem(ACCESS);
    localStorage.removeItem(REFRESH);
    localStorage.removeItem(FELHASZNALO);
    this._felhasznalo.set(null);
  }
}

function felhasznaloOlvasasa(): Felhasznalo | null {
  try {
    const szoveg = localStorage.getItem(FELHASZNALO);
    return szoveg ? (JSON.parse(szoveg) as Felhasznalo) : null;
  } catch {
    return null;
  }
}
