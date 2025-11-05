/*
 *	Implementa o Algoritmo X juntamente da técnica Dancing Links.
 *  O código é quase uma tradução literal dos algoritmos descritos em
 *  THE ART OF COMPUTER PROGRAMMING VOLUME 4 PRE-FASCICLE 5C
 */

type DLXItem = string;
type DLXOption = string[] | { items: string[], [key: string]: any; };
type Node = number;
type HeuristicFunc = (dlx: DLX) => Node;

const ROOT_NODE: Node = 0;

class DLX {
	options: DLXOption[];
	items: DLXItem[];
	numOptions: number;
	data: {
		left: Int32Array;
		right: Int32Array;
		up: Int32Array;
		down: Int32Array;
		top: Int32Array;
	};
	node2option: { [key: Node]: DLXOption };

	constructor(items: DLXItem[], options: DLXOption[]) {
		const name2index = {} as { [key: string]: number };
		for (let i = 0; i < items.length; i++) {
			name2index[items[i]!] = i + 1;
		}

		const numHeaders = items.length;
		const numNodes = options.reduce((acc, cur) => Array.isArray(cur) ? acc + cur.length : acc + cur.items.length, 0);
		const numSpacers = options.length + 1;


		this.options = options;
		this.items = items;
		this.numOptions = options.length;
		this.data = {
			left: new Int32Array(1 + numHeaders),
			right: new Int32Array(1 + numHeaders),
			up: new Int32Array(1 + numHeaders + numNodes + numSpacers),
			down: new Int32Array(1 + numHeaders + numNodes + numSpacers),
			top: new Int32Array(1 + numHeaders + numNodes + numSpacers),
		};
		this.node2option = {};

		
		// Root node
		this.setLeft(ROOT_NODE, numHeaders);
		this.setRight(ROOT_NODE, 1);
		
		// Header nodes
		for (let i = 1; i <= items.length; i++) {
			this.setLeft(i, i - 1);
			this.setRight(i, (i + 1) % (numHeaders + 1));
			this.setUp(i, i);
			this.setDown(i, i);
		}
		
		let p = items.length + 1;
		let m = 0;
		for (const option of options) {
			let k;
			let optionItems;

			if (Array.isArray(option)) {
				k = option.length;
				optionItems = option;
			} else {
				k = option.items.length;
				optionItems = option.items;
			}
			
			for (let j = 1; j <= k; j++) {
				const ij = name2index[optionItems[j - 1]!];
				if (ij === undefined) {
					throw new Error(`Item '${optionItems[j - 1]}' does not exist`);
				}
				
				this.setLen(ij, this.getLen(ij) + 1);
				const q = this.getUp(ij);
				this.setUp(p + j, q);
				this.setDown(q, p + j);
				this.setDown(p + j, ij);
				this.setUp(ij, p + j);
				this.setTop(p + j, ij);

				this.node2option[p + j] = option;
			}

			m++;
			this.setDown(p, p + k);
			p = p + k + 1;
			this.setTop(p, -m);
			this.setUp(p, p - k);
		}
	}

	getLeft(i: Node) { return this.data.left[i]!; }
	getRight(i: Node) { return this.data.right[i]!; }
	getUp(i: Node) { return this.data.up[i]!; }
	getDown(i: Node) { return this.data.down[i]!; }
	getTop(i: Node) { return this.data.top[i]!; }
	getLen(i: Node) { return this.data.top[i]!; }

	setLeft(i: Node, n: number) { this.data.left[i] = n; }
	setRight(i: Node, n: number) { this.data.right[i] = n; }
	setUp(i: Node, n: number) { this.data.up[i] = n; }
	setDown(i: Node, n: number) { this.data.down[i] = n; }
	setTop(i: Node, n: number) { this.data.top[i] = n; }
	setLen(i: Node, n: number) { this.data.top[i] = n; }

	cover(i: Node) {
		for (let p = this.getDown(i); p != i; p = this.getDown(p)) {
			this.hide(p);
		}
		const l = this.getLeft(i);
		const r = this.getRight(i);
		this.setRight(l, r);
		this.setLeft(r, l);
	}

	hide(p: Node) {
		let q = p + 1;
		while (q !== p) {
			const x = this.getTop(q);
			const u = this.getUp(q);
			const d = this.getDown(q);
			if (x <= 0) {
				q = u;
			} else {
				this.setDown(u, d);
				this.setUp(d, u);
				this.setLen(x, this.getLen(x) - 1);
				q++;
			}
		}
	}

	uncover(i: Node) {
		const l = this.getLeft(i);
		const r = this.getRight(i);
		this.setRight(l, i);
		this.setLeft(r, i);
		for (let p = this.getUp(i); p !== i; p = this.getUp(p)) {
			this.unhide(p);
		}
	}

	unhide(p: Node) {
		let q = p - 1;
		while (q !== p) {
			const x = this.getTop(q);
			const u = this.getUp(q);
			const d = this.getDown(q);
			if (x <= 0) {
				q = d;
			} else {
				this.setDown(u, q);
				this.setUp(d, q);
				this.setLen(x, this.getLen(x) + 1);
				q--;
			}
		}
	}

	optionFromNode(node: Node) {
		return this.node2option[node]!;
	}
}



function mrvHeuristic(dlx: DLX) {
	let min;
	for (let p = dlx.getRight(ROOT_NODE); p !== ROOT_NODE; p = dlx.getRight(p)) {
		if (min === undefined || dlx.getLen(p) < dlx.getLen(min)) min = p;
	}
	return min!;
}

function* algorithmX(dlx: DLX, heuristic: HeuristicFunc = mrvHeuristic) {
	const x = new Int32Array(dlx.numOptions);
	let i = 0;
	let p = 0;
	let j = 0;
	let l = 0;
	let step = 2;
	let end = false;

	while (!end) {
		switch (step) {
			// @ts-ignore
			// X2
			case 2:
				if (dlx.getRight(ROOT_NODE) === ROOT_NODE) {
					const res = [...x.slice(0, l)].map(x => dlx.optionFromNode(x));
					yield res;
					step = 8;
					break;
				}

			// X3
				i = heuristic(dlx);

			// X4
				dlx.cover(i);
				x[l] = dlx.getDown(i);
				
			// FALLS THROUGH to X5

			// X5
			case 5:
				if (x[l]! === i) {
					step = 7;
					break;
				}
				p = x[l]! + 1;
				while (p !== x[l]) {
					j = dlx.getTop(p);
					if (j <= 0) {
						p = dlx.getUp(p);
					} else {
						dlx.cover(j);
						p = p + 1;
					}
				}
				l = l + 1;
				step = 2;
				break;

			// X6
			case 6:
				p = x[l]! - 1;
				while (p !== x[l]) {
					j = dlx.getTop(p);
					if (j <= 0) {
						p = dlx.getDown(p);
					} else {
						dlx.uncover(j);
						p = p - 1;
					}
				}
				i = dlx.getTop(x[l]!);
				x[l] = dlx.getDown(x[l]!);
				step = 5;
				break;

			// @ts-ignore
			// X7
			case 7:
				dlx.uncover(i);

			// FALLS THROUGH to X8

			// X8
			case 8:
				if (l === 0) {
					end = true;
					break;
				}
				l = l - 1;
				step = 6;
				break;
		}
	}

	return null;
}



export {
	DLX,
	algorithmX
};
