import { Component, computed, inject, input, linkedSignal, signal, viewChild } from '@angular/core';
import { map, Observable } from 'rxjs';
import { rxResource } from '@angular/core/rxjs-interop';
import { ScheduleApi } from '../business/schedule-api';
import { ClientDialog } from '../../shared/client-dialog';
import { addDays, AgendaEntry, AgendaView, localDate, localHm, mondayOf, WEEKDAYS } from '../../core/api/api.models';

interface Ctx {
  id: string;
  name: string;
  independent: boolean;
  tone: number;
}

interface Block {
  entry: AgendaEntry;
  top: number;
  height: number;
  band: boolean;
  tone: number;
  title: string;
  label: string;
}

const KIND_LABEL: Record<string, string> = {
  WORK_SHIFT: 'Jornada',
  AVAILABILITY_RULE: 'Disponible',
  AVAILABILITY_EXTRA: 'Disponible (puntual)',
  BLOCK: 'Bloqueo',
  TIME_OFF: 'Ausencia',
  CLOSURE: 'Cierre de sede',
  APPOINTMENT: 'Cita',
  QUEUE_TICKET: 'Turno de fila',
};

/** Cierres de sede: aplican a todos los profesionales, se ven en todas las pestañas. */
const CLOSURE_CTX = '__sede__';

/** Píxeles por hora del calendario. */
const HOUR = 52;

/**
 * Calendario semanal PRIVADO del profesional, con una pestaña por cada negocio donde trabaja y otra para su espacio
 * independiente (más "Todas" para ver los cruces). Las jornadas y la disponibilidad se ven como franjas claras; las
 * citas y turnos, como bloques sólidos. Ningún negocio ve esta vista.
 */
