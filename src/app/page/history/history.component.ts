import { Component, OnInit, inject, ChangeDetectionStrategy } from '@angular/core';
import { DatePipe } from '@angular/common';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { SettingsService } from '../../service/settings.service';
import { AlertService } from '../../service/alert.service';
import { ConfirmationPopupComponent } from '../../component/confirmation-popup/confirmation-popup.component';
import { GameHistoryEntry, GameStanding } from '../../model/game-history.model';
import {
  ACTION_CANCELLED_MESSAGE,
  DELETE_HISTORY_GAME_MESSAGE,
  DELETE_HISTORY_GAME_SUCCESS_MESSAGE,
  EXPORT_HISTORY_SUCCESS_MESSAGE,
  LOAD_HISTORY_GAME_MESSAGE,
  LOAD_HISTORY_GAME_SUCCESS_MESSAGE,
  Pages,
  SHARE_GAME_COPIED_MESSAGE,
  SHARE_GAME_FAILED_MESSAGE
} from '../../constants/constants';

interface HistoryRow {
  entry: GameHistoryEntry;
  standings: GameStanding[];
}

@Component({
    selector: 'app-history',
    template: `
    <div>
      <div class="header-div">
        <header data-header-title>History</header>
      </div>

      @if (rows.length > 0) {
        <div class="history-actions">
          <button data-button-export-all-history type="button" (click)="exportAll()">Export All</button>
        </div>
      }

      @if (rows.length === 0) {
        <div data-history-empty class="history-empty">
          No saved games yet. Press <strong>New Game</strong> on Settings to save the current game here.
        </div>
      }

      <div data-history-list class="history-list">
        @for (row of rows; track row.entry.id) {
          <div data-history-entry class="history-entry">
            <div class="history-entry__head">
              <div data-history-title class="history-entry__title">{{row.entry.game.title}}</div>
              <div data-history-date class="history-entry__date">{{row.entry.savedAt | date:'medium'}}</div>
            </div>
            @if (row.standings.length > 0) {
              <div data-history-winner class="history-entry__winner">
                Winner: <strong>{{row.standings[0].name}}</strong> · {{row.standings[0].total}}
              </div>
            }
            <div class="history-entry__meta">
              {{row.entry.game.numberOfPlayers}} {{row.entry.game.usePlayer ? 'players' : 'teams'}}
              · {{row.entry.game.numberOfRounds}} rounds
            </div>
            <details class="history-entry__standings">
              <summary>Standings</summary>
              <ol>
                @for (standing of row.standings; track $index) {
                  <li><span>{{standing.name}}</span><span class="history-entry__total">{{standing.total}}</span></li>
                }
              </ol>
            </details>
            <div class="history-entry__buttons">
              <button data-button-load-history type="button" class="primary" (click)="load(row.entry)">Load</button>
              <button data-button-share-history type="button" (click)="share(row.entry)">Share</button>
              <button data-button-delete-history type="button" (click)="remove(row.entry)">Delete</button>
            </div>
          </div>
        }
      </div>
    </div>
    `,
    styleUrls: ['./history.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [DatePipe]
})
export class HistoryComponent implements OnInit {
  private dialog = inject(MatDialog);
  private alertService = inject(AlertService);
  settingsService = inject(SettingsService);

  rows: HistoryRow[] = [];

  ngOnInit(): void {
    this.refresh();
  }

  refresh(): void {
    this.rows = this.settingsService.getHistory().map(entry => ({
      entry,
      standings: this.settingsService.getStandings(entry.game)
    }));
  }

  load(entry: GameHistoryEntry): void {
    this.openDialog(LOAD_HISTORY_GAME_MESSAGE).afterClosed().subscribe(shouldLoad => {
      if (shouldLoad) {
        this.settingsService.applyImportedGame(entry.game);
        this.alertService.success(LOAD_HISTORY_GAME_SUCCESS_MESSAGE, Date.now());
        this.settingsService.navigateTo(Pages.Rankings);
      } else {
        this.alertService.warn(ACTION_CANCELLED_MESSAGE, Date.now());
      }
    });
  }

  exportAll(): void {
    this.settingsService.exportHistoryToExcel();
    this.alertService.success(EXPORT_HISTORY_SUCCESS_MESSAGE, Date.now());
  }

  async share(entry: GameHistoryEntry): Promise<void> {
    try {
      if (await this.settingsService.shareGameLink(entry.game) === 'copied') {
        this.alertService.success(SHARE_GAME_COPIED_MESSAGE, Date.now());
      }
    } catch {
      this.alertService.error(SHARE_GAME_FAILED_MESSAGE, Date.now());
    }
  }

  remove(entry: GameHistoryEntry): void {
    this.openDialog(DELETE_HISTORY_GAME_MESSAGE).afterClosed().subscribe(shouldDelete => {
      if (shouldDelete) {
        this.settingsService.deleteHistoryEntry(entry.id);
        this.refresh();
        this.alertService.success(DELETE_HISTORY_GAME_SUCCESS_MESSAGE, Date.now());
      } else {
        this.alertService.warn(ACTION_CANCELLED_MESSAGE, Date.now());
      }
    });
  }

  private openDialog(message: string): MatDialogRef<ConfirmationPopupComponent> {
    return this.dialog.open(ConfirmationPopupComponent, {
      data: {label: message},
      id: 'confirmation-modal',
      width: window.innerWidth <= 768 ? '90vw' : '35vw'
    });
  }
}
