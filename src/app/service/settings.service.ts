import { Injectable, OnDestroy, inject } from '@angular/core';
import * as _ from 'lodash';
import * as FileSaver from 'file-saver';
import {Observable, Subject} from 'rxjs';
import {Location} from '@angular/common';
import {PlayerModel} from '../model/player.model';
import {PlayerScoreModel} from '../model/player-score.model';
import {GameExportModel, GAME_EXPORT_VERSION} from '../model/game-export.model';
import {GameHistoryEntry, GameStanding} from '../model/game-history.model';
import {ExcelService, ExcelRow, ExcelSheet} from './excel.service';
import {LocalStorageSaveItem} from '../model/local-storage-save-item.model';
import {COLOR_DEFAULT, FALSE_DEFAULT, TEN, TITLE_DEFAULT, TRUE_DEFAULT, ZERO, setAll, Pages} from '../constants/constants';

const GAME_EXPORT_TYPE = 'application/json;charset=UTF-8';
const GAME_EXPORT_EXTENSION = '.json';
// Query param that carries a shared game. Its value starts with a format tag:
// "z" = deflate-compressed JSON, "j" = plain JSON (browsers without CompressionStream).
export const SHARE_PARAM = 'game';
const HISTORY_KEY = 'history';
const DAMAGED_SUFFIX = '-damaged';
// Oldest games drop off past this, so history can't fill up localStorage.
const HISTORY_LIMIT = 100;

@Injectable({
  providedIn: 'root'
})
export class SettingsService implements OnDestroy {
  private excelService = inject(ExcelService);
  private location = inject(Location);

  private _scoresUpdatedSubject: Subject<PlayerScoreModel[]> = new Subject<PlayerScoreModel[]>();
  private _lastRoundUpdatedSubject: Subject<PlayerScoreModel[]> = new Subject<PlayerScoreModel[]>();
  private _settingsResetSubject: Subject<boolean> = new Subject<boolean>();

  // ranking
  // score entry
  // bonus entry
  // settings
  // history
  show = [true, false, false, false, false]

  title: string;
  shouldSortByPlayer: boolean;
  usePlayer: boolean;
  hasBonusRound: boolean;
  showLastRoundScores: boolean;
  applyScoresNextRound: boolean;
  numberOfRounds: number;
  numberOfPlayers: number;
  lastRoundNumber: number;
  scores: PlayerModel[];
  totals: number[];
  // Custom name per player/team slot; an empty entry falls back to "Player N" / "Team N".
  names: string[];
  color: string;

  TEAM: string = 'Team';
  PLAYER: string = 'Player';
  TEAMS: string = 'Teams';
  PLAYERS: string = 'Players';

  constructor() {
    this.readFromLocalStorage();
    this.resetScores(false);
    // Browser/mouse back and forward land here; show whichever page the URL now names.
    this.location.subscribe(() => this.showPage(this.readPageFromUrl() ?? Pages.Rankings));
  }

  ngOnDestroy(): void {
    this.saveToLocalStorage();
  }

  get scoresChange(): Observable<PlayerScoreModel[]> {
    return this._scoresUpdatedSubject;
  }

  get lastRoundChange(): Observable<PlayerScoreModel[]> {
    return this._lastRoundUpdatedSubject;
  }

  get settingsReset(): Observable<boolean> {
    return this._settingsResetSubject;
  }

  showPage(index: number) {
    setAll(this.show, false);
    this.show[index] = true;
  }

  showPageWithUrlParam(param: string): void {
    const index = Pages[param];
    this.showPage(index);
  }

  /** Shows a page as a new history entry so browser/mouse back returns to the previous page. */
  navigateTo(index: number): void {
    if (this.show[index]) {
      return;
    }

    this.showPage(index);
    this.location.go(this.buildPageUrl(index));
  }

  /**
   * Shows the page named in the URL on load. A Rankings entry is slotted in underneath a deep
   * link so browser/mouse back lands on Rankings instead of leaving the site.
   */
  restorePageFromUrl(): void {
    const index = this.readPageFromUrl();
    if (index === null || index === Pages.Rankings) {
      return;
    }

    this.location.replaceState(this.buildPageUrl(Pages.Rankings));
    this.navigateTo(index);
  }

  private readPageFromUrl(): number | null {
    const query = this.location.path().split('?')[1] ?? '';
    const index = Pages[new URLSearchParams(query).get('page') as keyof typeof Pages];
    return index === undefined ? null : index;
  }

