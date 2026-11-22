export const RESET_EVERYTHING_MESSAGE: string = 'This will reset everything to the default settings.';
export const RESET_SCORES_MESSAGE: string = 'This will reset the scores only. The current scores are saved to History first.';
export const APPLY_SETTING_MESSAGE: string = 'Applying settings changes will reset scores.';
export const RESET_SCORES_SUCCESS_MESSAGE: string = 'Scores reset successfully.';
export const RESET_SCORES_SAVED_SUCCESS_MESSAGE: string = 'Scores saved to History and reset.';
export const RESET_EVERYTHING_SUCCESS_MESSAGE: string = 'Settings and scores reset successfully.';
export const APPLY_SETTING_SUCCESS_MESSAGE: string = 'Settings applied successfully.';
export const SAVE_NAMES_SUCCESS_MESSAGE: string = 'Names saved successfully.';
export const NEW_GAME_MESSAGE: string = 'This saves the current game to History and starts a new one with the same settings and names.';
export const NEW_GAME_SUCCESS_MESSAGE: string = 'Game saved to History. New game started.';
export const NEW_GAME_EMPTY_MESSAGE: string = 'New game started. Nothing was scored, so nothing was saved to History.';
export const LOAD_HISTORY_GAME_MESSAGE: string = 'This replaces your current game with the saved one. Press New Game first if you want to keep the current game.';
export const LOAD_HISTORY_GAME_SUCCESS_MESSAGE: string = 'Saved game loaded.';
export const DELETE_HISTORY_GAME_MESSAGE: string = 'This permanently deletes the saved game.';
export const EXPORT_HISTORY_SUCCESS_MESSAGE: string = 'All saved games exported.';
export const DELETE_HISTORY_GAME_SUCCESS_MESSAGE: string = 'Saved game deleted.';
export const ACTION_CANCELLED_MESSAGE: string = 'Action Cancelled.';

export const IMPORT_GAME_MESSAGE: string = 'This will overwrite your current settings and scores with the imported file.';
export const IMPORT_GAME_SUCCESS_MESSAGE: string = 'Game imported successfully.';
export const SHARE_GAME_COPIED_MESSAGE: string = 'Share link copied. Open it on another device to pick up this game.';
export const SHARE_GAME_FAILED_MESSAGE: string = 'Could not share the game link.';
export const LOAD_SHARED_GAME_MESSAGE: string = 'This link has a shared game. Loading it will overwrite your current settings and scores.';
export const LOAD_SHARED_GAME_SUCCESS_MESSAGE: string = 'Shared game loaded successfully.';
export const EXPORT_GAME_SUCCESS_MESSAGE: string = 'Game exported successfully.';

export const PERFORM_THIS_ACTION: string = 'Are you sure you want to perform this action?';

export const COLOR_OPTIONS = [
  {
    name: 'Black',
    value: '--black-color-'
  },
  {
    name: 'Blue',
    value: '--blue-color-'
  },
  {
    name: 'Gray',
    value: '--gray-color-'
  },
  {
    name: 'Gray Dark',
    value: '--gray-dark-color-'
  },
  {
    name: 'Green',
    value: '--green-color-'
  },
  {
    name: 'Orange',
    value: '--orange-color-'
  },
  {
    name: 'Pink',
    value: '--pink-color-'
  },
  {
    name: 'Purple',
    value: '--purple-color-'
  },
  {
    name: 'Red',
    value: '--red-color-'
  },
  {
    name: 'Yellow',
    value: '--yellow-color-'
  },
  {
    name: 'White',
    value: '--white-color-'
  }
];

export const TRUE_DEFAULT = 'true';
export const FALSE_DEFAULT = 'false';

export const TITLE_DEFAULT = 'Trivia';
export const COLOR_DEFAULT = '--blue-color-';
export const TEN = 10;
export const ZERO = 0;

export const EXCEL_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;charset=UTF-8';
export const EXCEL_EXTENSION = '.xlsx';

export function addedSuccessfully(value: string): string {
  return `${value} added successfully`;
}

export function setAll(array, value) {
  var i, n = array.length;
  for (i = 0; i < n; ++i) {
      array[i] = value;
  }
}

export enum Pages {
 Rankings,
 ScoreEntry,
 BonusRoundEntry,
 Settings,
 History
}
