import { DLX } from './dlx';

class Cell {
    constructor(num) {
        this.num = num;
        this.c = new Set();
        this.f = num !== 0;
    }

    add(n) {
        this.c.add(n);
    }

    remove(n) {
        this.c.delete(n);
    }

    set(num, final=false) {
        this.num = num;
        this.f = final;
    }

    celstr() {
        if (!this.f)
            return "_";
        return this.num.toString();
    }

    isFinal() {
        return this.f;
    }

    getCandidates() {
        return this.c;
    }
}

class Sudoku {
    constructor(CellType = Cell) {
        this.grid = new Array(9);
        for (let row = 0; row < 9; row++) {
            this.grid[row] = new Array(9);
            for (let col = 0; col < 9; col ++) {
                this.grid[row][col] = new CellType(0);
            }
        }
    }

    set(input) {
        for (let row = 0; row < 9; row++) {
            for (let col = 0; col < 9; col ++) {
                const n = input[row][col];
                this.grid[row][col].set(n, n !== 0);
            }
        }

        if (!this.verifyAll()) {
            this.grid = [];
            return false;
        }
        this.calculateCandidates();
        return true;
    }

    setFromString(input) {
        for (let row = 0; row < 9; row++) {
            for (let col = 0; col < 9; col ++) {
                let n = input[row*9 + col];
                if (n === '.' || n === '_' || n === ' ')
                    n = 0;
                else
                    n = parseInt(n); 

                this.grid[row][col].set(n, n !== 0);
            }
        }

        if (!this.verifyAll()) {
            this.grid = [];
            return false;
        }
        this.calculateCandidates();
        return true;
    }

    getCell(col, row) {
        return this.grid[row][col];
    }

    getCandidates(col, row) {
        return this.grid[row][col].c;
    }

    verifyRow(row) {
        const t = new Set();
        for (let i = 0; i < 9; i++) {
            const n = this.grid[row][i].num;
            if (n === 0) continue;
            if (t.has(n)) return false;
            t.add(n);
        }
        return true;
    }

    verifyColumn(col) {
        const t = new Set();
        for (let i = 0; i < 9; i++) {
            const n = this.grid[i][col].num;
            if (n === 0) continue;
            if (t.has(n)) return false;
            t.add(n);
        }
        return true
    }

    verifyBox(box_x, box_y) {
        const t = new Set();
        const sx = Math.floor(box_x / 3) * 3;
        const sy = Math.floor(box_y / 3) * 3;
        for (let x = sx; x < sx + 3; x++) {
            for (let y = sy; y < sy + 3; y++) {
                const n = this.grid[y][x].num;
                if (n === 0) continue;
                if (t.has(n)) return false;
                t.add(n);
            }
        }
        return true;
    }

    verifyAll() {
        for (let i = 0; i < 9; i++) {
            if (!this.verifyRow(i)) return false;
        }
        
        for (let i = 0; i < 9; i++) {
            if (!this.verifyColumn(i)) return false;
        }

        for (let x = 0; x < 9; x += 3) {
            for (let y = 0; y < 9; y += 3) {
                if (!this.verifyBox(x, y))
                    return false;
            }
        }

        return true;
    }

    verifyCell(col, row) {
        if (!this.verifyColumn(col)) return false;
        if (!this.verifyRow(row)) return false;
        if (!this.verifyBox(col, row)) return false;
        return true;
    }

    verifyNumberInCell(col, row, n) {
        for (let i = 0; i < 9; i++) {
            const other_n = this.grid[i][col].num;
            if (other_n === 0 || i === row) continue;
            if (other_n === n) return false;
        }

        for (let i = 0; i < 9; i++) {
            const other_n = this.grid[row][i].num;
            if (other_n === 0 || i === col) continue;
            if (other_n === n) return false;
        }

        const sx = Math.floor(col / 3) * 3;
        const sy = Math.floor(row / 3) * 3;
        for (let x = sx; x < sx + 3; x++) {
            for (let y = sy; y < sy + 3; y++) {
                const other_n = this.grid[y][x].num;
                if (n === 0 || (x === col && y === row)) continue;
                if (other_n === n) return false;
            }
        }

        return true;
    }

