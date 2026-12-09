"""
Competitive coevolution for chess endgames.

Two populations evolve at the same time:
  - ATTACKERS try to checkmate as fast as possible.
  - DEFENDERS (a lone king) try to survive as long as possible.

Each player is a list of weights, one per feature of the position (see features()).
To choose a move, a player tries every legal move, scores the position it leads to
as sum(weight * feature), and plays the highest-scoring move (a one-move lookahead).

Each population is scored against the CURRENT version of the other, so what counts as
"good" keeps changing as the opponents improve: a dynamic fitness landscape.

Two endings to choose from (set ENDGAME below, or pass it on the command line):
  "KRK"   White attacks with King + Rook against Black's lone King.
  "KBNK"  Black attacks with King + Bishop + Knight against White's lone King.

Run:      python coevolve_endgame.py            (King + Rook)
          python coevolve_endgame.py KBNK       (Bishop + Knight)
Requires: pip install chess
"""
import random
import sys
import chess

ENDGAME = "KRK"       # change to "KBNK" for the bishop and knight ending
MAX_MOVES = 50        # attacker moves allowed before the game counts as a draw

# Who attacks, and with which pieces besides the king.
ENDGAMES = {
    "KRK":  {"attacker": chess.WHITE, "pieces": [chess.ROOK]},
    "KBNK": {"attacker": chess.BLACK, "pieces": [chess.BISHOP, chess.KNIGHT]},
}
ATTACKER = ENDGAMES[ENDGAME]["attacker"]   # chess.WHITE or chess.BLACK
DEFENDER = not ATTACKER


def set_endgame(name):
    """Switch between "KRK" and "KBNK" (updates who attacks and who defends)."""
    global ENDGAME, ATTACKER, DEFENDER
    ENDGAME = name
    ATTACKER = ENDGAMES[name]["attacker"]
    DEFENDER = not ATTACKER
    _feature_cache.clear()


# ---------------------------------------------------------------------------
# Features: how a player "sees" a position
# ---------------------------------------------------------------------------
FEATURE_NAMES = [
    "defending king near the edge",      # 0 (center) to 3 (on the edge)
    "distance between the kings",        # 2 to 7 squares
    "defending king's free squares",     # 0 to 8 squares it could step to
    "defending king near a mating corner",  # higher = closer to a corner where mate is possible
    "attacker pieces hanging",           # pieces the lone king could capture for free
]
NUM_FEATURES = len(FEATURE_NAMES)


def edge_distance(square):
    """How far a square is from the center: 0 for the middle four squares, 3 for the edge."""
    file, rank = chess.square_file(square), chess.square_rank(square)
    return int(max(abs(file - 3.5), abs(rank - 3.5)) - 0.5)


def mating_corners(board):
    """Corners where mate is possible. With a rook, any corner (and any edge) works.
    With bishop + knight, only the two corners of the bishop's square color work."""
    corners = [chess.A1, chess.H1, chess.A8, chess.H8]
    bishops = board.pieces(chess.BISHOP, ATTACKER)
    if ENDGAME == "KBNK" and bishops:
        bishop_light = chess.BB_LIGHT_SQUARES & chess.BB_SQUARES[next(iter(bishops))]
        corners = [c for c in corners if bool(chess.BB_LIGHT_SQUARES & chess.BB_SQUARES[c]) == bool(bishop_light)]
    return corners


_feature_cache = {}


def features(board):
    """Return a list of numbers describing the position, always from the attacker's point of view.
    The lookahead sees the same positions many times, so results are remembered in a cache."""
    key = (board.kings, board.rooks, board.bishops, board.knights, board.occupied_co[chess.WHITE])
    if key not in _feature_cache:
        _feature_cache[key] = compute_features(board)
    return _feature_cache[key]


def compute_features(board):
    their_king = board.king(DEFENDER)
    our_king = board.king(ATTACKER)

    # 1. How close the defending king is to the edge (mates happen on the edge)
    near_edge = edge_distance(their_king)

    # 2. How far apart the kings are (the attacking king has to help)
    king_gap = chess.square_distance(our_king, their_king)

    # 3. How many squares the defending king could step to (fewer = more boxed in):
    #    neighboring squares that no attacking piece covers
    free_squares = 0
    for square in chess.SquareSet(chess.BB_KING_ATTACKS[their_king]):
        piece = board.piece_at(square)
        if piece is not None and piece.color == DEFENDER:
            continue
        if not board.is_attacked_by(ATTACKER, square):
            free_squares += 1

    # 4. How close the defending king is to a corner where mate is possible (7 = in the corner)
    near_corner = 7 - min(chess.square_distance(their_king, c) for c in mating_corners(board))

    # 5. Attacking pieces next to the defending king with nothing protecting them
    hanging = 0
    for piece_type in ENDGAMES[ENDGAME]["pieces"]:
        for square in board.pieces(piece_type, ATTACKER):
            if chess.square_distance(square, their_king) == 1 and not board.is_attacked_by(ATTACKER, square):
                hanging += 1

    return [near_edge, king_gap, free_squares, near_corner, hanging]


