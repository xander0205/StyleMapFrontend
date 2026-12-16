import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Session } from '../../core/auth/session';
import { isBusinessAccount } from '../../core/auth/menu';
import { GUIDE, GUIDE_AUDIENCES, GuideAudience, defaultGuideAudience } from '../../shared/guide';
import { SUPPORT_WHATSAPP, whatsappLink } from '../../shared/support';

/**
 * «Cómo usar StyleMap»: instructivo práctico por tipo de cuenta (clientes, profesionales, negocios), en el menú
 * superior para todos. Abre la pestaña de la cuenta con sesión, o la que pida ?para=clientes|profesionales|negocios.
 * La app tiene la misma guía en la pantalla /como-usar.
 */
@Component({
  selector: 'app-guide-page',
  imports: [RouterLink],
  template: `
    <section class="guide">
      <h1>Cómo usar StyleMap</h1>
      <p class="lead">Una guía corta para empezar. Elige cómo vas a usar StyleMap y sigue los pasos en orden.</p>

      <div role="tablist" aria-label="Guía por tipo de cuenta">
        @for (a of audiences; track a.id) {
          <button type="button" role="tab" [id]="'tab-' + a.id" [attr.aria-selected]="tab() === a.id"
            [attr.aria-controls]="'panel-' + a.id" (click)="tab.set(a.id)" [attr.data-testid]="'guide-tab-' + a.id">{{ a.label }}</button>
        }
      </div>

      <div role="tabpanel" [id]="'panel-' + tab()" [attr.aria-labelledby]="'tab-' + tab()">
        <p class="intro">{{ intro() }}</p>
        <ol class="steps" data-testid="guide-steps">
          @for (s of steps(); track s.title; let i = $index) {
            <li>
              <span class="num" aria-hidden="true">{{ i + 1 }}</span>
              <div>
                <h2>{{ s.title }}</h2>
                <p>{{ s.text }}</p>
                @if (s.where) { <p class="where">Dónde: {{ s.where }}</p> }
              </div>
            </li>
          }
        </ol>

        <div class="next">
          @switch (tab()) {
            @case ('clientes') {
              <a routerLink="/explorar" class="button">Explorar sedes y profesionales</a>
              @if (!session.user()) { <a routerLink="/registro" class="button secondary">Crear mi cuenta</a> }
            }
            @case ('profesionales') {
              @if (session.user()?.professional) { <a routerLink="/profesional" class="button">Ir a mi área profesional</a> }
              @else { <a routerLink="/empezar" class="button">Crear mi perfil profesional</a> }
            }
            @case ('negocios') {
              @if (business()) { <a routerLink="/negocio" class="button">Ir a mi negocio</a> }
              @else { <a routerLink="/empezar" class="button">Registrar mi negocio</a> }
            }
          }
        </div>
      </div>

      <aside class="help">
        <p><strong>¿Te quedó alguna duda?</strong> Mira las <a routerLink="/" fragment="ayuda">preguntas frecuentes</a>@if (wa) {,
          escríbenos por <a [href]="wa" target="_blank" rel="noopener">WhatsApp</a>} o
          <a routerLink="/comentarios">reporta una falla o sugerencia</a>.</p>
        <p class="muted">También está en la app: pestaña Cuenta › Cómo usar StyleMap.</p>
      </aside>
    </section>
  `,
  styles: `
    .guide { max-width: 46rem; margin: 1rem auto 2.5rem; }
    .lead { color: var(--sm-muted); }
    [role='tablist'] { display: flex; gap: .5rem; flex-wrap: wrap; margin: 1rem 0; }
    [role='tab'] { min-height: 2.75rem; padding: .55rem 1.2rem; }
    .intro { font-weight: 600; }
    .steps { list-style: none; padding: 0; margin: 0; display: grid; gap: .7rem; }
    .steps li { display: flex; gap: .9rem; align-items: flex-start; background: #fff; border: 1px solid var(--sm-line);
      border-radius: 1rem; padding: .85rem 1rem; }
    .num { flex: none; width: 2rem; height: 2rem; border-radius: 50%; display: grid; place-items: center;
      background: var(--sm-accent); color: #fff; font-weight: 700; }
    h2 { font-size: 1.05rem; margin: .2rem 0 .3rem; }
    .steps p { margin: 0; }
    .where { margin-top: .35rem !important; color: var(--sm-muted); font-size: .9rem; }
    .next { display: flex; gap: .6rem; flex-wrap: wrap; margin: 1.2rem 0; }
    .help { border-top: 1px solid var(--sm-line); padding-top: 1rem; margin-top: 1.5rem; }
    .muted { color: var(--sm-muted); font-size: .9rem; }
  `,
})
export class GuidePage {
  protected readonly session = inject(Session);
  private readonly route = inject(ActivatedRoute);
  protected readonly audiences = GUIDE_AUDIENCES;
  protected readonly business = computed(() => isBusinessAccount(this.session.user()));
  protected readonly tab = signal<GuideAudience>('clientes');
  protected readonly steps = computed(() => GUIDE[this.tab()]);
  protected readonly intro = computed(() => GUIDE_AUDIENCES.find((a) => a.id === this.tab())!.intro);
  protected readonly wa = whatsappLink(SUPPORT_WHATSAPP, 'Hola, tengo una duda sobre cómo usar StyleMap.');

  constructor() {
    const asked = this.route.snapshot.queryParamMap.get('para') as GuideAudience | null;
    if (asked && asked in GUIDE) {
      this.tab.set(asked);
      return;
    }
    // Sin ?para: la pestaña de la cuenta con sesión (se ajusta cuando la sesión termina de cargar).
    effect(() => {
      const u = this.session.user();
      untracked(() => this.tab.set(defaultGuideAudience({ business: isBusinessAccount(u), professional: !!u?.professional })));
    });
  }
}
