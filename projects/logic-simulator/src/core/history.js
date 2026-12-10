// =========================================================
// Undo/redo via circuit snapshots.
// Each structural edit records the pre-edit snapshot; undo/redo
// restore previous states into the SAME circuit object so the rest
// of the app keeps a stable reference.
// =========================================================
import { toJson, restoreInto } from './serializer.js';

const MAX_HISTORY = 100;

export class History {
  constructor(circuit) {
    this.circuit = circuit;
    this.undoStack = [];
    this.redoStack = [];
    this.current = toJson(circuit);
  }

  reset() {
    this.undoStack = [];
    this.redoStack = [];
    this.current = toJson(this.circuit);
  }

  // Record that an edit happened. `preEdit` is the snapshot taken BEFORE
  // the edit. Clears the redo branch (a new edit forks history).
  commit(preEdit) {
    this.undoStack.push(preEdit);
    if (this.undoStack.length > MAX_HISTORY) this.undoStack.shift();
    this.redoStack = [];
    this.current = toJson(this.circuit);
  }

  // Convenience for discrete edits: snapshot, mutate, commit.
  edit(fn) {
    const pre = toJson(this.circuit);
    fn();
    this.commit(pre);
  }

  canUndo() { return this.undoStack.length > 0; }
  canRedo() { return this.redoStack.length > 0; }

  undo() {
    if (!this.undoStack.length) return false;
    this.redoStack.push(this.current);
    this.current = this.undoStack.pop();
    restoreInto(this.circuit, this.current);
    return true;
  }

  redo() {
    if (!this.redoStack.length) return false;
    this.undoStack.push(this.current);
    this.current = this.redoStack.pop();
    restoreInto(this.circuit, this.current);
    return true;
  }
}