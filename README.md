#README

My name is Chris Scotti and I'm a double major in History and Digital and Computational Studies at Bates College, Class of 2027. I believe that we have to start at the beginning and build ourselves up in order to understand the code, so I tried to write each method myself from scratch before reaching for a library. This is a portfolio of most of my coding projects from my class DCS 340: Evolutionary Computing. The live site is at https://cscotti-navy.github.io/myPorfolio-/.

Evolutionary Computing - Is a method that uses a population of guesses and improves them over many generations. Each guess gets a fitness score, and selection keeps the higher-scoring ones. Crossover mixes two parents to make a new guess, and mutation makes small random changes to it.

#How to run

Each notebook opens in Colab with the badge at its top. The chess code needs `pip install chess`. Run it with `python coevolve_endgame.py` for king and rook, or `python coevolve_endgame.py KBNK` for bishop and knight. You can also set `ENDGAME` at the top of the file, or in the Colab notebook call `set_endgame("KBNK")` before `evolve(...)`. A run takes a few minutes and saves its results to `results_KRK.json` or `results_KBNK.json`.

#Projects

The projects build on each other. I started with classic optimization, where one guess climbs a hill, then moved to a population climbing the same kind of hill, then to puzzles, then to hills that move, and finally to two populations in chess that keep moving the hill for each other.

1. Optimization: `2bisection.py`, `2gradient_descent.py` and `3dgradient_descent.py`, plus PNG graphs. Bisection finds the peak at x = 2 in 18 steps. Gradient descent finds the bottom of a 2-variable surface in 150 steps, and (1, −2, 1) in 3 variables in 69 steps.
   What I learned: Writing bisection myself showed me why it's slow but can't fail, and gradient descent showed me how the slope decides how big each step is.
2. Pumpkin Optimization: `Pumpkin_Optimization.ipynb`. This is the class notebook with f(x) = 10 − (x − 5)². Guess-and-check, gradient ascent, bisection and Newton's method all find x = 5, and Newton does it in one step. A learning rate of 1.05 makes gradient ascent fly off.
   What I learned: A method can be right and still fail if the settings are wrong.
3. Simple Evolutionary Algorithm: `Simple_Evolutionary_Algorithm.ipynb`. 100 random guesses evolve to the peak of 50 − x². Bigger mutations keep the average fitness lower (50.00 at strength 0.1 vs. 48.69 at 3.0).
   What I learned: A population can find the answer with no calculus at all, and more mutation isn't always better.
4. Eight Queens: `Eight_Queens_GA.ipynb`. Each board is written as a shuffle of 1 to 8. Over 20 runs, random search needed a median of 368 boards and the GA needed 344.
   What I learned: How you write down the problem can matter as much as the algorithm, since the shuffle did most of the work.
5. Dynamic Landscapes: `Dynamic_Landscapes.ipynb`, `Dynamic_Landscapes_Class_Activity.ipynb` and `README_DYNAMIC.md`. This compares a GA and an evolution strategy (ES), which lets each guess change its own mutation size, when the peak moves. The GA wins when the landscape stays still, and the ES does better at tracking a moving peak.
   What I learned: The best answer today might not be the best tomorrow, and keeping variety in the population is what lets it adjust. This set up my chess project, where the opponents are the moving target.
6. Game of Life: `Game_of_Life.ipynb`. The rules written in NumPy, with a block, a blinker, a glider and an animated glider gun.
   What I learned: A few simple rules can make really complicated behavior, which is the same idea behind evolution.
7. Chess Endgames (Project III): `coevolve_endgame.py`, `Coevolving_Chess_Endgames.ipynb`, `chess.html`, `chess-compare.js` and the `endgame_analysis/` folder, which has the scripts that solved the endgames and played the comparison games. Explained below.
8. Website: `index.html`, `style.css`, `book.js` and the `chess-*.js` files.

#Chess Evolution

I enjoy the game of chess and thought it would be a good combination of my interests. My goal with this project is to find out whether evolution can learn to checkmate when it has no built in chess strategy.

The evolution code works by giving each player 5 different weights, one for each specific feature of the position:

1. How close the lone king is to the edge of the board
2. How much distance there is between the two kings
3. How many squares the lone king can actually move to
4. How close the lone king is to a corner where mate is possible
5. How many of the attacker's pieces the lone king could capture for free, meaning pieces next to it with nothing protecting them

A player scores each move by adding up weight × feature and picks the best one. Attackers look two moves ahead (lookahead) and assume the defender makes its best reply. With only one move of lookahead they just shuffled their pieces around, which is the same thing that happened to Stockfish at one move. Attackers also lose points for repeating positions.

Fitness: A mate is worth 100, plus a bonus for mating faster. Attackers that don't mate still get partial credit for pushing the king toward the edge and a corner, so the random early players have something to improve on. A defender scores 100 for surviving, or the number of moves it lasted.

The GA: The best 2 players carry over each generation. The rest are made by picking the better of a few random players as parents (tournament selection), taking each weight from one parent or the other at random (uniform crossover), and adding a small random amount to the weights (Gaussian mutation). Attackers and defenders are two separate populations that evolve against each other.

Measuring progress: Coevolution fitness only shows how players do against the current opponents. So every generation, the best attacker also plays a fixed, hand-written defender on the same 20 positions.

#Results

King and rook: From generation 5 on, the best attacker mates all 20 test positions against the fixed test defender. Against a perfect defender it mates all 50 random positions, about 9 moves slower than perfect play. For comparison, Stockfish looking one move ahead mated none, and Stockfish searching 12 moves deep was 1.5 moves slower than perfect. The champion learned three things:

1. Push the lone king to the edge (+9.1)
2. Keep its own king close (−1.0)
3. Don't leave the rook hanging (−3.6)

Bishop and knight: The best attacker peaked at mating 35% of the test positions, and only 2 of 50 against the perfect defender. It did learn the key idea for this ending, a positive weight (+2.75) on driving the king toward a corner the bishop can reach, but the defenders mostly won the arms race.

What I learned: Coevolution can get stuck when one side gets ahead in the arms race. The bishop and knight ending was too hard for the attackers to keep up with the defenders.

#Resources

- Kenneth De Jong, Evolutionary Computation: A Unified Approach (2006). Section 7.2 was the base for my Dynamic Landscapes class activity.
- DCS 340 class notebooks and the Module 2 slides, which the Pumpkin and Eight Queens projects build on.
- python-chess, for the chess rules and move generation: https://python-chess.readthedocs.io/
- Stockfish, the chess engine I compared my evolved players against: [https://stockfishchess.org/](https://github.com/official-stockfish/Stockfish)

- Google Colab, where all the notebooks run: https://colab.research.google.com/


#How I used AI
I used AI in helping me understand coding concepts I didn't have much experience with while I am a pretty avid chess player I am not at all familiar with how it worked as a python function. AI gave me the tools to do that and it helped answer any of my debugging issues and finishing difficult sections of code I was stuck on it was a good guiding tool that helped me learn how to run more advanced algorithms as I continued on. It was very helpful when it came to designing the website of my pages as I had no real experience creating one and AI allowed me to properly capture my vision of what I wanted my ePortfolio to look like. I would like to say AI got me 80% of the way there but the other 20% that was all on me and I think that is something important to understand with AI coding. It can create just about anything but it needs the guidance of a human to work properly. 
