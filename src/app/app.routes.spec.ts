import { Location } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';

import { routes } from './app.routes';
import { Pages } from './constants/constants';
import { ExcelService } from './service/excel.service';
import { SettingsService } from './service/settings.service';

describe('routes', () => {
  beforeEach(() => {
    window.localStorage.clear();
    TestBed.configureTestingModule({
      imports: [NoopAnimationsModule],
      providers: [ExcelService, SettingsService, provideRouter(routes)]
    });
  });

  [
    { path: '/rankings', page: Pages.Rankings },
    { path: '/score-entry', page: Pages.ScoreEntry },
    { path: '/bonus-round', page: Pages.BonusRoundEntry },
    { path: '/settings', page: Pages.Settings }
  ].forEach(({ path, page }) => {
    it(`should open ${path} on its page`, async () => {
      await RouterTestingHarness.create(path);

      expect(TestBed.inject(SettingsService).show[page]).toBe(true);
      expect(TestBed.inject(Location).path()).not.toContain(path);
    });
  });
});
