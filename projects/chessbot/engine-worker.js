/*
 * GOTHAM CHESS ENGINE — Web Worker wrapper.
 * Runs the search off the main thread so the board never freezes.
 * Protocol:
 *   in:  { type: "search", id, fen, level }
 *   out: { type: "progress", id, depth, maxDepth, score, nodes }
 *   out: { type: "result",   id, result }
 */
import { search } from "./engine.js";

self.onmessage = (event) => {
  const { id, fen, level } = event.data;
  const result = search(fen, level, (progress) => {
    self.postMessage({ type: "progress", id, ...progress });
  });
  self.postMessage({ type: "result", id, result });
};