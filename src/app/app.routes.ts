import { inject } from '@angular/core';
import { RedirectFunction, Router, Routes } from '@angular/router';
import { MainComponent } from './page/main/main.component';
import { Pages } from './constants/constants';

/** Every page lives at `/?page=<name>`, so a page's own path sends visitors there. */
const toPage = (page: Pages): RedirectFunction => ({ queryParams }) =>
  inject(Router).createUrlTree(['/'], {
    queryParams: page === Pages.Rankings ? queryParams : { ...queryParams, page: Pages[page] }
  });

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    component: MainComponent,
  },
  {
    path: 'rankings',
    redirectTo: toPage(Pages.Rankings),
  },
  {
    path: 'score-entry',
    redirectTo: toPage(Pages.ScoreEntry),
  },
  {
    path: 'bonus-round',
    redirectTo: toPage(Pages.BonusRoundEntry),
  },
  {
    path: 'settings',
    redirectTo: toPage(Pages.Settings),
  }
];
