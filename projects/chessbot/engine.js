/*
 * ================================================================
 * GOTHAM CHESS ENGINE — pure move-selection module.
 * ================================================================
 * No DOM access: imported by the Web Worker (engine-worker.js) and
 * directly by the Node smoke test, so the search can be exercised
 * without a browser.
 *
 * STRENGTH DESIGN (staged on top of the old starter engine):
 * 1. Piece-square tables + separate middlegame/endgame king tables,
 *    blended with a tapered phase weight.
 * 2. Pawn structure: doubled, isolated and passed pawns.
 * 3. Bishop pair; rooks on open / semi-open files.
 * 4. Quiescence search (captures only) — no horizon-effect blunders.
 * 5. Iterative deepening with a per-level time budget: always
 *    returns the best move from the last completed iteration.
 * 6. Transposition table (position-keyed Map, depth-preferred).
 *
 * Still a small learning engine, not Stockfish.
 * ================================================================
 */

import { Chess } from "./vendor/chess.js";

// ----------------------------------------------------------------
// 1. LEVELS — depth cap, time budget, quiescence, blunder window
// ----------------------------------------------------------------

export const LEVELS = {
  rookie:     { label: "Rookie",      depth: 2, timeMs: 150,  quiescence: false, window: 120 },
  watch:      { label: "Night Watch", depth: 3, timeMs: 400,  quiescence: false, window: 40 },
  detective:  { label: "Detective",   depth: 4, timeMs: 900,  quiescence: true,  window: 0 },
  vigilante:  { label: "Vigilante",   depth: 5, timeMs: 1800, quiescence: true,  window: 0 },
  darkknight: { label: "Dark Knight", depth: 6, timeMs: 3500, quiescence: true,  window: 0 }
};

// ----------------------------------------------------------------
// 2. MATERIAL, PHASE AND PASSED-BONUS CONSTANTS
// ----------------------------------------------------------------

// Centipawn values; the king carries no material value of its own.
const VALUES = { p: 100, n: 320, b: 335, r: 500, q: 900, k: 0 };

// Phase weights for tapered evaluation (maximum total = 24).
const PHASE = { p: 0, n: 1, b: 1, r: 2, q: 4, k: 0 };

// Passed-pawn bonus indexed by distance from promotion
// (1 = one step away, 6 = on its starting square).
const PASSED_BONUS = [0, 50, 30, 20, 12, 8, 4, 0];

// ----------------------------------------------------------------
// 3. PIECE-SQUARE TABLES — White's view, index 0 = a8 ... 63 = h1
// ----------------------------------------------------------------

const PST_PAWN = [
   0,  0,  0,  0,  0,  0,  0,  0,
  50, 50, 50, 50, 50, 50, 50, 50,
  10, 10, 20, 30, 30, 20, 10, 10,
   5,  5, 10, 25, 25, 10,  5,  5,
   0,  0,  0, 20, 20,  0,  0,  0,
   5, -5,-10,  0,  0,-10, -5,  5,
   5, 10, 10,-20,-20, 10, 10,  5,
   0,  0,  0,  0,  0,  0,  0,  0
];

const PST_KNIGHT = [
 -50,-40,-30,-30,-30,-30,-40,-50,
 -40,-20,  0,  0,  0,  0,-20,-40,
 -30,  0, 10, 15, 15, 10,  0,-30,
 -30,  5, 15, 20, 20, 15,  5,-30,
 -30,  0, 15, 20, 20, 15,  0,-30,
 -30,  5, 10, 15, 15, 10,  5,-30,
 -40,-20,  0,  5,  5,  0,-20,-40,
 -50,-40,-30,-30,-30,-30,-40,-50
];

const PST_BISHOP = [
 -20,-10,-10,-10,-10,-10,-10,-20,
 -10,  0,  0,  0,  0,  0,  0,-10,
 -10,  0,  5, 10, 10,  5,  0,-10,
 -10,  5,  5, 10, 10,  5,  5,-10,
 -10,  0, 10, 10, 10, 10,  0,-10,
 -10, 10, 10, 10, 10, 10, 10,-10,
 -10,  5,  0,  0,  0,  0,  5,-10,
 -20,-10,-10,-10,-10,-10,-10,-20
];

