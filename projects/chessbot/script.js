/*
 * ================================================================
 * GOTHAM CHESS — UI
 * ================================================================
 * Board rendering, player input and game controls. The engine lives
 * in engine.js and thinks in engine-worker.js (a Web Worker) so
 * the board never freezes; a synchronous fallback covers browsers
 * without module workers.
 *
 * Rules are handled by the vendored chess.js (vendor/chess.js).
 * ================================================================
 */

import { Chess } from "./vendor/chess.js";

// ----------------------------------------------------------------
// 1. GAME STATE AND HTML ELEMENT REFERENCES
// ----------------------------------------------------------------

let game = new Chess();

const boardElement = document.getElementById("board");
const statusElement = document.getElementById("status");
const turnElement = document.getElementById("turn");
const historyElement = document.getElementById("move-history");
const undoButton = document.getElementById("undo-button");
const newGameButton = document.getElementById("new-game-button");
const flipButton = document.getElementById("flip-button");
const clearButton = document.getElementById("clear-button");
const promotionDialog = document.getElementById("promotion-dialog");
const engineStatusElement = document.getElementById("engine-status");
const evalFillElement = document.getElementById("eval-fill");
const evalLabelElement = document.getElementById("eval-label");
const capturedByWhiteElement = document.getElementById("captured-by-white");
const capturedByBlackElement = document.getElementById("captured-by-black");
const advantageWhiteElement = document.getElementById("advantage-white");
const advantageBlackElement = document.getElementById("advantage-black");
const opponentChips = document.getElementById("opponent-chips");
const sideChips = document.getElementById("side-chips");
const levelChips = document.getElementById("level-chips");
const gameoverOverlay = document.getElementById("gameover-overlay");
const gameoverResultElement = document.getElementById("gameover-result");
const rematchButton = document.getElementById("rematch-button");
const reviewButton = document.getElementById("review-button");

// Solid chess glyphs for both sides; CSS tints them white or dark.
const PIECE_SYMBOLS = {
  wk: "♚", wq: "♛", wr: "♜", wb: "♝", wn: "♞", wp: "♟",
  bk: "♚", bq: "♛", br: "♜", bb: "♝", bn: "♞", bp: "♟"
};

// Material values (pawn units) for the captured-pieces display.
const MATERIAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

// UI state; these variables do not alter the actual chess position.
let selectedSquare = null;
let legalDestinations = [];
let boardIsFlipped = false;
let pendingPromotion = null;
let engineIsThinking = false;
let overlayDismissed = false;

// Settings, mirrored by the chip groups in the sidebar.
let opponent = "computer";   // "human" | "computer"
let humanColor = "w";        // the side the human plays
let currentLevel = "detective";

// Engine plumbing.
let worker = null;
let searchId = 0;
let lastEvalCp = null;       // last engine evaluation, White's perspective

const SAVE_KEY = "grettisson-chess-v1";

// The engine always plays the colour the human is not.
function engineColor() {
  return humanColor === "w" ? "b" : "w";
}

// ----------------------------------------------------------------
// 2. PERSISTENCE — the game and settings survive a refresh
// ----------------------------------------------------------------

function saveGame() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      san: game.history(),
      opponent,
      side: humanColor,
      level: currentLevel,
      flipped: boardIsFlipped
    }));
  } catch {
    // Storage may be unavailable (private mode); the game still works.
  }
}

function loadGame() {
  let save;
  try {
    save = JSON.parse(localStorage.getItem(SAVE_KEY));
  } catch {
    return false;
  }
  if (!save || !Array.isArray(save.san)) return false;

  // Replay the saved moves into a probe position; any illegal SAN
  // means the save is corrupt, so start fresh.
  const probe = new Chess();
  try {
    for (const san of save.san) probe.move(san);
  } catch {
    return false;
  }

  game.reset();
  for (const san of save.san) game.move(san);

  opponent = save.opponent === "human" ? "human" : "computer";
  humanColor = save.side === "b" ? "b" : "w";

  const validLevels = [...levelChips.querySelectorAll(".chip")].map(chip => chip.dataset.level);
  currentLevel = validLevels.includes(save.level) ? save.level : "detective";

  boardIsFlipped = humanColor === "b" ? true : !!save.flipped;
  return true;
}

