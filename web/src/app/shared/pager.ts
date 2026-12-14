import { Component, computed, effect, input, model } from '@angular/core';

/** Paginador simple (« Anterior · Página n de m · Siguiente »). Se ve siempre que haya registros (aunque sea una sola página), para que todas las listas se lean igual; se oculta solo si la lista está vacía. */
@Component({
  selector: 'app-pager',
  template: `
    @if (total() > 0) {
      <nav class="pager" [attr.aria-label]="label()">
        <button type="button" class="secondary" (click)="page.set(page() - 1)" [disabled]="page() === 0">← Anterior</button>
        <span aria-live="polite">Página {{ page() + 1 }} de {{ pages() }}</span>
        <button type="button" class="secondary" (click)="page.set(page() + 1)" [disabled]="page() + 1 >= pages()">Siguiente →</button>
      </nav>
    }
  `,
  styles: `
    .pager { display: flex; align-items: center; gap: .8rem; margin: .3rem 0 1rem; flex-wrap: wrap; }
    button { font: inherit; font-weight: 600; padding: .4rem .8rem; border-radius: 999px; background: #fff; color: var(--sm-ink); border: 1px solid var(--sm-line-strong); cursor: pointer; }
    button:disabled { opacity: .45; cursor: default; }
  `,
})
export class Pager {
  readonly total = input.required<number>();
  readonly size = input(5);
  readonly label = input('Páginas');
  readonly page = model(0);
  protected readonly pages = computed(() => Math.max(1, Math.ceil(this.total() / this.size())));

  constructor() {
    // Si la lista se achica (otro día, otra sede), no quedarse en una página vacía.
    effect(() => {
      if (this.page() > this.pages() - 1) this.page.set(this.pages() - 1);
    });
  }
}

/** Los elementos de la página pedida (para listas que ya están completas en el navegador). */
export function pageOf<T>(list: T[], page: number, size = 5): T[] {
  const last = Math.max(0, Math.ceil(list.length / size) - 1);
  const p = Math.min(page, last);
  return list.slice(p * size, p * size + size);
}
