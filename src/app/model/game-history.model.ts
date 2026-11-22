import {GameExportModel} from './game-export.model';

// One finished game kept on the History page. The game is a full export, so
// it can be loaded back or shared exactly like a backup file.
export interface GameHistoryEntry {
  id: string;
  savedAt: string;
  game: GameExportModel;
}

export interface GameStanding {
  name: string;
  total: number;
}
