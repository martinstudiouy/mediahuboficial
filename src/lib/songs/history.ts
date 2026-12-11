/** Pila de deshacer/rehacer que agrupa cambios seguidos (al tipear) en un solo paso. */
export class UndoStack<T> {
  private past: T[] = [];
  private future: T[] = [];
  private last = 0;
  constructor(private readonly max = 80, private readonly groupMs = 700) {}

  /** Guarda el estado previo a un cambio. */
  record(before: T) {
    const now = Date.now();
    if (now - this.last >= this.groupMs) {
      this.past = [...this.past.slice(-(this.max - 1)), before];
      this.future = [];
    }
    this.last = now;
  }
  undo(current: T): T | undefined {
    const s = this.past.pop();
    if (s !== undefined) this.future.push(current);
    this.last = 0;
    return s;
  }
  redo(current: T): T | undefined {
    const s = this.future.pop();
    if (s !== undefined) this.past.push(current);
    this.last = 0;
    return s;
  }
  get canUndo() {
    return this.past.length > 0;
  }
  get canRedo() {
    return this.future.length > 0;
  }
}
