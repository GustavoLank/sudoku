import requests
from pathlib import Path

URL = "https://raw.githubusercontent.com/grantm/sudoku-exchange-puzzle-bank/master"
DIFFICULTIES_IN = ["easy", "medium", "hard", "diabolical"]
DIFFICULTIES_OUT = ["easy", "medium", "hard", "extreme"]
CHUNK_SIZE = 10_000

def transform_line(line: str):
    (_, puzzle, _, rating) = line.strip().split(" ")
    return f'"{puzzle} {rating}"'

for i in range(len(DIFFICULTIES_IN)):
    d = DIFFICULTIES_IN[i]
    puzzles = []
    lines = None

    response = requests.get(f"{URL}/{d}.txt")
    response.raise_for_status()

    lines = list(map(transform_line, response.text.splitlines()))

    for j in range(0, len(lines), CHUNK_SIZE):
        fout = Path(f"public/{DIFFICULTIES_OUT[i]}/{j // CHUNK_SIZE}.json")
        fout.parent.mkdir(exist_ok=True, parents=True)
        with open(fout, "w") as fout:
            fout.write("[")
            fout.writelines(",".join(lines[j : j + CHUNK_SIZE]))
            fout.write("]")

print("Done")
