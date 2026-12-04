import { Component, inject } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive, Router } from '@angular/router';
import { AuthService } from './core/auth.service';
import { SelectionService } from './core/selection.service';
import { TravelIcon } from './shared/travel-icon';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, TravelIcon],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  readonly router = inject(Router);
  get currentUrl() { return this.router.url; }
  readonly auth = inject(AuthService);
  readonly selection = inject(SelectionService);
  skipNavigation(event: Event) { event.preventDefault(); document.getElementById('main')?.focus(); }
}
