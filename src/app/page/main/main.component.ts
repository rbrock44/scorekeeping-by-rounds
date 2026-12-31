import { Component, OnInit, inject, ChangeDetectionStrategy } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { SettingsService } from '../../service/settings.service';
import { AlertService } from '../../service/alert.service';
import { ConfirmationPopupComponent } from '../../component/confirmation-popup/confirmation-popup.component';
import {
  ACTION_CANCELLED_MESSAGE,
  LOAD_SHARED_GAME_MESSAGE,
  LOAD_SHARED_GAME_SUCCESS_MESSAGE
} from '../../constants/constants';

import { RankingPageComponent } from '../ranking-page/ranking-page.component';
import { ScoreEntryPageComponent } from '../score-entry-page/score-entry-page.component';
import { BonusEntryComponent } from '../bonus-entry/bonus-entry.component';
import { SettingsComponent } from '../settings/settings.component';
import { HistoryComponent } from '../history/history.component';

@Component({
    selector: 'app-main',
    templateUrl: './main.component.html',
    styleUrls: ['./main.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [RankingPageComponent, ScoreEntryPageComponent, BonusEntryComponent, SettingsComponent, HistoryComponent]
})
export class MainComponent implements OnInit {
  service = inject(SettingsService);
  private dialog = inject(MatDialog);
  private alertService = inject(AlertService);

  ngOnInit(): void {
    // Before the first render, so the page that shows is already the right one.
    this.service.restorePageFromUrl();
    this.loadSharedGame();
  }

  // A share link carries a whole game; confirm before it overwrites this device's game.
  private async loadSharedGame(): Promise<void> {
    const value = this.service.readSharedGameFromUrl();
    if (!value) {
      return;
    }

    this.service.clearSharedGameFromUrl();

    try {
      const data = await this.service.parseShareValue(value);
      this.dialog.open(ConfirmationPopupComponent, {
        data: {label: LOAD_SHARED_GAME_MESSAGE},
        id: 'confirmation-modal',
        width: window.innerWidth <= 768 ? '90vw' : '35vw'
      }).afterClosed().subscribe(shouldLoad => {
        if (shouldLoad) {
          this.service.applyImportedGame(data);
          this.alertService.success(LOAD_SHARED_GAME_SUCCESS_MESSAGE, Date.now());
        } else {
          this.alertService.warn(ACTION_CANCELLED_MESSAGE, Date.now());
        }
      });
    } catch (error) {
      this.alertService.error((error as Error).message, Date.now());
    }
  }
}