@Component({
  selector: 'app-agenda-calendar',
  imports: [ClientDialog],
  template: `
    <div class="bar">
      <div class="tabs" role="tablist" aria-label="Agendas">
        <button type="button" role="tab" [attr.aria-selected]="tab() === 'ALL'" (click)="tab.set('ALL')">{{ branch() ? 'Toda la sede' : 'Todas' }}</button>
        @for (c of contexts(); track c.id) {
          <button type="button" role="tab" [attr.aria-selected]="tab() === c.id" (click)="tab.set(c.id)" [attr.data-tone]="c.tone">
            <i class="sw" [attr.data-tone]="c.tone" aria-hidden="true"></i>{{ c.independent && !branch() ? 'Independiente' : c.name }}
          </button>
        }
      </div>
      <div class="week" role="group" aria-label="Semana">
        <button type="button" class="secondary" (click)="week.set(addDays(week(), -7))" aria-label="Semana anterior">←</button>
        <span>{{ weekLabel() }}</span>
        <button type="button" class="secondary" (click)="week.set(addDays(week(), 7))" aria-label="Semana siguiente">→</button>
        <button type="button" class="secondary" (click)="week.set(mondayOf(today))">Hoy</button>
      </div>
    </div>

    @if (agenda.isLoading()) { <p>Cargando agenda…</p> }
    @if (agenda.error()) { <p role="alert" class="error">No se pudo cargar tu agenda.</p> }
    @if (agenda.value(); as a) {
      @if (tab() === 'ALL' && a.warnings.length) {
        <div class="warn" role="note" data-testid="overlap-warnings">
          <strong>Cruces entre tus agendas (solo tú los ves):</strong>
          <ul>
            @for (w of a.warnings; track $index) {
              <li>{{ dayName(localDate(w.startsAt)) }} {{ localHm(w.startsAt) }}–{{ localHm(w.endsAt) }}: {{ w.firstContext }} y {{ w.secondContext }}</li>
            }
          </ul>
        </div>
      }
      <div class="scroll">
        <div class="cal" role="group" [attr.aria-label]="'Calendario ' + weekLabel()" data-testid="agenda-calendar">
          <div class="corner"></div>
          @for (d of days(); track d.date) {
            <div class="dayhead" [class.today]="d.date === todayIso">{{ d.short }} <b>{{ d.date.substring(8) }}</b></div>
          }
          <div class="hours" [style.height.px]="height()">
            @for (h of hours(); track h) { <span [style.top.px]="(h - range().from) * hourPx">{{ h }}:00</span> }
          </div>
          @for (d of days(); track d.date) {
            <div class="day" [class.today]="d.date === todayIso" [style.height.px]="height()" [style.background-size]="'100% ' + hourPx + 'px'">
              @for (b of d.blocks; track $index) {
                <div class="blk" [class.band]="b.band" [class.open]="!!b.entry.sourceId" [attr.data-kind]="b.entry.kind" [attr.data-tone]="b.tone"
                  [style.top.px]="b.top" [style.height.px]="b.height" [attr.title]="b.title" tabindex="0"
                  [attr.aria-label]="b.entry.sourceId ? b.title + '. Ver cliente' : b.title" [attr.role]="b.entry.sourceId ? 'button' : null"
                  (click)="openEntry(b.entry)" (keydown.enter)="openEntry(b.entry)" (keydown.space)="$event.preventDefault(); openEntry(b.entry)">
                  @if (b.height >= 18) { <span class="t">{{ localHm(b.entry.startsAt) }}</span> }
                  @if (b.height >= 34 || !b.band) { <span class="l">{{ b.label }}</span> }
                </div>
              }
            </div>
          }
        </div>
      </div>
      <p class="legend">
        <span><i class="lg band"></i>Jornada o disponibilidad</span>
        <span><i class="lg appt"></i>Cita</span>
        <span><i class="lg queue"></i>Turno de fila</span>
        <span><i class="lg off"></i>Bloqueo, ausencia o cierre</span>
      </p>
      @if (!visible().length) { <p class="muted">Nada programado esta semana en esta agenda.</p> }
      <p class="muted small">Toca una cita o un turno para ver quién es el cliente. {{ a.notice }}</p>
    }
    <app-client-dialog #client />
  `,
  styles: `
    :host { display: block; }
    .bar { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .75rem; align-items: center; margin-bottom: .75rem; }
    .tabs { display: flex; flex-wrap: wrap; gap: .25rem; border-bottom: 1px solid var(--sm-line); }
    .tabs button { font: inherit; font-weight: 600; padding: .5rem .85rem; border: 1px solid transparent; border-bottom: 0; border-radius: .7rem .7rem 0 0;
      background: transparent; color: var(--sm-muted); cursor: pointer; display: inline-flex; align-items: center; gap: .4rem; margin-bottom: -1px; box-shadow: none; }
    .tabs button[aria-selected='true'] { background: var(--sm-paper); color: var(--sm-ink); border-color: var(--sm-line); border-top: 3px solid var(--sm-primary); }
    .week { display: flex; gap: .4rem; align-items: center; }
    .week span { font-weight: 600; min-width: 11rem; text-align: center; }
    .week button { padding: .35rem .7rem; }
    .scroll { overflow-x: auto; background: var(--sm-paper); border-radius: 1rem; box-shadow: var(--sm-shadow); padding: .5rem; }
    .cal { display: grid; grid-template-columns: 3.2rem repeat(7, minmax(6.5rem, 1fr)); min-width: 50rem; }
    .dayhead { text-align: center; padding: .4rem 0; font-size: .85rem; color: var(--sm-muted); border-bottom: 1px solid var(--sm-line); }
    .dayhead b { display: block; font-size: 1.15rem; color: var(--sm-ink); }
    .dayhead.today b { color: #fff; background: var(--sm-primary); border-radius: 999px; width: 2rem; margin: .1rem auto 0; }
    .hours { position: relative; } .hours span { position: absolute; right: .4rem; transform: translateY(-50%); font-size: .72rem; color: var(--sm-muted); }
    .day { position: relative; border-left: 1px solid var(--sm-line);
      background-image: linear-gradient(to bottom, var(--sm-line) 1px, transparent 1px); }
    .day.today { background-color: #f3fafa; }
    .blk { position: absolute; left: 3px; right: 3px; border-radius: .45rem; padding: .15rem .35rem; font-size: .72rem; line-height: 1.15;
      overflow: hidden; color: #fff; box-shadow: 0 1px 2px rgb(16 32 42 / .2); z-index: 2; }
    .blk:focus-visible { outline: 3px solid var(--sm-ink); outline-offset: 1px; }
    .blk.open { cursor: pointer; } .blk.open:hover { filter: brightness(1.08); }
    .blk .t { font-weight: 700; display: block; } .blk .l { display: block; }
    .blk.band { z-index: 1; color: var(--sm-ink); box-shadow: none; border: 1px dashed rgb(31 111 120 / .45); background: rgb(159 211 207 / .32); }
    .blk[data-kind='APPOINTMENT'] { background: #1f6f78; }
    .blk[data-kind='QUEUE_TICKET'] { background: #d69e2e; color: #10202a; }
    .blk[data-kind='BLOCK'], .blk[data-kind='TIME_OFF'], .blk[data-kind='CLOSURE'] {
      background: repeating-linear-gradient(135deg, #d5dbe0 0 6px, #eef1f3 6px 12px); color: var(--sm-ink); box-shadow: none; }
    /* En "Todas", una franja de color por agenda. */
    .blk[data-tone='0'] { border-left: 4px solid #1f6f78; } .blk[data-tone='1'] { border-left: 4px solid #8e44ad; }
    .blk[data-tone='2'] { border-left: 4px solid #d35400; } .blk[data-tone='3'] { border-left: 4px solid #2c7a4f; }
    .blk[data-tone='4'] { border-left: 4px solid #2c3e50; }
    .sw { width: .6rem; height: .6rem; border-radius: 50%; }
    .sw[data-tone='0'] { background: #1f6f78; } .sw[data-tone='1'] { background: #8e44ad; } .sw[data-tone='2'] { background: #d35400; }
    .sw[data-tone='3'] { background: #2c7a4f; } .sw[data-tone='4'] { background: #2c3e50; }
    .legend { display: flex; flex-wrap: wrap; gap: .4rem 1rem; font-size: .82rem; color: var(--sm-muted); margin: .6rem 0 0; }
    .legend span { display: inline-flex; align-items: center; gap: .35rem; }
    .lg { width: .9rem; height: .9rem; border-radius: .25rem; display: inline-block; }
    .lg.band { background: rgb(159 211 207 / .5); border: 1px dashed #1f6f78; } .lg.appt { background: #1f6f78; }
    .lg.queue { background: #d69e2e; } .lg.off { background: repeating-linear-gradient(135deg, #d5dbe0 0 3px, #eef1f3 3px 6px); }
    .warn { background: var(--sm-gold-soft); border: 1px solid #e7c873; border-radius: var(--sm-radius); padding: .5rem .8rem; margin-bottom: .75rem; }
    .muted { color: var(--sm-muted); } .small { font-size: .85rem; } .error { color: var(--sm-danger); }
  `,
})
export class AgendaCalendar {
  private readonly api = inject(ScheduleApi);
  protected readonly addDays = addDays;
  protected readonly mondayOf = mondayOf;
  protected readonly localHm = localHm;
  protected readonly localDate = localDate;
  protected readonly hourPx = HOUR;
  protected readonly today = new Date();
  protected readonly todayIso = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(this.today);
  protected readonly week = signal(mondayOf(this.today));
  /** Con sede: calendario de la sede para el negocio, una pestaña por profesional. Sin sede: agenda privada propia. */
  readonly branch = input<string | null>(null);
  protected readonly tab = linkedSignal<string | null, string>({ source: this.branch, computation: () => 'ALL' });

