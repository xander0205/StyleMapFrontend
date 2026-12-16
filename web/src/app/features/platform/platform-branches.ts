import { HttpClient } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { ClosedBranch, problemMessage } from '../../core/api/api.models';

/** Sedes cerradas definitivamente: solo Plataforma puede reabrirlas (el historial se conservó). */
@Component({
  selector: 'app-platform-branches',
  template: `
    <p class="muted">Un negocio puede cerrar una sede temporalmente y reabrirla solo. Las cerradas definitivamente solo se
      reabren aquí, por ejemplo si el negocio lo pide por error.</p>
    @if (list.isLoading()) { <p>Cargando…</p> }
    @if (list.error()) { <p role="alert" class="error">No se pudo cargar la lista.</p> }
    @if (list.hasValue()) {
      <table>
        <thead><tr><th>Negocio</th><th>Sede</th><th>Ciudad</th><th>Cerrada el</th><th></th></tr></thead>
        <tbody>
          @for (b of list.value(); track b.id) {
            <tr>
              <td>{{ b.businessName }}</td><td>{{ b.name }}</td><td>{{ b.city }}</td>
              <td>{{ b.closedAt ? (b.closedAt.slice(0, 10)) : '—' }}</td>
              <td><button type="button" class="secondary" (click)="reopen(b)" [disabled]="busy()">Reabrir</button></td>
            </tr>
          } @empty { <tr><td colspan="5">No hay sedes cerradas definitivamente.</td></tr> }
        </tbody>
      </table>
    }
    @if (info()) { <p role="status">{{ info() }}</p> }
    @if (error()) { <p role="alert" class="error">{{ error() }}</p> }
  `,
  styles: `table { border-collapse: collapse; width: 100%; } th, td { text-align: left; padding: .4rem .5rem; border-bottom: 1px solid var(--sm-line); }`,
})
export class PlatformBranches {
  private readonly http = inject(HttpClient);
  protected readonly busy = signal(false);
  protected readonly info = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly list = rxResource({ stream: () => this.http.get<ClosedBranch[]>('/api/v1/platform/branches/closed') });

  protected async reopen(b: ClosedBranch): Promise<void> {
    if (!confirm(`¿Reabrir ${b.businessName} · ${b.name}? Volverá a salir en Explorar y a recibir reservas.`)) return;
    this.busy.set(true);
    this.error.set(null);
    try {
      await firstValueFrom(this.http.post(`/api/v1/branches/${encodeURIComponent(b.id)}/reopen`, {}));
      this.info.set(`${b.businessName} · ${b.name} quedó abierta.`);
      this.list.reload();
    } catch (e) {
      this.error.set(problemMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}
