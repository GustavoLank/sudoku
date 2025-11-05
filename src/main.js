import confetti from "canvas-confetti";

import Sudoku, { Cell as GameCell } from "./sudoku";
import HistoryManager from "./HistoryManager";
import { algorithmX } from "./dlx";
import { randomInteger } from "./util";

const DIFFICULTY_CHUNK_COUNT = {
    'easy': 10,
    'medium': 36,
    'hard': 33,
    'extreme': 12
};

const DIFFICULTY_NAME = {
    'easy': "Fácil",
    'medium': "Médio",
    'hard': "Difícil",
    'extreme': "Extremo",
    'custom': "Personalizado"
};

const MAX_HISTORY_COUNT = 512;




class GridCell extends GameCell {
    constructor(num) {
        super(num);

        this.notes = new Set();
        this.mode = 'number';
    }

    set(num, final=false) {
        super.set(num, final);

        this.clearNotes();
        this.setMode('number');
    }

    updateContent() {
        if (this.isFinal()) {
            this.div.classList.add('final');
            this.div.textContent = this.num.toString();
        }
        else {
            this.div.classList.remove('final');
            
            if (this.mode === 'number') {
                if (this.num !== 0)
                    this.div.textContent = this.num.toString();
                else
                    this.div.textContent = "";
            }
            else if (this.mode === 'note') {
                const children = this.div.firstElementChild.children;
                for (let i = 1; i <= 9; i++) {
                    children[i - 1].textContent = this.hasNote(i) ? i.toString() : "";
                }
            }
        }
    }

    setHighlight(isSelected, isSameNumber, isPeer, isWrong) {
        this.div.classList.remove('selected');
        this.div.classList.remove('peer');
        this.div.classList.remove('same-number');
        this.div.classList.remove('wrong');

        if (isSelected) this.div.classList.add('selected');
        else if (isSameNumber) this.div.classList.add('same-number');
        else if (isPeer) this.div.classList.add('peer');

        if (isWrong) this.div.classList.add('wrong');
    }

    hasNote(num) {
        return this.notes.has(num);
    }

    addNote(...nums) {
        this.notes.add(...nums);
        this.setMode('note');
        this.num = 0;
    }

    removeNote(num) {
        this.notes.delete(num);
        this.setMode('note');
        this.num = 0;
    }

    clearNotes() {
        this.notes.clear();
    }

    getNotes() {
        return this.notes;
    }

    getMode() {
        return this.mode;
    }

    setMode(mode) {
        if (this.mode === mode) return;

        this.mode = mode;

        if (mode == 'number') {
            this.div.firstElementChild.remove();
        }
        else if (mode === 'note') {
            this.div.textContent = "";
            const notes = document.createElement('div');
            notes.className = 'notes';
            for (let i = 1; i <= 9; i++) {
                const noteNum = document.createElement('div');
                noteNum.textContent = i.toString();
                notes.appendChild(noteNum);
            }
            this.div.appendChild(notes);
        }
    }
}


const editModeActionButton = document.querySelector('#actions button[data-action="change-mode"]');
const difficultyText = document.getElementById('difficulty-text');

let sudoku;
let selectedCell = null;
let editMode = 'number'; // 'number' or 'note'


const Popup = (function () {
    const popup = document.getElementById('popup');
    const messageEl = popup.lastElementChild;
    const list = [];
    let showing = false;
    let tryNext = false;

    popup.addEventListener('transitionend', _next);

    function _next(e) {
        if (e.target !== popup) return;
        if (!tryNext) return;
        _show();
    }

    function _hide() {
        popup.classList.remove('show');
        tryNext = true;
    }

    function _show() {
        const msg = list[0];
        if (!msg) {
            showing = false;
            return;
        }
        list.splice(0, 1);
        
        showing = true;
        tryNext = false;
        popup.classList.add('show');
        messageEl.textContent = msg;

        setTimeout(_hide, 2500);
    }

    function push(msg) {
        list.push(msg);
        if (!showing) _show();
    }

    return {
        push
    };
})();

