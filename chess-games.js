/* Games shown on the 3D board in Chapter III.
   Each game is a starting position (FEN) plus its moves, oldest first.
   To show a game your evolved players played, record each move in play():
       moves.append({"uci": move.uci(), "san": board.san(move)})   # before board.push(move)
   then add an entry below with your own title and note. */
window.CHESS_GAMES = [
 {
  "title": "Rook, perfect play",
  "note": "White mates as fast as possible and Black holds out as long as possible. From here that takes 16 moves, the longest a king and rook ever need.",
  "fen": "7R/8/8/8/4k3/8/8/K7 w - - 0 1",
  "moves": [
   {
    "uci": "h8h1",
    "san": "Rh1"
   },
   {
    "uci": "e4e5",
    "san": "Ke5"
   },
   {
    "uci": "h1e1",
    "san": "Re1+"
   },
   {
    "uci": "e5d5",
    "san": "Kd5"
   },
   {
    "uci": "a1b1",
    "san": "Kb1"
   },
   {
    "uci": "d5d4",
    "san": "Kd4"
   },
   {
    "uci": "b1c2",
    "san": "Kc2"
   },
   {
    "uci": "d4c5",
    "san": "Kc5"
   },
   {
    "uci": "e1d1",
    "san": "Rd1"
   },
   {
    "uci": "c5c4",
    "san": "Kc4"
   },
   {
    "uci": "c2b2",
    "san": "Kb2"
   },
   {
    "uci": "c4b5",
    "san": "Kb5"
   },
   {
    "uci": "d1c1",
    "san": "Rc1"
   },
   {
    "uci": "b5b4",
    "san": "Kb4"
   },
   {
    "uci": "b2a2",
    "san": "Ka2"
   },
   {
    "uci": "b4b5",
    "san": "Kb5"
   },
   {
    "uci": "a2a3",
    "san": "Ka3"
   },
   {
    "uci": "b5a6",
    "san": "Ka6"
   },
   {
    "uci": "c1b1",
    "san": "Rb1"
   },
   {
    "uci": "a6a7",
    "san": "Ka7"
   },
   {
    "uci": "b1b2",
    "san": "Rb2"
   },
   {
    "uci": "a7a8",
    "san": "Ka8"
   },
   {
    "uci": "a3a4",
    "san": "Ka4"
   },
   {
    "uci": "a8a7",
    "san": "Ka7"
   },
   {
    "uci": "a4a5",
    "san": "Ka5"
   },
   {
    "uci": "a7a8",
    "san": "Ka8"
   },
   {
    "uci": "a5b6",
    "san": "Kb6"
   },
   {
    "uci": "a8b8",
    "san": "Kb8"
   },
   {
    "uci": "b2c2",
    "san": "Rc2"
   },
   {
    "uci": "b8a8",
    "san": "Ka8"
   },
   {
    "uci": "c2c8",
    "san": "Rc8#"
   }
  ],
  "result": "Checkmate"
 },
 {
  "title": "Rook, random attacker",
  "note": "White picks any legal move at random, against the same perfect defender. This is where evolution starts.",
  "fen": "7R/8/8/8/4k3/8/8/K7 w - - 0 1",
  "moves": [
   {
    "uci": "h8h7",
    "san": "Rh7"
   },
   {
    "uci": "e4d5",
    "san": "Kd5"
   },
   {
    "uci": "h7f7",
    "san": "Rf7"
   },
   {
    "uci": "d5d4",
    "san": "Kd4"
   },
   {
    "uci": "f7f5",
    "san": "Rf5"
   },
   {
    "uci": "d4e4",
    "san": "Ke4"
   },
   {
    "uci": "a1a2",
    "san": "Ka2"
   },
   {
    "uci": "e4f5",
    "san": "Kxf5"
   }
  ],
  "result": "Rook lost"
 },
 {
  "title": "Bishop and knight, perfect play",
  "note": "Black attacks with king, bishop and knight. The lone king can only be mated in a corner the bishop controls, so Black has to drive it across the board to a8.",
  "fen": "1nb1k3/8/8/8/3K4/8/8/8 b - - 0 1",
  "moves": [
   {
    "uci": "b8a6",
    "san": "Na6"
   },
   {
    "uci": "d4e5",
    "san": "Ke5"
   },
   {
    "uci": "e8d7",
    "san": "Kd7"
   },
   {
    "uci": "e5f5",
    "san": "Kf5"
   },
   {
    "uci": "a6c5",
    "san": "Nc5"
   },
   {
    "uci": "f5e5",
    "san": "Ke5"
   },
   {
    "uci": "c8a6",
    "san": "Ba6"
   },
   {
    "uci": "e5f6",
    "san": "Kf6"
   },
   {
    "uci": "a6d3",
    "san": "Bd3"
   },
   {
    "uci": "f6e5",
    "san": "Ke5"
   },
   {
    "uci": "d7e7",
    "san": "Ke7"
   },
   {
    "uci": "e5d5",
    "san": "Kd5"
   },
   {
    "uci": "c5b3",
    "san": "Nb3"
   },
   {
    "uci": "d5e5",
    "san": "Ke5"
   },
   {
    "uci": "e7f7",
    "san": "Kf7"
   },
   {
    "uci": "e5d6",
    "san": "Kd6"
   },
   {
    "uci": "f7f6",
    "san": "Kf6"
   },
   {
    "uci": "d6d7",
    "san": "Kd7"
   },
   {
    "uci": "d3a6",
    "san": "Ba6"
   },
   {
    "uci": "d7d6",
    "san": "Kd6"
   },
   {
    "uci": "a6c4",
    "san": "Bc4"
   },
   {
    "uci": "d6d7",
    "san": "Kd7"
   },
   {
    "uci": "f6e5",
    "san": "Ke5"
   },
   {
    "uci": "d7d8",
    "san": "Kd8"
   },
   {
    "uci": "b3c5",
    "san": "Nc5"
   },
   {
    "uci": "d8e7",
    "san": "Ke7"
   },
   {
    "uci": "c4a2",
    "san": "Ba2"
   },
   {
    "uci": "e7f8",
    "san": "Kf8"
   },
   {
    "uci": "e5f6",
    "san": "Kf6"
   },
   {
    "uci": "f8e8",
    "san": "Ke8"
   },
   {
    "uci": "a2b3",
    "san": "Bb3"
   },
   {
    "uci": "e8f8",
    "san": "Kf8"
   },
   {
    "uci": "c5d7",
    "san": "Nd7+"
   },
   {
    "uci": "f8e8",
    "san": "Ke8"
   },
   {
    "uci": "f6e6",
    "san": "Ke6"
   },
   {
    "uci": "e8d8",
    "san": "Kd8"
   },
   {
    "uci": "e6d6",
    "san": "Kd6"
   },
   {
    "uci": "d8e8",
    "san": "Ke8"
   },
   {
    "uci": "b3a2",
    "san": "Ba2"
   },
   {
    "uci": "e8d8",
    "san": "Kd8"
   },
   {
    "uci": "a2f7",
    "san": "Bf7"
   },
   {
    "uci": "d8c8",
    "san": "Kc8"
   },
   {
    "uci": "d7c5",
    "san": "Nc5"
   },
   {
    "uci": "c8d8",
    "san": "Kd8"
   },
   {
    "uci": "c5b7",
    "san": "Nb7+"
   },
   {
    "uci": "d8c8",
    "san": "Kc8"
   },
   {
    "uci": "d6c6",
    "san": "Kc6"
   },
   {
    "uci": "c8b8",
    "san": "Kb8"
   },
   {
    "uci": "b7d6",
    "san": "Nd6"
   },
   {
    "uci": "b8a8",
    "san": "Ka8"
   },
   {
    "uci": "c6b6",
    "san": "Kb6"
   },
   {
    "uci": "a8b8",
    "san": "Kb8"
   },
   {
    "uci": "f7c4",
    "san": "Bc4"
   },
   {
    "uci": "b8a8",
    "san": "Ka8"
   },
   {
    "uci": "b6c7",
    "san": "Kc7"
   },
   {
    "uci": "a8a7",
    "san": "Ka7"
   },
   {
    "uci": "d6c8",
    "san": "Nc8+"
   },
   {
    "uci": "a7a8",
    "san": "Ka8"
   },
   {
    "uci": "c4d5",
    "san": "Bd5#"
   }
  ],
  "result": "Checkmate"
 }
];
