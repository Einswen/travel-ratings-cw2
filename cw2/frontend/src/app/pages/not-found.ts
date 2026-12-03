import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
@Component({ selector: 'app-not-found', imports: [RouterLink], template: `<section class="empty"><p class="section-label">404</p><h1>A little off the route.</h1><p>This page does not exist. Your next stop is still waiting.</p><a class="button" routerLink="/explore">Explore places</a></section>` })
export class NotFoundPage {}