const Timer = (function () {
    const INTERVAL = 1000; // 1 second
    const timeSpent = document.getElementById('time-spent');

    let isRunning = false;
    let wasRunning = false;
    let totalSeconds = 0;
    let startTime;
    let timeoutId;
    let remaining = INTERVAL;

    document.addEventListener('visibilitychange', _handleVisibilityChange);

    function _update() {
        totalSeconds++;
        _setText();

        startTime = performance.now();
        remaining = INTERVAL;
        timeoutId = setTimeout(_update, remaining);
    }

    function _setText() {
        const seconds = totalSeconds % 60;
        const minutes = Math.floor(totalSeconds / 60);
        timeSpent.textContent = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    }

    function _handleVisibilityChange() {
        if (document.hidden) {
            if (isRunning) {
                pause();
                wasRunning = true;
            }
        }
        else {
            if (wasRunning) resume();
        }
    }

    function start() {
        if (isRunning) {
            clearTimeout(timeoutId);
        }

        totalSeconds = 0;
        _setText();

        wasRunning = true;
        isRunning = true;
        startTime = performance.now();
        timeoutId = setTimeout(_update, remaining);
    }

    function stop() {
        wasRunning = false;
        pause();
    }

    function pause() {
        if (!isRunning) return;

        clearTimeout(timeoutId);
        remaining -= performance.now() - startTime;
        isRunning = false;
    }

    function resume() {
        if (isRunning) return;

        isRunning = true;
        startTime = performance.now();
        timeoutId = setTimeout(_update, remaining);
    }

    function getTimeSpent() {
        return totalSeconds;
    }

    function setTimeSpent(v) {
        totalSeconds = v;
        _setText();
    }

    return {
        start,
        stop,
        pause,
        resume,
        getTimeSpent,
        setTimeSpent
    };
})();

const GameData = (function () {
    const data = {
        solved: false,
        puzzle: "000000000000000000000000000000000000000000000000000000000000000000000000000000000",
        difficulty: 'none',
        rating: '',
        timeSpent: 0,
    };


    window.addEventListener('beforeunload', save);


    function set(puzzle, difficulty, rating) {
        data.puzzle = puzzle;
        data.difficulty = difficulty;
        data.rating = rating;
    }

    function setSolved(v) {
        data.solved = !!v;
    }

    function load() {
        let newData = localStorage.getItem('game');
        if (newData === null) return;
        newData = JSON.parse(newData);

        if (typeof newData.solved === 'boolean') data.solved = newData.solved;
        if (typeof newData.puzzle === 'string') data.puzzle = newData.puzzle;
        if (typeof newData.timeSpent === 'number') data.timeSpent = newData.timeSpent;
        if (typeof newData.difficulty === 'string') data.difficulty = newData.difficulty;
        if (typeof newData.rating === 'string') data.rating = newData.rating;
        if (Array.isArray(newData.inputs)) data.inputs = newData.inputs;

        if (!isSolved()) Timer.start();
        Timer.setTimeSpent(data.timeSpent);
        setDifficultyText(data.difficulty, data.rating);
        sudoku.setFromString(data.puzzle);
        
        if (data.inputs) {
            setFromSnapshot(data.inputs);
        }
    }

    function save() {
        data.timeSpent = Timer.getTimeSpent();
        data.inputs = snapshotBoardState();
        localStorage.setItem('game', JSON.stringify(data));
    }

    function isSolved() {
        return !!data.solved;
    }

    return {
        load,
        save,
        set,
        setSolved,
        isSolved
    };
})();

const History = new HistoryManager({
    'set_number': {
        undo: (data) => {
            data.cell.set(data.oldNum);
            for (const note of data.oldNotes) data.cell.addNote(note);
            
            for (const peer of data.modifiedPeers) {
                peer.addNote(data.newNum);
            }
        },
        redo: (data) => {
            data.cell.set(data.newNum);
            for (const peer of data.modifiedPeers) {
                peer.removeNote(data.newNum);
            }
        }
    },
    'add_note': {
        undo: (data) => {
            data.cell.removeNote(data.num);
        },
        redo: (data) => {
            data.cell.addNote(data.num);
        }
    },
    'remove_note': {
        undo: (data) => {
            data.cell.addNote(data.num);
        },
        redo: (data) => {
            data.cell.removeNote(data.num);
        }
    },
    'clear_notes': {
        undo: (data) => {
            data.cell.addNote(...data.old);
        },
        redo: (data) => {
            data.cell.clearNotes();
        }
    },
    'auto_solve': {
        undo: (data) => {
            setFromSnapshot(data.old);
        },
        redo: (data) => {
            setFromSnapshot(data.new);
        }
    }
}, MAX_HISTORY_COUNT);