  protected readonly agenda = rxResource({
    params: () => ({ week: this.week(), branch: this.branch() }),
    stream: ({ params }): Observable<AgendaView & { pros?: { userId: string; name: string }[] }> =>
      params.branch
        ? this.api.branchAgenda(params.branch, params.week, addDays(params.week, 6)).pipe(
            map((v) => ({
              from: v.from,
              to: v.to,
              warnings: [],
              notice: v.notice,
              pros: v.professionals,
              entries: v.entries.map((e) => ({
                contextId: e.professionalUserId ?? CLOSURE_CTX,
                contextType: 'BUSINESS_BRANCH' as const,
                contextName: e.professionalName ?? 'Toda la sede',
                kind: e.kind,
                startsAt: e.startsAt,
                endsAt: e.endsAt,
                reason: e.reason,
                sourceId: e.sourceId,
              })),
            })),
          )
        : this.api.myAgenda(params.week, addDays(params.week, 6)),
  });

  /** Una pestaña por negocio (sede) y otra por el espacio independiente, en el orden en que aparecen. */
  protected readonly contexts = computed<Ctx[]>(() => {
    const out: Ctx[] = (this.agenda.value()?.pros ?? []).map((p) => ({ id: p.userId, name: p.name, independent: false, tone: 0 }));
    for (const e of this.agenda.value()?.entries ?? []) {
      if (e.contextId !== CLOSURE_CTX && !out.some((c) => c.id === e.contextId)) {
        out.push({ id: e.contextId, name: e.contextName, independent: e.contextType === 'INDEPENDENT', tone: 0 });
      }
    }
    out.sort((a, b) => Number(a.independent) - Number(b.independent) || a.name.localeCompare(b.name));
    out.forEach((c, i) => (c.tone = i % 5));
    return out;
  });

