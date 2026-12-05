/**
 * Minimal stand-ins for the browser WebSocket and the Monaco editor, enough to
 * drive the CoCode sync client in tests.
 */

type Position = { lineNumber: number; column: number };
type Range = {
  startLineNumber: number;
  startColumn: number;
  endLineNumber: number;
  endColumn: number;
};

/** Records sent messages and lets tests play the server's part. */
export class FakeSocket {
  static all: FakeSocket[] = [];
  static get last(): FakeSocket {
    return FakeSocket.all[FakeSocket.all.length - 1];
  }

  sent: unknown[] = [];
  onopen?: () => void;
  onclose?: () => void;
  onmessage?: (event: { data: string }) => void;

  constructor(readonly url: string) {
    FakeSocket.all.push(this);
  }

  send(data: string) {
    this.sent.push(JSON.parse(data));
  }

  close() {
    this.onclose?.();
  }

  open() {
    this.onopen?.();
  }

  receive(msg: unknown) {
    this.onmessage?.({ data: JSON.stringify(msg) });
  }

  /** Sent messages of one kind, e.g. "Edit". */
  sentOf(kind: string): any[] {
    return this.sent
      .filter((m) => typeof m === "object" && m !== null && kind in m)
      .map((m) => (m as Record<string, unknown>)[kind]);
  }
}

type ChangeListener = (event: {
  changes: {
    range: Range;
    rangeOffset: number;
    rangeLength: number;
    text: string;
  }[];
}) => void;

/** A plain-text model with Monaco's offset and edit semantics. */
export class FakeModel {
  value = "";
  listeners: ChangeListener[] = [];
  private decorationId = 0;

  getValue() {
    return this.value;
  }

  getValueLength() {
    return this.value.length;
  }

  setValue(value: string) {
    this.value = value;
  }

  setEOL() {}

  getOffsetAt({ lineNumber, column }: Position) {
    const lines = this.value.split("\n");
    let offset = 0;
    for (let i = 0; i < lineNumber - 1; i++) offset += lines[i].length + 1;
    return offset + column - 1;
  }

  getPositionAt(offset: number): Position {
    const before = this.value.slice(0, Math.max(0, offset)).split("\n");
    return {
      lineNumber: before.length,
      column: before[before.length - 1].length + 1,
    };
  }

  getFullModelRange(): Range {
    const end = this.getPositionAt(this.value.length);
    return {
      startLineNumber: 1,
      startColumn: 1,
      endLineNumber: end.lineNumber,
      endColumn: end.column,
    };
  }

  pushEditOperations(
    _selections: unknown,
    edits: { range: Range; text: string }[],
  ) {
    for (const edit of edits) this.edit(edit.range, edit.text);
    return null;
  }

  deltaDecorations(_old: string[], decorations: unknown[]) {
    return decorations.map(() => String(++this.decorationId));
  }

  /** Applies an edit and notifies listeners, like a keystroke would. */
  edit(range: Range, text: string) {
    const start = this.getOffsetAt({
      lineNumber: range.startLineNumber,
      column: range.startColumn,
    });
    const end = this.getOffsetAt({
      lineNumber: range.endLineNumber,
      column: range.endColumn,
    });
    this.value = this.value.slice(0, start) + text + this.value.slice(end);
    const event = {
      changes: [{ range, rangeOffset: start, rangeLength: end - start, text }],
    };
    for (const listener of this.listeners) listener(event);
  }
}

/** The editor surface the client uses. */
export class FakeEditor {
  model = new FakeModel();
  options: Record<string, unknown> = {};
  revealed: Position[] = [];

  getModel() {
    return this.model;
  }

  getSelections() {
    return [];
  }

  updateOptions(options: Record<string, unknown>) {
    Object.assign(this.options, options);
  }

  revealPositionInCenterIfOutsideViewport(position: Position) {
    this.revealed.push(position);
  }

  onDidChangeModelContent(listener: ChangeListener) {
    this.model.listeners.push(listener);
    return { dispose: () => {} };
  }

  onDidChangeCursorPosition() {
    return { dispose: () => {} };
  }

  onDidChangeCursorSelection() {
    return { dispose: () => {} };
  }

  /** Types `text` at a character offset, replacing `remove` characters. */
  type(offset: number, text: string, remove = 0) {
    const start = this.model.getPositionAt(offset);
    const end = this.model.getPositionAt(offset + remove);
    this.model.edit(
      {
        startLineNumber: start.lineNumber,
        startColumn: start.column,
        endLineNumber: end.lineNumber,
        endColumn: end.column,
      },
      text,
    );
  }
}