function setupKeyEvents() {
    window.addEventListener('keydown', handleKeyEvent);

    function handleKeyEvent(e) {
        if (e.key === ' ') {
            e.preventDefault();
            toggleEditMode();
            return;
        }
        if (e.key === 'h') History.print();
        if (e.code === 'ArrowUp') {
            const newY = selectedCell.y === 0 ? 8 : (selectedCell.y - 1) % 9;
            selectedCell = sudoku.getCell(selectedCell.x, newY);
        }
        else if (e.code === 'ArrowDown') {
            const newY = (selectedCell.y + 1) % 9;
            selectedCell = sudoku.getCell(selectedCell.x, newY);
        }
        else if (e.code === 'ArrowLeft') {
            const newX = selectedCell.x === 0 ? 8 : (selectedCell.x - 1) % 9;
            selectedCell = sudoku.getCell(newX, selectedCell.y);
        }
        else if (e.code === 'ArrowRight') {
            const newX = (selectedCell.x + 1) % 9;
            selectedCell = sudoku.getCell(newX, selectedCell.y);
        }
        else if (e.key >= '1' && e.key <= '9') {
            handleNumberInput(parseInt(e.key));
        }
        else if (e.code === 'Backspace' || e.code === 'Delete') {
            handleNumberInput(0);
        }
        else {
            return;
        }

        updateBoard();
    }
}

function setupDOMEvents() {
    setupKeyEvents();


    // Numpad buttons
    for (const but of document.querySelectorAll('#numpad button')) {
        but.addEventListener('click', handleNumpadClick);
    }
    function handleNumpadClick(e) {
        e.stopPropagation();
        handleNumberInput(parseInt(e.currentTarget.dataset.value));
        updateBoard();
    }


    // Action buttons
    for (const but of document.querySelectorAll('#actions button')) {
        but.addEventListener('click', handleActionClick);
    }
    function handleActionClick(e) {
        e.stopPropagation();
        switch (e.currentTarget.dataset.action) {
            case 'remove':
                handleNumberInput(0);
                break;
            case 'change-mode':
                toggleEditMode();
                break;
            case 'undo':
                History.undo();
                break;
            case 'redo':
                History.redo();
                break;
        }
        updateBoard();
    }



    const newGameBut = document.getElementById('new-game-button');
    const newGameDropdown = newGameBut.nextElementSibling;
    newGameBut.addEventListener('click', handleNewGameClick);
    for (const el of newGameDropdown.children) {
        el.addEventListener('click', handleNewGameSelectDifficulty);
    }
    function showNewGameDropdown() {
        newGameDropdown.classList.add('open');
    }
    function hideNewGameDropdown() {
        newGameDropdown.classList.remove('open');
    }
    function handleNewGameClick(e) {
        e.stopPropagation();
        hideMoreActionsDropdown();
        if (newGameDropdown.classList.contains('open'))
            hideNewGameDropdown();
        else
            showNewGameDropdown();
    }
    function handleNewGameSelectDifficulty(e) {
        e.stopPropagation();
        hideNewGameDropdown();

        const difficulty = e.currentTarget.dataset.difficulty;
        loadNewGame(difficulty);
    }



    const moreActionsBut = document.getElementById('more-actions-button');
    const moreActionsDropdown = moreActionsBut.nextElementSibling;
    moreActionsBut.addEventListener('click', handleMoreActionsClick);
    for (const el of moreActionsDropdown.children) {
        el.addEventListener('click', handleMoreActionsSelect);
    }
    function showMoreActionsDropdown() {
        moreActionsDropdown.classList.add('open');
        moreActionsBut.lastElementChild.classList.add('rotate');
    }
    function hideMoreActionsDropdown() {
        moreActionsDropdown.classList.remove('open');
        moreActionsBut.lastElementChild.classList.remove('rotate');
    }
    function handleMoreActionsClick(e) {
        e.stopPropagation();
        hideNewGameDropdown();
        if (moreActionsDropdown.classList.contains('open'))
            hideMoreActionsDropdown();
        else
            showMoreActionsDropdown();
    }
    function handleMoreActionsSelect(e) {
        e.stopPropagation();
        hideMoreActionsDropdown();

        const action = e.currentTarget.dataset.action;
        
        switch (action) {
            case 'solve':
                selectedCell = null;
                solvePuzzle();
                break;
            case 'complete-candidates':
                completeCandidates();
                break;
            case 'restart':
                restartSamePuzzle();
                break;
        }
    }



    document.addEventListener('click', handleOutsideClick);
    function handleOutsideClick() {
        selectedCell = null;
        updateBoard();
        hideNewGameDropdown();
        hideMoreActionsDropdown();
    }
}

