import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { ZgloszenieZwrotu } from './zwrot.model';

@Injectable({ providedIn: 'root' })
export class ZwrotService {
  private readonly http = inject(HttpClient);

  zglos(zgloszenie: ZgloszenieZwrotu): Observable<unknown> {
    return this.http.post('/api/zwroty', zgloszenie);
  }
}
