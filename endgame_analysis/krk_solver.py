"""
STEP 1 of the endgame analysis: solve every King + Rook vs King position.

What it does:
  Works backward from every checkmate ("retrograde analysis") to find, for every position,
  the exact number of moves to mate with perfect play on both sides. The result is an
  "answer key" that the other scripts use as a perfect defender and as the perfect-play
  benchmark on the endgame board page (chess.html).

How:
  1. List every legal position (white king, white rook, black king, and who is to move).
  2. Mark the positions where Black is checkmated as "mate in 0".
  3. Repeat until nothing changes:
     - a White-to-move position is mate in n if SOME White move reaches a known Black position;
     - a Black-to-move position is lost in n if EVERY Black move reaches a known White position.
  Values are counted in plies (half-moves). The longest forced mate is 31 plies, mate in 16.

Run:     python krk_solver.py         (about a minute)
Output:  krk.pkl  (about 40 MB, so it is not stored on GitHub: run this to recreate it)
"""
import pickle, time
F = lambda s: s % 8
R = lambda s: s // 8
def adj(a, b): return a != b and abs(F(a)-F(b)) <= 1 and abs(R(a)-R(b)) <= 1
KN = [[t for t in range(64) if adj(s, t)] for s in range(64)]
DIRS = [(1,0),(-1,0),(0,1),(0,-1)]
def rook_targets(r, blockers):
    out = []
    for df, dr in DIRS:
        f, k = F(r)+df, R(r)+dr
        while 0 <= f < 8 and 0 <= k < 8:
            s = k*8+f
            if s in blockers: break
            out.append(s); f += df; k += dr
    return out
def rook_attacks(r, sq, blockers):
    return sq in rook_targets(r, blockers) or False
def attacked_by_rook(r, sq, blockers):
    # does rook on r attack sq (sq itself may be empty or hold a piece)
    if F(r) != F(sq) and R(r) != R(sq): return False
    df = (F(sq) > F(r)) - (F(sq) < F(r)); dr = (R(sq) > R(r)) - (R(sq) < R(r))
    s = r
    while True:
        s = s + df + 8*dr
        if s == sq: return True
        if s in blockers: return False

B, W = {}, {}   # black-to-move / white-to-move positions -> successor list
for wk in range(64):
    for wr in range(64):
        if wr == wk: continue
        for bk in range(64):
            if bk in (wk, wr) or adj(wk, bk): continue
            pos = (wk, wr, bk)
            # black to move
            moves = []
            for t in KN[bk]:
                if t == wk or adj(t, wk): continue
                if t == wr:
                    moves.append('draw'); continue      # rook undefended (t not adj wk) -> capture
                if attacked_by_rook(wr, t, {wk}): continue
                moves.append((wk, wr, t))
            B[pos] = moves
            # white to move: legal only if black not in check
            if not attacked_by_rook(wr, bk, {wk}):
                wm = []
                for t in KN[wk]:
                    if t == wr or adj(t, bk): continue
                    wm.append((t, wr, bk))
                for t in rook_targets(wr, {wk, bk}):
                    wm.append((wk, t, bk))
                W[pos] = wm
print(len(B), len(W))
dB, dW = {}, {}
for p, m in B.items():
    if not m and attacked_by_rook(p[1], p[2], {p[0]}): dB[p] = 0
changed, it = True, 0
while changed:
    changed = False; it += 1
    for p, m in W.items():
        if p in dW: continue
        v = [dB[q] for q in m if q in dB]
        if v: dW[p] = min(v) + 1; changed = True
    for p, m in B.items():
        if p in dB or not m or 'draw' in m: continue
        if all(q in dW for q in m):
            dB[p] = max(dW[q] for q in m) + 1; changed = True
    print(it, len(dW), max(dW.values()))
pickle.dump((W, B, dW, dB), open('krk.pkl', 'wb'))