# ---------------------------------------------------------------------------
# Choosing a move
# ---------------------------------------------------------------------------
WIN, LOSS = 1e9, -1e9
REPEAT_PENALTY = 1000   # a big nudge, so attackers stop shuffling back and forth
ATTACKER_LOOKAHEAD = 2  # 1 = judge only my move; 2 = also assume the defender's best reply
                        # (with 1, attackers shuffle and almost never mate, so I use 2)


def ended(board):
    """How the game stands: "mate", "draw" (stalemate, a lost piece, or the same position
    three times) or None if it goes on. A cheaper version of python-chess's is_game_over()."""
    if not any(board.generate_legal_moves()):
        return "mate" if board.is_check() else "draw"
    if chess.popcount(board.occupied) < len(ENDGAMES[ENDGAME]["pieces"]) + 2:
        return "draw"                                      # the lone king captured a piece
    if board.is_repetition(3):
        return "draw"
    return None


def evaluate(board, weights, attacker):
    """Score the current position for one side: sum(weight * feature),
    with special scores for positions that end the game."""
    result = ended(board)
    if result == "mate":
        return WIN if attacker else LOSS                   # only the attacker can give mate
    if result == "draw":
        return LOSS if attacker else WIN                   # bad for the attacker, good for the defender
    score = sum(w * f for w, f in zip(weights, features(board)))
    if board.is_repetition(2):                             # this position has happened before
        score += -REPEAT_PENALTY if attacker else REPEAT_PENALTY
    return score


def look_ahead(board, weights):
    """Two-move lookahead for the attacker (the position after the attacker's move is on
    the board): assume the defender answers with the reply that is WORST for the attacker."""
    if ended(board):
        return evaluate(board, weights, True)
    worst = WIN
    for reply in board.legal_moves:
        board.push(reply)
        worst = min(worst, evaluate(board, weights, True))
        board.pop()
    return worst


def choose_move(board, weights, attacker):
    """Score each legal move and return the best one (ties broken at random).
    attacker is True for the attacking side, False for the lone king."""
    best_score, best_moves = None, []
    for move in board.legal_moves:
        board.push(move)
        if attacker and ATTACKER_LOOKAHEAD == 2:
            score = look_ahead(board, weights)
            if board.is_checkmate():
                score = WIN + 1                            # mate right now beats everything
        else:
            score = evaluate(board, weights, attacker)
        board.pop()
        if best_score is None or score > best_score:
            best_score, best_moves = score, [move]
        elif score == best_score:
            best_moves.append(move)
    return random.choice(best_moves)


# ---------------------------------------------------------------------------
# Playing games
# ---------------------------------------------------------------------------
def random_position():
    """Random legal position for ENDGAME, with the attacker to move."""
    pieces = [chess.KING] + ENDGAMES[ENDGAME]["pieces"]
    while True:
        squares = random.sample(chess.SQUARES, len(pieces) + 1)
        board = chess.Board(None)
        for square, piece in zip(squares, pieces):
            board.set_piece_at(square, chess.Piece(piece, ATTACKER))
        board.set_piece_at(squares[-1], chess.Piece(chess.KING, DEFENDER))
        board.turn = ATTACKER
        if board.is_valid() and not board.is_game_over():
            return board


def game_over(board):
    """True if the game has ended: mate, stalemate, a lost piece, or the same position three times."""
    return ended(board) is not None


def play(start, attacker, defender):
    """Play one game between two weight lists.
    Returns (moves, board): moves is how many attacker moves it took to mate,
    or None if there was no mate; board is the final position."""
    board = start.copy()
    for n in range(1, MAX_MOVES + 1):
        board.push(choose_move(board, attacker, True))
        if board.is_checkmate():
            return n, board
        if game_over(board):          # stalemate, a piece was lost, or a repetition
            return None, board
        board.push(choose_move(board, defender, False))
        if game_over(board):
            return None, board
    return None, board


# ---------------------------------------------------------------------------
# Fitness
# ---------------------------------------------------------------------------
def attacker_fitness(moves, board):
    """Mating is worth 100, plus a bonus for mating faster.
    Without mate, give partial credit for pushing the king toward the edge and a mating
    corner (this "fitness shaping" gives early, clueless attackers something to climb).
    Losing a piece or stalemating scores 0."""
    if moves is not None:
        return 100 + (MAX_MOVES - moves)
    if board.is_stalemate() or board.is_insufficient_material():
        return 0
    their_king = board.king(DEFENDER)
    corner = 7 - min(chess.square_distance(their_king, c) for c in mating_corners(board))
    return 3 * edge_distance(their_king) + 3 * corner       # at most 3*3 + 3*7 = 30


def defender_fitness(moves, board):
    """Surviving is worth 100 (a draw is a win for the lone king).
    If mated, the defender still gets credit for every move it held out."""
    if moves is None:
        return 100
    return moves


