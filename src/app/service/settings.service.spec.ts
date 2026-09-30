import {TestBed} from '@angular/core/testing';

import {SettingsService} from './settings.service';
import {ExcelService} from './excel.service';
import {Pages} from '../constants/constants';
import {Location} from '@angular/common';
import {provideLocationMocks} from '@angular/common/testing';

describe('SettingsService', () => {
  beforeEach(() => TestBed.configureTestingModule({
    providers: [
      ExcelService,
      SettingsService
    ],
  }));

  it('should be created', () => {
    const service: SettingsService = TestBed.inject(SettingsService);
    expect(service).toBeTruthy();
  });
});

describe('SettingsService page history', () => {
  let service: SettingsService;
  let location: Location;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [ExcelService, SettingsService, provideLocationMocks()]
    });
    service = TestBed.inject(SettingsService);
    location = TestBed.inject(Location);
  });

  it('should push a history entry when navigating to a page', () => {
    service.navigateTo(Pages.ScoreEntry);
    expect(service.show[Pages.ScoreEntry]).toBe(true);
    expect(location.path()).toContain('page=ScoreEntry');
  });

  it('should return to the previous page when the browser goes back', () => {
    service.navigateTo(Pages.ScoreEntry);
    service.navigateTo(Pages.Settings);
    location.back();
    expect(service.show[Pages.ScoreEntry]).toBe(true);
    expect(service.show[Pages.Settings]).toBe(false);
  });

  it('should not push a duplicate entry for the page already shown', () => {
    service.navigateTo(Pages.ScoreEntry);
    service.navigateTo(Pages.ScoreEntry);
    location.back();
    expect(service.show[Pages.Rankings]).toBe(true);
  });

  it('should restore a deep-linked page with Rankings underneath', () => {
    location.replaceState('/?page=BonusRoundEntry');
    service.restorePageFromUrl();
    expect(service.show[Pages.BonusRoundEntry]).toBe(true);

    location.back();
    expect(service.show[Pages.Rankings]).toBe(true);
  });
});
