"""
STEP 3 of the endgame analysis: play the comparison games shown on the endgame board page.

What it does:
  Four attackers each play the same starting positions against the same PERFECT defender
  (one that always picks the move that holds out longest, and grabs any loose piece):
    - perfect play (from the solved tables of steps 1 and 2)
    - Stockfish 10 searching 12 moves deep
    - Stockfish 10 looking 1 move ahead (judging moves by its evaluation alone)
    - random moves
  It plays 3 featured positions per ending (saving every move) and 50 random positions per
  ending (saving only the result).

Game rules (the same as coevolve_endgame.py): a game ends in checkmate, stalemate, a lost piece,
the same position three times, or after 50 attacker moves. Near the 50-move limit Stockfish stops
guarding its pieces once it sees mate is impossible, so a piece lost that late counts as
"No mate in 50 moves".

Needs:   krk.pkl, kbnk_A.bin and kbnk_D.bin (run steps 1 and 2 first)
         Node.js and Stockfish 10:  npm install stockfish@10.0.2
         pip install chess numpy
Run:     python compare_attackers.py     (several minutes)
Output:  compare.json
"""
import json, pickle, random, subprocess, sys, time
import numpy as np
import chess

SF = 'node_modules/stockfish/src/stockfish.js'   # installed by: npm install stockfish@10.0.2
MAX_MOVES = 50
DRAW = 9999

W, B, dW, dB = pickle.load(open('krk.pkl', 'rb'))
TA = np.fromfile('kbnk_A.bin', dtype=np.int8).reshape(64, 64, 64, 64)
TD = np.fromfile('kbnk_D.bin', dtype=np.int8).reshape(64, 64, 64, 64)

ENDINGS = {
    'KRK':  {'attacker': chess.WHITE, 'pieces': [chess.ROOK]},
    'KBNK': {'attacker': chess.BLACK, 'pieces': [chess.BISHOP, chess.KNIGHT]},
}

def one(board, pt, color):
    s = list(board.pieces(pt, color))
    return s[0] if s else None

def value(board, ending):
    """Plies to mate with perfect play from this position (any side to move); DRAW if no forced mate."""
    if board.is_checkmate(): return 0
    if board.is_game_over(): return DRAW
    a = ENDINGS[ending]['attacker']
    ak, dk = one(board, chess.KING, a), one(board, chess.KING, not a)
    if ending == 'KRK':
        r = one(board, chess.ROOK, a)
        if r is None: return DRAW
        v = (dW if board.turn == a else dB).get((ak, r, dk))
        return DRAW if v is None else v
    b, n = one(board, chess.BISHOP, a), one(board, chess.KNIGHT, a)
    if b is None or n is None: return DRAW
    v = int((TA if board.turn == a else TD)[ak, b, n, dk])
    return DRAW if v < 0 else v

def after(board, move, ending):
    board.push(move); v = value(board, ending); board.pop(); return v

def perfect_attacker(board, ending, _):
    return min(board.legal_moves, key=lambda m: (after(board, m, ending), m.uci()))

def perfect_defender(board, ending):
    return max(board.legal_moves, key=lambda m: (after(board, m, ending), m.uci()))

class Stockfish:
    def __init__(self):
        self.p = subprocess.Popen(['node', SF], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, bufsize=1)
        self.send('uci'); self.wait('uciok')
    def send(self, s): self.p.stdin.write(s + '\n'); self.p.stdin.flush()
    def wait(self, token):
        while True:
            line = self.p.stdout.readline()
            if line.startswith(token): return line
    def new_game(self): self.send('ucinewgame'); self.send('isready'); self.wait('readyok')
    def move(self, board, depth):
        hist = ' '.join(m.uci() for m in board.move_stack)
        self.send('position fen ' + board.root().fen() + (' moves ' + hist if hist else '')); self.send(f'go depth {depth}')
        return chess.Move.from_uci(self.wait('bestmove').split()[1])

sf = Stockfish()
def sf_attacker(depth):
    def pick(board, ending, rng): return sf.move(board, depth)
    return pick
def random_attacker(board, ending, rng):
    return rng.choice(sorted(board.legal_moves, key=lambda m: m.uci()))