// ----------------------------------------------------------------
// 3. BOARD DISPLAY
// ----------------------------------------------------------------

function getDisplaySquares() {
  // Generate rank/file order based on board orientation.
  const files = boardIsFlipped ? "hgfedcba" : "abcdefgh";
  const ranks = boardIsFlipped ? "12345678" : "87654321";
  return [...ranks].flatMap(rank => [...files].map(file => file + rank));
}

// Find the square of the king that is currently in check (for the pulse).
function findCheckSquare(position) {
  if (!game.isCheck()) return null;
  const kingColor = game.turn();
  for (let rank = 0; rank < 8; rank++) {
    for (let file = 0; file < 8; file++) {
      const piece = position[rank][file];
      if (piece && piece.type === "k" && piece.color === kingColor) {
        return String.fromCharCode(97 + file) + (8 - rank);
      }
    }
  }
  return null;
}

function renderBoard() {
  boardElement.innerHTML = "";

  const position = game.board();
  const verboseHistory = game.history({ verbose: true });
  const lastMove = verboseHistory.length ? verboseHistory[verboseHistory.length - 1] : null;
  const lastMoveSquares = lastMove ? [lastMove.from, lastMove.to] : [];
  const checkSquare = findCheckSquare(position);

  for (const squareName of getDisplaySquares()) {
    const fileIndex = squareName.charCodeAt(0) - 97;
    const rankIndex = 8 - Number(squareName[1]);
    const piece = position[rankIndex][fileIndex];

    const squareButton = document.createElement("button");
    squareButton.type = "button";
    squareButton.className = "square";
    squareButton.dataset.square = squareName;
    squareButton.setAttribute(
      "aria-label",
      piece
        ? `${squareName}, ${piece.color === "w" ? "White" : "Black"} ${piece.type}`
        : `${squareName}, empty`
    );

    // a8 is light; h1 is light as well.
    const isLightSquare = (fileIndex + rankIndex) % 2 === 0;
    squareButton.classList.add(isLightSquare ? "light" : "dark");

    if (selectedSquare === squareName) squareButton.classList.add("selected");
    if (lastMoveSquares.includes(squareName)) squareButton.classList.add("last-move");
    if (squareName === checkSquare) squareButton.classList.add("check");

    if (piece) {
      const pieceElement = document.createElement("span");
      pieceElement.className = `piece ${piece.color === "w" ? "white" : "black"}`;
      pieceElement.textContent = PIECE_SYMBOLS[piece.color + piece.type];
      squareButton.appendChild(pieceElement);
    }

    // A dot means a quiet legal move; a ring means a legal capture.
    if (legalDestinations.includes(squareName)) {
      const marker = document.createElement("span");
      marker.className = piece ? "legal-capture" : "legal-dot";
      squareButton.appendChild(marker);
    }

    // Rank labels appear on the left edge.
    const isLeftEdge = boardIsFlipped ? fileIndex === 7 : fileIndex === 0;
    if (isLeftEdge) {
      const label = document.createElement("span");
      label.className = "coordinate rank";
      label.textContent = squareName[1];
      squareButton.appendChild(label);
    }

    // File labels appear along the bottom edge.
    const isBottomEdge = boardIsFlipped ? rankIndex === 0 : rankIndex === 7;
    if (isBottomEdge) {
      const label = document.createElement("span");
      label.className = "coordinate file";
      label.textContent = squareName[0];
      squareButton.appendChild(label);
    }

    squareButton.addEventListener("click", () => handleSquareClick(squareName));
    boardElement.appendChild(squareButton);
  }

  renderGameStatus();
  renderMoveHistory();
  renderEvalBar();
  renderCaptured();

  undoButton.disabled = game.history().length === 0 || engineIsThinking;
  clearButton.disabled = engineIsThinking;
}

// ----------------------------------------------------------------
// 4. STATUS, HISTORY, EVALUATION BAR AND CAPTURED PIECES
// ----------------------------------------------------------------

