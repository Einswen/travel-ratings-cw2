import { Component, DestroyRef, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '../core/auth.service';
import { errorMessage } from '../core/remote';
@Component({
  selector: 'app-account',
  imports: [RouterLink, ReactiveFormsModule],
  template: `
    <section class="page-intro compact">
      <div>
        <p class="section-label">Your account</p>
        <h1>{{ auth.user()?.display_name }}, good to see you.</h1>
        <p>Keep your profile up to date and find your next place to review.</p>
      </div>
    </section>
    <section class="account-panel">
      <h2>Account details</h2>
      <dl class="facts-grid">
        <div>
          <dt>Username</dt>
          <dd>{{ auth.user()?.username }}</dd>
        </div>
        <div>
          <dt>Role</dt>
          <dd>{{ auth.user()?.role === 'admin' ? 'Administrator' : 'Traveller' }}</dd>
        </div>
      </dl>
      <form [formGroup]="form" (ngSubmit)="saveProfile()" class="profile-form">
        <label for="profile-name">Display name</label
        ><input
          id="profile-name"
          formControlName="display_name"
          maxlength="80"
          autocomplete="nickname"
        />
        @if (form.touched && form.invalid) {
          <p class="field-error">Enter a display name of 1–80 characters.</p>
        }
        <button [disabled]="pending()">Save profile</button>
      </form>
      <div class="actions">
        <a class="button" routerLink="/explore">Find a place to review</a>
        @if (auth.user()?.role === 'admin') {
          <a class="button secondary" routerLink="/manage">Manage destinations</a>
        }
        <button class="secondary" (click)="logout()" [disabled]="pending()">
          {{ pending() ? 'Please wait…' : 'Sign out' }}
        </button>
      </div>
      @if (error()) {
        <p class="error" role="alert">{{ error() }}</p>
      }
      @if (notice()) {
        <p class="notice" role="status">{{ notice() }}</p>
      }
    </section>
    @if (auth.user()?.role !== 'admin') {
      <section class="account-panel">
        <h2>Deactivate your account</h2>
        <p>
          Deactivation ends access to this account. Your contributions remain under “Deactivated
          user”.
        </p>
        @if (confirming()) {
          <p>Deactivate this account now? You will be signed out immediately.</p>
          <div class="actions">
            <button class="danger" [disabled]="pending()" (click)="deactivate()">
              Confirm deactivation</button
            ><button class="secondary" [disabled]="pending()" (click)="confirming.set(false)">
              Keep account
            </button>
          </div>
        } @else {
          <button class="text-button danger-text" (click)="confirming.set(true)">
            Deactivate account
          </button>
        }
      </section>
    }
  `,
})
export class AccountPage {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroy = inject(DestroyRef);
  readonly pending = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly confirming = signal(false);
  readonly form = inject(FormBuilder).nonNullable.group({
    display_name: [
      this.auth.user()?.display_name || '',
      [Validators.required, Validators.pattern(/\S/), Validators.maxLength(80)],
    ],
  });
  saveProfile() {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.pending()) return;
    this.pending.set(true);
    this.error.set('');
    this.auth
      .updateProfile(this.form.controls.display_name.value.trim())
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: () => {
          this.pending.set(false);
          this.notice.set('Profile saved.');
          this.form.markAsPristine();
        },
        error: (e) => {
          this.pending.set(false);
          this.error.set(errorMessage(e));
        },
      });
  }
  deactivate() {
    if (this.pending()) return;
    this.pending.set(true);
    this.error.set('');
    this.auth
      .deactivate()
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: () => void this.router.navigate(['/explore']),
        error: (e) => {
          this.pending.set(false);
          this.error.set(errorMessage(e));
        },
      });
  }
  logout() {
    if (this.pending()) return;
    this.pending.set(true);
    this.auth
      .logout()
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: () => void this.router.navigate(['/explore']),
        error: (error) => {
          this.pending.set(false);
          this.error.set(errorMessage(error));
        },
      });
  }
}
