import { Component, OnDestroy, OnInit, inject, ChangeDetectionStrategy } from '@angular/core';
import {SettingsService} from '../../service/settings.service';
import { UntypedFormControl, UntypedFormGroup, Validators, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import {ConfirmationPopupComponent} from '../../component/confirmation-popup/confirmation-popup.component';
import {AlertService} from '../../service/alert.service';
import {
  ACTION_CANCELLED_MESSAGE,
  APPLY_SETTING_MESSAGE,
  APPLY_SETTING_SUCCESS_MESSAGE,
  COLOR_OPTIONS,
  EXPORT_GAME_SUCCESS_MESSAGE,
  IMPORT_GAME_MESSAGE,
  IMPORT_GAME_SUCCESS_MESSAGE,
  NEW_GAME_EMPTY_MESSAGE,
  NEW_GAME_MESSAGE,
  NEW_GAME_SUCCESS_MESSAGE,
  RESET_EVERYTHING_MESSAGE,
  RESET_EVERYTHING_SUCCESS_MESSAGE,
  RESET_SCORES_MESSAGE,
  RESET_SCORES_SAVED_SUCCESS_MESSAGE,
  RESET_SCORES_SUCCESS_MESSAGE,
  SAVE_NAMES_SUCCESS_MESSAGE,
  SHARE_GAME_COPIED_MESSAGE,
  SHARE_GAME_FAILED_MESSAGE
} from '../../constants/constants';
import {GameExportModel} from '../../model/game-export.model';
import { MatFormField, MatError, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { NgStyle } from '@angular/common';
import { YesNoDropdownComponent } from '../../component/yes-no-dropdown/yes-no-dropdown.component';
import { MatSelect } from '@angular/material/select';
import { MatOption } from '@angular/material/core';

@Component({
    selector: 'app-settings-page',
    templateUrl: './settings.component.html',
    styleUrls: ['./settings.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [MatFormField, MatInput, FormsModule, ReactiveFormsModule, MatError, YesNoDropdownComponent, MatLabel, MatSelect, NgStyle, MatOption]
})
export class SettingsComponent implements OnInit, OnDestroy {
  dialog = inject(MatDialog);
  private alertService = inject(AlertService);
  settingsService = inject(SettingsService);

  colors = COLOR_OPTIONS;

  numberOfRoundsControl: UntypedFormControl = new UntypedFormControl('', [
    Validators.min(1),
    Validators.max(1000),
    Validators.pattern('^[0-9.]*$'),
    Validators.required
  ]);
  numberOfPlayersControl: UntypedFormControl = new UntypedFormControl('', [
    Validators.min(1),
    Validators.max(1000),
    Validators.pattern('^[0-9.]*$'),
    Validators.required
  ]);

  titleControl: UntypedFormControl = new UntypedFormControl('', [Validators.required]);
  shouldSortByPlayerControl: UntypedFormControl = new UntypedFormControl('', [Validators.required]);
  showLastRoundControl: UntypedFormControl = new UntypedFormControl('', [Validators.required]);
  usePlayerControl: UntypedFormControl = new UntypedFormControl('', [Validators.required]);
  bonusRoundControl: UntypedFormControl = new UntypedFormControl('', [Validators.required]);
  applyNextRoundControl: UntypedFormControl = new UntypedFormControl('', [Validators.required]);
  colorControl: UntypedFormControl = new UntypedFormControl('', [Validators.required]);

  settingsFormGroup: UntypedFormGroup;

  // One control per player/team slot; saved separately from settings so renaming never resets scores.
  nameControls: UntypedFormControl[] = [];

  ngOnInit() {
    this.settingsFormGroup = new UntypedFormGroup({
      numberOfPlayers: this.numberOfPlayersControl,
      numberOfRounds: this.numberOfRoundsControl,
      title: this.titleControl,
      shouldSortByRank: this.shouldSortByPlayerControl,
      showLastRound: this.showLastRoundControl,
      usePlayer: this.usePlayerControl,
      applyNextRound: this.applyNextRoundControl,
      bonusRound: this.bonusRoundControl
    });

    this.applySettingsValuesToFormControls();
  }

  ngOnDestroy(): void {
    this.settingsService.ngOnDestroy();
  }

  resetEverything(): void {
    const dialogRef =  this.openDialog(RESET_EVERYTHING_MESSAGE);
    if (dialogRef) {
      dialogRef.afterClosed().subscribe(shouldReset => {
        if (shouldReset) {
          this.settingsService.resetEverything();
          this.applySettingsValuesToFormControls();
          this.alertService.success(RESET_EVERYTHING_SUCCESS_MESSAGE, Date.now());
        } else {
          this.alertService.warn(ACTION_CANCELLED_MESSAGE, Date.now());
        }
      });
    }
  }

  applyToSettings(): void {
    const dialogRef =  this.openDialog(APPLY_SETTING_MESSAGE);
    if (dialogRef) {
      dialogRef.afterClosed().subscribe(shouldApply => {
        if (shouldApply) {
          this.settingsService.applySettings(
            this.numberOfRoundsControl.value,
            this.numberOfPlayersControl.value,
            this.titleControl.value,
            this.usePlayerControl.value,
            this.shouldSortByPlayerControl.value,
            this.showLastRoundControl.value,
            this.applyNextRoundControl.value,
            this.bonusRoundControl.value
          );
          this.buildNameControls();
          this.alertService.success(APPLY_SETTING_SUCCESS_MESSAGE, Date.now());
        } else {
          this.alertService.warn(ACTION_CANCELLED_MESSAGE, Date.now());
        }
      });
    }
  }

  resetOnlyScores(): void {
    const dialogRef = this.openDialog(RESET_SCORES_MESSAGE);
    if (dialogRef) {
      dialogRef.afterClosed().subscribe(shouldReset => {
        if (shouldReset) {
          // Scores are about to be wiped; keep them in History so a mis-tap isn't permanent.
          const saved: boolean = this.settingsService.saveCurrentGameToHistory();
          this.settingsService.resetScores(true);
          this.alertService.success(saved ? RESET_SCORES_SAVED_SUCCESS_MESSAGE : RESET_SCORES_SUCCESS_MESSAGE, Date.now());
        } else {
          this.alertService.warn(ACTION_CANCELLED_MESSAGE, Date.now());
        }
      });
    }
  }

  async shareGame(): Promise<void> {
    try {
      if (await this.settingsService.shareGameLink() === 'copied') {
        this.alertService.success(SHARE_GAME_COPIED_MESSAGE, Date.now());
      }
    } catch {
      this.alertService.error(SHARE_GAME_FAILED_MESSAGE, Date.now());
    }
  }

  newGame(): void {
    this.openDialog(NEW_GAME_MESSAGE).afterClosed().subscribe(shouldStart => {
      if (shouldStart) {
        const saved: boolean = this.settingsService.startNewGame();
        this.alertService.success(saved ? NEW_GAME_SUCCESS_MESSAGE : NEW_GAME_EMPTY_MESSAGE, Date.now());
      } else {
        this.alertService.warn(ACTION_CANCELLED_MESSAGE, Date.now());
      }
    });
  }

  exportGame(): void {
    this.settingsService.exportGameToJson();
    this.alertService.success(EXPORT_GAME_SUCCESS_MESSAGE, Date.now());
  }

  importGame(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files && input.files[0];

    if (!file) {
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      let data: GameExportModel;

      try {
        data = this.settingsService.parseGameExport(reader.result as string);
      } catch (error) {
        this.alertService.error(error.message, Date.now());
        input.value = '';
        return;
      }

      const dialogRef = this.openDialog(IMPORT_GAME_MESSAGE);
      if (dialogRef) {
        dialogRef.afterClosed().subscribe(shouldImport => {
          if (shouldImport) {
            this.settingsService.applyImportedGame(data);
            this.applySettingsValuesToFormControls();
            this.alertService.success(IMPORT_GAME_SUCCESS_MESSAGE, Date.now());
          } else {
            this.alertService.warn(ACTION_CANCELLED_MESSAGE, Date.now());
          }

          input.value = '';
        });
      } else {
        input.value = '';
      }
    };

    reader.onerror = () => {
      this.alertService.error('Could not read that file.', Date.now());
      input.value = '';
    };

    reader.readAsText(file);
  }

  private openDialog(message: string): MatDialogRef<ConfirmationPopupComponent> {
    return this.dialog.open(ConfirmationPopupComponent, {
      data: {
        label: message
      },
      id: 'confirmation-modal',
      width: window.innerWidth <= 768 ? '90vw' : '35vw'
    });
  }

  applySettingsValuesToFormControls(): void {
    this.numberOfPlayersControl.setValue(this.settingsService.numberOfPlayers);
    this.numberOfRoundsControl.setValue(this.settingsService.numberOfRounds);

    this.shouldSortByPlayerControl.setValue(this.settingsService.shouldSortByPlayer);
    this.showLastRoundControl.setValue(this.settingsService.showLastRoundScores);
    this.usePlayerControl.setValue(this.settingsService.usePlayer);
    this.bonusRoundControl.setValue(this.settingsService.hasBonusRound);
    this.applyNextRoundControl.setValue(this.settingsService.applyScoresNextRound);

    this.titleControl.setValue(this.settingsService.title);

    this.colorControl.setValue(this.settingsService.color);

    this.buildNameControls();
  }

  buildNameControls(): void {
    this.nameControls = [];
    for (let i = 0; i < this.settingsService.numberOfPlayers; i++) {
      this.nameControls.push(new UntypedFormControl(this.settingsService.names?.[i] ?? '', [Validators.maxLength(40)]));
    }
  }

  get namesValid(): boolean {
    return this.nameControls.every(control => control.valid);
  }

  saveNames(): void {
    this.settingsService.updateNames(this.nameControls.map(control => control.value));
    this.buildNameControls();
    this.alertService.success(SAVE_NAMES_SUCCESS_MESSAGE, Date.now());
  }

  setColor(): void {
    this.settingsService.setColor(this.colorControl.value);
  }

  getBackgroundColor(value: string): string {
    return 'var(' + value + 40 + ')';
  }
}
