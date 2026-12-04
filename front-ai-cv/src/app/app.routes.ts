import { Routes } from '@angular/router';
import { Adapter } from './components/adapter/adapter';
import { Builder } from './components/builder/builder';

export const routes: Routes = [
  { path: '', component: Adapter },
  { path: 'crear-cv', component: Builder },
  { path: '**', redirectTo: '' }
];
