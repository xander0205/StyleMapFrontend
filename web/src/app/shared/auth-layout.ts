import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

/**
 * Pantallas de entrada (ingresar, crear cuenta, empezar): a un lado un panel visual de StyleMap y al otro un formulario
 * simple. En pantallas angostas el panel visual se oculta y queda solo el formulario.
 */
@Component({
  selector: 'app-auth-layout',
  imports: [RouterLink],
  template: `
    <div class="split">
      <aside class="visual" aria-hidden="true">
        <p class="kicker">{{ kicker() }}</p>
        <h2>{{ lead() }} <em>{{ accent() }}</em></h2>
        <p class="sub">{{ sub() }}</p>
        <div class="phone">
          <div class="notch"></div>
          <div class="screen">
            <div class="search"><span>⌕</span> Corte en Cartagena</div>
            <div class="mini">
              <div class="logo">TY</div>
              <div><b>Turno Ya · Galerías</b><small>Bogotá, D.C. · ★ 4.9</small></div>
            </div>
            <div class="light"><i></i>Fila de hoy: disponibilidad amplia</div>
            <div class="mini pro">
              <div class="face"></div>
              <div><b>Pablo Barbero</b><small>Barbero y colorista</small></div>
            </div>
            <div class="btns"><span class="b1">Tomar turno</span><span class="b2">Llegar sin cita</span></div>
          </div>
        </div>
        <div class="bubble bell">🔔<span>1</span></div>
        <div class="bubble ok">✓ Turno #12 · 10:30</div>
      </aside>
      <section class="panel">
        <a routerLink="/" class="brand" aria-label="StyleMap, inicio">
          <svg class="pin" viewBox="0 0 64 64" aria-hidden="true"><path d="M32 3c-12.7 0-23 10-23 22.6C9 41 32 61 32 61s23-20 23-35.4C55 13 44.7 3 32 3Z" fill="var(--sm-accent)"/><path d="M32 12c1.3 7.2 4.2 10.3 11.5 11.8-7.3 1.5-10.2 4.6-11.5 11.8-1.3-7.2-4.2-10.3-11.5-11.8C27.8 22.3 30.7 19.2 32 12Z" fill="#fff"/><circle cx="44" cy="12" r="3" fill="#fff" opacity=".9"/></svg>StyleMap
        </a>
        <div class="body"><ng-content /></div>
        <div class="foot"><ng-content select="[foot]" /></div>
      </section>
    </div>
  `,
  styles: `
    :host { display: block; }
    .split { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); min-height: 100vh; }
    .visual { position: relative; overflow: hidden; padding: 4rem 3.5rem; color: var(--sm-ink);
      background: radial-gradient(70% 55% at 85% 95%, #9fd3cf 0, transparent 70%), radial-gradient(60% 50% at 0% 100%, #1f6f78 0, transparent 70%),
        linear-gradient(180deg, #ffffff 0%, #eef8f8 55%, #cfeceb 100%); }
    .kicker { font-weight: 700; color: var(--sm-accent-dark); letter-spacing: .02em; margin: 0 0 .75rem; }
    .visual h2 { font-size: clamp(2.2rem, 3.6vw, 3.3rem); line-height: 1.02; letter-spacing: -.04em; margin: 0; max-width: 30rem; font-weight: 800; }
    .visual h2 em { font-style: normal; color: var(--sm-accent); }
    .sub { font-size: 1.15rem; color: var(--sm-muted); max-width: 26rem; margin: 1rem 0 0; }
    .phone { position: absolute; left: 3.5rem; bottom: -5rem; width: 17rem; height: 30rem; border-radius: 2.6rem; background: #10202a; padding: .7rem;
      box-shadow: 0 40px 80px -30px rgb(16 32 42 / .6); transform: rotate(-4deg); }
    .notch { width: 5.5rem; height: 1.2rem; background: #10202a; border-radius: 0 0 .8rem .8rem; margin: 0 auto -1.2rem; position: relative; z-index: 1; }
    .screen { background: #f4fbfb; border-radius: 2rem; height: 100%; padding: 2rem .9rem .9rem; display: grid; align-content: start; gap: .65rem; font-size: .78rem; }
    .search { background: #fff; border-radius: 999px; padding: .55rem .8rem; color: var(--sm-muted); box-shadow: 0 2px 8px rgb(16 32 42 / .08); }
    .mini { display: flex; gap: .6rem; align-items: center; background: #fff; border-radius: 1rem; padding: .6rem; box-shadow: 0 2px 8px rgb(16 32 42 / .08); }
    .mini b { display: block; font-size: .82rem; } .mini small { color: var(--sm-muted); }
    .logo { width: 2.3rem; height: 2.3rem; border-radius: .65rem; background: #e08a3c; color: #fff; font-weight: 800; display: grid; place-items: center; }
    .face { width: 2.3rem; height: 2.3rem; border-radius: 50%; background: radial-gradient(circle at 50% 38%, #c68642 0 30%, transparent 31%), radial-gradient(circle at 50% 110%, #1f6f78 0 48%, transparent 49%), #f5e3cf; }
    .light { display: flex; gap: .45rem; align-items: center; background: #e6f4ec; color: #1d5a39; border: 1px solid #b7dfc7; border-radius: 999px; padding: .35rem .7rem; font-weight: 600; }
    .light i { width: .55rem; height: .55rem; border-radius: 50%; background: #2c7a4f; }
    .btns { display: flex; gap: .4rem; } .btns span { border-radius: 999px; padding: .45rem .7rem; font-weight: 700; }
    .b1 { background: #10202a; color: #fff; } .b2 { background: #fff; border: 1px solid #d5dbe0; }
    .bubble { position: absolute; background: #fff; border-radius: 999px; box-shadow: 0 14px 30px -14px rgb(16 32 42 / .5); font-weight: 700; }
    .bell { left: 22rem; bottom: 12rem; width: 4.2rem; height: 4.2rem; display: grid; place-items: center; font-size: 1.6rem; }
    .bell span { position: absolute; top: .1rem; right: .1rem; background: #10202a; color: #fff; font-size: .7rem; width: 1.2rem; height: 1.2rem; border-radius: 50%; display: grid; place-items: center; }
    .ok { left: 22rem; bottom: 6rem; padding: .7rem 1rem; color: var(--sm-accent-dark); }
    .panel { display: flex; flex-direction: column; padding: 2rem clamp(1.25rem, 5vw, 4rem); background: var(--sm-paper); }
    .brand { display: inline-flex; align-items: center; gap: .5rem; align-self: center; color: var(--sm-ink); text-decoration: none; font-weight: 800; font-size: 1.6rem; letter-spacing: -.03em; margin-top: 2rem; }
    .pin { width: 2.3rem; height: 2.3rem; }
    .body { width: 100%; max-width: 25rem; margin: 1.5rem auto 0; flex: 1; }
    .foot { text-align: center; color: var(--sm-muted); font-size: .95rem; padding-top: 1.5rem; }
    @media (max-width: 900px) {
      .split { grid-template-columns: 1fr; }
      .visual { display: none; }
      .brand { margin-top: .5rem; }
    }
  `,
})
export class AuthLayout {
  readonly kicker = input('StyleMap');
  readonly lead = input('Tu look, tu hora,');
  readonly accent = input('cerca de ti.');
  readonly sub = input('Barberías, salones, spas y profesionales independientes en un solo lugar.');
}