const PST_ROOK = [
   0,  0,  0,  0,  0,  0,  0,  0,
   5, 10, 10, 10, 10, 10, 10,  5,
  -5,  0,  0,  0,  0,  0,  0, -5,
  -5,  0,  0,  0,  0,  0,  0, -5,
  -5,  0,  0,  0,  0,  0,  0, -5,
  -5,  0,  0,  0,  0,  0,  0, -5,
  -5,  0,  0,  0,  0,  0,  0, -5,
   0,  0,  0,  5,  5,  0,  0,  0
];

const PST_QUEEN = [
 -20,-10,-10, -5, -5,-10,-10,-20,
 -10,  0,  0,  0,  0,  0,  0,-10,
 -10,  0,  5,  5,  5,  5,  0,-10,
  -5,  0,  5,  5,  5,  5,  0, -5,
   0,  0,  5,  5,  5,  5,  0, -5,
 -10,  5,  5,  5,  5,  5,  0,-10,
 -10,  0,  5,  0,  0,  0,  0,-10,
 -20,-10,-10, -5, -5,-10,-10,-20
];

const PST_KING_MID = [
 -30,-40,-40,-50,-50,-40,-40,-30,
 -30,-40,-40,-50,-50,-40,-40,-30,
 -30,-40,-40,-50,-50,-40,-40,-30,
 -30,-40,-40,-50,-50,-40,-40,-30,
 -20,-30,-30,-40,-40,-30,-30,-20,
 -10,-20,-20,-20,-20,-20,-20,-10,
  20, 20,  0,  0,  0,  0, 20, 20,
  20, 30, 10,  0,  0, 10, 30, 20
];

const PST_KING_END = [
 -50,-40,-30,-20,-20,-30,-40,-50,
 -30,-20,-10,  0,  0,-10,-20,-30,
 -30,-10, 20, 30, 30, 20,-10,-30,
 -30,-10, 30, 40, 40, 30,-10,-30,
 -30,-10, 30, 40, 40, 30,-10,-30,
 -30,-10, 20, 30, 30, 20,-10,-30,
 -30,-30,  0,  0,  0,  0,-30,-30,
 -50,-30,-30,-30,-30,-30,-30,-50
];

const PST = { p: PST_PAWN, n: PST_KNIGHT, b: PST_BISHOP, r: PST_ROOK, q: PST_QUEEN };

// ----------------------------------------------------------------
// 4. EVALUATION — White's perspective, in centipawns
// ----------------------------------------------------------------

/**
 * Evaluate a position from White's perspective.
 * Positive favours White. Material + tapered piece-square tables +
 * pawn structure + bishop pair + open-file rooks.
 */