function renderGameStatus() {
  const sideToMove = game.turn() === "w" ? "White" : "Black";

  if (game.isCheckmate()) {
    const winner = sideToMove === "White" ? "Black" : "White";
    statusElement.textContent = `Checkmate — ${winner} wins`;
    turnElement.textContent = "Game over";
    return;
  }
  if (game.isStalemate()) {
    statusElement.textContent = "Draw — stalemate";
    turnElement.textContent = "Game over";
    return;
  }
  if (game.isInsufficientMaterial()) {
    statusElement.textContent = "Draw — insufficient material";
    turnElement.textContent = "Game over";
    return;
  }
  if (game.isThreefoldRepetition()) {
    statusElement.textContent = "Draw — threefold repetition";
    turnElement.textContent = "Game over";
    return;
  }
  if (game.isDraw()) {
    statusElement.textContent = "Draw";
    turnElement.textContent = "Game over";
    return;
  }

  turnElement.textContent = `${sideToMove} to move`;
  statusElement.textContent = game.isCheck()
    ? `${sideToMove} is in check`
    : "Game in progress";
}

function renderMoveHistory() {
  const moves = game.history();
  if (moves.length === 0) {
    historyElement.innerHTML = '<p class="empty-history">No moves yet.</p>';
    return;
  }

  historyElement.innerHTML = "";
  for (let index = 0; index < moves.length; index += 2) {
    const moveNumber = document.createElement("span");
    moveNumber.className = "move-number";
    moveNumber.textContent = `${Math.floor(index / 2) + 1}.`;

    const whiteMove = document.createElement("span");
    whiteMove.className = "move-entry";
    whiteMove.textContent = moves[index] || "";

    const blackMove = document.createElement("span");
    blackMove.className = "move-entry";
    blackMove.textContent = moves[index + 1] || "";

    if (index === moves.length - 1) whiteMove.classList.add("latest");
    if (index + 1 === moves.length - 1) blackMove.classList.add("latest");

    historyElement.append(moveNumber, whiteMove, blackMove);
  }
  historyElement.scrollTop = historyElement.scrollHeight;
}

function renderEvalBar() {
  if (opponent !== "computer" || lastEvalCp === null) {
    evalFillElement.style.height = "50%";
    evalLabelElement.textContent = "—";
    return;
  }
  const pawns = Math.max(-8, Math.min(8, lastEvalCp / 100));
  const whitePercent = 50 + (pawns / 8) * 50;
  evalFillElement.style.height = `${whitePercent}%`;
  const sign = lastEvalCp > 0 ? "+" : "";
  evalLabelElement.textContent = `${sign}${(lastEvalCp / 100).toFixed(1)}`;
}

function renderCaptured() {
  const verbose = game.history({ verbose: true });
  const byWhite = [];  // black pieces White has captured
  const byBlack = [];  // white pieces Black has captured
  let material = 0;    // positive = White is ahead

  for (const move of verbose) {
    if (!move.captured) continue;
    if (move.color === "w") {
      byWhite.push(move.captured);
      material += MATERIAL[move.captured];
    } else {
      byBlack.push(move.captured);
      material -= MATERIAL[move.captured];
    }
  }

  const byValue = (a, b) => MATERIAL[b] - MATERIAL[a];
  byWhite.sort(byValue);
  byBlack.sort(byValue);

  capturedByWhiteElement.innerHTML = byWhite
    .map(type => `<span class="captured-piece black">${PIECE_SYMBOLS["b" + type]}</span>`)
    .join("");
  capturedByBlackElement.innerHTML = byBlack
    .map(type => `<span class="captured-piece white">${PIECE_SYMBOLS["w" + type]}</span>`)
    .join("");

  advantageWhiteElement.textContent = material > 0 ? `+${material}` : "";
  advantageBlackElement.textContent = material < 0 ? `+${-material}` : "";
}

// ----------------------------------------------------------------
// 5. PLAYER INPUT
// ----------------------------------------------------------------

function isHumanTurn() {
  // In computer mode, only the human's colour is controlled by the human.
  return opponent === "human" || game.turn() === humanColor;
}