function createGrid() {
    const grid = document.getElementById('sudoku-grid');

    for (let i = 0; i < 9; i++) {
        const box = document.createElement('div');
        box.className = 'sudoku-box';

        for (let j = 0; j < 9; j++) {
            const x = j % 3 + 3*(i % 3);
            const y = Math.floor(j / 3) + 3*Math.floor(i / 3);
            
            const cell = createCellDiv(x, y);

            box.appendChild(cell);
        }

        grid.appendChild(box);
    }


    function createCellDiv(x, y) {
        const cell = sudoku.getCell(x, y);
        
        const div = document.createElement('div');
        div.className = 'sudoku-cell';
        div.dataset.cellX = x.toString();
        div.dataset.cellY = y.toString();

        cell.div = div;
        cell.x = x;
        cell.y = y;

        div.addEventListener('click', (e) => {
            e.stopPropagation();

            if (selectedCell === cell) return;

            selectedCell = cell;

            updateBoard();
        });

        return div;
    }
}

function updateBoard() {
    const counts = {};

    for (let x = 0; x < 9; x++) {
        for (let y = 0; y < 9; y++) {
            const cell = sudoku.getCell(x, y);
            const isSelected = selectedCell === cell;
            const isSameNumber = cell.num !== 0 && !!(selectedCell?.num === cell.num);
            const isPeer = selectedCell !== null && (
                x === selectedCell.x
                || y == selectedCell.y
                || Sudoku.areInSameBox(x, y, selectedCell.x, selectedCell.y)
            );
            const isWrong = cell.num !== 0 && !sudoku.verifyNumberInCell(x, y, cell.num);
            
            cell.updateContent();
            cell.setHighlight(isSelected, isSameNumber, isPeer, isWrong);

            counts[cell.num] ??= 0;
            counts[cell.num]++;
        }
    }

    let boardFull = true;

    for (let i = 1; i <= 9; i++) {
        setNumpadButtonCount(i, counts[i]);
        if (counts[i] !== 9) boardFull = false;
    }

    if (boardFull && sudoku.verifyAll() && !GameData.isSolved())  {
        puzzleSolved();
    }
}

function puzzleSolved() {
    fireConfetti();
    Timer.stop();
    GameData.setSolved(true);
}

function fireConfetti() {
    const count = 200;
    const defaults = { origin: { y: 0.7 } };

    function fire(particleRatio, opts) {
        confetti({
            ...defaults,
            ...opts,
            particleCount: Math.floor(count * particleRatio)
        });
    }

    fire(0.25, {
        spread: 26,
        startVelocity: 55,
    });
    fire(0.2, {
        spread: 60,
    });
    fire(0.35, {
        spread: 100,
        decay: 0.91,
        scalar: 0.8
    });
    fire(0.1, {
        spread: 120,
        startVelocity: 25,
        decay: 0.92,
        scalar: 1.2
    });
    fire(0.1, {
        spread: 120,
        startVelocity: 45,
    });
}

function toggleEditMode() {
    editMode = editMode === 'number' ? 'note' : 'number';

    if (editMode === 'number') {
        editModeActionButton.className = "";
    }
    else {
        editModeActionButton.className = "checked";
    }
}

function setNumpadButtonCount(num, count) {
    const but = document.querySelector(`#numpad button[data-value="${num}"]`);
    if (count === 9) {
        but.classList.add('checked');
    }
    else {
        but.classList.remove('checked');
    }
}

function setDifficultyText(difficulty, rating) {
    const name = DIFFICULTY_NAME[difficulty];
    if (name) {
        if (difficulty === 'custom')
            difficultyText.textContent = `${name}`;
        else
            difficultyText.textContent = `Nível ${rating} — ${name}`;
    }
    else {
        difficultyText.textContent = "";
    }
}

function handleNumberInput(num) {
    if (!selectedCell || selectedCell.isFinal()) return;

    if (editMode === 'number') {
        const oldNum = selectedCell.num;
        const oldNotes = Array.from(selectedCell.getNotes());
        const modifiedPeers = [];

        selectedCell.set(num);

        sudoku.forEachPeer(selectedCell.x, selectedCell.y, cell => {
            if (cell.getMode() === 'note' && cell.hasNote(num)) {
                cell.removeNote(num);
                modifiedPeers.push(cell);
            }
        });

        History.do('set_number', {
            cell: selectedCell,
            oldNum,
            oldNotes,
            newNum: num,
            modifiedPeers,
        });
    }
    else if (editMode === 'note') {
        if (num === 0) {
            History.do('clear_notes', {
                cell: selectedCell,
                old: Array.from(selectedCell.getCandidates())
            });

            selectedCell.clearNotes();
        }
        else if (selectedCell.hasNote(num)) {
            selectedCell.removeNote(num);

            History.do('remove_note', {
                cell: selectedCell,
                num
            });
        }
        else {
            selectedCell.addNote(num);

            History.do('add_note', {
                cell: selectedCell,
                num
            });
        }
    }
}