export function evaluate(chess) {
  const board = chess.board();
  let mgScore = 0;
  let egScore = 0;
  let phase = 0;
  let whiteBishops = 0;
  let blackBishops = 0;

  // Collect pawns first: structure needs file counts and positions.
  const pawnFiles = { w: [0, 0, 0, 0, 0, 0, 0, 0], b: [0, 0, 0, 0, 0, 0, 0, 0] };
  const pawns = [];
  for (let rank = 0; rank < 8; rank++) {
    for (let file = 0; file < 8; file++) {
      const piece = board[rank][file];
      if (piece && piece.type === "p") {
        pawnFiles[piece.color][file]++;
        pawns.push({ color: piece.color, file, rank });
      }
    }
  }
  const pawnSets = {
    w: new Set(pawns.filter(p => p.color === "w").map(p => p.rank * 8 + p.file)),
    b: new Set(pawns.filter(p => p.color === "b").map(p => p.rank * 8 + p.file))
  };

  for (let rank = 0; rank < 8; rank++) {
    for (let file = 0; file < 8; file++) {
      const piece = board[rank][file];
      if (!piece) continue;

      const sign = piece.color === "w" ? 1 : -1;
      const type = piece.type;
      // Black's tables are mirrored vertically so the same numbers
      // describe "advancement" for both sides.
      const idx = piece.color === "w" ? rank * 8 + file : (7 - rank) * 8 + file;

      let mg;
      let eg;
      if (type === "k") {
        mg = PST_KING_MID[idx];
        eg = PST_KING_END[idx];
      } else {
        mg = PST[type][idx];
        eg = PST[type][idx];
      }

      mgScore += sign * (VALUES[type] + mg);
      egScore += sign * (VALUES[type] + eg);
      phase += PHASE[type];

      if (type === "b") {
        if (piece.color === "w") whiteBishops++;
        else blackBishops++;
      }

      // Rooks benefit from open (no pawns at all) or semi-open files.
      if (type === "r") {
        const own = pawnFiles[piece.color][file];
        const enemy = pawnFiles[piece.color === "w" ? "b" : "w"][file];
        if (own === 0 && enemy === 0) mgScore += sign * 18;
        else if (own === 0) mgScore += sign * 9;
      }
    }
  }

  // Tapered blend: middlegame weights early, endgame weights late.
  const t = Math.min(phase, 24) / 24;
  let score = mgScore * t + egScore * (1 - t);

  // A pair of bishops is a long-term plus.
  if (whiteBishops >= 2) score += 30;
  if (blackBishops >= 2) score -= 30;

  // Pawn structure: doubled and isolated per file, passed per pawn.
  for (let file = 0; file < 8; file++) {
    for (const color of ["w", "b"]) {
      const sign = color === "w" ? 1 : -1;
      const count = pawnFiles[color][file];
      if (count > 1) score -= sign * 12 * (count - 1);
      if (count > 0) {
        const left = file > 0 ? pawnFiles[color][file - 1] : 0;
        const right = file < 7 ? pawnFiles[color][file + 1] : 0;
        if (left === 0 && right === 0) score -= sign * 14 * count;
      }
    }
  }

  for (const pawn of pawns) {
    const sign = pawn.color === "w" ? 1 : -1;
    const enemySet = pawnSets[pawn.color === "w" ? "b" : "w"];
    let passed = true;
    for (let f = Math.max(0, pawn.file - 1); f <= Math.min(7, pawn.file + 1); f++) {
      for (let r = 0; r < 8; r++) {
        // "Ahead" means closer to promotion for that colour.
        const ahead = pawn.color === "w" ? r < pawn.rank : r > pawn.rank;
        if (ahead && enemySet.has(r * 8 + f)) { passed = false; break; }
      }
      if (!passed) break;
    }
    if (passed) {
      const advancement = pawn.color === "w" ? pawn.rank : 7 - pawn.rank;
      score += sign * PASSED_BONUS[advancement];
    }
  }

  return score;
}

// ----------------------------------------------------------------
// 5. SEARCH CONSTANTS AND TRANSPOSITION TABLE
// ----------------------------------------------------------------

const MATE = 100000;
const FLAG_EXACT = 0;
const FLAG_ALPHA = 1; // fail-low: stored score is an upper bound
const FLAG_BETA = 2;  // fail-high: stored score is a lower bound
const TT_LIMIT = 150000;
const QUIES_DEPTH = 6;

// The table survives across searches within a session — the worker
// keeps it alive for the whole game, so later moves reuse earlier work.
const transpositions = new Map();

// Position key: placement, side to move, castling rights, en passant.
function positionKey(chess) {
  const parts = chess.fen().split(" ");
  return `${parts[0]}|${parts[1]}|${parts[2]}|${parts[3]}`;
}

// Evaluation from the side-to-move's perspective (negamax convention).
function evaluateForSide(chess) {
  const whiteScore = evaluate(chess);
  return chess.turn() === "w" ? whiteScore : -whiteScore;
}