function handleSquareClick(squareName) {
  // Ignore input after the game ends, during promotion, or during engine search.
  if (game.isGameOver() || pendingPromotion || engineIsThinking || !isHumanTurn()) {
    return;
  }

  const clickedPiece = game.get(squareName);

  // If this square is a legal destination for the selected piece, move there.
  if (selectedSquare && legalDestinations.includes(squareName)) {
    const matchingMoves = game.moves({ square: selectedSquare, verbose: true })
      .filter(move => move.to === squareName);

    // Pawn promotion needs the player to choose the new piece first.
    if (matchingMoves.some(move => move.promotion)) {
      pendingPromotion = { from: selectedSquare, to: squareName };
      promotionDialog.classList.add("visible");
      return;
    }

    game.move({ from: selectedSquare, to: squareName });
    clearPieceSelection();
    renderBoard();
    saveGame();
    checkGameOver();
    maybeStartEngineTurn();
    return;
  }

  // Select a piece only if it belongs to the side whose turn it is.
  if (clickedPiece && clickedPiece.color === game.turn()) {
    selectedSquare = squareName;
    legalDestinations = game.moves({ square: squareName, verbose: true })
      .map(move => move.to);
  } else {
    clearPieceSelection();
  }

  renderBoard();
}

function clearPieceSelection() {
  selectedSquare = null;
  legalDestinations = [];
}

// ----------------------------------------------------------------
// 6. PAWN PROMOTION
// ----------------------------------------------------------------

document.querySelectorAll("[data-promotion]").forEach(button => {
  button.addEventListener("click", () => {
    if (!pendingPromotion) return;
    // The button stores one of the promotion piece letters: q, r, b or n.
    game.move({
      from: pendingPromotion.from,
      to: pendingPromotion.to,
      promotion: button.dataset.promotion
    });
    closePromotionDialog();
    clearPieceSelection();
    renderBoard();
    saveGame();
    checkGameOver();
    maybeStartEngineTurn();
  });
});

function closePromotionDialog() {
  pendingPromotion = null;
  promotionDialog.classList.remove("visible");
}

// ----------------------------------------------------------------
// 7. SIDEBAR CHIPS (opponent / side / level)
// ----------------------------------------------------------------

function setChipState(container, attribute, value) {
  container.querySelectorAll(".chip").forEach(chip => {
    chip.setAttribute("aria-pressed", String(chip.dataset[attribute] === value));
  });
}

opponentChips.addEventListener("click", (event) => {
  const chip = event.target.closest(".chip");
  if (!chip || engineIsThinking) return;
  opponent = chip.dataset.opponent;
  setChipState(opponentChips, "opponent", opponent);
  resetGame();
});

sideChips.addEventListener("click", (event) => {
  const chip = event.target.closest(".chip");
  if (!chip || engineIsThinking) return;
  humanColor = chip.dataset.side;
  setChipState(sideChips, "side", humanColor);
  boardIsFlipped = humanColor === "b";
  resetGame();
});

levelChips.addEventListener("click", (event) => {
  const chip = event.target.closest(".chip");
  if (!chip || engineIsThinking) return;
  currentLevel = chip.dataset.level;
  setChipState(levelChips, "level", currentLevel);
  engineStatusElement.textContent = `${chip.textContent.trim()} selected`;
  saveGame();
});

// ----------------------------------------------------------------
// 8. GAME CONTROLS
// ----------------------------------------------------------------

// Undo one full turn in computer mode (human move + engine reply).
undoButton.addEventListener("click", () => {
  if (engineIsThinking) return;
  searchId++; // cancel any in-flight search

  const history = game.history({ verbose: true });
  const lastMove = history[history.length - 1];

  if (opponent === "computer" && lastMove &&
      lastMove.color === engineColor() && history.length >= 2) {
    game.undo(); // remove the engine's reply
    game.undo(); // remove the human move that prompted it
  } else if (history.length > 0) {
    game.undo();
  }

  closePromotionDialog();
  clearPieceSelection();
  lastEvalCp = null;
  overlayDismissed = false;
  engineStatusElement.textContent = "Ready";
  renderBoard();
  saveGame();
  maybeStartEngineTurn();
});

