import { Component, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router, RouterLink } from '@angular/router';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { AuthLayout } from '../../shared/auth-layout';
import { CityPicker } from '../../shared/city-picker';
import { Session } from '../../core/auth/session';
import { isBusinessAccount } from '../../core/auth/menu';
import { City, money, Plan, problemMessage } from '../../core/api/api.models';
import { ProfessionalApi } from '../professional/professional-api';
import { BusinessApi } from '../business/business-api';
import { BillingApi } from '../billing/billing-api';

type Step = 'choose' | 'pro' | 'business' | 'plan';
type Kind = 'PROFESSIONAL' | 'BUSINESS';

/**
 * "¿Cómo quieres usar StyleMap?": cliente (reserva), profesional (perfil + plan) o negocio (negocio + primera sede +
 * plan). Se puede volver aquí después: un cliente se vuelve profesional o registra su negocio cuando quiera. Los
 * planes y sus precios los define la plataforma; aquí solo se elige.
 */
@Component({
  selector: 'app-onboarding',
  imports: [AuthLayout, RouterLink, CityPicker],
  template: `
    <app-auth-layout kicker="Paso a paso" lead="Elige cómo quieres" accent="usar StyleMap."
      sub="Puedes empezar como cliente y más adelante ofrecer tus servicios o registrar tu negocio.">
      @switch (step()) {
        @case ('choose') {
          <h1>¿Cómo planeas usar StyleMap?</h1>
          <p class="lead">Selecciona la opción que más se parece a lo que buscas.</p>
          <ul class="options" role="list">
            <li><button type="button" class="opt" (click)="asCustomer()" data-testid="opt-customer">
              <span class="ic" aria-hidden="true">✂</span>
              <span><b>Para reservar</b><small>Busco barberías, salones y profesionales para tomar turno o reservar cita.</small></span>
              <span class="go" aria-hidden="true">›</span></button></li>
            <li><button type="button" class="opt" (click)="startPro()" data-testid="opt-pro">
              <span class="ic" aria-hidden="true">★</span>
              <span><b>Para ofrecer mis servicios</b><small>Soy profesional de la belleza: quiero mi perfil, mi agenda y recibir clientes.</small></span>
              <span class="go" aria-hidden="true">›</span></button></li>
            <li><button type="button" class="opt" (click)="startBusiness()" data-testid="opt-business">
              <span class="ic" aria-hidden="true">▦</span>
              <span><b>Para mi negocio</b><small>Tengo una barbería, salón o spa y quiero gestionar sedes, equipo, citas y filas.</small></span>
              <span class="go" aria-hidden="true">›</span></button></li>
          </ul>
          <p class="muted small">Un profesional también puede reservar como cliente. Las cuentas de negocio administran su negocio y no reservan citas ni toman turnos.</p>
        }
        @case ('pro') {
          <h1>Tu perfil profesional</h1>
          <p class="lead">Así te encontrarán los clientes. Podrás completarlo después.</p>
          @if (session.user()?.professional) {
            <p class="note">Ya tienes perfil profesional. <a routerLink="/profesional">Ir a tu área</a></p>
          } @else {
            <form (submit)="$event.preventDefault(); createPro()" class="form">
              <label>Nombre visible <input [value]="proName()" (input)="proName.set($any($event.target).value)" required maxlength="120" /></label>
              <label>Título profesional <input [value]="headline()" (input)="headline.set($any($event.target).value)" maxlength="160" placeholder="Ej. Barbero especialista en degradados y barba" />
                <small class="muted">Una frase corta que diga a qué te dedicas y en qué te destacas.</small></label>
              <fieldset>
                <legend>Especialidades · elige hasta 5 ({{ picked().length }}/5)</legend>
                <div class="chips">
                  @for (s of specialties.value() ?? []; track s.code) {
                    @let off = !picked().includes(s.code) && picked().length >= 5;
                    <label class="chip" [class.on]="picked().includes(s.code)" [class.off]="off">
                      <input type="checkbox" [checked]="picked().includes(s.code)" (change)="toggle(s.code)" [disabled]="off" />{{ s.name }}
                    </label>
                  }
                </div>
              </fieldset>
              <label class="check"><input type="checkbox" [checked]="independent()" (change)="independent.set(!independent())" />
                También atiendo por mi cuenta (agenda independiente)</label>
              @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
              <div class="actions">
                <button type="button" class="ghost" (click)="step.set('choose')">Atrás</button>
                <button type="submit" class="main" [disabled]="busy() || !proName().trim()">Continuar</button>
              </div>
            </form>
          }
        }
        @case ('business') {
          <h1>Tu negocio</h1>
          <p class="lead">Tu cuenta quedará como administradora del negocio.</p>
          <form (submit)="$event.preventDefault(); createBusiness()" class="form">
            <label>Nombre del negocio <input [value]="bizName()" (input)="bizName.set($any($event.target).value)" required maxlength="150" placeholder="Ej. Barbería La Esquina" /></label>
            <label>Nombre de la primera sede <input [value]="branchName()" (input)="branchName.set($any($event.target).value)" required maxlength="150" /></label>
            <label>Dirección <input [value]="address()" (input)="address.set($any($event.target).value)" required maxlength="250" placeholder="Ej. Cra 7 # 12-34" /></label>
            <app-city-picker label="Ciudad" placeholder="Escribe y elige, ej. Cartagena" [required]="true" [(selected)]="city" />
            @if (!session.user()?.professional) {
              <p class="note">Las cuentas de negocio no reservan citas ni toman turnos. Si también quieres reservar, usa otra cuenta de cliente.</p>
            }
            @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
            <div class="actions">
              <button type="button" class="ghost" (click)="step.set('choose')">Atrás</button>
              <button type="submit" class="main" [disabled]="busy() || !bizName().trim() || !branchName().trim() || !address().trim() || !city()">Continuar</button>
            </div>
          </form>
        }
        @case ('plan') {
          <h1>Elige tu plan</h1>
          <p class="lead">{{ kind() === 'BUSINESS' ? 'Las opciones de tu negocio se habilitan según el plan.' : 'Las opciones de tu perfil se habilitan según el plan.' }} Puedes cambiarlo cuando quieras.</p>
          <ul class="plans" role="list">
            @for (p of plans.value() ?? []; track p.code) {
              <li>
                <label class="plan" [class.on]="plan()?.code === p.code" [class.off]="!selectable(p)">
                  <input type="radio" name="plan" [checked]="plan()?.code === p.code" [disabled]="!selectable(p)" (change)="plan.set(p)" />
                  <span class="pname">{{ p.name }}</span>
                  <span class="price">{{ priceOf(p) }}</span>
                  @if (p.description) { <small>{{ p.description }}</small> }
                </label>
              </li>
            }
          </ul>
          @if (plan()?.monthlyPrice) {
            <p class="lead">Te llevamos a la página de pago para pagarlo con PSE. Mientras tanto quedas con el plan gratis.</p>
          }
          @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
          <div class="actions">
            <button type="button" class="main" (click)="confirmPlan()" [disabled]="busy() || !plan()" data-testid="confirm-plan">
              {{ plan()?.monthlyPrice ? 'Continuar al pago' : 'Empezar gratis' }}</button>
          </div>
        }
      }
      <p foot>@if (step() === 'choose') { <a routerLink="/explorar">Ahora no, solo quiero explorar</a> }</p>
    </app-auth-layout>
  `,
  styleUrl: '../auth/auth.scss',
  styles: `
    .options, .plans { list-style: none; padding: 0; margin: 0; display: grid; gap: .75rem; }
    .opt { width: 100%; display: flex; align-items: center; gap: .9rem; text-align: left; font: inherit; color: var(--sm-ink); background: var(--sm-paper);
      border: 1px solid var(--sm-line); border-radius: 1rem; padding: 1rem; cursor: pointer; box-shadow: none; }
    .opt:hover, .opt:focus-visible { border-color: var(--sm-primary); background: #f4fbfb; }
    .opt b { display: block; font-size: 1rem; } .opt small { color: var(--sm-muted); font-size: .88rem; }
    .ic { width: 2.6rem; height: 2.6rem; border-radius: .8rem; background: var(--sm-surface-soft); display: grid; place-items: center; flex: none; font-size: 1.15rem; color: var(--sm-accent-dark); }
    .go { margin-left: auto; font-size: 1.6rem; color: var(--sm-muted); }
    .muted { color: var(--sm-muted); } .small { font-size: .85rem; margin-top: 1rem; }
    .form { display: grid; gap: 1rem; }
    fieldset { border: 1px solid var(--sm-line); border-radius: .75rem; padding: .6rem .8rem; } legend { font-weight: 600; font-size: .92rem; }
    .chips { display: flex; flex-wrap: wrap; gap: .4rem; }
    .chip { display: inline-flex; align-items: center; gap: .3rem; font-weight: 500; border: 1px solid var(--sm-line-strong); border-radius: 999px; padding: .3rem .7rem; cursor: pointer; }
    .chip input { width: auto; } .chip.on { background: var(--sm-accent-soft); border-color: var(--sm-accent); }
    .check { display: flex; gap: .5rem; align-items: center; font-weight: 500; } .check input { width: auto; }
    .actions { display: flex; gap: .6rem; justify-content: flex-end; } .actions .main { flex: 1; }
    .ghost { font: inherit; font-weight: 600; padding: .8rem 1.1rem; border-radius: .75rem; background: var(--sm-paper); border: 1px solid var(--sm-line-strong); color: var(--sm-ink); cursor: pointer; box-shadow: none; }
    .plan { display: grid; grid-template-columns: auto 1fr auto; gap: .2rem .7rem; align-items: center; border: 1px solid var(--sm-line); border-radius: 1rem; padding: .9rem 1rem; cursor: pointer; font-weight: 500; }
    .plan input { width: auto; } .plan.on { border-color: var(--sm-primary); background: #f4fbfb; } .plan.off { opacity: .55; cursor: not-allowed; }
    .plan small { grid-column: 2 / 4; color: var(--sm-muted); }
    .pname { font-weight: 700; } .price { font-weight: 700; color: var(--sm-accent-dark); }
  `,
})
export class Onboarding {
  protected readonly session = inject(Session);
  private readonly router = inject(Router);
  private readonly http = inject(HttpClient);
  private readonly pros = inject(ProfessionalApi);
  private readonly businesses = inject(BusinessApi);
  private readonly billing = inject(BillingApi);