  private buildPageUrl(index: number): string {
    if (index === Pages.Rankings) {
      return `${location.pathname}`;
    }

    const queryParams = new URLSearchParams();
    queryParams.set('page', Pages[index]);
    return `${location.pathname}?${queryParams.toString()}`;
  }

  setColor(value: string): void {
    this.color = value;
    this.saveColorToLocalStorage();
    const root = document.documentElement;
    let buttonValue: string = value + 40;
    let backgroundValue: string = value + 80;
    root.style.setProperty('--buttonColor', `var(${buttonValue})`);
    root.style.setProperty('--backgroundColor', `var(${backgroundValue})`);
  }

  applySettings(
    rounds: number,
    players: number,
    title: string,
    usePlayer: boolean,
    sortByRank: boolean,
    showLastRound: boolean,
    applyScoresNextRound: boolean,
    hasBonusRound: boolean,
  ) {
    this.numberOfRounds = rounds;

    this.numberOfPlayers = players;
    this.usePlayer = usePlayer;
    this.hasBonusRound = hasBonusRound;
    this.title = title;

    this.shouldSortByPlayer = sortByRank;
    this.showLastRoundScores = showLastRound;
    this.applyScoresNextRound = applyScoresNextRound;
    this.names = this.fitNamesToPlayers(this.names);
    this.resetScores(true);

    this.saveToLocalStorage();
  }

  //#region Reset Methods
  resetEverything(): void {
    // History is an archive of finished games, not a setting, so it survives a full reset.
    const history: string = window.localStorage.getItem(HISTORY_KEY);
    window.localStorage.clear();
    if (history !== null) {
      window.localStorage.setItem(HISTORY_KEY, history);
    }

    this.numberOfRounds = +_.cloneDeep(TEN);
    this.numberOfPlayers = +_.cloneDeep(TEN);
    this.lastRoundNumber = +_.cloneDeep(ZERO);

    this.usePlayer = _.cloneDeep(this.getBoolean(TRUE_DEFAULT));
    this.hasBonusRound = _.cloneDeep(this.getBoolean(FALSE_DEFAULT));
    this.shouldSortByPlayer = _.cloneDeep(this.getBoolean(TRUE_DEFAULT));
    this.showLastRoundScores = _.cloneDeep(this.getBoolean(TRUE_DEFAULT));
    this.applyScoresNextRound = _.cloneDeep(this.getBoolean(TRUE_DEFAULT));

    this.title = _.cloneDeep(TITLE_DEFAULT);
    this.names = this.fitNamesToPlayers([]);
    this.setColor(_.cloneDeep(COLOR_DEFAULT));

    this.resetScores(true);
    this.saveToLocalStorage();

    this._settingsResetSubject.next(true);
  }

  resetScores(useDefault: boolean): void {
    this.reloadScoresAndTotal(useDefault);

    this._settingsResetSubject.next(true);
  }

  reloadScoresAndTotal(useDefault: boolean): void {
    this.scores = this.getScoresOrDefault(useDefault);
    this.totals = this.getTotalsOrDefault(useDefault);
  }

  //#endregion

  //#region String Concatenation Methods
  public getPlayerName(num: number): string {
    const custom: string = (this.names?.[num] ?? '').trim();
    return custom || this.getDefaultPlayerName(num);
  }

  public getDefaultPlayerName(num: number): string {
    const name: string = this.usePlayer ? 'Player ' : 'Team ';
    return name + (num + 1);
  }

  // Renames players/teams without touching scores; blank entries go back to the default name.
  public updateNames(names: string[]): void {
    this.names = this.fitNamesToPlayers(names.map(name => (name ?? '').trim()));
    this.saveToLocalStorage();
    this.scoreChanged();
    this.lastRoundChanged(this.lastRoundNumber);
  }

  private fitNamesToPlayers(names: string[]): string[] {
    const fitted: string[] = [];
    for (let i = 0; i < this.numberOfPlayers; i++) {
      fitted.push(typeof names?.[i] === 'string' ? names[i] : '');
    }
    return fitted;
  }

  public makeRankingTitle(): string {
    return this.title + ' Rankings';
  }

  //#endregion

