import { Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import {
  BRANCH_STATUS_LABEL, BranchChanges, BranchView, City, ClosureImpact, problemMessage,
} from '../../core/api/api.models';
import { CityPicker } from '../../shared/city-picker';
import { BusinessApi } from './business-api';

type Step = 'none' | 'form' | 'review';

/**
 * Editar una sede y cambiar su estado. Cerrar no cancela las citas ni los turnos ya tomados: se muestra cuántos hay,
 * se pide confirmación y se ofrece avisar a esos clientes. Reabrir es un clic; si se cerró definitivamente, solo
 * Plataforma la reabre.
 */
@Component({
  selector: 'app-branch-editor',
  imports: [FormsModule, CityPicker],
  template: `
    <section class="editor card" aria-labelledby="edit-title">
      <header class="top">
        <h3 id="edit-title">Editar sede · {{ branch().name }}</h3>
        <button type="button" class="secondary" (click)="closed.emit()">Cerrar</button>
      </header>

      <form class="fields two" (ngSubmit)="save()" novalidate>
        <label>Nombre <input name="name" [(ngModel)]="name" required maxlength="150" data-testid="edit-name" /></label>
        <app-city-picker label="Ciudad" placeholder="Escribe y elige, ej. Cartagena" [required]="true"
          [(selected)]="city" [(text)]="cityText" />
        <label class="wide">Dirección <input name="address" [(ngModel)]="address" required maxlength="250" /></label>
        <label>Teléfono o WhatsApp <input name="phone" [(ngModel)]="phone" inputmode="tel" maxlength="30"
          placeholder="+57 300 123 4567" /></label>
        <label>Ubicación en el mapa (latitud, longitud)
          <input name="location" [(ngModel)]="location" placeholder="4.6760, -74.0480" aria-describedby="loc-help" />
          <small id="loc-help" class="muted">En Google Maps mantén presionado el punto de tu sede y copia los números.
            Déjalo vacío para quitarla.</small>
        </label>
        <div class="checks wide">
          <label class="check"><input type="checkbox" name="appt" [(ngModel)]="appointments" /> Cita con hora</label>
          <label class="check"><input type="checkbox" name="queue" [(ngModel)]="queue" /> Fila inteligente</label>
          <label class="check"><input type="checkbox" name="online" [(ngModel)]="online" /> Reservas en línea</label>
        </div>
        <p class="muted wide">El horario, los días de cierre y los bloqueos se configuran en la pestaña Agenda.
          El enlace corto y el QR, en «Mi QR».</p>
        <div class="actions wide">
          <button type="submit" [disabled]="busy() || !name.trim() || !address.trim() || !cityText().trim()"
            data-testid="edit-save">Guardar cambios</button>
          @if (saved()) { <span role="status" class="ok">Cambios guardados</span> }
        </div>
      </form>

      <section class="status" aria-labelledby="status-title">
        <h4 id="status-title">Estado: <span [class]="'badge ' + branch().status">{{ statusLabel() }}</span></h4>
        @switch (branch().status) {
          @case ('ACTIVE') {
            <p class="muted">Abierta: sale en Explorar y recibe reservas y turnos.</p>
            @if (step() === 'none') {
              <button type="button" class="secondary" (click)="startClose()" data-testid="close-start">Cerrar sede</button>
            }
          }
          @case ('TEMPORARILY_CLOSED') {
            <p>Cerrada temporalmente{{ branch().reopensOn ? ' · reapertura prevista el ' + day(branch().reopensOn!) : '' }}
              {{ branch().closureReason ? ' · ' + branch().closureReason : '' }}.</p>
            <p class="muted">No sale en Explorar ni recibe reservas ni turnos nuevos. No se reabre sola: cuando llegue la fecha
              te lo recordamos.</p>
            <div class="row">
              <button type="button" (click)="reopen()" [disabled]="busy()" data-testid="reopen">Reabrir sede</button>
              @if (step() === 'none') {
                <button type="button" class="secondary" (click)="startClose()">Cambiar fecha o motivo / cerrar definitivamente</button>
              }
            </div>
          }
          @case ('CLOSED') {
            <p>Cerrada definitivamente. Su historial se conserva. Para reabrirla escribe al equipo de StyleMap.</p>
          }
        }

        @if (step() !== 'none') {
          <fieldset class="close-form">
            <legend>Cerrar sede</legend>
            <label class="check"><input type="radio" name="kind" [value]="false" [(ngModel)]="permanent" /> Cerrar temporalmente</label>
            <label class="check"><input type="radio" name="kind" [value]="true" [(ngModel)]="permanent" /> Cerrar definitivamente</label>
            @if (!permanent) {
              <div class="fields two">
                <label>Fecha de reapertura (opcional) <input type="date" name="reopens" [(ngModel)]="reopensOn" [min]="tomorrow" /></label>
                <label>Motivo corto (opcional) <input name="reason" [(ngModel)]="reason" maxlength="140"
                  placeholder="Ej.: remodelación, vacaciones" /></label>
              </div>
            } @else {
              <p class="warn">La sede dejará de estar disponible y solo el equipo de StyleMap podrá reabrirla. El historial de
                citas, turnos y reseñas se conserva.</p>
            }
            @if (step() === 'form') {
              <div class="row">
                <button type="button" (click)="review()" [disabled]="busy()" data-testid="close-review">Continuar</button>
                <button type="button" class="secondary" (click)="step.set('none')">Cancelar</button>
              </div>
            }
            @if (step() === 'review' && impact(); as im) {
              <div class="review" role="alert">
                @if (im.futureAppointments + im.activeTickets > 0) {
                  <p><b>Esta sede tiene {{ im.futureAppointments }} cita(s) futura(s) y {{ im.activeTickets }} turno(s) activo(s)
                    ({{ im.customers }} cliente(s)).</b> No se cancelan: siguen registrados. Después de cerrar podrás avisar a
                    esos clientes, y puedes cancelar o reprogramar cada cita desde la agenda.</p>
                } @else {
                  <p>Esta sede no tiene citas futuras ni turnos activos.</p>
                }
                @if (permanent) {
                  <label>Para confirmar, escribe el nombre de la sede: <b>{{ branch().name }}</b>
                    <input name="confirm" [(ngModel)]="confirmation" autocomplete="off" data-testid="close-confirm-name" /></label>
                }
                <div class="row">
                  <button type="button" class="danger" (click)="close()" data-testid="close-confirm"
                    [disabled]="busy() || (permanent && !nameMatches())">
                    {{ permanent ? 'Cerrar definitivamente' : 'Cerrar temporalmente' }}</button>
                  <button type="button" class="secondary" (click)="step.set('none')">Cancelar</button>
                </div>
              </div>
            }
          </fieldset>
        }

        @if (branch().status !== 'ACTIVE' && notice(); as n) {
          <div class="notice">
            @if (n.customers > 0) {
              <p>{{ n.customers }} cliente(s) tienen citas o turnos en esta sede.</p>
              <label>Mensaje para ellos (opcional)
                <textarea name="msg" [(ngModel)]="message" maxlength="300" rows="2"
                  placeholder="Ej.: Te atendemos en nuestra sede Norte. Escríbenos al 300 123 4567."></textarea></label>
              <button type="button" class="secondary" (click)="notify()" [disabled]="busy()" data-testid="notify">
                Avisar a {{ n.customers }} cliente(s)</button>
              <small class="muted">Les llega a su bandeja, por correo y al teléfono, según sus preferencias. Cada cliente recibe un
                solo aviso por cierre.</small>
            } @else {
              <p class="muted">No hay clientes con citas o turnos pendientes en esta sede.</p>
            }
          </div>
        }
        @if (info()) { <p role="status" class="ok">{{ info() }}</p> }
      </section>
      @if (error()) { <p role="alert" class="error">{{ error() }}</p> }
    </section>
  `,
  styles: `
    .editor { margin-top: 1rem; }
    .top { display: flex; justify-content: space-between; align-items: center; gap: .5rem; }
    .row { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; margin: .5rem 0; }
    .status { margin-top: 1.2rem; border-top: 1px solid var(--sm-line); padding-top: .8rem; }
    .badge { padding: .1rem .5rem; border-radius: 999px; font-size: .9rem; border: 1px solid var(--sm-line); }
    .badge.ACTIVE { color: var(--sm-ok, #1b7f3b); }
    .badge.TEMPORARILY_CLOSED { color: #9a6700; }
    .badge.CLOSED { color: var(--sm-error, #b42318); }
    .close-form { margin-top: .6rem; border: 1px solid var(--sm-line); border-radius: 8px; padding: .6rem .8rem; }
    .review, .notice { margin-top: .6rem; }
    .warn { color: #9a6700; }
    .ok { color: var(--sm-ok, #1b7f3b); }
    textarea { width: 100%; box-sizing: border-box; }
    button.danger { background: var(--sm-error, #b42318); border-color: var(--sm-error, #b42318); color: #fff; }
  `,
})
export class BranchEditor {
  private readonly api = inject(BusinessApi);

  readonly branch = input.required<BranchView>();
  readonly changed = output<BranchView>();
  readonly closed = output<void>();

  protected name = '';
  protected address = '';
  protected phone = '';
  protected location = '';
  protected appointments = true;
  protected queue = false;
  protected online = true;
  protected readonly city = signal<City | null>(null);
  protected readonly cityText = signal('');

  protected permanent = false;
  protected reopensOn = '';
  protected reason = '';
  protected confirmation = '';
  protected message = '';
  protected readonly tomorrow = isoDay(1);

  protected readonly step = signal<Step>('none');
  protected readonly impact = signal<ClosureImpact | null>(null);
  protected readonly notice = signal<ClosureImpact | null>(null);
  protected readonly busy = signal(false);
  protected readonly saved = signal(false);
  protected readonly info = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly statusLabel = computed(() => BRANCH_STATUS_LABEL[this.branch().status] ?? this.branch().status);

  constructor() {
    // Carga el formulario cada vez que cambia la sede (otra sede o la versión guardada).
    effect(() => {
      const b = this.branch();
      untracked(() => {
        this.name = b.name;
        this.address = b.addressLine;
        this.phone = b.phone ?? '';
        this.location = b.latitude != null && b.longitude != null ? `${b.latitude}, ${b.longitude}` : '';
        this.appointments = b.appointmentsEnabled;
        this.queue = b.queueEnabled;
        this.online = b.onlineBookingEnabled;
        this.city.set(null);
        this.cityText.set(b.city);
        if (b.status !== 'ACTIVE') void this.loadNotice(b.id);
        else this.notice.set(null);
      });
    });
  }

  protected day(iso: string): string {
    return new Date(iso + 'T12:00:00').toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  protected nameMatches(): boolean {
    return this.confirmation.trim().toLowerCase() === this.branch().name.trim().toLowerCase();
  }

  protected async save(): Promise<void> {
    const b = this.branch();
    const changes: BranchChanges = {};
    if (this.name.trim() !== b.name) changes.name = this.name.trim();
    if (this.address.trim() !== b.addressLine) changes.addressLine = this.address.trim();
    const picked = this.city();
    if (picked) changes.cityId = picked.id;
    else if (this.cityText().trim() !== b.city) changes.city = this.cityText().trim();
    if (this.phone.trim() !== (b.phone ?? '')) changes.phone = this.phone.trim();
    const loc = parseLocation(this.location);
    if (loc === 'invalid') {
      this.error.set('Escribe la ubicación como "latitud, longitud", por ejemplo 4.6760, -74.0480.');
      return;
    }
    if (loc === null && b.latitude != null) changes.clearLocation = true;
    if (loc && (loc[0] !== b.latitude || loc[1] !== b.longitude)) {
      changes.latitude = loc[0];
      changes.longitude = loc[1];
    }
    if (this.appointments !== b.appointmentsEnabled) changes.appointmentsEnabled = this.appointments;
    if (this.queue !== b.queueEnabled) changes.queueEnabled = this.queue;
    if (this.online !== b.onlineBookingEnabled) changes.onlineBookingEnabled = this.online;
    await this.run(async () => {
      const updated = await firstValueFrom(this.api.updateBranch(b, changes));
      this.saved.set(true);
      setTimeout(() => this.saved.set(false), 2500);
      this.changed.emit(updated);
    });
  }

  protected startClose(): void {
    this.permanent = false;
    this.reopensOn = this.branch().reopensOn ?? '';
    this.reason = this.branch().closureReason ?? '';
    this.confirmation = '';
    this.impact.set(null);
    this.info.set(null);
    this.step.set('form');
  }

  protected async review(): Promise<void> {
    await this.run(async () => {
      this.impact.set(await firstValueFrom(this.api.closureImpact(this.branch().id)));
      this.step.set('review');
    });
  }

  protected async close(): Promise<void> {
    await this.run(async () => {
      const res = await firstValueFrom(this.api.closeBranch(this.branch().id, {
        permanent: this.permanent,
        reopensOn: this.permanent || !this.reopensOn ? null : this.reopensOn,
        reason: this.reason.trim() || null,
        confirmation: this.permanent ? this.confirmation.trim() : undefined,
      }));
      this.step.set('none');
      this.info.set(this.permanent ? 'Sede cerrada definitivamente.' : 'Sede cerrada temporalmente.');
      this.notice.set(res.impact);
      this.changed.emit(res.branch);
    });
  }

  protected async reopen(): Promise<void> {
    await this.run(async () => {
      const b = await firstValueFrom(this.api.reopenBranch(this.branch().id));
      this.info.set('Sede abierta de nuevo: ya sale en Explorar y recibe reservas.');
      this.changed.emit(b);
    });
  }

  protected async notify(): Promise<void> {
    await this.run(async () => {
      const r = await firstValueFrom(this.api.notifyClosure(this.branch().id, this.message.trim()));
      this.info.set(`Aviso enviado a ${r.notified} cliente(s).`);
    });
  }

  private async loadNotice(branchId: string): Promise<void> {
    try {
      this.notice.set(await firstValueFrom(this.api.closureImpact(branchId)));
    } catch {
      this.notice.set(null);
    }
  }

  private async run(fn: () => Promise<void>): Promise<void> {
    this.error.set(null);
    this.busy.set(true);
    try {
      await fn();
    } catch (e) {
      this.error.set(problemMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}

/** "4.676, -74.048" a [4.676, -74.048]; vacío a null. */
export function parseLocation(text: string): [number, number] | null | 'invalid' {
  const t = text.trim();
  if (!t) return null;
  const m = t.match(/^(-?\d+(?:[.]\d+)?)\s*[,;\s]\s*(-?\d+(?:[.]\d+)?)$/);
  if (!m) return 'invalid';
  const lat = Number(m[1]);
  const lng = Number(m[2]);
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return 'invalid';
  return [lat, lng];
}

function isoDay(offset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
