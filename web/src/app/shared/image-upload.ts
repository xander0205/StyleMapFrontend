import { Component, input, output, signal } from '@angular/core';
import { Avatar } from './avatar';

/**
 * Subir logo o foto. Antes de enviarla, la imagen se reduce en el navegador (máx. 1600 px) y se convierte a JPG o PNG:
 * así las fotos del celular (incluidas HEIC del iPhone, que el navegador convierte) pesan poco y salen derechas.
 * El backend vuelve a validar y recodificar.
 */
@Component({
  selector: 'app-image-upload',
  imports: [Avatar],
  template: `
    <div class="wrap">
      <app-avatar [src]="preview() ?? current()" [name]="name()" [kind]="kind()" [size]="88" />
      <div class="actions">
        <label class="button secondary file">
          {{ current() ? 'Cambiar ' + noun() : 'Subir ' + noun() }}
          <input type="file" accept="image/png,image/jpeg,image/webp,image/heic,image/*" (change)="onFile($event)" [disabled]="busy()" />
        </label>
        @if (current()) {
          <button type="button" class="link" (click)="remove.emit()" [disabled]="busy()">Quitar {{ noun() }}</button>
        }
        <span class="muted small">{{ hint() }}</span>
        @if (error()) { <span role="alert" class="error small">{{ error() }}</span> }
      </div>
    </div>
  `,
  styles: `
    .wrap { display: flex; gap: 1rem; align-items: center; flex-wrap: wrap; }
    .actions { display: grid; gap: .35rem; justify-items: start; }
    .file { position: relative; cursor: pointer; }
    .file input { position: absolute; inset: 0; opacity: 0; cursor: pointer; width: 100%; }
    .file:focus-within { outline: 3px solid var(--sm-focus); outline-offset: 2px; }
    .small { font-size: .85rem; }
  `,
})
export class ImageUpload {
  readonly current = input<string | null | undefined>(null);
  readonly name = input('');
  readonly kind = input<'logo' | 'photo'>('photo');
  readonly busy = input(false);
  readonly upload = output<Blob>();
  readonly remove = output<void>();
  protected readonly preview = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);

  protected noun(): string {
    return this.kind() === 'logo' ? 'logo' : 'foto';
  }

  protected hint(): string {
    return this.kind() === 'logo' ? 'PNG o JPG. Se ve en los resultados de búsqueda y en tu sede.'
      : 'Una foto donde se vea tu cara ayuda a que tus clientes te reconozcan.';
  }

  protected async onFile(e: Event): Promise<void> {
    const el = e.target as HTMLInputElement;
    const file = el.files?.[0];
    el.value = '';
    if (!file) return;
    this.error.set(null);
    if (file.size > 20 * 1024 * 1024) {
      this.error.set('La imagen es demasiado pesada (máximo 20 MB).');
      return;
    }
    try {
      const blob = await shrink(file, 1600, this.kind() === 'logo');
      if (blob.size > 5 * 1024 * 1024) {
        this.error.set('La imagen sigue siendo muy pesada. Prueba con otra.');
        return;
      }
      if (this.preview()) URL.revokeObjectURL(this.preview()!);
      this.preview.set(URL.createObjectURL(blob));
      this.upload.emit(blob);
    } catch {
      this.error.set('No pudimos leer esa imagen. Usa una foto JPG o PNG.');
    }
  }

  /** Para que el componente padre limpie la vista previa si la subida falla. */
  reset(): void {
    if (this.preview()) URL.revokeObjectURL(this.preview()!);
    this.preview.set(null);
  }
}

/** Reduce y recodifica la imagen en el navegador; respeta la orientación EXIF (createImageBitmap). */
async function shrink(file: Blob, max: number, keepAlpha: boolean): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * scale));
  const h = Math.max(1, Math.round(bmp.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  if (!keepAlpha) {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, w, h);
  }
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const type = keepAlpha ? 'image/png' : 'image/jpeg';
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('encode'))), type, 0.9));
}
