import { HttpClient } from '@angular/common/http';
import { Component, inject, input, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { ManagedProfessional, Specialty, problemMessage } from '../../core/api/api.models';
import { Avatar } from '../../shared/avatar';
import { ImageUpload } from '../../shared/image-upload';
import { Pager, pageOf } from '../../shared/pager';

const enc = encodeURIComponent;

/**
 * Profesionales con correo corporativo: el negocio crea la cuenta y gestiona su perfil. La persona solo activa su
 * cuenta con el enlace que le llega al correo. Ocupan un cupo del plan del negocio.
 */
@Component({
  selector: 'app-managed-professionals',
  imports: [Pager, Avatar, ImageUpload],
  template: `
    <section aria-labelledby="managed-title">
      <h2 id="managed-title">Profesionales con correo corporativo</h2>
      <p class="muted">Crea la cuenta con el correo de tu empresa: tú gestionas su perfil y la persona solo activa su cuenta
        con el enlace que le llega. Ocupa un cupo de tu plan. Si el correo ya tiene cuenta en StyleMap, le enviamos la
        invitación normal y conserva su perfil propio.</p>

      <div class="fields">
        <label>Nombre completo <input type="text" maxlength="150" [value]="fullName()" (input)="fullName.set($any($event.target).value)" /></label>
        <label>Correo corporativo <input type="email" maxlength="254" [value]="email()" (input)="email.set($any($event.target).value)" data-testid="managed-email" /></label>
        <label>Nombre visible <input type="text" maxlength="120" [value]="displayName()" (input)="displayName.set($any($event.target).value)" /></label>
        <div class="actions"><button type="button" (click)="create()" [disabled]="busy() || !fullName().trim() || !email().includes('@')">Crear y enviar activación</button></div>
      </div>

      <ul class="list">
        @for (p of pageOf(managed.value() ?? [], proPage()); track p.userId) {
          <li data-testid="managed-row">
            <app-avatar [src]="p.photoUrl" [name]="p.displayName" [size]="32" />
            <strong>{{ p.displayName }}</strong> · {{ p.email }}
            · {{ p.activated ? 'cuenta activa' : 'pendiente de activar' }}
            @if (p.engagementStatus !== 'ACTIVE') { · vínculo {{ p.engagementStatus === 'ENDED' ? 'terminado' : p.engagementStatus }} }
            <button type="button" class="link" (click)="editing.set(editing() === p.userId ? null : p.userId)">
              {{ editing() === p.userId ? 'Cerrar' : 'Editar perfil' }}</button>
            @if (!p.activated) { <button type="button" class="link" (click)="resend(p)" [disabled]="busy()">Reenviar activación</button> }
            @if (editing() === p.userId) {
              <div class="edit">
                <app-image-upload #photoUp kind="photo" [current]="p.photoUrl" [name]="p.displayName" [busy]="busy()"
                  (upload)="uploadPhoto(p, $event, photoUp)" (remove)="removePhoto(p)" />
                <label>Nombre visible <input #dn type="text" maxlength="120" [value]="p.displayName" /></label>
                <label>Título profesional <input #hl type="text" maxlength="160" [value]="p.headline ?? ''" placeholder="Ej. Barbero especialista en degradados y barba" /></label>
                <label>Biografía <textarea #bio maxlength="2000" rows="3">{{ p.bio ?? '' }}</textarea></label>
                <fieldset><legend>Especialidades · hasta 5</legend>
                  @for (s of specialties.value() ?? []; track s.code) {
                    <label class="inline"><input type="checkbox" [value]="s.code" [checked]="has(p, s.code)" name="spec-{{ p.userId }}" /> {{ s.name }}</label>
                  }
                </fieldset>
                <label class="inline"><input #pub type="checkbox" [checked]="p.publicProfileEnabled" /> Perfil público visible</label>
                <button type="button" (click)="save(p, dn.value, hl.value, bio.value, pub.checked)" [disabled]="busy()">Guardar perfil</button>
                <h3>Portafolio</h3>
                <ul>
                  @for (i of p.portfolio; track i.id) {
                    <li>{{ i.title }} <button type="button" class="link" (click)="removeItem(p, i.id)" [disabled]="busy()">Quitar</button></li>
                  } @empty { <li class="muted">Sin fotos.</li> }
                </ul>
                <div class="fields">
                  <label>Título <input #pt type="text" maxlength="120" /></label>
                  <label>Imagen (https) <input #pu type="url" maxlength="500" /></label>
                  <div class="actions"><button type="button" (click)="addItem(p, pt.value, pu.value)" [disabled]="busy()">Agregar foto</button></div>
                </div>
              </div>
            }
          </li>
        } @empty { <li class="muted">Aún no has creado cuentas corporativas.</li> }
      </ul>
<app-pager [total]="(managed.value() ?? []).length" [(page)]="proPage" label="Páginas de profesionales" />
      @if (message()) { <p role="status" class="info">{{ message() }}</p> }
      @if (error()) { <p role="alert" class="error">{{ error() }}</p> }
    </section>
  `,
  styles: `
    .muted { color: var(--sm-muted); } .error { color: var(--sm-danger); } .info { color: var(--sm-success); }
    .row { display: flex; flex-wrap: wrap; gap: .5rem; align-items: flex-end; margin: .5rem 0; }
    label { display: grid; gap: .2rem; } label.inline { display: inline-flex; gap: .3rem; margin-right: .8rem; }
    .list > li { margin-bottom: .6rem; } .edit { border-left: 3px solid var(--sm-line); padding: .3rem .8rem; margin-top: .4rem; display: grid; gap: .4rem; }
    fieldset { border: 1px solid var(--sm-line); border-radius: var(--sm-radius); }
    button.link { background: none; border: 0; color: var(--sm-accent); text-decoration: underline; cursor: pointer; padding: 0; margin-left: .4rem; }
  `,
})
export class ManagedProfessionals {
  protected readonly proPage = signal(0);
  protected readonly pageOf = pageOf;
  readonly businessId = input.required<string>();
  private readonly http = inject(HttpClient);
  protected readonly managed = rxResource({
    params: () => this.businessId(),
    stream: ({ params }) => this.http.get<ManagedProfessional[]>(`/api/v1/businesses/${enc(params)}/managed-professionals`),
  });
  protected readonly specialties = rxResource({ stream: () => this.http.get<Specialty[]>('/api/v1/specialties') });
  protected readonly fullName = signal('');
  protected readonly email = signal('');
  protected readonly displayName = signal('');
  protected readonly editing = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly message = signal<string | null>(null);

  private base(): string {
    return `/api/v1/businesses/${enc(this.businessId())}/managed-professionals`;
  }

  protected has(p: ManagedProfessional, code: string): boolean {
    return p.specialties.some((s) => s.code === code);
  }

  async create(): Promise<void> {
    await this.run(async () => {
      const res = await firstValueFrom(this.http.post<{ message: string }>(this.base(), {
        email: this.email().trim(), fullName: this.fullName().trim(), displayName: this.displayName().trim() || null,
      }));
      this.message.set(res.message);
      this.email.set('');
      this.fullName.set('');
      this.displayName.set('');
    });
  }

  async save(p: ManagedProfessional, displayName: string, headline: string, bio: string, pub: boolean): Promise<void> {
    const specs = Array.from(document.querySelectorAll<HTMLInputElement>(`input[name="spec-${p.userId}"]:checked`)).map((i) => i.value);
    await this.run(async () => {
      await firstValueFrom(this.http.put(`${this.base()}/${enc(p.userId)}`, {
        displayName: displayName.trim(), headline: headline.trim() || null, bio: bio.trim() || null,
        publicProfileEnabled: pub, specialties: specs,
      }));
      this.message.set('Perfil guardado.');
    });
  }

  async uploadPhoto(p: ManagedProfessional, image: Blob, up: ImageUpload): Promise<void> {
    const form = new FormData();
    form.append('file', image, 'foto.jpg');
    await this.run(async () => {
      try {
        await firstValueFrom(this.http.put(`${this.base()}/${enc(p.userId)}/photo`, form));
        this.message.set('Foto guardada.');
      } finally {
        up.reset();
      }
    });
  }

  async removePhoto(p: ManagedProfessional): Promise<void> {
    await this.run(async () => {
      await firstValueFrom(this.http.delete(`${this.base()}/${enc(p.userId)}/photo`));
    });
  }

  async addItem(p: ManagedProfessional, title: string, imageUrl: string): Promise<void> {
    await this.run(async () => {
      await firstValueFrom(this.http.post(`${this.base()}/${enc(p.userId)}/portfolio`, { title: title.trim(), imageUrl: imageUrl.trim() }));
    });
  }

  async removeItem(p: ManagedProfessional, itemId: string): Promise<void> {
    await this.run(async () => {
      await firstValueFrom(this.http.delete(`${this.base()}/${enc(p.userId)}/portfolio/${enc(itemId)}`));
    });
  }

  async resend(p: ManagedProfessional): Promise<void> {
    await this.run(async () => {
      await firstValueFrom(this.http.post(`${this.base()}/${enc(p.userId)}/activation`, {}));
      this.message.set(`Enviamos un nuevo enlace a ${p.email}. Los anteriores ya no sirven.`);
    });
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    this.message.set(null);
    try {
      await action();
      this.managed.reload();
    } catch (e) {
      this.error.set(problemMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}
