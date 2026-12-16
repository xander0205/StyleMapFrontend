import { Component, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { rxResource } from '@angular/core/rxjs-interop';
import { catchError, of } from 'rxjs';
import { FAQ, FAQ_AUDIENCES, FaqAudience, SUPPORT_WHATSAPP, whatsappLink } from '../../shared/support';

interface Audience { title: string; lead: string; items: string[]; cta: string; link: string; tone: 'paper' | 'haze' | 'ink' }

/**
 * Página principal (propuesta aprobada por Alexander el 2026-12-16): portada con ejemplo de agenda y fila, buscador,
 * tarjetas por tipo de usuario, pasos, funciones, planes desde $0 y preguntas frecuentes con asesoría por WhatsApp o
 * correo. El estado del sistema ya no está aquí: es el punto discreto del pie de página (app.ts).
 */
@Component({
  selector: 'app-home',
  imports: [RouterLink, FormsModule],
  template: `
    <section class="hero" aria-labelledby="h-inicio">
      <div class="hero-text">
        <p class="pill">Barberías, salones, spas y profesionales a domicilio</p>
        <h1 id="h-inicio">Tu look, a tu hora.<br>Sin esperar en la fila.</h1>
        <p class="lead">Reserva cita con hora o toma tu turno en la fila virtual desde el celular. Y si tienes un negocio
          o atiendes por tu cuenta, organiza agenda, fila y reseñas en un solo lugar.</p>
        <div class="cta">
          <a routerLink="/explorar" class="button accent big">Buscar dónde reservar</a>
          <a routerLink="/empezar" class="button big">Registrar mi negocio</a>
          <a routerLink="/empezar" class="button secondary big">Soy profesional</a>
        </div>
        <ul class="checks">
          <li>Gratis para clientes</li>
          <li>Reseñas solo de clientes atendidos</li>
          <li>Web y app Android</li>
        </ul>
      </div>

      <div class="hero-art" aria-hidden="true">
        <div class="backdrop"></div>
        <div class="agenda">
          <div class="agenda-head"><strong>Agenda de hoy · Sede Centro</strong><span>Martes</span></div>
          <div class="grid">
            <span></span><b>Pablo</b><b>Laura</b><b>Sofía</b>
            <span class="t">9:00</span><i class="ink">Corte</i><i></i><i class="haze">Uñas</i>
            <span class="t">10:00</span><i></i><i class="haze">Color</i><i></i>
            <span class="t">11:00</span><i class="free">Libre</i><i class="haze">Color</i><i class="ink">Barba</i>
          </div>
        </div>
        <div class="queue"><strong><span class="dot ok"></span>Fila de hoy: poca espera</strong>
          <p>3 personas antes que tú · te toca hacia las 10:40</p></div>
        <div class="code"><span>Tu código de llegada</span><strong>K7Q2PX</strong></div>
      </div>
      <p class="sample">Agenda, fila y código son ejemplos ilustrativos.</p>
    </section>

    <section class="search" aria-labelledby="h-buscar">
      <h2 id="h-buscar">Encuentra barberías, salones y profesionales cerca de ti</h2>
      <form role="search" (submit)="$event.preventDefault(); search()">
        <label for="home-q" class="sr-only">Qué buscas</label>
        <input id="home-q" name="q" [(ngModel)]="query" maxlength="100" placeholder="Corte, color, uñas, barbería…">
        <button type="submit" class="accent">Buscar</button>
      </form>
    </section>

    <section class="block" aria-labelledby="h-quien">
      <h2 id="h-quien" class="big-title">Una sola plataforma, tres formas de usarla</h2>
      <p class="sub">Un cliente también puede volverse profesional o registrar su negocio con la misma cuenta.</p>
      <div class="audiences">
        @for (a of audiences; track a.title) {
          <article [class]="'aud ' + a.tone">
            <h3>{{ a.title }}</h3>
            <p>{{ a.lead }}</p>
            <ul>@for (it of a.items; track it) {<li>{{ it }}</li>}</ul>
            <a [routerLink]="a.link" class="button">{{ a.cta }}</a>
          </article>
        }
      </div>
    </section>

    <section class="block" aria-labelledby="h-pasos">
      <h2 id="h-pasos" class="big-title">Así funciona para el cliente</h2>
      <ol class="steps">
        @for (s of steps; track s.title; let i = $index) {
          <li><span class="num" aria-hidden="true">{{ i + 1 }}</span><h3>{{ s.title }}</h3><p>{{ s.text }}</p></li>
        }
      </ol>
    </section>

    <section class="block features-band" aria-labelledby="h-funciones">
      <h2 id="h-funciones" class="big-title">Todo lo que tu negocio necesita para el día a día</h2>
      <p class="sub">Funciona en el navegador y en la app. No hay que instalar nada en el local.</p>
      <div class="features">
        @for (f of features; track f.title) {
          <div class="feature"><h3>{{ f.title }}</h3><p>{{ f.text }}</p></div>
        }
      </div>
    </section>

    <section id="planes" class="plans" aria-labelledby="h-planes">
      <div>
        <h2 id="h-planes">Empieza gratis. Paga solo cuando crezcas.</h2>
        <p>Sin tarjeta de crédito ni permanencia. Los planes pagos se pagan mes a mes por PSE.</p>
      </div>
      <div class="plan-cards">
        <div class="plan"><span>Profesionales</span><strong>Desde $0</strong><small>Free, Basic y Pro</small>
          <a routerLink="/empezar">Crear mi perfil profesional</a></div>
        <div class="plan"><span>Negocios</span><strong>Desde $0</strong><small>Free, Basic, Pro y Enterprise</small>
          <a routerLink="/empezar">Registrar mi negocio</a></div>
      </div>
    </section>

    <section id="ayuda" class="help" aria-labelledby="h-ayuda">
      <div class="help-text">
        <h2 id="h-ayuda" class="big-title">Resolvemos tus dudas antes de empezar</h2>
        <p class="sub">¿No encuentras tu respuesta? Escríbenos y una persona te asesora para reservar, abrir tu agenda o
          configurar tu negocio.</p>
        <div class="cta">
          @if (whatsapp(); as wa) {
            <a [href]="wa" target="_blank" rel="noopener" class="button whatsapp big" data-testid="whatsapp">Escríbenos por WhatsApp</a>
          }
          @if (contactEmail(); as email) {
            <a [href]="'mailto:' + email" class="button secondary big">Escribir a {{ email }}</a>
          }
        </div>
      </div>
      <div class="faq">
        <div role="tablist" aria-label="Preguntas por tipo de cuenta">
          @for (t of audiencesTabs; track t.id) {
            <button type="button" role="tab" [attr.aria-selected]="tab() === t.id" (click)="tab.set(t.id)">{{ t.label }}</button>
          }
        </div>
        <div class="faq-list" role="tabpanel">
          @for (f of faq(); track f.q) {
            <details><summary>{{ f.q }}<span class="plus" aria-hidden="true">+</span></summary><p>{{ f.a }}</p></details>
          }
        </div>
      </div>
    </section>
  `,
  styles: `
    :host { display: block; }
    .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
    .button.big { padding: .9rem 1.4rem; font-size: 1rem; }
    .button.whatsapp { background: #1f7a4a; color: #fff; } .button.whatsapp:hover { background: #17633b; color: #fff; }
    .big-title { font-size: clamp(1.8rem, 1.2rem + 2vw, 2.6rem); letter-spacing: -.035em; line-height: 1.05; margin: 0 0 .6rem; }
    .sub { color: var(--sm-muted); font-size: 1.08rem; max-width: 42rem; margin-bottom: 1.8rem; }
    .block { padding: 3.5rem 0 1rem; }

    .hero { display: flex; flex-wrap: wrap; gap: 2.5rem 3rem; align-items: center; padding: 1.5rem 0 2.5rem; }
    .hero-text { flex: 1 1 26rem; min-width: 0; }
    .pill { display: inline-block; padding: .35rem .9rem; border-radius: 999px; background: var(--sm-accent-soft); color: var(--sm-accent-dark); font-weight: 700; font-size: .88rem; margin-bottom: 1rem; }
    .hero h1 { font-size: clamp(2.3rem, 1.3rem + 3.6vw, 3.8rem); line-height: 1.02; letter-spacing: -.04em; font-weight: 800; margin: 0 0 1.1rem; }
    .lead { font-size: 1.15rem; color: var(--sm-muted); max-width: 35rem; margin-bottom: 1.7rem; }
    .cta { display: flex; flex-wrap: wrap; gap: .6rem; }
    .checks { list-style: none; padding: 0; margin: 1.6rem 0 0; display: flex; flex-wrap: wrap; gap: .5rem 1.4rem; color: var(--sm-muted); font-weight: 600; }
    .checks li::before { content: '✓'; color: var(--sm-success); font-weight: 800; margin-right: .45rem; }

    .hero-art { flex: 1 1 26rem; min-width: 0; position: relative; min-height: 28rem; }
    .backdrop { position: absolute; inset: 1.2rem 0 0 2.5rem; border-radius: 2.2rem; background: linear-gradient(150deg, var(--sm-accent), var(--sm-ink)); }
    .agenda { position: relative; margin: 3.2rem 1.5rem 0 4.5rem; background: #fff; border-radius: 1.5rem; padding: 1.2rem; box-shadow: 0 30px 60px -30px rgb(16 32 42 / .6); }
    .agenda-head { display: flex; justify-content: space-between; margin-bottom: .8rem; font-size: .95rem; } .agenda-head span { color: var(--sm-muted); font-size: .85rem; }
    .grid { display: grid; grid-template-columns: 3.2rem repeat(3, minmax(0, 1fr)); gap: .35rem; font-size: .82rem; }
    .grid b { text-align: center; } .grid .t { color: var(--sm-muted); align-self: center; }
    .grid i { font-style: normal; font-weight: 600; border-radius: .55rem; padding: .5rem; background: var(--sm-surface-soft); min-height: 1.2rem; }
    .grid i.ink { background: var(--sm-ink); color: #fff; } .grid i.haze { background: var(--sm-accent-soft); color: var(--sm-accent-dark); }
    .grid i.free { background: var(--sm-sage-soft); color: var(--sm-success); }
    .queue, .code { position: absolute; background: #fff; border-radius: 1.2rem; padding: 1rem 1.1rem; box-shadow: 0 24px 50px -24px rgb(16 32 42 / .55); }
    .queue { left: 0; bottom: 1rem; width: 15.5rem; } .queue strong { display: flex; align-items: center; gap: .5rem; }
    .queue .dot { width: .75rem; height: .75rem; } .queue p { margin: .4rem 0 0; color: var(--sm-muted); font-size: .9rem; }
    .code { right: 0; bottom: 4.5rem; text-align: center; } .code span { display: block; font-size: .8rem; color: var(--sm-muted); font-weight: 600; }
    .code strong { font-size: 1.6rem; letter-spacing: .12em; }
    .sample { flex: 1 1 100%; margin: 0; font-size: .8rem; color: var(--sm-faint); }

    .search { background: var(--sm-ink); color: #fff; border-radius: 2rem; padding: 2rem; display: flex; flex-wrap: wrap; gap: 1.2rem 2.5rem; align-items: center; }
    .search h2 { color: #fff; margin: 0; flex: 1 1 20rem; font-size: clamp(1.4rem, 1rem + 1.2vw, 1.9rem); }
    .search form { flex: 1 1 28rem; display: flex; gap: .5rem; background: #fff; padding: .45rem; border-radius: 999px; }
    .search input { flex: 1; min-width: 0; border: 0 !important; border-radius: 999px !important; font-size: 1rem; color: var(--sm-ink); }
    .search input::placeholder { color: var(--sm-muted); }
    .search button { padding: .75rem 1.5rem; }

    .audiences { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 1fr)); gap: 1.1rem; }
    .aud { border-radius: 1.8rem; padding: 1.75rem; display: flex; flex-direction: column; gap: .8rem; box-shadow: var(--sm-shadow); }
    .aud h3 { margin: 0; font-size: 1.6rem; color: inherit; } .aud p { margin: 0; opacity: .85; }
    .aud ul { list-style: none; padding: 0; margin: 0; display: grid; gap: .55rem; flex: 1; }
    .aud li::before { content: '✓'; font-weight: 800; margin-right: .55rem; }
    .aud .button { align-self: flex-start; }
    .aud.paper { background: #fff; } .aud.paper .button { background: var(--sm-accent); }
    .aud.haze { background: var(--sm-accent-soft); }
    .aud.ink { background: var(--sm-ink); color: #fff; } .aud.ink .button { background: #9fd3cf; color: var(--sm-ink); }

    .steps { list-style: none; padding: 0; margin: 1.2rem 0 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr)); gap: 1.1rem; }
    .steps li { background: #fff; border-radius: 1.5rem; padding: 1.6rem; box-shadow: var(--sm-shadow); }
    .steps .num { width: 3rem; height: 3rem; border-radius: .9rem; background: var(--sm-accent-soft); color: var(--sm-accent-dark); display: grid; place-items: center; font-weight: 800; font-size: 1.2rem; }
    .steps h3 { margin: 1rem 0 .4rem; } .steps p { margin: 0; color: var(--sm-muted); }

    .features { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr)); gap: .9rem; }
    .feature { background: rgb(255 255 255 / .8); border: 1px solid #fff; border-radius: 1.25rem; padding: 1.3rem; }
    .feature h3 { margin: 0 0 .35rem; font-size: 1.08rem; } .feature p { margin: 0; color: var(--sm-muted); font-size: .95rem; }

    .plans { margin-top: 3.5rem; background: linear-gradient(140deg, var(--sm-accent), var(--sm-ink)); color: #fff; border-radius: 2.2rem; padding: clamp(1.6rem, 4vw, 3rem);
      display: flex; flex-wrap: wrap; gap: 2rem; align-items: center; }
    .plans > div:first-child { flex: 1 1 22rem; } .plans h2 { color: #fff; font-size: clamp(1.7rem, 1.1rem + 2vw, 2.5rem); margin: 0 0 .7rem; }
    .plans p { color: var(--sm-accent-soft); margin: 0; }
    .plan-cards { flex: 1 1 24rem; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr)); gap: .9rem; }
    .plan { background: #fff; color: var(--sm-ink); border-radius: 1.4rem; padding: 1.3rem; display: flex; flex-direction: column; gap: .2rem; }
    .plan span { font-weight: 700; color: var(--sm-muted); } .plan strong { font-size: 1.9rem; } .plan small { color: var(--sm-muted); margin-bottom: .6rem; }
    .plan a { font-weight: 700; }

    .help { display: flex; flex-wrap: wrap; gap: 2.5rem 3.5rem; padding: 4rem 0 1rem; scroll-margin-top: 6rem; }
    .help-text { flex: 1 1 20rem; min-width: 0; } .faq { flex: 1.4 1 30rem; min-width: 0; }
    .faq [role='tablist'] { margin-bottom: .9rem; } .faq [role='tab'] { min-height: 2.75rem; padding: .55rem 1.2rem; }
    .faq-list { background: #fff; border-radius: 1.5rem; padding: .3rem 1.4rem; box-shadow: var(--sm-shadow); }
    details { border-bottom: 1px solid var(--sm-line); } details:last-child { border-bottom: 0; }
    summary { list-style: none; cursor: pointer; display: flex; justify-content: space-between; align-items: center; gap: 1rem; padding: 1rem 0; font-weight: 700; font-size: 1.05rem; }
    summary::-webkit-details-marker { display: none; }
    .plus { flex: none; width: 1.9rem; height: 1.9rem; border-radius: 50%; background: var(--sm-surface-soft); display: grid; place-items: center; font-size: 1.2rem; transition: transform .2s; }
    details[open] .plus { transform: rotate(45deg); }
    details p { color: var(--sm-muted); margin: 0 0 1rem; max-width: 40rem; }
    #planes { scroll-margin-top: 6rem; }
    @media (prefers-reduced-motion: reduce) { .plus { transition: none; } }
    /* En el teléfono las tarjetas del ejemplo se apilan para no taparse. */
    @media (max-width: 640px) {
      .hero-art { min-height: 0; display: grid; gap: .8rem; padding: 1.2rem; }
      .backdrop { inset: 0; }
      .agenda, .queue, .code { position: relative; margin: 0; left: auto; right: auto; bottom: auto; width: auto; }
    }
  `,
})
export class Home {
  private readonly router = inject(Router);
  private readonly http = inject(HttpClient);

  protected query = '';
  protected readonly tab = signal<FaqAudience>('clientes');
  protected readonly audiencesTabs = FAQ_AUDIENCES;
  protected readonly faq = computed(() => FAQ[this.tab()]);

  protected readonly whatsapp = signal(whatsappLink(SUPPORT_WHATSAPP, 'Hola, quiero información sobre StyleMap.'));
  /** Correo de contacto que publica el backend (el mismo de la política de datos). */
  private readonly legal = rxResource({
    stream: () => this.http.get<{ contactEmail: string | null }>('/api/v1/public/legal').pipe(catchError(() => of(null))),
  });
  protected readonly contactEmail = computed(() => this.legal.value()?.contactEmail ?? null);

  protected search(): void {
    const q = this.query.trim();
    void this.router.navigate(['/explorar'], q ? { queryParams: { q } } : {});
  }

  protected readonly audiences: Audience[] = [
    { title: 'Clientes', lead: 'Reserva o toma turno sin llamar ni esperar.', tone: 'paper', cta: 'Explorar', link: '/explorar',
      items: ['Horas libres reales por sede y profesional', 'Fila virtual con hora aproximada', 'Recordatorios y avisos de cambios', 'Reseñas de clientes atendidos'] },
    { title: 'Profesionales', lead: 'Tu perfil, tu agenda y tus clientes, trabajes donde trabajes.', tone: 'haze', cta: 'Crear mi perfil', link: '/empezar',
      items: ['Agenda independiente a domicilio o en tu lugar', 'Una agenda por cada negocio donde trabajas', 'Portafolio y experiencia verificada', 'Tu enlace y QR para compartir'] },
    { title: 'Negocios', lead: 'Agenda, fila y equipo de todas tus sedes en un solo lugar.', tone: 'ink', cta: 'Registrar mi negocio', link: '/empezar',
      items: ['Reservas en línea y fila del día por sede', 'Precios y duración por sede y profesional', 'QR, enlace corto y afiche para imprimir', 'Métricas de atención y reseñas'] },
  ];

  protected readonly steps = [
    { title: 'Elige', text: 'Busca por servicio o ciudad, mira reseñas y escoge sede, profesional y hora libre. O toma turno en la fila de hoy.' },
    { title: 'Llega con tu código', text: 'Te recordamos la cita. Al llegar muestras tu código de 6 letras y te atienden sin buscarte en una lista.' },
    { title: 'Califica', text: 'Después de tu servicio dejas tu reseña. Solo opinan quienes fueron atendidos.' },
  ];

  protected readonly features = [
    { title: 'Agenda por sede', text: 'Jornadas, bloqueos, ausencias y cierres, con el calendario de cada profesional.' },
    { title: 'Reservas en línea', text: 'El cliente solo ve horas libres reales y el sistema evita la doble reserva.' },
    { title: 'Fila virtual del día', text: 'Semáforo de espera, hora aproximada, lista de espera y filas por tipo de servicio.' },
    { title: 'Código de llegada', text: 'Recibe cada cita o turno con un código y mide el tiempo real de cada servicio.' },
    { title: 'Equipo y catálogo', text: 'Vincula profesionales y define servicios con precio y duración por sede.' },
    { title: 'QR y enlace corto', text: 'Un enlace por sede con QR de reservas y de fila, y afiche listo para imprimir.' },
    { title: 'Reseñas verificadas', text: 'Calificaciones de clientes atendidos, con respuesta del negocio.' },
    { title: 'Avisos y recordatorios', text: 'En la app, por correo y notificaciones push.' },
  ];
}
