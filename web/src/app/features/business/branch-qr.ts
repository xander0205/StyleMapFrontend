import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import QRCode from 'qrcode';
import { BranchView, problemMessage } from '../../core/api/api.models';
import { BusinessApi } from './business-api';

type Kind = 'reservas' | 'fila';
type Size = 'carta' | 'media-carta';

/**
 * "Mi QR" de una sede: enlace corto (/s/<slug>) editable, dos QR (reservas y fila) generados en el navegador, descarga
 * en PNG y afiche para imprimir. No usa servicios externos: el QR se dibuja aquí mismo.
 */
@Component({
  selector: 'app-branch-qr',
  imports: [FormsModule],
  template: `
    <section class="qr card" aria-labelledby="qr-title">
      <header class="top">
        <h3 id="qr-title">Mi QR · {{ branch().name }}</h3>
        <button type="button" class="secondary" (click)="closed.emit()">Cerrar</button>
      </header>
      <p class="muted">Imprime el QR y ponlo en la entrada, el mostrador o el espejo. Quien lo escanee ve tu sede y reserva
        desde el navegador, sin instalar nada.</p>

      <div class="link">
        <label>Enlace corto
          <span class="slug"><span class="muted">{{ origin }}/s/</span>
            <input [(ngModel)]="slugDraft" name="slug" maxlength="50" autocomplete="off" spellcheck="false"
              aria-describedby="slug-help" data-testid="slug-input" /></span>
        </label>
        <small id="slug-help" class="muted">Minúsculas sin tildes, números y guiones. Si lo cambias, los QR que ya imprimiste
          dejan de funcionar.</small>
        <div class="row">
          <button type="button" (click)="saveSlug()" [disabled]="busy() || slugDraft === branch().slug" data-testid="slug-save">
            Guardar enlace</button>
          <button type="button" class="secondary" (click)="copy(shortUrl())" data-testid="copy-link">Copiar enlace</button>
          @if (copied()) { <span role="status" class="ok">Enlace copiado</span> }
        </div>
        @if (error()) { <p role="alert" class="error">{{ error() }}</p> }
      </div>

      <div class="codes">
        @for (c of codes(); track c.kind) {
          <figure>
            <figcaption><b>{{ c.title }}</b><br /><small class="muted">{{ c.url }}</small></figcaption>
            @if (images()[c.kind]; as img) {
              <img [src]="img" [alt]="'Código QR de ' + c.title" width="220" height="220" />
              <div class="row">
                <a class="button secondary" [href]="img" [attr.download]="'qr-' + c.kind + '-' + branch().slug + '.png'">Descargar PNG</a>
                <button type="button" class="secondary" (click)="print(c.kind)">Imprimir afiche</button>
              </div>
            } @else { <p class="muted">Generando…</p> }
          </figure>
        }
      </div>
      <label class="size">Tamaño del afiche
        <select [(ngModel)]="size" name="size">
          <option value="carta">Carta</option>
          <option value="media-carta">Media carta</option>
        </select>
      </label>
    </section>
  `,
  styles: `
    .qr { margin-top: 1rem; }
    .top { display: flex; justify-content: space-between; align-items: center; gap: .5rem; }
    .slug { display: flex; align-items: center; flex-wrap: wrap; gap: .2rem; }
    .slug input { min-width: 14rem; }
    .row { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; margin: .5rem 0; }
    .codes { display: flex; flex-wrap: wrap; gap: 1.5rem; margin-top: 1rem; }
    figure { margin: 0; }
    figure img { display: block; border: 1px solid var(--sm-line); border-radius: 8px; background: #fff; margin: .5rem 0; }
    .ok { color: var(--sm-ok, #1b7f3b); }
  `,
})
export class BranchQr {
  private readonly api = inject(BusinessApi);

  readonly branch = input.required<BranchView>();
  readonly businessName = input.required<string>();
  readonly logoUrl = input<string | null | undefined>(null);
  readonly changed = output<BranchView>();
  readonly closed = output<void>();

  protected readonly origin = typeof location !== 'undefined' ? location.origin : '';
  protected slugDraft = '';
  protected size: Size = 'carta';
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly copied = signal(false);
  protected readonly images = signal<Partial<Record<Kind, string>>>({});

  protected readonly shortUrl = computed(() => `${this.origin}/s/${this.branch().slug}`);
  protected readonly codes = computed(() => {
    const b = this.branch();
    const list: { kind: Kind; title: string; url: string }[] = [];
    if (b.appointmentsEnabled || !b.queueEnabled) {
      list.push({ kind: 'reservas', title: 'Reservas', url: this.shortUrl() });
    }
    if (b.queueEnabled) {
      list.push({ kind: 'fila', title: 'Fila (llegar sin cita)', url: `${this.shortUrl()}?accion=turno` });
    }
    return list;
  });

