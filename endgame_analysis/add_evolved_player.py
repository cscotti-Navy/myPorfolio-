"""
STEP 4 of the endgame analysis: add my evolved player to the endgame board page.

What it does:
  Plays my champion attackers (from coevolve_endgame.py, one per ending) against the same
  perfect defender, from the same positions as the attackers in compare_attackers.py.
  The champion chooses moves exactly as in coevolve_endgame.py: five evolved weights and a
  two-move lookahead. Then it writes everything into ../chess-compare.js, the data file
  that chess.html reads.

Champion weights: taken from results_KRK.json and results_KBNK.json in the main folder if
they exist (coevolve_endgame.py saves them); otherwise the champions from my own runs
(seed 340, 30 generations, 16 players per side), listed in CHAMPIONS below.

Needs:   krk.pkl, kbnk_A.bin, kbnk_D.bin and compare.json (steps 1 to 3), pip install chess numpy
Run:     python add_evolved_player.py     (a few minutes)
Output:  compare.json (updated) and ../chess-compare.js
"""
import json, os, random, sys
sys.path.insert(0, '..')                  # coevolve_endgame.py lives in the main folder
import coevolve_endgame as ce

src = open('compare_attackers.py').read()
# reuse the perfect-play tables, perfect defender and game rules from the comparison script
head = src[:src.index('class Stockfish')]
rules = src[src.index('def ended(board):'):src.index('def make_board')]
ns = {}
exec(head + rules, ns)
ns['sf'] = type('NoEngine', (), {'new_game': lambda self: None})()   # Stockfish isn't needed here

# The champions from my runs, in the order of ce.FEATURE_NAMES:
# edge, distance between kings, free squares, mating corner, pieces hanging
CHAMPIONS = {
    'KRK':  [9.06, -0.98, 0.44, -0.11, -3.56],
    'KBNK': [0.79, -1.75, -1.77, 2.75, -0.29],
}
CHAMPS = {}
for ending, weights in CHAMPIONS.items():
    path = os.path.join('..', f'results_{ending}.json')
    if os.path.exists(path):
        saved = json.load(open(path))['best_attacker']
        weights = [saved[name] for name in ce.FEATURE_NAMES]
    CHAMPS[ending] = weights
print(CHAMPS)
data = json.load(open('compare.json'))
data['attackers'] = [a for a in data['attackers'] if a['id'] != 'mine'] + [{'id': 'mine', 'name': 'My evolved player'}]
for ending, weights in CHAMPS.items():
    ce.set_endgame(ending)
    pick = lambda board, end, rng, w=weights: ce.choose_move(board, w, True)
    for f in data['endings'][ending]['featured']:
        random.seed(1)
        n, result, moves = ns['play'](ns['chess'].Board(f['fen']), ending, pick, 1, True)
        f['games']['mine'] = {'mateIn': n, 'result': result, 'moves': moves}
        print(ending, f['title'], n, result)
    for i, t in enumerate(data['endings'][ending]['trials']):
        random.seed(i)
        n, result, _ = ns['play'](ns['chess'].Board(t['fen']), ending, pick, i, False)
        t['mine'] = n if n else result
    vals = [t['mine'] for t in data['endings'][ending]['trials']]
    mates = [(t['mine'], t['perfect']) for t in data['endings'][ending]['trials'] if isinstance(t['mine'], int)]
    from collections import Counter
    print(ending, 'mates', len(mates), '/ 50; extra', round(sum(a - b for a, b in mates) / max(1, len(mates)), 1),
          Counter(v for v in vals if not isinstance(v, int)))
json.dump(data, open('compare.json', 'w'))

# Write the data file the endgame board page reads
HEADER = open(os.path.join('..', 'chess-compare.js')).read().split('window.CHESS_COMPARE')[0]
with open(os.path.join('..', 'chess-compare.js'), 'w') as out:
    out.write(HEADER + 'window.CHESS_COMPARE = ' + json.dumps(data, separators=(',', ':')) + ';\n')
print('Wrote ../chess-compare.js')
