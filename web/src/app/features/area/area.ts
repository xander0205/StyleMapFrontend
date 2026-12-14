import { Component, input } from '@angular/core';

/** Página provisional de cada área; se reemplaza por los módulos reales en las fases indicadas. */
@Component({
  selector: 'app-area',
  template: `
    <h1>{{ title() }}</h1>
    <p>{{ description() }}</p>
    <p class="pending">PENDIENTE · se construye en {{ phase() }}.</p>
  `,
  styles: `.pending { display: inline-block; background: var(--sm-gold-soft); color: #6b4e00; padding: .3rem .7rem; border-radius: var(--sm-radius); }`,
})
export class Area {
  readonly title = input.required<string>();
  readonly description = input.required<string>();
  readonly phase = input.required<string>();
}
