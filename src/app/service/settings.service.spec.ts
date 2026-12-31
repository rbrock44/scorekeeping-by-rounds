import { TestBed } from '@angular/core/testing';

import { SettingsService } from './settings.service';
import { ExcelService } from './excel.service';
import { Pages } from '../constants/constants';
import { Location } from '@angular/common';
import { provideLocationMocks } from '@angular/common/testing';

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

describe('SettingsService damaged storage', () => {
    const create = (): SettingsService => {
        TestBed.configureTestingModule({
            providers: [ExcelService, SettingsService, provideLocationMocks()]
        });
        return TestBed.inject(SettingsService);
    };

    beforeEach(() => {
        window.localStorage.clear();
        window.localStorage.setItem('players', '2');
        window.localStorage.setItem('rounds', '2');
    });
    afterEach(() => window.localStorage.clear());

    it('should open with zero scores when they cannot be read, and keep the text', () => {
        for (const damaged of ['[{"score":[1,', '{"score":[1]}', '[null,null]']) {
            TestBed.resetTestingModule();
            window.localStorage.setItem('scores', damaged);

            expect(create().scores).toEqual([{ score: [0, 0], bonus: 0 }, { score: [0, 0], bonus: 0 }]);
            expect(window.localStorage.getItem('scores-damaged')).toBe(damaged);
        }
    });

    it('should work damaged totals out again from the scores', () => {
        window.localStorage.setItem('scores', '[{"score":[3,4],"bonus":0},{"score":[1,1],"bonus":0}]');
        window.localStorage.setItem('totals', '[7,');

        expect(create().totals).toEqual([7, 2]);
    });

    it('should leave a readable game alone', () => {
        window.localStorage.setItem('scores', '[{"score":[3,4],"bonus":0},{"score":[1,1],"bonus":0}]');
        window.localStorage.setItem('totals', '[7,2]');

        const service = create();

        expect(service.scores[0].score).toEqual([3, 4]);
        expect(service.totals).toEqual([7, 2]);
        expect(window.localStorage.getItem('scores-damaged')).toBeNull();
    });
});

describe('SettingsService names', () => {
    let service: SettingsService;

    beforeEach(() => {
        window.localStorage.clear();
        TestBed.configureTestingModule({
            providers: [ExcelService, SettingsService, provideLocationMocks()]
        });
        service = TestBed.inject(SettingsService);
    });

    afterEach(() => window.localStorage.clear());

    it('should fall back to the default name when none is set', () => {
        expect(service.getPlayerName(0)).toBe('Player 1');
    });

    it('should use a custom name and keep scores', () => {
        service.scores[0].score[0] = 7;
        service.updateNames(['  Alice  ', '']);
        expect(service.getPlayerName(0)).toBe('Alice');
        expect(service.getPlayerName(1)).toBe('Player 2');
        expect(service.scores[0].score[0]).toBe(7);
    });

    it('should persist names to local storage', () => {
        service.updateNames(['Alice']);
        service.readLocalStorage();
        expect(service.names[0]).toBe('Alice');
        expect(service.names.length).toBe(service.numberOfPlayers);
    });
});

describe('SettingsService share link', () => {
    let service: SettingsService;
    let location: Location;

    beforeEach(() => {
        window.localStorage.clear();
        TestBed.configureTestingModule({
            providers: [ExcelService, SettingsService, provideLocationMocks()]
        });
        service = TestBed.inject(SettingsService);
        location = TestBed.inject(Location);
    });

    afterEach(() => window.localStorage.clear());

    it('should round-trip the game through a share link', async () => {
        service.scores[2].score[3] = 9;
        service.updateNames(['Alice']);
        const url = new URL(await service.buildShareUrl());
        const value = url.searchParams.get('game');

        const data = await service.parseShareValue(value);
        expect(data.scores[2].score[3]).toBe(9);
        expect(data.names[0]).toBe('Alice');
        expect(data.numberOfPlayers).toBe(service.numberOfPlayers);
    });

    it('should reject a broken share link', async () => {
        await expect(service.parseShareValue('zNotReal')).rejects.toThrowError(/broken|not a valid/);
    });

    it('should strip the shared game from the url but keep the page', () => {
        location.replaceState('/?page=Settings&game=zabc');
        expect(service.readSharedGameFromUrl()).toBe('zabc');
        service.clearSharedGameFromUrl();
        expect(location.path()).toBe('/?page=Settings');
        expect(service.readSharedGameFromUrl()).toBeNull();
    });
});

describe('SettingsService game history', () => {
    let service: SettingsService;

    beforeEach(() => {
        window.localStorage.clear();
        TestBed.configureTestingModule({
            providers: [ExcelService, SettingsService, provideLocationMocks()]
        });
        service = TestBed.inject(SettingsService);
    });

    afterEach(() => window.localStorage.clear());

    it('should save the game to history and clear scores on new game', () => {
        service.updateNames(['Alice']);
        service.updateScores(0, [5, 8, 0, 0, 0, 0, 0, 0, 0, 0]);

        expect(service.startNewGame()).toBe(true);

        const history = service.getHistory();
        expect(history.length).toBe(1);
        expect(history[0].game.scores[1].score[0]).toBe(8);
        expect(service.scores[1].score[0]).toBe(0);
        expect(service.getPlayerName(0)).toBe('Alice');
    });

    it('should not save an unscored game', () => {
        expect(service.startNewGame()).toBe(false);
        expect(service.getHistory().length).toBe(0);
    });

    it('should rank standings by total with names', () => {
        service.updateNames(['Alice']);
        service.updateScores(0, [5, 8, 0, 0, 0, 0, 0, 0, 0, 0]);
        const standings = service.getStandings(service.buildGameExport());
        expect(standings[0]).toEqual({ name: 'Player 2', total: 8 });
        expect(standings[1]).toEqual({ name: 'Alice', total: 5 });
    });

    it('should keep newest first, delete entries, and survive reset everything', () => {
        service.updateScores(0, [1, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
        service.startNewGame();
        service.updateScores(0, [2, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
        service.startNewGame();

        let history = service.getHistory();
        expect(history.map(entry => entry.game.totals[0])).toEqual([2, 1]);

        service.resetEverything();
        history = service.getHistory();
        expect(history.length).toBe(2);

        service.deleteHistoryEntry(history[0].id);
        expect(service.getHistory().map(entry => entry.game.totals[0])).toEqual([1]);
    });
});

describe('SettingsService history export', () => {
    let service: SettingsService;
    let excel: ExcelService;

    beforeEach(() => {
        window.localStorage.clear();
        TestBed.configureTestingModule({
            providers: [ExcelService, SettingsService, provideLocationMocks()]
        });
        service = TestBed.inject(SettingsService);
        excel = TestBed.inject(ExcelService);
    });

    afterEach(() => window.localStorage.clear());

    it('should export a summary sheet plus one sheet per saved game', () => {
        const spy = vi.spyOn(excel, 'exportAsExcelWorkbook').mockReturnValue(undefined);
        service.updateNames(['Alice']);
        service.updateScores(0, [5, 8, 0, 0, 0, 0, 0, 0, 0, 0]);
        service.startNewGame();

        service.exportHistoryToExcel();

        const sheets = vi.mocked(spy).mock.lastCall[0];
        expect(sheets.length).toBe(2);
        expect(sheets[0].name).toBe('Summary');
        expect(sheets[0].rows[0]['Winner']).toBe('Player 2');
        expect(sheets[1].rows[0]['Name']).toBe('Alice');
        expect(sheets[1].rows[1]['Round 1']).toBe(8);
    });
});