  protected readonly step = signal<Step>('choose');
  protected readonly kind = signal<Kind>('PROFESSIONAL');
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly proName = signal(this.session.user()?.fullName ?? '');
  protected readonly headline = signal('');
  protected readonly picked = signal<string[]>([]);
  protected readonly independent = signal(true);
  protected readonly specialties = rxResource({ stream: () => this.pros.specialties() });

  protected readonly bizName = signal('');
  protected readonly branchName = signal('Principal');
  protected readonly address = signal('');
  protected readonly city = signal<City | null>(null);
  private businessId: string | null = null;

  protected readonly plans = rxResource({
    params: () => (this.step() === 'plan' ? this.kind() : undefined),
    stream: ({ params }) => this.billing.plans(params),
  });
  protected readonly plan = signal<Plan | null>(null);
  protected readonly isBusiness = computed(() => isBusinessAccount(this.session.user()));

  protected asCustomer(): void {
    void this.router.navigateByUrl('/explorar');
  }

  protected startPro(): void {
    if (this.session.user()?.professional) {
      void this.router.navigateByUrl('/profesional');
      return;
    }
    this.kind.set('PROFESSIONAL');
    this.step.set('pro');
  }

  protected startBusiness(): void {
    if (this.isBusiness()) {
      void this.router.navigateByUrl('/negocio');
      return;
    }
    this.kind.set('BUSINESS');
    this.step.set('business');
  }