async function loadNewGame(difficulty) {
    const chunk = randomInteger(0, DIFFICULTY_CHUNK_COUNT[difficulty]);

    try {
        const res = await fetch(`./${difficulty}/${chunk}.json`);
        const data = await res.json();
        const puzzleIdx = randomInteger(0, data.length);
        const [puzzle, rating] = data[puzzleIdx].split(" ");
        sudoku.setFromString(puzzle);

        setDifficultyText(difficulty, rating);
        Timer.start();
        History.clear();
        updateBoard();

        GameData.set(puzzle, difficulty, rating);
        GameData.setSolved(false);
    }
    catch (e) {
        console.error("Erro ao carregar novo jogo.");
        console.error(e);
    }
}

function restartSamePuzzle() {
    for (let col = 0; col < 9; col++) {
        for (let row = 0; row < 9; row++) {
            const cell = sudoku.getCell(col, row);
            if (cell.isFinal()) continue;
            cell.clearNotes();
            cell.set(0);
        }
    }
    Timer.start();
    History.clear();
    if (GameData.isSolved()) {
        GameData.setSolved(false);
    }
    updateBoard();
}

function solvePuzzle() {
    if (!sudoku.hasUnsolvedCells()) return;

    const dlx = sudoku.constructDLX();
    const res = algorithmX(dlx).next().value;

    if (res) {
        const oldBoard = snapshotBoardState();
        
        for (const place of res) {
            sudoku.getCell(place.col, place.row).set(place.num);
        }
        updateBoard();

        History.do('auto_solve', {
            old: oldBoard,
            new: snapshotBoardState()
        })
    }
    else {
        Popup.push("Sudoku sem solução!");
    }
}

function snapshotBoardState() {
    const res = [];
    for (let row = 0; row < 9; row++) {
        const thisRow = [];
        for (let col = 0; col < 9; col++) {
            const cell = sudoku.getCell(col, row);
            if (cell.isFinal()) {
                thisRow.push(null);
            }
            else {
                thisRow.push({
                    num: cell.num ?? 0,
                    notes: Array.from(cell.getNotes())
                });
            }
        }   
        res.push(thisRow);
    }
    return res;
}

function setFromSnapshot(snapshot) {
    for (let col = 0; col < 9; col++) {
        for (let row = 0; row < 9; row++) {
            const snapCell = snapshot[row][col];
            if (snapCell === null) continue;

            const cell = sudoku.getCell(col, row);
            cell.clearNotes();
            if (snapCell.num === undefined) {}
            cell.set(snapCell.num);
            for (const note of snapCell.notes) {
                cell.addNote(note);
            }
        }
    }
}

function completeCandidates() {
    sudoku.calculateCandidates();

    for (let col = 0; col < 9; col++) {
        for (let row = 0; row < 9; row++) {
            const cell = sudoku.getCell(col, row);
            cell.clearNotes();
            if (cell.num !== 0) continue;
            for (let n of cell.getCandidates()) {
                cell.addNote(n);
            }
        }
    }

    updateBoard();
}

function setupGame() {
    sudoku = new Sudoku(GridCell);
    const sudokuInput = [
        [0, 0, 0,   0, 0, 0,   0, 0, 0],
		[0, 0, 0,   0, 0, 0,   0, 0, 0],
		[0, 0, 0,   0, 0, 0,   0, 0, 0],

		[0, 0, 0,   0, 0, 0,   0, 0, 0],
		[0, 0, 0,   0, 0, 0,   0, 0, 0],
		[0, 0, 0,   0, 0, 0,   0, 0, 0],

		[0, 0, 0,   0, 0, 0,   0, 0, 0],
		[0, 0, 0,   0, 0, 0,   0, 0, 0],
		[0, 0, 0,   0, 0, 0,   0, 0, 0],
	];

    sudoku.set(sudokuInput);

    setupDOMEvents();
    createGrid();
    setDifficultyText('none');
    GameData.load();
    updateBoard();
}

setupGame();
