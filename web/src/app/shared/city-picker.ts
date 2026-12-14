import { Component, inject, input, model, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Subject, catchError, debounceTime, distinctUntilChanged, of, switchMap } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { City } from '../core/api/api.models';

let seq = 0;

/**
 * Campo de ciudad con autocompletar (patrón combobox de WAI-ARIA): al escribir "cart" ofrece "Cartagena, Bolívar".
 * Teclado: flechas para moverse, Enter para elegir, Escape para cerrar. Si la persona no elige una opción, el texto
 * escrito queda en `text` y la búsqueda lo usa tal cual (sin tildes ni mayúsculas en el backend).
 */
@Component({
  selector: 'app-city-picker',
  template: `
    <label class="city" [class.caps]="caps()" [attr.for]="inputId">{{ label() }}</label>
    <div class="box">
      <input [id]="inputId" type="text" role="combobox" autocomplete="off" [placeholder]="placeholder()"
        aria-autocomplete="list" [attr.aria-expanded]="open()" [attr.aria-controls]="listId"
        [attr.aria-activedescendant]="active() >= 0 ? listId + '-' + active() : null"
        [value]="text()" (input)="onInput($any($event.target).value)" (keydown)="onKey($event)"
        (focus)="onFocus()" (blur)="close()" [required]="required()" />
      @if (selected() || text()) {
        <button type="button" class="clear" aria-label="Quitar ciudad" (mousedown)="$event.preventDefault()" (click)="clear()">×</button>
      }
      @if (open()) {
        <ul class="options" role="listbox" [id]="listId" [attr.aria-label]="'Ciudades'">
          @for (c of options(); track c.id; let i = $index) {
            <li role="option" [id]="listId + '-' + i" [attr.aria-selected]="i === active()" [class.active]="i === active()"
              (mousedown)="$event.preventDefault(); pick(c)">
              <span><b>{{ c.name }}</b>@if (c.label !== c.name) {<span class="dep">, {{ c.label.substring(c.name.length + 2) }}</span>}</span>
              @if (c.branchCount > 0) { <span class="count">{{ c.branchCount }} sede{{ c.branchCount === 1 ? '' : 's' }}</span> }
            </li>
          } @empty {
            <li class="none" role="option" aria-disabled="true">No encontramos esa ciudad.</li>
          }
        </ul>
      }
    </div>
    <span class="sr-only" aria-live="polite">{{ announce() }}</span>
  `,
  styles: `
    :host { display: grid; gap: .3rem; position: relative; }
    .caps { font-size: .72rem; text-transform: uppercase; letter-spacing: .08em; color: var(--sm-muted); }
    .box { position: relative; }
    input { width: 100%; min-width: 14rem; padding-right: 2rem; box-sizing: border-box; }
    .clear { position: absolute; right: .35rem; top: 50%; transform: translateY(-50%); width: 1.6rem; height: 1.6rem; padding: 0;
      border-radius: 50%; background: var(--sm-surface-soft); color: var(--sm-muted); box-shadow: none; font-size: 1rem; line-height: 1; }
    .clear:hover:not(:disabled) { background: var(--sm-line); color: var(--sm-ink); }
    .options { position: absolute; z-index: 20; left: 0; right: 0; top: calc(100% + .35rem); list-style: none; margin: 0; padding: .35rem;
      background: var(--sm-paper); border: 1px solid var(--sm-line); border-radius: 1rem; box-shadow: var(--sm-shadow);
      max-height: 18rem; overflow: auto; text-transform: none; letter-spacing: 0; }
    li { display: flex; justify-content: space-between; align-items: center; gap: .75rem; padding: .55rem .7rem; border-radius: .7rem;
      cursor: pointer; color: var(--sm-ink); font-size: .95rem; }
    li.active, li:hover { background: var(--sm-accent-soft); }
    li.none { color: var(--sm-muted); cursor: default; background: none; }
    .dep { color: var(--sm-muted); font-weight: 400; }
    .count { font-size: .75rem; font-weight: 700; color: var(--sm-accent-dark); white-space: nowrap; }
    .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
  `,
})
export class CityPicker {
  private readonly http = inject(HttpClient);

  readonly label = input('Ciudad');
  readonly placeholder = input('Escribe tu ciudad');
  readonly required = input(false);
  /** Etiqueta pequeña en mayúsculas (barra de filtros). */
  readonly caps = input(false);
  /** Ciudad elegida del catálogo (null si no se eligió ninguna). */
  readonly selected = model<City | null>(null);
  /** Texto del campo. */
  readonly text = model('');

  protected readonly inputId = `city-${++seq}`;
  protected readonly listId = `${this.inputId}-list`;
  protected readonly options = signal<City[]>([]);
  protected readonly open = signal(false);
  protected readonly active = signal(-1);
  protected readonly announce = signal('');
  private readonly query$ = new Subject<string>();

  constructor() {
    this.query$.pipe(
      debounceTime(180),
      distinctUntilChanged(),
      switchMap((q) => this.http.get<City[]>('/api/v1/public/cities', { params: { q, limit: 8 } }).pipe(catchError(() => of([])))),
      takeUntilDestroyed(),
    ).subscribe((list) => {
      this.options.set(list);
      this.active.set(list.length ? 0 : -1);
      this.announce.set(list.length ? `${list.length} ciudades sugeridas` : 'Sin coincidencias');
    });
  }

  protected onFocus(): void {
    this.open.set(true);
    this.query$.next(this.selected() ? '' : this.text().trim());
  }

  protected onInput(value: string): void {
    this.text.set(value);
    if (this.selected() && value !== this.selected()!.label) this.selected.set(null);
    this.open.set(true);
    this.query$.next(value.trim());
  }

  protected onKey(e: KeyboardEvent): void {
    const n = this.options().length;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      this.open.set(true);
      if (n) this.active.set((this.active() + 1) % n);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (n) this.active.set((this.active() - 1 + n) % n);
    } else if (e.key === 'Enter' && this.open() && this.active() >= 0 && n) {
      e.preventDefault();
      this.pick(this.options()[this.active()]);
    } else if (e.key === 'Escape') {
      this.close();
    }
  }

  protected pick(c: City): void {
    this.selected.set(c);
    this.text.set(c.label);
    this.announce.set(`${c.label} seleccionada`);
    this.close();
  }

  protected clear(): void {
    this.selected.set(null);
    this.text.set('');
    this.options.set([]);
  }

  protected close(): void {
    this.open.set(false);
  }
}
