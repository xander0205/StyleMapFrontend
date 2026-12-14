import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { SystemInfo } from './api.models';

/** La web siempre llama rutas relativas `/api/...`: en local las reenvía el proxy de `ng serve` o nginx. */
@Injectable({ providedIn: 'root' })
export class SystemApi {
  private readonly http = inject(HttpClient);

  info(): Observable<SystemInfo> {
    return this.http.get<SystemInfo>('/api/v1/system/info');
  }
}