  //#region Score Related Methods
  public updateScores(roundIndex: number, roundScores: number[]): void {
    let x: number = 0;
    for (x; x < this.numberOfPlayers; x++) {
      this.scores[x].score[roundIndex] = roundScores[x];
    }

    this.updateTotals();
    this.scoreChanged();
    this.lastRoundChanged(roundIndex);
  }

  public updateBonus(scores: number[]): void {
    let x: number = 0;
    for (x; x < this.numberOfPlayers; x++) {
      this.scores[x].bonus = scores[x];
    }

    this.updateTotals();
    this.scoreChanged();
  }

  public kickOffInitialScoreAndTotal(): void {
    this.updateTotals();
    this.scoreChanged();
    this.lastRoundChanged(this.lastRoundNumber - 1);
  }

  private lastRoundChanged(roundNumber: number): void {
    this.lastRoundNumber = roundNumber;

    let scores: PlayerScoreModel[] = [];
    let i: number = 0;
    for (i; i < this.numberOfPlayers; i++) {
      const playerScore: PlayerScoreModel = {
        player: this.getPlayerName(i),
        totalScore: this.scores[i].score[roundNumber]
      };

      scores.push(playerScore);
    }

    if (!this.shouldSortByPlayer) {
      scores = scores.sort((a, b) => b.totalScore - a.totalScore);
    }

    this._lastRoundUpdatedSubject.next(scores);
  }

  private figureOutLastCompleteRoundEntered(): number {
    let i: number = 0;
    let x: number;
    let total: number;
    for (i; i < this.numberOfRounds; i++) {
      x = 0;
      total = 0;
      for (x; x < this.numberOfPlayers; x++) {
        total += this.getScoreFromEntry(this.scores[x].score[i].toString());
      }

      if (total === 0) {
        return i - 1;
      }
    }

    return _.cloneDeep(this.numberOfRounds);
  }

  public figureOutLastRoundEnteredNotAboveNumberOfRounds(): number {
    let round: number = this.figureOutLastCompleteRoundEntered();
    return round >= this.numberOfRounds - 1 ? this.numberOfRounds - 1 : round + 1;
  }

  private getScoreFromEntry(num: string): number {
    if (isNaN(+num) || num === undefined || num === null) {
      return 0;
    } else {
      return +num;
    }
  }

  private scoreChanged(): void {
    let scores: PlayerScoreModel[] = [];
    let i: number = 0;
    for (i; i < this.numberOfPlayers; i++) {
      const playerScore: PlayerScoreModel = {
        player: this.getPlayerName(i),
        totalScore: this.totals[i]
      };

      scores.push(playerScore);
    }

    if (!this.shouldSortByPlayer) {
      scores = scores.sort((a, b) => b.totalScore - a.totalScore);
    }

    this._scoresUpdatedSubject.next(scores);
  }

  private updateTotals(): void {
    this.totals = this.calculateTotals();
    this.saveToLocalStorage();
  }

  private calculateTotals(): number[] {
    const totals: number[] = [];

    let i: number = 0;
    let x: number;
    let total: number;
    for (i; i < this.numberOfPlayers; i++) {
      let player = this.scores[i];
      x = 0;
      total = 0;
      let minIndex = this.getMinIndex(player);
      for (x; x < this.numberOfRounds; x++) {
        if (this.hasBonusRound && minIndex === x && player.bonus > player.score[x]) {
          total += player.bonus;
        } else {
          total += player.score[x];
        }
      }

      totals[i] = total;
    }

    return totals;
  }

  private getMinIndex(player: PlayerModel): number {
    if (this.lastRoundNumber >= this.numberOfRounds - 1) {
      return player.score.indexOf(Math.min(...player.score));
    } else {
      return -1;
    }
  }

  public exportScoresToExcel(): void {
    this.excelService.exportAsExcelFile(this.buildExcelRows(this.buildGameExport()), this.makeRankingTitle());

    // This helped
    // https://medium.com/@madhavmahesh/exporting-an-excel-file-in-angular-927756ac9857
  }

