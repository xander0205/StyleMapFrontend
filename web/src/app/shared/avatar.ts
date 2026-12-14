import { Component, computed, input, signal } from '@angular/core';

/**
 * Logo del negocio o foto del profesional. Sin imagen (o si no carga) muestra las iniciales sobre un color estable,
 * para que cada negocio y profesional se distinga igual.
 */
@Component({
  selector: 'app-avatar',
  template: `
    @if (src() && !failed()) {
      <img [src]="src()" [alt]="alt()" [width]="size()" [height]="size()" loading="lazy" (error)="failed.set(true)" />
    } @else {
      <span class="initials" [attr.role]="alt() ? 'img' : null" [attr.aria-label]="alt() || null"
        [attr.aria-hidden]="alt() ? null : 'true'" [style.background]="tone()">{{ initials() }}</span>
    }
  `,
  styles: `
    :host { display: inline-grid; flex: none; width: var(--size); height: var(--size); border-radius: var(--radius);
      overflow: hidden; background: var(--sm-paper); box-shadow: 0 0 0 3px var(--sm-paper), 0 6px 16px -8px rgb(16 32 42 / .5); }
    img { width: 100%; height: 100%; object-fit: cover; display: block; }
    :host(.logo) img { object-fit: contain; background: var(--sm-paper); }
    .initials { display: grid; place-items: center; width: 100%; height: 100%; color: #fff; font-weight: 800;
      font-size: calc(var(--size) * .38); letter-spacing: -.02em; }
  `,
  host: {
    '[class.logo]': "kind() === 'logo'",
    '[style.--size.px]': 'size()',
    '[style.--radius]': "kind() === 'logo' ? '28%' : '50%'",
  },
})
export class Avatar {
  readonly src = input<string | null | undefined>(null);
  readonly name = input('');
  readonly kind = input<'logo' | 'photo'>('photo');
  readonly size = input(48);
  /** Texto alternativo; vacío = decorativa (el nombre ya está escrito al lado). */
  readonly alt = input('');
  protected readonly failed = signal(false);

  protected readonly initials = computed(() =>
    this.name().split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '·');

  /** Colores del tema con texto blanco legible (contraste AA). */
  protected readonly tone = computed(() => {
    const tones = ['#1f6f78', '#10202a', '#175961', '#2c7a4f', '#566771'];
    let h = 0;
    for (const ch of this.name()) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return tones[h % tones.length];
  });
}