  constructor() {
    effect(() => {
      this.slugDraft = this.branch().slug;
    });
    effect(() => {
      const codes = this.codes();
      this.images.set({});
      for (const c of codes) {
        QRCode.toDataURL(c.url, { errorCorrectionLevel: 'M', margin: 2, width: 720 })
          .then((img) => this.images.update((all) => ({ ...all, [c.kind]: img })))
          .catch(() => this.error.set('No se pudo generar el código QR.'));
      }
    });
  }

  protected async saveSlug(): Promise<void> {
    this.error.set(null);
    this.busy.set(true);
    try {
      const updated = await firstValueFrom(this.api.updateBranchSlug(this.branch(), this.slugDraft.trim().toLowerCase()));
      this.changed.emit(updated);
    } catch (e) {
      this.error.set(problemMessage(e));
    } finally {
      this.busy.set(false);
    }
  }

  protected async copy(text: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 2500);
    } catch {
      this.error.set('No se pudo copiar. Selecciona el enlace y cópialo a mano.');
    }
  }

  /** Abre el afiche en una ventana nueva y lanza la impresión (también sirve para guardarlo como PDF). */
  protected print(kind: Kind): void {
    const img = this.images()[kind];
    const code = this.codes().find((c) => c.kind === kind);
    if (!img || !code) return;
    const win = window.open('', '_blank');
    if (!win) {
      this.error.set('Tu navegador bloqueó la ventana del afiche. Permite ventanas emergentes para este sitio.');
      return;
    }
    win.document.open();
    win.document.write(posterHtml({
      business: this.businessName(), branch: this.branch().name, logoUrl: this.logoUrl() ?? null, qr: img,
      url: code.url.replace(/^https?:\/\//, ''), kind, size: this.size,
    }));
    win.document.close();
    // La política de seguridad del sitio (CSP) no deja correr scripts en la ventana del afiche: se imprime desde aquí
    // cuando cargan las imágenes.
    const pending = Array.from(win.document.images).filter((i) => !i.complete)
      .map((i) => new Promise((done) => { i.onload = i.onerror = done; }));
    void Promise.all(pending).then(() => { win.focus(); win.print(); });
  }
}

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

/** HTML del afiche: carta (8.5 x 11 in) o media carta (5.5 x 8.5 in). */
export function posterHtml(p: { business: string; branch: string; logoUrl: string | null; qr: string; url: string;
  kind: Kind; size: Size }): string {
  const half = p.size === 'media-carta';
  const headline = p.kind === 'fila' ? 'Escanea para tomar tu turno' : 'Reserva o toma tu turno aquí';
  const logo = p.logoUrl ? `<img class="logo" src="${esc(p.logoUrl)}" alt="" />` : '';
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>QR ${esc(p.business)} · ${esc(p.branch)}</title>
<style>
@page { size: ${half ? '5.5in 8.5in' : 'letter'}; margin: ${half ? '0.4in' : '0.6in'}; }
* { box-sizing: border-box; }
body { margin: 0; font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; color: #10202a; }
.sheet { display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center;
  min-height: ${half ? '7.6in' : '9.7in'}; gap: ${half ? '0.18in' : '0.3in'}; }
.logo { max-width: ${half ? '1.3in' : '2in'}; max-height: ${half ? '1in' : '1.5in'}; object-fit: contain; }
h1 { font-size: ${half ? '20pt' : '30pt'}; margin: 0; }
h2 { font-size: ${half ? '13pt' : '18pt'}; margin: 0; font-weight: 500; }
.qr { width: ${half ? '3.2in' : '5in'}; height: ${half ? '3.2in' : '5in'}; image-rendering: pixelated; }
.url { font-size: ${half ? '11pt' : '15pt'}; font-weight: 600; letter-spacing: .02em; }
.brand { font-size: 9pt; color: #5b6b75; }
@media screen { body { background: #eef1f3; } .sheet { background: #fff; max-width: ${half ? '5.5in' : '8.5in'}; margin: 1rem auto; padding: .5in; } }
</style></head><body><main class="sheet">
${logo}<h2>${esc(p.business)} · ${esc(p.branch)}</h2><h1>${headline}</h1>
<img class="qr" src="${p.qr}" alt="Código QR" /><div class="url">${esc(p.url)}</div>
<div class="brand">StyleMap · reservas y turnos</div>
</main></body></html>`;
}