  protected readonly visible = computed(() =>
    (this.agenda.value()?.entries ?? []).filter((e) => this.tab() === 'ALL' || e.contextId === this.tab() || e.contextId === CLOSURE_CTX),
  );

  /** Horas visibles: de la primera a la última actividad de la semana (mínimo 8:00 a 18:00). */
  protected readonly range = computed(() => {
    let from = 8;
    let to = 18;
    for (const e of this.visible()) {
      from = Math.min(from, Number(localHm(e.startsAt).substring(0, 2)));
      const end = minutesOf(e.endsAt);
      to = Math.max(to, Math.ceil((localDate(e.endsAt) > localDate(e.startsAt) ? 24 * 60 : end) / 60));
    }
    return { from, to: Math.min(24, to) };
  });
  protected readonly height = computed(() => (this.range().to - this.range().from) * HOUR);
  protected readonly hours = computed(() => {
    const out: number[] = [];
    for (let h = this.range().from; h < this.range().to; h++) out.push(h);
    return out;
  });

  protected readonly weekLabel = computed(() => {
    const f = this.week();
    const t = addDays(f, 6);
    return `${Number(f.substring(8))} ${MONTHS[Number(f.substring(5, 7)) - 1]} – ${Number(t.substring(8))} ${MONTHS[Number(t.substring(5, 7)) - 1]} ${t.substring(0, 4)}`;
  });

  protected readonly days = computed(() => {
    const tones = new Map(this.contexts().map((c) => [c.id, c.tone]));
    const showAll = this.tab() === 'ALL';
    const out = [];
    for (let i = 0; i < 7; i++) {
      const date = addDays(this.week(), i);
      const blocks: Block[] = [];
      for (const e of this.visible()) {
        if (localDate(e.startsAt) !== date) continue;
        const independent = e.contextType === 'INDEPENDENT';
        // La franja de trabajo: la jornada en una sede; la disponibilidad publicada en el espacio propio.
        if (e.kind === 'AVAILABILITY_RULE' && !independent) continue;
        const band = e.kind === 'WORK_SHIFT' || e.kind === 'AVAILABILITY_RULE' || e.kind === 'AVAILABILITY_EXTRA';
        const start = minutesOf(e.startsAt);
        const end = localDate(e.endsAt) > date ? 24 * 60 : minutesOf(e.endsAt);
        const kind = KIND_LABEL[e.kind] ?? e.kind;
        const where = independent ? 'Independiente' : e.contextName;
        blocks.push({
          entry: e,
          top: ((start - this.range().from * 60) / 60) * HOUR,
          height: Math.max(14, ((end - start) / 60) * HOUR - 2),
          band,
          tone: showAll ? (tones.get(e.contextId) ?? 0) : -1,
          label: band ? (showAll ? where : kind) : (e.reason ?? kind) + (showAll ? ` · ${where}` : ''),
          title: `${e.reason ?? kind} ${localHm(e.startsAt)}–${localHm(e.endsAt)} · ${where}`,
        });
      }
      blocks.sort((a, b) => Number(b.band) - Number(a.band));
      const weekday = i + 1;
      out.push({ date, short: WEEKDAYS[weekday].substring(0, 3), blocks });
    }
    return out;
  });

  private readonly client = viewChild.required<ClientDialog>('client');

  protected openEntry(e: AgendaEntry): void {
    if (!e.sourceId) return;
    if (e.kind === 'APPOINTMENT') void this.client().openAppointment(e.sourceId);
    else if (e.kind === 'QUEUE_TICKET') void this.client().openTicket(e.sourceId);
  }

  /** Recarga tras publicar o quitar disponibilidad. */
  reload(): void {
    this.agenda.reload();
  }

  protected dayName(date: string): string {
    const weekday = ((new Date(date + 'T00:00:00Z').getUTCDay() + 6) % 7) + 1;
    return `${WEEKDAYS[weekday]} ${Number(date.substring(8))}`;
  }
}

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

function minutesOf(iso: string): number {
  return Number(iso.substring(11, 13)) * 60 + Number(iso.substring(14, 16));
}