    hasUnsolvedCells() {
        for (let row = 0; row < 9; row++) {
            for (let col = 0; col < 9; col++) {
                if (this.getCell(col, row).num === 0) return true;
            }
        }

        return false;
    }

    calculateCandidates() {
        for (let y = 0; y < 9; y++) {
            for (let x = 0; x < 9; x++) {
                const cell = this.grid[y][x];
                if (cell.f) continue;
                cell.c.clear();
                for (let i = 1; i <= 9; i++) {
                    if (this.verifyNumberInCell(x, y, i))
                        cell.c.add(i);
                }
            }
        }
    }

    getMissingNumbersForColumn(col) {
        const res = new Set();
        for (let i = 1; i <= 9; i++) res.add(i);

        for (let row = 0; row < 9; row++) {
            const cell = this.grid[row][col];
            if (cell.num !== 0) res.delete(cell.num);
        }

        return res;
    }

    getMissingNumbersForRow(row) {
        const res = new Set();
        for (let i = 1; i <= 9; i++) res.add(i);

        for (let col = 0; col < 9; col++) {
            const cell = this.grid[row][col];
            if (cell.num !== 0) res.delete(cell.num);
        }
        return res;
    }

    getMissingNumbersForBox(box_x, box_y) {
        const res = new Set();
        for (let i = 1; i <= 9; i++) res.add(i);

        const sx = Math.floor(box_x / 3) * 3;
        const sy = Math.floor(box_y / 3) * 3;

        for (let x = sx; x < sx + 3; x++) {
            for (let y = sy; y < sy + 3; y++) {
                const cell = this.grid[y][x];
                if (cell.num !== 0) res.delete(cell.num);
            }
        }
        return res;
    }

    forEachPeer(col, row, fn) {
        const sx = Math.floor(col / 3) * 3;
        const sy = Math.floor(row / 3) * 3;

        for (let x = sx; x < sx + 3; x++) {
            for (let y = sy; y < sy + 3; y++) {
                if (x === col && y === row) continue;
                fn(this.getCell(x, y));
            }
        }

        for (let x = 0; x < 9; x++) {
            if (x >= sx && x < sx + 3) continue;
            fn(this.getCell(x, row));
        }

        for (let y = 0; y < 9; y++) {
            if (y >= sy && y < sy + 3) continue;
            fn(this.getCell(col, y));
        }
    }

    printGrid() {
        if (this.grid === null) return;
        for (let y = 0; y < 9; y++) {
            let s = "";
            for (let x = 0; x < 9; x++) {
                s += `${this.grid[y][x].celstr()} `;
            }
            console.log(s);
        }
        console.log();
    }

    static areInSameBox(x1, y1, x2, y2) {
        return (Math.floor(x1 / 3) * 3 === Math.floor(x2 / 3) * 3) && (Math.floor(y1 / 3) * 3 === Math.floor(y2 / 3) * 3);
    }

    constructDLX() {
        this.calculateCandidates();

        const constraints = [];
        const options = [];

        for (let row = 0; row < 9; row++) {
            for (let col = 0; col < 9; col++) {
                if (this.getCell(col, row).num !== 0) continue;

                const cellConstraint = `e,${col},${row}`;

                constraints.push(cellConstraint);

                for (const num of this.getCandidates(col, row)) {
                    const newOption = {
                        row, col, num,
                        items: [
                            cellConstraint,
                            `c,${col},${num}`,
                            `r,${row},${num}`,
                            `s,${Math.floor(col/3) * 3},${Math.floor(row/3) * 3},${num}`
                        ]
                    };
                    options.push(newOption);
                }
            }
        }

        for (let col = 0; col < 9; col++) {
            for (const n of this.getMissingNumbersForColumn(col)) {
                constraints.push(`c,${col},${n}`);
            }
        }
        
        for (let row = 0; row < 9; row++) {
            for (const n of this.getMissingNumbersForRow(row)) {
                constraints.push(`r,${row},${n}`);
            }
        }
        
        for (let sx = 0; sx < 9; sx += 3) {
            for (let sy = 0; sy < 9; sy += 3) {
                for (const n of this.getMissingNumbersForBox(sx, sy)) {
                    constraints.push(`s,${sx},${sy},${n}`);
                }
            }
        }

        return new DLX(constraints, options);
    }
}


export default Sudoku;
export { Cell };
