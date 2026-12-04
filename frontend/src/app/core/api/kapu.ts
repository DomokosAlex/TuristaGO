
import { Service, inject } from '@angular/core';
import { HttpClient, httpResource } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_URL } from '../api-url';
import {
  BelepesEredmeny,
  BentValasz,
  Figyelmeztetes,
  KapuAllapot,
  NaploSor,
  QrEllenorzes,
  UzenetValasz,
} from '../models';

// A kapurendszer: a meglévő /api/beolvasas végpontok + az új /api/kapu kiegészítések
@Service()
export class KapuApi {
  private readonly http = inject(HttpClient);

  // ---------- meglévő végpontok (routes/beolvasas.js) ----------
  qrEllenorzes(qrToken: string): Observable<QrEllenorzes> {
    return this.http.get<QrEllenorzes>(`${API_URL}/beolvasas/qr/${encodeURIComponent(qrToken)}`);
  }
  belepes(qrToken: string): Observable<BelepesEredmeny> {
    return this.http.post<BelepesEredmeny>(`${API_URL}/beolvasas`, { qr_token: qrToken });
  }
  kilepes(qrToken: string): Observable<UzenetValasz & { birtokos: string }> {
    return this.http.put<UzenetValasz & { birtokos: string }>(`${API_URL}/beolvasas/kilepes`, { qr_token: qrToken });
  }
  maiNaplo() {
    return httpResource<NaploSor[]>(() => `${API_URL}/beolvasas`, { defaultValue: [] });
  }

  // ---------- új végpontok (routes/kapu.js) ----------
  allapot() {
    return httpResource<KapuAllapot>(() => `${API_URL}/kapu/allapot`);
  }
  bent() {
    return httpResource<BentValasz>(() => `${API_URL}/kapu/bent`);
  }
  figyelmeztetesek() {
    return httpResource<Figyelmeztetes[]>(() => `${API_URL}/kapu/figyelmeztetesek`, { defaultValue: [] });
  }
  belepesUtan(naploId: number): Observable<UzenetValasz & { kileptetve: string[] }> {
    return this.http.post<UzenetValasz & { kileptetve: string[] }>(`${API_URL}/kapu/belepes-utan`, { naplo_id: naploId });
  }
  illetektelen(qrToken: string): Observable<UzenetValasz & { reszlet: string }> {
    return this.http.post<UzenetValasz & { reszlet: string }>(`${API_URL}/kapu/illetektelen`, { qr_token: qrToken });
  }
  elutasitas(qrToken: string, ok: string): Observable<UzenetValasz> {
    return this.http.post<UzenetValasz>(`${API_URL}/kapu/elutasitas`, { qr_token: qrToken, ok });
  }
  keziKilepes(naploId: number, indok: string): Observable<UzenetValasz> {
    return this.http.put<UzenetValasz>(`${API_URL}/kapu/${naploId}/kezi-kilepes`, { indok });
  }
}


