import { Component, signal } from '@angular/core';
import { ModerationPage } from '../marketplace/moderation-page';
import { PlatformPlans } from './platform-plans';
import { PlatformOutbox } from './platform-outbox';
import { PlatformBranches } from './platform-branches';
import { PlatformFeedback } from './platform-feedback';

/** Área de plataforma: moderación de reseñas, planes y estado de las notificaciones. */
@Component({
  selector: 'app-platform-page',
  imports: [ModerationPage, PlatformPlans, PlatformOutbox, PlatformBranches, PlatformFeedback],
  template: `
    <div class="tabs" role="tablist" aria-label="Secciones de plataforma">
      @for (t of tabs; track t.id) {
        <button type="button" role="tab" [attr.aria-selected]="tab() === t.id" [class.secondary]="tab() !== t.id"
          (click)="tab.set(t.id)">{{ t.label }}</button>
      }
    </div>
    @switch (tab()) {
      @case ('moderation') { <app-moderation-page /> }
      @case ('plans') { <h1>Plataforma · Planes</h1><app-platform-plans /> }
      @case ('outbox') { <h1>Plataforma · Notificaciones</h1><app-platform-outbox /> }
      @case ('branches') { <h1>Plataforma · Sedes cerradas</h1><app-platform-branches /> }
      @case ('feedback') { <h1>Plataforma · Comentarios y fallas</h1><app-platform-feedback /> }
    }
  `,
  styles: `.tabs { display: flex; gap: .4rem; margin-bottom: 1rem; flex-wrap: wrap; }`,
})
export class PlatformPage {
  protected readonly tabs = [
    { id: 'moderation', label: 'Moderación de reseñas' },
    { id: 'plans', label: 'Planes' },
    { id: 'outbox', label: 'Notificaciones' },
    { id: 'branches', label: 'Sedes cerradas' },
    { id: 'feedback', label: 'Comentarios y fallas' },
  ] as const;
  protected readonly tab = signal<'moderation' | 'plans' | 'outbox' | 'branches' | 'feedback'>('moderation');
}