# ---------------------------------------------------------------------------
# The genetic algorithm
# ---------------------------------------------------------------------------
TOURNAMENT_SIZE = 3
MUTATION_RATE = 0.3      # chance that each weight is nudged
MUTATION_SIZE = 0.5      # standard deviation of a nudge
ELITES = 2               # best individuals copied unchanged into the next generation


def tournament(population, fitnesses):
    """Pick a few at random and return the fittest of them."""
    picks = random.sample(range(len(population)), TOURNAMENT_SIZE)
    return population[max(picks, key=lambda i: fitnesses[i])]


def next_generation(population, fitnesses):
    """Elitism, then tournament selection, uniform crossover and Gaussian mutation."""
    ranked = sorted(range(len(population)), key=lambda i: fitnesses[i], reverse=True)
    children = [population[i][:] for i in ranked[:ELITES]]
    while len(children) < len(population):
        mom, dad = tournament(population, fitnesses), tournament(population, fitnesses)
        child = [random.choice(pair) for pair in zip(mom, dad)]            # uniform crossover
        child = [w + random.gauss(0, MUTATION_SIZE) if random.random() < MUTATION_RATE else w
                 for w in child]                                            # mutation
        children.append(child)
    return children


# ---------------------------------------------------------------------------
# Measuring progress
# ---------------------------------------------------------------------------
# Coevolution fitness is relative (it depends on the opponents of the moment), so to see
# real progress I also test the best attacker every generation against a FIXED defender:
# a hand-written lone king that stays central, keeps its moves and grabs loose pieces.
BENCHMARK_DEFENDER = [-2, 1, 1, -2, 5]


def benchmark(attacker, positions):
    """Return (fraction of positions mated, average moves to mate) against the fixed defender."""
    results = [play(p, attacker, BENCHMARK_DEFENDER)[0] for p in positions]
    mates = [r for r in results if r is not None]
    return len(mates) / len(positions), (sum(mates) / len(mates) if mates else None)


def evolve(generations=30, size=16, games=6, seed=340, verbose=True):
    """Coevolve attackers and defenders. Returns the best attacker and a history of each generation."""
    random.seed(seed)
    attackers = [[random.uniform(-5, 5) for _ in range(NUM_FEATURES)] for _ in range(size)]
    defenders = [[random.uniform(-5, 5) for _ in range(NUM_FEATURES)] for _ in range(size)]
    test_positions = [random_position() for _ in range(20)]
    history = []

    for gen in range(generations):
        attacker_fit = [0.0] * size
        defender_fit = [0.0] * size
        defender_games = [0] * size

        # Each attacker plays a few games against defenders from the CURRENT population.
        for i, attacker in enumerate(attackers):
            for _ in range(games):
                j = random.randrange(size)
                moves, end = play(random_position(), attacker, defenders[j])
                attacker_fit[i] += attacker_fitness(moves, end) / games
                defender_fit[j] += defender_fitness(moves, end)
                defender_games[j] += 1
        # Average each defender's score over the games it played (unplayed defenders get the lowest score).
        played = [defender_fit[j] / defender_games[j] for j in range(size) if defender_games[j]]
        defender_fit = [defender_fit[j] / defender_games[j] if defender_games[j] else min(played)
                        for j in range(size)]

        best = attackers[max(range(size), key=lambda i: attacker_fit[i])]
        mate_rate, avg_moves = benchmark(best, test_positions)
        history.append({"generation": gen, "attacker_fitness": sum(attacker_fit) / size,
                        "defender_fitness": sum(defender_fit) / size,
                        "benchmark_mate_rate": mate_rate, "benchmark_moves": avg_moves,
                        "best_attacker": best[:]})
        if verbose:
            moves_text = f"{avg_moves:.1f} moves" if avg_moves else "no mates"
            print(f"gen {gen:2d} | avg attacker fitness {history[-1]['attacker_fitness']:6.1f} | "
                  f"avg defender fitness {history[-1]['defender_fitness']:6.1f} | "
                  f"best attacker mates {mate_rate:4.0%} of test positions ({moves_text})")

        attackers = next_generation(attackers, attacker_fit)
        defenders = next_generation(defenders, defender_fit)

    # The champion: the generation's best attacker that did best on the benchmark
    champion = max(history, key=lambda h: (h["benchmark_mate_rate"], -(h["benchmark_moves"] or 99)))
    return champion["best_attacker"], history


if __name__ == "__main__":
    if len(sys.argv) > 1:
        set_endgame(sys.argv[1].upper())
    print(f"Coevolving the {ENDGAME} endgame")
    best, history = evolve()
    print("\nBest attacker's weights:")
    for name, w in zip(FEATURE_NAMES, best):
        print(f"  {w:7.2f}  {name}")

    # Save the champion and the generation-by-generation history for later
    import json
    with open(f"results_{ENDGAME}.json", "w") as out:
        json.dump({"endgame": ENDGAME, "best_attacker": dict(zip(FEATURE_NAMES, best)), "history": history}, out, indent=1)
    print(f"Saved results_{ENDGAME}.json")