// Order promising moves first: transposition-table move, then captures
// (MVV-LVA), promotions and checks. Helps alpha-beta prune harder.
function orderMoves(moves, ttMove) {
  return moves.sort((a, b) => moveScore(b) - moveScore(a));

  function moveScore(move) {
    let score = 0;
    if (ttMove && move.from === ttMove.from && move.to === ttMove.to &&
        (move.promotion || "") === (ttMove.promotion || "")) {
      score += 50000;
    }
    if (move.captured) score += 1000 + VALUES[move.captured] - VALUES[move.piece];
    if (move.promotion) score += 800 + VALUES[move.promotion];
    if (move.san.includes("+")) score += 40;
    return score;
  }
}

// ----------------------------------------------------------------
// 6. QUIESCENT SEARCH — captures and promotions only, so the engine
//    never stops evaluating in the middle of a capture exchange.
// ----------------------------------------------------------------

function quiescence(chess, alpha, beta, depth, ctx) {
  ctx.nodes++;
  if (ctx.aborted) return 0;

  // Quiescence must respect the clock too — it never returns through
  // negamax, so it checks the budget itself.
  if ((ctx.nodes & 1023) === 0 && Date.now() - ctx.start > ctx.budget) {
    ctx.aborted = true;
    return 0;
  }

  if (chess.isCheckmate()) return -MATE;
  if (chess.isDraw()) return 0;
  if (depth <= 0) return evaluateForSide(chess);

  const standPat = evaluateForSide(chess);
  if (standPat >= beta) return beta;
  if (standPat > alpha) alpha = standPat;

  const captures = chess.moves({ verbose: true })
    .filter(move => move.captured || move.promotion);
  captures.sort((a, b) =>
    VALUES[b.captured || "q"] - VALUES[a.captured || "q"]);

  for (const move of captures) {
    // Delta pruning: even winning this material cannot lift alpha.
    if (standPat + VALUES[move.captured || "q"] + 150 < alpha) continue;

    chess.move(move);
    const score = -quiescence(chess, -beta, -alpha, depth - 1, ctx);
    chess.undo();
    if (ctx.aborted) return standPat;

    if (score >= beta) return beta;
    if (score > alpha) alpha = score;
  }
  return alpha;
}

// ----------------------------------------------------------------
// 7. NEGAMAX + ALPHA-BETA + TRANSPOSITION TABLE
// ----------------------------------------------------------------

function negamax(chess, depth, alpha, beta, ply, ctx) {
  if (ctx.aborted) return 0;
  ctx.nodes++;

  // Time budget: check every 1024 nodes so we never overshoot badly.
  if ((ctx.nodes & 1023) === 0 && Date.now() - ctx.start > ctx.budget) {
    ctx.aborted = true;
    return 0;
  }

  if (depth <= 0) {
    // Quiescence re-checks terminal states itself; otherwise do it here.
    if (ctx.quiescence) return quiescence(chess, alpha, beta, QUIES_DEPTH, ctx);
    if (chess.isCheckmate()) return -MATE + ply;
    if (chess.isDraw()) return 0;
    return evaluateForSide(chess);
  }

  const moves = chess.moves({ verbose: true });
  if (moves.length === 0) {
    // Stalemate or checkmate reached at a non-leaf node.
    return chess.isCheck() ? -MATE + ply : 0;
  }

  // Transposition-table probe.
  const key = positionKey(chess);
  const entry = transpositions.get(key);
  let ttMove = null;
  if (entry) {
    ttMove = entry.move;
    if (entry.depth >= depth) {
      if (entry.flag === FLAG_EXACT) return entry.score;
      if (entry.flag === FLAG_ALPHA && entry.score <= alpha) return alpha;
      if (entry.flag === FLAG_BETA && entry.score >= beta) return beta;
    }
  }

  const ordered = orderMoves(moves, ttMove);
  let bestScore = -Infinity;
  let bestFlag = FLAG_ALPHA;
  let bestMove = null;

  for (const move of ordered) {
    chess.move(move);
    const score = -negamax(chess, depth - 1, -beta, -alpha, ply + 1, ctx);
    chess.undo();
    if (ctx.aborted) return 0;

    if (score > bestScore) {
      bestScore = score;
      bestMove = move;
    }
    if (score > alpha) {
      alpha = score;
      bestFlag = FLAG_EXACT;
    }
    if (alpha >= beta) {
      bestFlag = FLAG_BETA;
      break;
    }
  }

  // Store the bound; reset cheaply if the table grew too large.
  if (transpositions.size > TT_LIMIT) transpositions.clear();
  transpositions.set(key, { depth, score: bestScore, flag: bestFlag, move: bestMove });

  return bestScore;
}

