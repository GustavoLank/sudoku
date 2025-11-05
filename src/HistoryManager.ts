const DEFAULT_HISTORY_LIMIT = 256;

interface HistoryCommand {
    undo: (data: any) => void;
    redo: (data: any) => void;
};

interface HistoryCommands {
    [key: string]: HistoryCommand;
}

interface HistoryAction {
    type: string;
    data: any;
}

/**
 *  Um gerenciador de histórico para undos/redos.
 *
 *  A implementação utiliza um buffer circular e, por isso,
 *  a quantidade de ações é limitada, sendo as mais antigas
 *  substituidas pelas mais recentes.
 */
class HistoryManager {
    commands: HistoryCommands;
    limit: number;
    array: HistoryAction[];
    head: number;
    tail: number;
    length: number;
    total: number

    constructor(commands: HistoryCommands, limit = DEFAULT_HISTORY_LIMIT) {
        this.commands = commands;
        this.limit = limit;
        this.array = new Array(limit);

        this.head = 0;   // A primeira ação do histórico
        this.tail = 0;   // O índice onde a próxima ação deve ser inserida
        this.length = 0; // A quantidade de ações, excluindo os "refazeres"
        this.total = 0;  // A quantidade de ações, incluindo os "refazeres"
    }

    do(type: string, data: any) {
        this.array[this.tail] = {
            type,
            data
        };

        if (this.isFull()) 
            this.head = (this.head + 1) % this.limit;
        else
            this.length++;

        this.tail = (this.tail + 1) % this.limit;
        this.total = this.length;
    }

    undo() {
        if (this.isEmpty()) return;

        this.tail = this.tail === 0 ? this.limit - 1 : (this.tail - 1) % this.limit;
        this.length--;
        const action = this.array[this.tail];
        
        this.commands[action.type].undo(action.data);
    }

    redo() {
        if (this.total === this.length) return;

        const cmd = this.array[this.tail];
        this.tail++;
        this.length++;
        
        this.commands[cmd.type].redo(cmd.data);
    }

    clear() {
        this.array.length = 0;
        this.head = 0;
        this.tail = 0;
        this.length = 0;
        this.total = 0;
    }

    isFull() {
        return this.length === this.limit;
    }

    isEmpty() {
        return this.length === 0;
    }

    print() {
        console.log(this.array, this.head, this.tail, this.length, this.total);
    }
}

export default HistoryManager;
