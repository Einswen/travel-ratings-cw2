import { Component, DestroyRef, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { switchMap } from 'rxjs';
import { AuthService, safeReturnUrl } from '../core/auth.service';
import { errorMessage } from '../core/remote';

@Component({ selector: 'app-auth-page', imports: [ReactiveFormsModule, RouterLink], template: `
  <div class="auth-layout"><section><p class="section-label">Make it your journey</p><h1>{{ registering ? 'A place for your perspective.' : 'Welcome back, traveller.' }}</h1><p>Sign in to share a visit and manage your own reviews. Exploring and comparing places stays open to everyone.</p><div class="auth-art" aria-hidden="true"><span>Explore.</span><span>Compare.</span><span>Contribute. ↗</span></div></section>
  <section class="auth-form" [attr.aria-labelledby]="'auth-title'"><h2 id="auth-title">{{ registering ? 'Create your account' : 'Sign in' }}</h2>
    @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <fieldset [disabled]="pending()"><legend class="sr-only">Account credentials</legend>
      @if (registering) { <label for="display-name">Display name</label><input id="display-name" formControlName="display_name" maxlength="80" autocomplete="nickname" aria-describedby="name-error"><p id="name-error" class="field-error">@if (invalid('display_name')) { Enter a display name, up to 80 characters. }</p> }
      <label for="username">Username</label><input id="username" formControlName="username" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="40" aria-describedby="username-help username-error" [attr.aria-invalid]="invalid('username')"><p class="hint" id="username-help">3–40 lowercase letters, numbers or underscores.</p><p id="username-error" class="field-error">@if (invalid('username')) { Enter a valid username. }</p>
      <label for="password">Password</label><input id="password" formControlName="password" type="password" [autocomplete]="registering ? 'new-password' : 'current-password'" maxlength="128" aria-describedby="password-help password-error" [attr.aria-invalid]="invalid('password')"><p id="password-help" class="hint">10–128 characters.</p><p id="password-error" class="field-error">@if (invalid('password')) { Enter a password between 10 and 128 characters. }</p>
      <button type="submit" class="full-width">{{ pending() ? 'Connecting…' : registering ? 'Create account' : 'Sign in' }}</button>
      </fieldset>
    </form>
    <p class="auth-switch">{{ registering ? 'Already have an account?' : 'New here?' }} <a [routerLink]="registering ? '/sign-in' : '/register'" [queryParams]="{returnUrl: returnUrl}">{{ registering ? 'Sign in' : 'Create an account' }}</a></p>
    <p class="hint">This local coursework application stores your sign-in token for this browser tab. Close the tab or sign out to end the local session.</p>
  </section></div>
` })
export class AuthPage {
  private readonly auth = inject(AuthService); private readonly router = inject(Router); private readonly route = inject(ActivatedRoute); private readonly destroy = inject(DestroyRef);
  readonly registering = this.route.snapshot.routeConfig?.path === 'register';
  readonly returnUrl = safeReturnUrl(this.route.snapshot.queryParamMap.get('returnUrl'));
  readonly pending = signal(false); readonly error = signal('');
  readonly form = inject(FormBuilder).nonNullable.group({
    username: ['', [Validators.required, Validators.pattern(/^[a-z0-9_]{3,40}$/)]],
    password: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(128)]],
    display_name: ['', this.registering ? [Validators.required, Validators.pattern(/\S/), Validators.maxLength(80)] : []],
  });
  invalid(name: 'username' | 'password' | 'display_name') { const control = this.form.controls[name]; return control.touched && control.invalid; }
  submit() {
    this.form.markAllAsTouched(); if (this.form.invalid || this.pending()) return;
    this.pending.set(true); this.error.set('');
    const { username, password, display_name } = this.form.getRawValue();
    const request = this.registering ? this.auth.register(username, password, display_name.trim()).pipe(switchMap(() => this.auth.login(username, password))) : this.auth.login(username, password);
    request.pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: () => { this.pending.set(false); void this.router.navigateByUrl(this.returnUrl); },
      error: error => { this.pending.set(false); this.error.set(error instanceof HttpErrorResponse && error.status === 401 ? 'The username or password is incorrect. Check both and try again.' : errorMessage(error)); },
    });
  }
}
