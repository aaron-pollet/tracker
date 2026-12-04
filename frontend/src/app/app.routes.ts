import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'today' },
  {
    path: 'today',
    title: 'Tracker · Today',
    loadComponent: () => import('./pages/today/today').then((m) => m.Today),
  },
  {
    path: 'food',
    title: 'Tracker · Food',
    loadComponent: () => import('./pages/food/food').then((m) => m.Food),
  },
  {
    path: 'train',
    title: 'Tracker · Train',
    loadComponent: () => import('./pages/train/train').then((m) => m.Train),
  },
  {
    path: 'log',
    title: 'Tracker · Log',
    loadComponent: () => import('./pages/agenda/agenda').then((m) => m.Agenda),
  },
  {
    path: 'progress',
    title: 'Tracker · Progress',
    loadComponent: () => import('./pages/progress/progress').then((m) => m.Progress),
  },
  {
    path: 'settings',
    title: 'Tracker · Settings',
    loadComponent: () => import('./pages/settings/settings').then((m) => m.Settings),
  },
  { path: '**', redirectTo: 'today' },
];
