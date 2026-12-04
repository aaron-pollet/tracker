import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { AuthService } from './core/auth.service';
import { Login } from './login';
import { Shell } from './shell';

/**
 * Nothing but the sign-in screen until you're signed in.
 * The tracker (and its store, which loads your log) is only created once you are.
 */
@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Login, Shell],
  template: `
    @if (auth.signedIn()) {
      <app-shell />
    } @else {
      <app-login />
    }
  `,
})
export class App {
  protected readonly auth = inject(AuthService);
}