ATTACKERS = [
    ('perfect', 'Perfect play', perfect_attacker),
    ('sf12', 'Stockfish, 12 moves deep', sf_attacker(12)),
    ('sf1', 'Stockfish, 1 move ahead', sf_attacker(1)),
    ('random', 'Random moves', random_attacker),
]

def ended(board):
    """Why the game stopped, or None if it goes on. A repeated position is a draw the defender can claim."""
    if board.is_checkmate(): return 'Checkmate'
    if board.is_stalemate(): return 'Stalemate'
    if board.is_insufficient_material():
        # Late in the game Stockfish knows the 50-move rule already makes mate impossible,
        # so it stops guarding its pieces. Count that as running out of moves.
        return 'No mate in 50 moves' if len(board.move_stack) >= 90 else 'Piece lost'
    if board.is_repetition(3): return 'Repetition'
    return None

def play(start, ending, pick, seed, record):
    board = start.copy(); rng = random.Random(seed); moves = []
    if pick is not perfect_attacker: sf.new_game()
    for n in range(1, MAX_MOVES + 1):
        m = pick(board, ending, rng)
        if record: moves.append({'uci': m.uci(), 'san': board.san(m)})
        board.push(m)
        why = ended(board)
        if why: return (n if why == 'Checkmate' else None), why, moves
        m = perfect_defender(board, ending)
        if record: moves.append({'uci': m.uci(), 'san': board.san(m)})
        board.push(m)
        why = ended(board)
        if why: return None, why, moves
    return None, 'No mate in 50 moves', moves

def make_board(ending, squares):
    a = ENDINGS[ending]['attacker']
    board = chess.Board(None)
    for sq, pt in zip(squares, [chess.KING] + ENDINGS[ending]['pieces']):
        board.set_piece_at(chess.parse_square(sq) if isinstance(sq, str) else sq, chess.Piece(pt, a))
    d = squares[-1]
    board.set_piece_at(chess.parse_square(d) if isinstance(d, str) else d, chess.Piece(chess.KING, not a))
    board.turn = a
    return board

def random_start(ending, rng):
    k = len(ENDINGS[ending]['pieces']) + 2
    while True:
        b = make_board(ending, rng.sample(chess.SQUARES, k))
        if b.is_valid() and not b.is_game_over() and value(b, ending) < DRAW: return b

FEATURED = {
    'KRK': [('The longest mate', ['a1', 'h8', 'e4']),
            ('Kings face to face', ['e3', 'a2', 'e5']),
            ('Rook in the corner', ['h1', 'a1', 'd5'])],
    'KBNK': [('From the home squares', ['e8', 'c8', 'b8', 'd4']),
             ('King in the wrong corner', ['d6', 'f6', 'e5', 'a8']),
             ('Pieces scattered', ['b2', 'g2', 'h7', 'e5'])],
}

out = {'maxMoves': MAX_MOVES, 'attackers': [{'id': i, 'name': n} for i, n, _ in ATTACKERS], 'endings': {}}
t0 = time.time()
for ending in ('KRK', 'KBNK'):
    feats = []
    for title, sqs in FEATURED[ending]:
        start = make_board(ending, sqs)
        assert start.is_valid() and value(start, ending) < DRAW, (ending, title)
        games = {}
        for aid, _, pick in ATTACKERS:
            n, result, moves = play(start, ending, pick, 1, True)
            games[aid] = {'mateIn': n, 'result': result, 'moves': moves}
        feats.append({'title': title, 'fen': start.fen(), 'games': games})
        print(ending, title, {k: (g['mateIn'], g['result']) for k, g in games.items()}, f'{time.time()-t0:.0f}s', flush=True)
    rng = random.Random(2026)
    trials = []
    for i in range(50):
        start = random_start(ending, rng)
        row = {'fen': start.fen()}
        for aid, _, pick in ATTACKERS:
            n, result, _ = play(start, ending, pick, i, False)
            row[aid] = n if n else result
        trials.append(row)
    print(ending, 'trials done', f'{time.time()-t0:.0f}s', flush=True)
    out['endings'][ending] = {'featured': feats, 'trials': trials}

open('compare.json', 'w').write(json.dumps(out))
print('saved', len(json.dumps(out)) // 1024, 'KB')