  /** Every saved game in one workbook: a Summary sheet, then one sheet per game. */
  public exportHistoryToExcel(): void {
    const history: GameHistoryEntry[] = this.getHistory();
    const summary: ExcelRow[] = history.map(entry => {
      const winner: GameStanding | undefined = this.getStandings(entry.game)[0];
      return {
        'Game': entry.game.title,
        'Date': new Date(entry.savedAt).toLocaleString(),
        'Winner': winner?.name ?? '',
        'Winning Score': winner?.total ?? '',
        [entry.game.usePlayer ? 'Players' : 'Teams']: entry.game.numberOfPlayers,
        'Rounds': entry.game.numberOfRounds
      };
    });

    const sheets: ExcelSheet[] = [
      {name: 'Summary', rows: summary},
      ...history.map(entry => ({
        name: `${entry.game.title} ${new Date(entry.savedAt).toLocaleDateString()}`,
        rows: this.buildExcelRows(entry.game)
      }))
    ];

    this.excelService.exportAsExcelWorkbook(sheets, 'Game_History');
  }

  // Ranked the same way as the current game's Export Scores: one row per player, in player order.
  private buildExcelRows(game: GameExportModel): ExcelRow[] {
    return game.scores.map((player: PlayerModel, i: number) => {
      const row: ExcelRow = {
        'Name': (game.names?.[i] ?? '').trim() || (game.usePlayer ? 'Player ' : 'Team ') + (i + 1),
        'Total': game.totals[i]
      };
      player.score.forEach((score: number, x: number) => row['Round ' + (x + 1)] = score);
      if (game.hasBonusRound) {
        row['Bonus Round'] = player.bonus;
      }
      return row;
    });
  }

  // Downloads the whole in-progress game (settings + every round's scores) as a
  // JSON file, so a game running across a long session can be handed off or
  // backed up instead of living only in this browser's localStorage.
  public exportGameToJson(): void {
    const data: GameExportModel = this.buildGameExport();
    const json: string = JSON.stringify(data, null, 2);
    const blob: Blob = new Blob([json], {type: GAME_EXPORT_TYPE});

    FileSaver.saveAs(blob, (this.title || TITLE_DEFAULT) + '_backup_' + new Date().getTime() + GAME_EXPORT_EXTENSION);
  }

  public buildGameExport(): GameExportModel {
    return {
      version: GAME_EXPORT_VERSION,
      exportedAt: new Date().toISOString(),
      title: this.title,
      numberOfPlayers: this.numberOfPlayers,
      numberOfRounds: this.numberOfRounds,
      lastRoundNumber: this.lastRoundNumber,
      usePlayer: this.usePlayer,
      shouldSortByPlayer: this.shouldSortByPlayer,
      showLastRoundScores: this.showLastRoundScores,
      applyScoresNextRound: this.applyScoresNextRound,
      hasBonusRound: this.hasBonusRound,
      color: this.color,
      names: _.cloneDeep(this.names),
      scores: _.cloneDeep(this.scores),
      totals: _.cloneDeep(this.totals)
    };
  }

  //#region Game History
  /** Saves the current game to history (if any score was entered) and starts over with the same settings and names. */
  public startNewGame(): boolean {
    const saved: boolean = this.saveCurrentGameToHistory();
    this.lastRoundNumber = 0;
    this.resetScores(true);
    this.saveToLocalStorage();
    return saved;
  }

