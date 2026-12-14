import { Component, computed, input } from '@angular/core';

/** Calificación con estrellas y su texto accesible. */
@Component({
  selector: 'app-stars',
  template: `
    <span class="stars" [attr.aria-label]="label()" role="img">
      <span aria-hidden="true">{{ glyphs() }}</span>
      @if (showValue()) { <span class="val">{{ value() === null ? 'Sin calificaciones' : value()!.toFixed(1) }}</span> }
      @if (count() !== null) { <span class="count">({{ count() }})</span> }
    </span>
  `,
  styles: `
    .stars { color: var(--sm-gold); letter-spacing: .05em; white-space: nowrap; }
    .val { color: var(--sm-ink); margin-left: .3rem; font-weight: 600; }
    .count { color: var(--sm-muted); margin-left: .2rem; }
  `,
})
export class Stars {
  readonly value = input<number | null>(null);
  readonly count = input<number | null>(null);
  readonly showValue = input(true);
  protected readonly glyphs = computed(() => {
    const v = Math.round(this.value() ?? 0);
    return '★'.repeat(v) + '☆'.repeat(5 - v);
  });
  protected readonly label = computed(() =>
    this.value() === null ? 'Sin calificaciones' : `${this.value()!.toFixed(1)} de 5${this.count() !== null ? `, ${this.count()} reseñas` : ''}`,
  );
}