// ----------------------------------------------------------------
// 8. ROOT SEARCH — iterative deepening with a time budget
// ----------------------------------------------------------------

/**
 * Choose the engine's move for the position in `fen`.
 *
 * Returns null when the position is over (or the FEN is invalid),
 * otherwise:
 *   { from, to, promotion, san, scoreCp, depth, nodes, timeMs }
 * where scoreCp is from White's perspective, and depth/nodes describe
 * the last completed iterative-deepening iteration.
 *
 * `onProgress` (optional) is called after every completed iteration
 * with { depth, maxDepth, score, nodes } — the worker forwards these
 * to drive the live "thinking" readout.
 */
export function search(fen, levelId, onProgress) {
  const level = LEVELS[levelId] || LEVELS.detective;

  let chess;
  try {
    chess = new Chess(fen);
  } catch {
    return null; // invalid FEN
  }

  const ctx = {
    nodes: 0,
    start: Date.now(),
    budget: level.timeMs,
    quiescence: level.quiescence,
    aborted: false
  };

  const whiteSign = chess.turn() === "w" ? 1 : -1;

  let rootMoves = chess.moves({ verbose: true });
  if (rootMoves.length === 0) return null;
  rootMoves = orderMoves(rootMoves, null);

  let lastScored = null;
  let lastDepth = 0;

  for (let depth = 1; depth <= level.depth; depth++) {
    const scored = [];

    for (const move of rootMoves) {
      chess.move(move);
      // Full window per root move: the blunder window and the move
      // re-ordering both need every root move's true score.
      const score = -negamax(chess, depth - 1, -Infinity, Infinity, 1, ctx);
      chess.undo();
      if (ctx.aborted) break;
      scored.push({ move, score });
    }

    if (scored.length === 0) break;
    scored.sort((a, b) => b.score - a.score);

    // Commit the iteration only when it completed; if the clock ran
    // out mid-iteration, fall back to the last complete one.
    const complete = !ctx.aborted;
    if (complete || !lastScored) {
      lastScored = scored;
      lastDepth = depth;
      rootMoves = scored.map(entry => entry.move); // best first next iteration
      if (complete && onProgress) {
        onProgress({ depth, maxDepth: level.depth, score: scored[0].score, nodes: ctx.nodes });
      }
    }

    if (ctx.aborted) break;
    if (Math.abs(scored[0].score) > MATE - 100) break; // mate found
  }

  if (!lastScored) {
    // Even depth 1 was aborted before any move finished — fall back.
    const fallback = rootMoves[0];
    return {
      from: fallback.from,
      to: fallback.to,
      promotion: fallback.promotion,
      san: fallback.san,
      scoreCp: 0,
      depth: 0,
      nodes: ctx.nodes,
      timeMs: Date.now() - ctx.start
    };
  }

  // Blunder window: weaker levels pick randomly among near-best moves.
  let chosen = lastScored[0];
  if (level.window > 0 && lastScored.length > 1) {
    const candidates = lastScored.filter(entry =>
      entry.score >= lastScored[0].score - level.window);
    chosen = candidates[Math.floor(Math.random() * candidates.length)];
  }

  return {
    from: chosen.move.from,
    to: chosen.move.to,
    promotion: chosen.move.promotion,
    san: chosen.move.san,
    scoreCp: chosen.score * whiteSign,
    depth: lastDepth,
    nodes: ctx.nodes,
    timeMs: Date.now() - ctx.start
  };
}