  protected toggle(code: string): void {
    this.picked.update((l) => (l.includes(code) ? l.filter((c) => c !== code) : l.length >= 5 ? l : [...l, code]));
  }

  protected selectable(p: Plan): boolean {
    return p.isDefault || (p.purchasable && p.monthlyPrice !== null);
  }

  protected priceOf(p: Plan): string {
    if (p.isDefault || p.monthlyPrice === 0) return 'Gratis';
    return p.monthlyPrice === null ? 'Precio por definir' : `${money(p.monthlyPrice, p.currency)} / mes`;
  }

  async createPro(): Promise<void> {
    await this.run(async () => {
      await firstValueFrom(this.pros.saveProfile({
        displayName: this.proName().trim(), headline: this.headline().trim() || null, bio: null,
        publicProfileEnabled: true, specialties: this.picked(),
      }));
      if (this.independent()) {
        await firstValueFrom(this.http.post('/api/v1/me/independent-workspace', { displayName: this.proName().trim() }))
          .catch(() => undefined); // ya existía: no es un error para este paso
      }
      await this.session.loadMe();
      this.step.set('plan');
    });
  }

  async createBusiness(): Promise<void> {
    await this.run(async () => {
      const biz = await firstValueFrom(this.businesses.createBusiness(this.bizName().trim()));
      this.businessId = biz.id;
      await firstValueFrom(this.businesses.createBranch(biz.id, {
        name: this.branchName().trim(), addressLine: this.address().trim(), cityId: this.city()!.id,
      }));
      await this.session.loadMe();
      this.step.set('plan');
    });
  }

  async confirmPlan(): Promise<void> {
    const p = this.plan();
    if (!p) return;
    const home = this.kind() === 'BUSINESS' ? '/negocio' : '/profesional';
    if (p.isDefault || !p.monthlyPrice) {
      await this.router.navigateByUrl(home);
      return;
    }
    // Un plan con costo se paga en la página de pago, siempre con PSE (ADR-0024).
    await this.router.navigate(['/pagar-plan'], { queryParams: this.kind() === 'BUSINESS'
      ? { para: 'negocio', negocio: this.businessId, plan: p.code } : { para: 'profesional', plan: p.code } });
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      await action();
    } catch (e) {
      this.error.set(problemMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}
