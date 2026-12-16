import { Component, effect, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { rxResource } from '@angular/core/rxjs-interop';
import { MarketApi } from './market-api';
import { BranchPage } from './branch-page';

/**
 * Enlace corto de una sede (/s/<slug>), el que llevan los QR impresos. Muestra la ficha de la sede sin cambiar la
 * dirección. Con ?accion=turno (QR de la fila) lleva directo a "Llegar sin cita".
 */
@Component({
  selector: 'app-short-link-page',
  imports: [BranchPage, RouterLink],
  template: `
    @if (link.isLoading()) { <p>Buscando la sede…</p> }
    @if (link.error()) {
      <section class="missing">
        <h1>No encontramos esta sede</h1>
        <p>El enlace no existe o la sede ya no está activa. Revisa el código QR o busca el lugar en Explorar.</p>
        <a routerLink="/explorar" class="button">Ir a Explorar</a>
      </section>
    }
    @if (link.value(); as l) {
      @if (!turno()) { <app-branch-page [branchId]="l.branchId" /> }
    }
  `,
  styles: `.missing { max-width: 36rem; }`,
})
export class ShortLinkPage {
  private readonly api = inject(MarketApi);
  private readonly router = inject(Router);

  readonly slug = input.required<string>();
  /** ?accion=turno: QR de la fila. */
  readonly accion = input<string | undefined>();

  protected readonly turno = () => this.accion() === 'turno';

  protected readonly link = rxResource({
    params: () => this.slug(),
    stream: ({ params }) => this.api.branchLink(params),
  });

  constructor() {
    effect(() => {
      const l = this.link.value();
      if (l && this.turno()) {
        void this.router.navigate(['/fila', l.branchId], { replaceUrl: true });
      }
    });
  }
}
