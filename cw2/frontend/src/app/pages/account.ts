import { Component, DestroyRef, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '../core/auth.service';
import { errorMessage } from '../core/remote';
@Component({ selector: 'app-account', imports: [RouterLink], template: `
  <section class="page-intro compact"><div><p class="section-label">Your account</p><h1>{{ auth.user()?.display_name }}, good to see you.</h1><p>Your contributions stay connected to your account. Open a place to edit or delete your own reviews.</p></div></section>
  <section class="account-panel"><h2>Account details</h2><dl class="facts-grid"><div><dt>Username</dt><dd>{{ auth.user()?.username }}</dd></div><div><dt>Role</dt><dd>{{ auth.user()?.role === 'admin' ? 'Administrator' : 'Traveller' }}</dd></div></dl><div class="actions"><a class="button" routerLink="/explore">Find a place to review</a><button class="secondary" (click)="logout()" [disabled]="pending()">{{ pending() ? 'Signing out…' : 'Sign out' }}</button></div>@if (error()) { <p class="error" role="alert">{{ error() }}</p> }</section>
` })
export class AccountPage {
  readonly auth = inject(AuthService); private readonly router = inject(Router); private readonly destroy = inject(DestroyRef);
  readonly pending = signal(false); readonly error = signal('');
  logout() { if (this.pending()) return; this.pending.set(true); this.auth.logout().pipe(takeUntilDestroyed(this.destroy)).subscribe({
    next: () => void this.router.navigate(['/explore']), error: error => { this.pending.set(false); this.error.set(errorMessage(error)); },
  }); }
}