newGameButton.addEventListener("click", () => resetGame());

flipButton.addEventListener("click", () => {
  boardIsFlipped = !boardIsFlipped;
  renderBoard();
  saveGame();
});

clearButton.addEventListener("click", () => {
  clearPieceSelection();
  renderBoard();
});

function resetGame() {
  game.reset();
  engineIsThinking = false;
  searchId++; // invalidate any in-flight search
  closePromotionDialog();
  clearPieceSelection();
  lastEvalCp = null;
  overlayDismissed = false;
  engineStatusElement.textContent = "Ready";
  renderBoard();
  saveGame();
  maybeStartEngineTurn();
}

// ----------------------------------------------------------------
// 9. ENGINE — Web Worker with a synchronous fallback
// ----------------------------------------------------------------

function initWorker() {
  try {
    worker = new Worker(new URL("./engine-worker.js", import.meta.url), { type: "module" });
    worker.onmessage = handleWorkerMessage;
    worker.onerror = () => {
      // The worker failed to load or crashed; fall back to sync search.
      worker = null;
      if (engineIsThinking) {
        engineIsThinking = false;
        maybeStartEngineTurn();
      }
    };
  } catch {
    worker = null;
  }
}

function handleWorkerMessage(event) {
  const { type, id } = event.data;
  if (id !== searchId) return; // stale result from an older search

  if (type === "progress") {
    engineStatusElement.textContent =
      `Thinking… depth ${event.data.depth}/${event.data.maxDepth} · ${event.data.nodes.toLocaleString()} nodes`;
    return;
  }

  if (type === "result") {
    finishEngineTurn(id, event.data.result);
  }
}

function maybeStartEngineTurn() {
  if (opponent !== "computer") return;
  if (game.isGameOver()) return;
  if (game.turn() !== engineColor()) return;

  engineIsThinking = true;
  engineStatusElement.textContent = "Thinking…";
  clearPieceSelection();
  renderBoard();

  const id = ++searchId;

  if (worker) {
    worker.postMessage({ type: "search", id, fen: game.fen(), level: currentLevel });
  } else {
    // Synchronous fallback: import the engine and search on the main thread.
    window.setTimeout(async () => {
      if (id !== searchId) return;
      const { search } = await import("./engine.js");
      if (id !== searchId) return;
      finishEngineTurn(id, search(game.fen(), currentLevel));
    }, 60);
  }
}

function finishEngineTurn(id, result) {
  if (id !== searchId) return;

  // A new game, mode change or undo may have happened while searching.
  if (opponent !== "computer" || game.isGameOver() || game.turn() !== engineColor()) {
    engineIsThinking = false;
    renderBoard();
    return;
  }

  if (result) {
    game.move({ from: result.from, to: result.to, promotion: result.promotion });
    lastEvalCp = result.scoreCp;
  }

  engineIsThinking = false;
  engineStatusElement.textContent = "Ready";
  renderBoard();
  saveGame();
  checkGameOver();
}

// ----------------------------------------------------------------
// 10. GAME-OVER OVERLAY
// ----------------------------------------------------------------

function checkGameOver() {
  if (!game.isGameOver()) {
    gameoverOverlay.classList.remove("visible");
    overlayDismissed = false;
    return;
  }
  if (overlayDismissed) return;

  gameoverResultElement.textContent = statusElement.textContent;
  gameoverOverlay.classList.add("visible");
}

rematchButton.addEventListener("click", () => {
  gameoverOverlay.classList.remove("visible");
  resetGame();
});

reviewButton.addEventListener("click", () => {
  overlayDismissed = true;
  gameoverOverlay.classList.remove("visible");
});

// ----------------------------------------------------------------
// 11. INITIALIZE
// ----------------------------------------------------------------

initWorker();
loadGame(); // restores a saved game + settings when one exists

setChipState(opponentChips, "opponent", opponent);
setChipState(sideChips, "side", humanColor);
setChipState(levelChips, "level", currentLevel);

renderBoard();
maybeStartEngineTurn();