  public saveCurrentGameToHistory(): boolean {
    if (!this.hasAnyScore()) {
      return false;
    }

    const entry: GameHistoryEntry = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
      savedAt: new Date().toISOString(),
      game: this.buildGameExport()
    };
    this.writeHistory([entry, ...this.getHistory()]);
    return true;
  }

  /** Newest first. */
  public getHistory(): GameHistoryEntry[] {
    const stored: string = window.localStorage.getItem(HISTORY_KEY);
    if (this.isNullOrUndefined(stored)) {
      return [];
    }

    try {
      const parsed: unknown = JSON.parse(stored);
      return Array.isArray(parsed)
        ? parsed.filter((entry: GameHistoryEntry) => entry && typeof entry.id === 'string' && this.isValidGameExport(entry.game))
        : [];
    } catch {
      return [];
    }
  }

  public deleteHistoryEntry(id: string): void {
    this.writeHistory(this.getHistory().filter(entry => entry.id !== id));
  }

  /** A saved game's players with their names, highest total first. */
  public getStandings(game: GameExportModel): GameStanding[] {
    return game.totals
      .map((total: number, i: number) => ({
        name: (game.names?.[i] ?? '').trim() || (game.usePlayer ? 'Player ' : 'Team ') + (i + 1),
        total
      }))
      .sort((a, b) => b.total - a.total);
  }

  private hasAnyScore(): boolean {
    return this.scores.some(player => player.bonus !== 0 || player.score.some(score => +score !== 0));
  }

  private writeHistory(history: GameHistoryEntry[]): void {
    let entries: GameHistoryEntry[] = history.slice(0, HISTORY_LIMIT);
    // A full localStorage drops the oldest games until the rest fit.
    while (entries.length > 0) {
      try {
        window.localStorage.setItem(HISTORY_KEY, JSON.stringify(entries));
        return;
      } catch {
        entries = entries.slice(0, -1);
      }
    }
    window.localStorage.removeItem(HISTORY_KEY);
  }

  //#endregion

  //#region Share Link
  // Builds a link holding the whole game, so it can be picked up on another device or by another
  // scorekeeper. The site is static, so the state rides in the URL instead of on a server.
  public async buildShareUrl(game: GameExportModel = this.buildGameExport()): Promise<string> {
    const json: string = JSON.stringify(game);
    const encoded: string = await this.encodeShareValue(json);
    const params = new URLSearchParams();
    params.set(SHARE_PARAM, encoded);
    return `${location.origin}${location.pathname}?${params.toString()}`;
  }

  /**
   * Native share sheet on phones (text it, AirDrop it); clipboard copy everywhere else.
   * Throws if neither works.
   */
  public async shareGameLink(game: GameExportModel = this.buildGameExport()): Promise<'shared' | 'copied' | 'cancelled'> {
    const url: string = await this.buildShareUrl(game);

    if (navigator.share) {
      try {
        await navigator.share({title: (game.title || TITLE_DEFAULT) + ' Rankings', url});
        return 'shared';
      } catch (error) {
        if ((error as DOMException)?.name === 'AbortError') {
          return 'cancelled';
        }
      }
    }

    await navigator.clipboard.writeText(url);
    return 'copied';
  }

  /** The shared-game value in the current URL, if this visit came from a share link. */
  public readSharedGameFromUrl(): string | null {
    const query = this.location.path().split('?')[1] ?? '';
    return new URLSearchParams(query).get(SHARE_PARAM);
  }

  /** Drops the shared game from the URL so a reload or bookmark doesn't offer it again. */
  public clearSharedGameFromUrl(): void {
    const [path, query = ''] = this.location.path().split('?');
    const params = new URLSearchParams(query);
    params.delete(SHARE_PARAM);
    const rest = params.toString();
    this.location.replaceState(rest ? `${path || '/'}?${rest}` : (path || '/'));
  }

  public async parseShareValue(value: string): Promise<GameExportModel> {
    let json: string;
    try {
      json = await this.decodeShareValue(value);
    } catch {
      throw new Error('That share link is broken or incomplete.');
    }
    return this.parseGameExport(json);
  }

  private async encodeShareValue(json: string): Promise<string> {
    const bytes: Uint8Array = new TextEncoder().encode(json);
    if (typeof CompressionStream === 'undefined') {
      return 'j' + this.toBase64Url(bytes);
    }
    const compressed = await this.pipeBytes(bytes, new CompressionStream('deflate-raw'));
    return 'z' + this.toBase64Url(compressed);
  }

  private async decodeShareValue(value: string): Promise<string> {
    const tag: string = value.charAt(0);
    const bytes: Uint8Array = this.fromBase64Url(value.slice(1));
    if (tag === 'j') {
      return new TextDecoder().decode(bytes);
    }
    if (tag === 'z' && typeof DecompressionStream !== 'undefined') {
      return new TextDecoder().decode(await this.pipeBytes(bytes, new DecompressionStream('deflate-raw')));
    }
    throw new Error('Unsupported share format');
  }

  private async pipeBytes(bytes: Uint8Array, transform: CompressionStream | DecompressionStream): Promise<Uint8Array> {
    const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(transform);
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }

  private toBase64Url(bytes: Uint8Array): string {
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  private fromBase64Url(value: string): Uint8Array {
    const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
    const binary = atob(base64 + '='.repeat((4 - base64.length % 4) % 4));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }

  //#endregion

  // Parses and validates a backup file's contents. Throws with a message fit
  // to show the player directly if the file isn't a game backup this app can
  // read, rather than failing silently or applying a half-shaped game.
  public parseGameExport(fileContents: string): GameExportModel {
    let parsed: unknown;

    try {
      parsed = JSON.parse(fileContents);
    } catch {
      throw new Error('That file is not valid JSON.');
    }

    if (!this.isValidGameExport(parsed)) {
      throw new Error('That file is not a valid Scorekeeping By Rounds backup.');
    }

    return parsed;
  }

  private isValidGameExport(value: unknown): value is GameExportModel {
    if (!value || typeof value !== 'object') {
      return false;
    }

    const data = value as Record<string, unknown>;

    if (typeof data.numberOfPlayers !== 'number' || data.numberOfPlayers <= 0) {
      return false;
    }

    if (typeof data.numberOfRounds !== 'number' || data.numberOfRounds <= 0) {
      return false;
    }

    if (typeof data.title !== 'string') {
      return false;
    }

    if (!Array.isArray(data.totals) || data.totals.length !== data.numberOfPlayers) {
      return false;
    }

    if (!Array.isArray(data.scores) || data.scores.length !== data.numberOfPlayers) {
      return false;
    }

    return (data.scores as unknown[]).every((playerScore: unknown) => {
      if (!playerScore || typeof playerScore !== 'object') {
        return false;
      }

      const player = playerScore as Record<string, unknown>;
      return Array.isArray(player.score)
        && player.score.length === data.numberOfRounds
        && typeof player.bonus === 'number';
    });
  }

  // Overwrites the current settings and scores with an already-validated
  // backup, persists it, and tells every page to re-render from it.
  public applyImportedGame(data: GameExportModel): void {
    this.title = data.title;
    this.numberOfPlayers = data.numberOfPlayers;
    this.numberOfRounds = data.numberOfRounds;
    this.lastRoundNumber = data.lastRoundNumber ?? 0;
    this.usePlayer = !!data.usePlayer;
    this.shouldSortByPlayer = !!data.shouldSortByPlayer;
    this.showLastRoundScores = !!data.showLastRoundScores;
    this.applyScoresNextRound = !!data.applyScoresNextRound;
    this.hasBonusRound = !!data.hasBonusRound;
    this.scores = _.cloneDeep(data.scores);
    this.totals = _.cloneDeep(data.totals);
    this.names = this.fitNamesToPlayers(Array.isArray(data.names) ? data.names : []);

    if (data.color) {
      this.setColor(data.color);
    }

    this.saveToLocalStorage();
    this._settingsResetSubject.next(true);
  }

  //#endregion

  //#region Get From Local Storage
  public readLocalStorage(): void {
    this.readFromLocalStorage();

    if (this.lastRoundNumber < this.figureOutLastRoundEnteredNotAboveNumberOfRounds()) {
      this.lastRoundNumber = this.figureOutLastRoundEnteredNotAboveNumberOfRounds();
    }
    this.kickOffInitialScoreAndTotal();
  }

  private readFromLocalStorage(): void {
    this.numberOfPlayers = +this.getItemOrDefault('players', TEN + '');
    this.numberOfRounds = +this.getItemOrDefault('rounds', TEN + '');
    this.lastRoundNumber = +this.getItemOrDefault('last-round', ZERO + '');

    this.title = this.getItemOrDefault('title', TITLE_DEFAULT);

    this.shouldSortByPlayer = this.getBoolean(this.getItemOrDefault('sort-by-player', TRUE_DEFAULT));
    this.showLastRoundScores = this.getBoolean(this.getItemOrDefault('show-last-round', TRUE_DEFAULT));
    this.usePlayer = this.getBoolean(this.getItemOrDefault('use-player', TRUE_DEFAULT));
    this.hasBonusRound = this.getBoolean(this.getItemOrDefault('has-bonus-round', FALSE_DEFAULT));
    this.applyScoresNextRound = this.getBoolean(this.getItemOrDefault('apply-scores-next-round', TRUE_DEFAULT));

    this.scores = this.getScoresOrDefault(false);
    this.totals = this.getTotalsOrDefault(false);
    this.names = this.getNamesOrDefault();

    this.setColor(this.getItemOrDefault('color', COLOR_DEFAULT));
  }

  private getBoolean(value: string | boolean | number): boolean {
    switch (value) {
      case true:
      case 'true':
      case 1:
      case '1':
      case 'on':
      case 'yes':
        return true;
      default:
        return false;
    }
  }

  private isNullOrUndefined(str: string): boolean {
    return str == null || str === 'undefined' || str === 'null';
  }

  private getNamesOrDefault(): string[] {
    const stored: string = window.localStorage.getItem('names');
    let value: unknown = [];
    if (!this.isNullOrUndefined(stored)) {
      try {
        value = JSON.parse(stored);
      } catch {
        value = [];
      }
    }
    return this.fitNamesToPlayers(Array.isArray(value) ? value : []);
  }

  /** A saved list, [] when there is none, or null when it is damaged. */
  private readList<T>(key: string, isValid: (entry: unknown) => entry is T): T[] | null {
    const stored: string = window.localStorage.getItem(key);
    if (this.isNullOrUndefined(stored)) {
      return [];
    }

    try {
      const parsed: unknown = JSON.parse(stored);
      if (Array.isArray(parsed) && parsed.every(isValid)) {
        return parsed;
      }
    } catch {
      // Falls through to the same handling as any other value that isn't a valid list.
    }

    this.keepDamagedItem(key, stored);
    return null;
  }

  // The next save overwrites the key, so the text is set aside in case it can be repaired by hand.
  private keepDamagedItem(key: string, item: string): void {
    try {
      window.localStorage.setItem(key + DAMAGED_SUFFIX, item);
    } catch {
      // No room for a copy; opening the app matters more.
    }
  }

  private getTotalsOrDefault(useDefault: boolean): number[] {
    const stored: number[] | null = this.readList('totals', (total): total is number => typeof total === 'number');
    // Damaged totals can be worked out again, as long as every player's scores were read.
    if (stored === null && !useDefault && this.scores.length >= this.numberOfPlayers) {
      return this.calculateTotals();
    }

    let value: number[] = stored ?? [];

    if (value.length === 0 || useDefault) {
      let i: number = 0;
      for (i; i < this.numberOfPlayers; i++) {
        let y = 0;

        value[i] = _.cloneDeep(y);
      }
    }

    return value;
  }

  private getScoresOrDefault(useDefault: boolean): PlayerModel[] {
    let value: PlayerModel[] = this.readList(
      'scores',
      (player): player is PlayerModel => Array.isArray((player as PlayerModel | null)?.score)
    ) ?? [];

    if (value.length === 0 || useDefault) {
      let i: number = 0;
      for (i; i < this.numberOfPlayers; i++) {
        let y: PlayerModel = {
          score: [],
          bonus: 0
        };

        let x: number = 0;
        for (x; x < this.numberOfRounds; x++) {
          y.score.push(0);
        }

        value[i] = _.cloneDeep(y);
      }
    }

    return value;
  }

  private getItemOrDefault(key: string, defaultValue: string): string {
    const item: string = window.localStorage.getItem(key);
    return !this.isNullOrUndefined(item) ? item : _.cloneDeep(defaultValue);
  }

  private saveToLocalStorage(): void {
    let items: LocalStorageSaveItem[] = [
      new LocalStorageSaveItem({
        key: 'players',
        value: this.numberOfPlayers.toString()
      }),
      new LocalStorageSaveItem({
        key: 'rounds',
        value: this.numberOfRounds.toString()
      }),
      new LocalStorageSaveItem({
        key: 'last-round',
        value: this.lastRoundNumber.toString()
      }),
      new LocalStorageSaveItem({
        key: 'sort-by-player',
        value: this.shouldSortByPlayer.toString()
      }),
      new LocalStorageSaveItem({
        key: 'show-last-round',
        value: this.showLastRoundScores.toString()
      }),
      new LocalStorageSaveItem({
        key: 'use-player',
        value: this.usePlayer.toString()
      }),
      new LocalStorageSaveItem({
        key: 'has-bonus-round',
        value: this.hasBonusRound.toString()
      }),
      new LocalStorageSaveItem({
        key: 'apply-scores-next-round',
        value: this.applyScoresNextRound.toString()
      }),
      new LocalStorageSaveItem({
        key: 'title',
        value: this.title
      }),
      new LocalStorageSaveItem({
        key: 'scores',
        value: JSON.stringify(this.scores)
      }),
      new LocalStorageSaveItem({
        key: 'totals',
        value: JSON.stringify(this.totals)
      }),
      new LocalStorageSaveItem({
        key: 'names',
        value: JSON.stringify(this.names ?? [])
      }),
    ];

    items.forEach(item => {
      this.saveItemToLocalStorage(item.key, item.value);
    });

    this.saveColorToLocalStorage();
  }

  private saveColorToLocalStorage(): void {
    window.localStorage.setItem('color', this.color);
  }

  private saveItemToLocalStorage(key: string, value: string): void {
    window.localStorage.setItem(key, value);
  }
}
