import { HttpErrorResponse } from '@angular/common/http';

const ALAP_UZENETEK: Record<number, string> = {
  0:   'Nincs kapcsolat a szerverrel. Ellenőrizd az internetet!',
  400: 'Hibás adatok.',
  401: 'Jelentkezz be újra.',
  403: 'Nincs jogosultságod ehhez a művelethez.',
  404: 'A keresett elem nem található.',
  409: 'Ilyen adat már létezik, vagy a művelet ütközik más adattal.',
  413: 'A feltöltött fájl túl nagy.',
  500: 'Szerverhiba történt. Próbáld újra később.',
  502: 'Egy külső szolgáltatás (fizetés vagy képfeltöltés) hibát jelzett.',
  503: 'A szerver jelenleg nem elérhető.',
  504: 'A szerver nem válaszolt időben.',
};

/* barmilyen hiba → olvashato uzenet (null ha nincs hiba). */
export function hibaSzoveg(error: unknown): string | null {
  if (!error) return null;
  console.error('API-hiba:', error);

  if (error instanceof HttpErrorResponse) {
    const backend = error.error?.error;
    if (error.status !== 0 && error.status !== 500 && typeof backend === 'string' && backend.trim()) {
      return backend;
    }
    return ALAP_UZENETEK[error.status] ?? `A szerver hibával válaszolt (${error.status}).`;
  }

  return error instanceof Error ? error.message : 'Váratlan hiba történt.';
}