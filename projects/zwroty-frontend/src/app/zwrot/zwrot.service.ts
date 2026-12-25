import { HttpClient, HttpParameterCodec, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { HistoriaZwrotow, ZgloszenieZwrotu } from './zwrot.model';

/** Koduje parametry w pelni (encodeURIComponent), zeby np. '+' szedl jako %2B, a nie jako spacja. */
class DoslownyKodekParametrow implements HttpParameterCodec {
  encodeKey(klucz: string): string {
    return encodeURIComponent(klucz);
  }

  encodeValue(wartosc: string): string {
    return encodeURIComponent(wartosc);
  }

  decodeKey(klucz: string): string {
    return decodeURIComponent(klucz);
  }

  decodeValue(wartosc: string): string {
    return decodeURIComponent(wartosc);
  }
}

const KODEK_PARAMETROW = new DoslownyKodekParametrow();

@Injectable({ providedIn: 'root' })
export class ZwrotService {
  private readonly http = inject(HttpClient);

  zglos(zgloszenie: ZgloszenieZwrotu): Observable<unknown> {
    return this.http.post('/api/zwroty', zgloszenie);
  }

  historia(numerZamowienia: string): Observable<HistoriaZwrotow> {
    return this.http.get<HistoriaZwrotow>('/api/zwroty', { params: new HttpParams({ encoder: KODEK_PARAMETROW }).set('numerZamowienia', numerZamowienia) });
  }
}
