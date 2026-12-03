import { Routes } from '@angular/router';
import { accountGuard, adminGuard } from './core/auth.service';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'explore' },
  { path: 'explore', title: 'Explore places | Travel Ratings', loadComponent: () => import('./pages/explore').then(m => m.ExplorePage) },
  { path: 'places/:cityId/:placeId', title: 'Place and reviews | Travel Ratings', canDeactivate: [(component: { canLeave(): boolean }) => component.canLeave()], loadComponent: () => import('./pages/detail').then(m => m.DetailPage) },
  { path: 'cities', title: 'Cities | Travel Ratings', loadComponent: () => import('./pages/cities').then(m => m.CitiesPage) },
  { path: 'cities/:cityId', title: 'City places | Travel Ratings', loadComponent: () => import('./pages/cities').then(m => m.CityPage) },
  { path: 'manage', title: 'Destination desk | Travel Ratings', canActivate: [accountGuard, adminGuard], canDeactivate: [(component: { canLeave(): boolean }) => component.canLeave()], loadComponent: () => import('./pages/manage').then(m => m.ManagePage) },
  { path: 'compare', title: 'Compare places | Travel Ratings', loadComponent: () => import('./pages/compare').then(m => m.ComparePage) },
  { path: 'insights', title: 'Rating insights | Travel Ratings', loadComponent: () => import('./pages/insights').then(m => m.InsightsPage) },
  { path: 'sign-in', title: 'Sign in | Travel Ratings', loadComponent: () => import('./pages/auth-page').then(m => m.AuthPage) },
  { path: 'register', title: 'Create account | Travel Ratings', loadComponent: () => import('./pages/auth-page').then(m => m.AuthPage) },
  { path: 'account', title: 'Your account | Travel Ratings', canActivate: [accountGuard], loadComponent: () => import('./pages/account').then(m => m.AccountPage) },
  { path: '**', title: 'Page not found | Travel Ratings', loadComponent: () => import('./pages/not-found').then(m => m.NotFoundPage) },
];
