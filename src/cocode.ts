import { OpSeq } from "cocode-wasm";
import debounce from "lodash.debounce";
import type {
  IDisposable,
  IPosition,
  editor,
} from "monaco-editor/esm/vs/editor/editor.api";

/** Something the user should be told about. */
export type Notice =
  /** A local edit would have made the document larger than the server allows. */
  | { type: "too-large"; max: number }
  /** The server refused an edit for another reason. */
  | { type: "rejected"; message: string }
  /**
   * After reconnecting, the server's copy differed from ours and some local
   * changes could not be merged. `localText` is what the user had.
   */
  | { type: "conflict"; localText: string }
  /** Setting or removing the pad's password failed. */
  | { type: "password-error"; message: string };

/** Why the server is asking for the password again. */
export type AuthError = "wrong" | "too-many";

/**
 * How the server stores pads: saved to disk or only in memory, and for how
 * many days (0 = indefinitely, when saved).
 */
export type ServerInfo = { persistent: boolean; keepDays: number };

/** Whether the pad is locked, and whether the server supports passwords. */
export type LockState = { locked: boolean; available: boolean };

/** Options passed in to the CoCode constructor. */
export type CoCodeOptions = {
  readonly uri: string;
  readonly editor: editor.IStandaloneCodeEditor;
  readonly onConnected?: () => void;
  readonly onDisconnected?: () => void;
  readonly onChangeLanguage?: (language: string) => void;
  readonly onChangeUsers?: (users: Record<number, UserInfo>) => void;
  readonly onNotice?: (notice: Notice) => void;
  /** Called when the pad needs a password, with why the last attempt failed. */
  readonly onAuthRequired?: (error: AuthError | null) => void;
  /** Called when the password prompt is no longer needed. */
  readonly onAuthenticated?: () => void;
  readonly onLockChange?: (state: LockState) => void;
  /** Called whenever the pad is in sync with the server and editable. */
  readonly onReady?: () => void;
  /** Called with how this server stores pads, once connected. */
  readonly onServerInfo?: (info: ServerInfo) => void;
  /** Called when following a collaborator ends (they left, or we typed). */
  readonly onFollowStop?: () => void;
  /** Key under which this tab remembers the pad's password. */
  readonly passwordKey: string;
};

/** A user currently editing the document. */
export type UserInfo = {
  readonly name: string;
  readonly hue: number;
};

/** Matches UTF-16 surrogates, i.e. characters outside the Basic Multilingual Plane. */
const SURROGATE = /[\uD800-\uDFFF]/;

/** Reconnect delays grow exponentially from this base up to the maximum. */
const RECONNECT_BASE_MS = 500;
const RECONNECT_MAX_MS = 15000;

/** Browser client for a CoCode pad. */
class CoCode {
  private ws?: WebSocket;
  private connecting?: boolean;
  private disposed = false;
  private reconnectAttempts = 0;
  private reconnectTimer?: number;
  private readonly model: editor.ITextModel;
  private readonly onChangeHandle: IDisposable;
  private readonly onCursorHandle: IDisposable;
  private readonly onSelectionHandle: IDisposable;
  private readonly beforeUnload: (event: BeforeUnloadEvent) => void;
  private readonly wake: () => void;

  // Client-server state
  private me: number = -1;
  private revision: number = 0;
  private outstanding?: OpSeq;
  private buffer?: OpSeq;
  private users: Record<number, UserInfo> = {};
  private userCursors: Record<number, CursorData> = {};
  private myInfo?: UserInfo;
  private cursorData: CursorData = { cursors: [], selections: [] };
  private maxDocChars = Infinity;
  /** Whether the current connection has received its snapshot. */
  private live = false;
  /** Whether we have ever synchronized with the server. */
  private synced = false;
  /** Set after a rejected edit: the next snapshot replaces local content. */
  private forceAdopt = false;

  // Password protection
  private locked = false;
  /** Whether this pad has been locked at any point we know of. */
  private knownLocked = false;
  private passwordsAvailable = false;
  private awaitingAuth = false;
  private triedStoredPassword = false;
  private lastAttempt?: { password: string; fromStorage: boolean };
  /** A password we asked the server to set, saved once it confirms. */
  private pendingPassword?: string | null;

  // Presence: when each collaborator last moved or typed, for name labels,
  // and whose cursor we're following, if anyone's.
  private lastActive: Record<number, number> = {};
  private labelTimer?: number;
  private following: number | null = null;

  // The server's text as of `revision`, kept lazily as a base string plus
  // operations still to be applied to it.
  private serverBase: string = "";
  private serverOps: OpSeq[] = [];

  // Intermittent local editor state
  private lastValue: string = "";
  /** Whether `lastValue` contains characters outside the BMP. */
  private astral: boolean = false;
  private ignoreChanges: boolean = false;
  private oldDecorations: string[] = [];

  constructor(readonly options: CoCodeOptions) {
    this.model = options.editor.getModel()!;
    this.setLastValue(this.model.getValue());
    // Don't allow edits until we have the server's copy of the document.
    options.editor.updateOptions({ readOnly: true });
    this.onChangeHandle = options.editor.onDidChangeModelContent((e) =>
      this.onChange(e),
    );
    const cursorUpdate = debounce(() => this.sendCursorData(), 20);
    this.onCursorHandle = options.editor.onDidChangeCursorPosition((e) => {
      this.onCursor(e);
      cursorUpdate();
    });
    this.onSelectionHandle = options.editor.onDidChangeCursorSelection((e) => {
      this.onSelection(e);
      cursorUpdate();
    });
    this.beforeUnload = (event: BeforeUnloadEvent) => {
      if (this.outstanding || this.buffer) {
        event.preventDefault();
        event.returnValue = "";
      } else {
        delete event.returnValue;
      }
    };
    window.addEventListener("beforeunload", this.beforeUnload);

    // Reconnect straight away when the network comes back or the tab is
    // focused again, instead of waiting for the backoff timer.
    this.wake = () => {
      if (document.visibilityState === "visible" && !this.ws) {
        this.reconnectAttempts = 0;
        window.clearTimeout(this.reconnectTimer);
        this.reconnectTimer = undefined;
        this.tryConnect();
      }
    };
    window.addEventListener("online", this.wake);
    document.addEventListener("visibilitychange", this.wake);

    this.tryConnect();
  }

  /** Destroy this client and close any sockets. */
  dispose() {
    this.disposed = true;
    window.clearTimeout(this.reconnectTimer);
    window.clearTimeout(this.labelTimer);
    this.onSelectionHandle.dispose();
    this.onCursorHandle.dispose();
    this.onChangeHandle.dispose();
    window.removeEventListener("beforeunload", this.beforeUnload);
    window.removeEventListener("online", this.wake);
    document.removeEventListener("visibilitychange", this.wake);
    this.ws?.close();
  }

  /** Try to set the language of the editor, if connected. */
  setLanguage(language: string): boolean {
    this.ws?.send(`{"SetLanguage":${JSON.stringify(language)}}`);
    return this.ws !== undefined;
  }

  /** Set the user's information. */
  setInfo(info: UserInfo) {
    this.myInfo = info;
    this.sendInfo();
  }

  /**
   * Attempts a WebSocket connection.
   *
   * Safety Invariant: Until this WebSocket connection is closed, no other
   * connections will be attempted because either `this.ws` or
   * `this.connecting` will be set to a truthy value.
   *
   * Liveness Invariant: After this WebSocket connection closes, either through
   * error or successful end, both `this.connecting` and `this.ws` will be set
   * to falsy values, and another attempt is scheduled.
   */
  private tryConnect() {
    if (this.disposed || this.connecting || this.ws) return;
    this.connecting = true;
    const ws = new WebSocket(this.options.uri);
    ws.onopen = () => {
      this.connecting = false;
      this.ws = ws;
      this.live = false;
      this.triedStoredPassword = false;
      this.options.onConnected?.();
      this.users = {};
      this.options.onChangeUsers?.(this.users);
      this.sendInfo();
      this.sendCursorData();
      // Pending edits are resent once the server's snapshot arrives.
    };
    ws.onclose = () => {
      if (this.ws === ws) {
        this.ws = undefined;
        this.live = false;
        this.options.onDisconnected?.();
      } else {
        this.connecting = false;
      }
      this.scheduleReconnect();
    };
    ws.onmessage = ({ data }) => {
      if (typeof data === "string") {
        this.handleMessage(JSON.parse(data));
      }
    };
  }

  /** Schedules a reconnection attempt with exponential backoff and jitter. */
  private scheduleReconnect() {
    if (this.disposed || this.reconnectTimer !== undefined) return;
    const ceiling = Math.min(
      RECONNECT_MAX_MS,
      RECONNECT_BASE_MS * 2 ** this.reconnectAttempts,
    );
    this.reconnectAttempts++;
    const delay = ceiling * (0.5 + Math.random() * 0.5);
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = undefined;
      this.tryConnect();
    }, delay);
  }

  /** Keeps a collaborator's cursor in view as they move, or stops with null. */
  follow(id: number | null) {
    this.following = id;
    if (id !== null) this.revealUser(id);
  }

  private revealUser(id: number) {
    const cursor = this.userCursors[id]?.cursors[0];
    if (cursor === undefined) return;
    const position = unicodePosition(this.model, cursor, this.astral);
    this.options.editor.revealPositionInCenterIfOutsideViewport(position);
  }

  private stopFollowing() {
    if (this.following === null) return;
    this.following = null;
    this.options.onFollowStop?.();
  }

  /** Sends a password attempt for a locked pad. */
  authenticate(password: string) {
    this.lastAttempt = { password, fromStorage: false };
    this.ws?.send(`{"Auth":${JSON.stringify(password)}}`);
  }

  /** Locks the pad with a password, or unlocks it with `null`. */
  setPassword(password: string | null): boolean {
    if (!this.ws) return false;
    this.pendingPassword = password;
    this.ws.send(`{"SetPassword":${JSON.stringify(password)}}`);
    return true;
  }

  private get storageKey() {
    return `cocode:password:${this.options.passwordKey}`;
  }

  private storedPassword(): string | null {
    try {
      return sessionStorage.getItem(this.storageKey);
    } catch {
      return null;
    }
  }

  private storePassword(password: string | null) {
    try {
      if (password === null) sessionStorage.removeItem(this.storageKey);
      else sessionStorage.setItem(this.storageKey, password);
    } catch {
      // Storage may be unavailable (e.g. private mode); just ask again.
    }
  }

  private emitLockState() {
    this.options.onLockChange?.({
      locked: this.locked,
      available: this.passwordsAvailable,
    });
  }

  private handleAuthRequired() {
    this.live = false;
    this.awaitingAuth = true;
    this.knownLocked = true;
    if (!this.locked) {
      this.locked = true;
      this.emitLockState();
    }
    this.options.editor.updateOptions({ readOnly: true });
    // Forget who's here until we're let back in.
    this.users = {};
    this.userCursors = {};
    this.updateCursors();
    this.options.onChangeUsers?.(this.users);

    const stored = this.storedPassword();
    if (stored !== null && !this.triedStoredPassword) {
      // Reconnecting: use the password this tab already entered.
      this.triedStoredPassword = true;
      this.lastAttempt = { password: stored, fromStorage: true };
      this.ws?.send(`{"Auth":${JSON.stringify(stored)}}`);
    } else {
      this.options.onAuthRequired?.(null);
    }
  }

  private handleAuthFailed(failure: "WrongPassword" | "TooManyAttempts") {
    if (this.lastAttempt?.fromStorage) {
      // The remembered password no longer works; ask the user instead.
      this.storePassword(null);
      this.options.onAuthRequired?.(null);
      return;
    }
    this.options.onAuthRequired?.(
      failure === "TooManyAttempts" ? "too-many" : "wrong",
    );
  }

  private handleMessage(msg: ServerMsg | "AuthRequired") {
    if (msg === "AuthRequired") {
      this.handleAuthRequired();
    } else if (msg.AuthFailed !== undefined) {
      this.handleAuthFailed(msg.AuthFailed);
    } else if (msg.Locked !== undefined) {
      this.locked = msg.Locked;
      this.knownLocked = msg.Locked;
      if (msg.Locked && typeof this.pendingPassword === "string") {
        this.storePassword(this.pendingPassword);
      } else if (!msg.Locked) {
        this.storePassword(null);
      }
      this.pendingPassword = undefined;
      this.emitLockState();
    } else if (msg.PasswordError !== undefined) {
      this.pendingPassword = undefined;
      this.options.onNotice?.({
        type: "password-error",
        message: msg.PasswordError,
      });
    } else if (msg.Identity !== undefined) {
      this.me = msg.Identity;
    } else if (msg.Config !== undefined) {
      this.maxDocChars = msg.Config.max_doc_chars;
      this.passwordsAvailable = msg.Config.passwords;
      this.emitLockState();
      this.options.onServerInfo?.({
        persistent: msg.Config.persistent,
        keepDays: msg.Config.keep_days,
      });
    } else if (msg.Snapshot !== undefined) {
      this.handleSnapshot(msg.Snapshot.revision, msg.Snapshot.text);
    } else if (msg.Reject !== undefined) {
      this.handleReject(msg.Reject);
    } else if (msg.History !== undefined) {
      const { start, operations } = msg.History;
      if (start > this.revision) {
        console.warn("History message has start greater than last operation.");
        this.ws?.close();
        return;
      }
      for (let i = this.revision - start; i < operations.length; i++) {
        let { id, operation } = operations[i];
        this.revision++;
        if (id === this.me) {
          this.serverAck();
        } else {
          this.lastActive[id] = Date.now();
          operation = OpSeq.from_str(JSON.stringify(operation));
          this.applyServer(operation);
        }
      }
    } else if (msg.Language !== undefined) {
      this.options.onChangeLanguage?.(msg.Language);
    } else if (msg.UserInfo !== undefined) {
      const { id, info } = msg.UserInfo;
      if (id !== this.me) {
        this.users = { ...this.users };
        if (info) {
          this.users[id] = info;
        } else {
          delete this.users[id];
          delete this.userCursors[id];
          if (this.following === id) this.stopFollowing();
        }
        this.updateCursors();
        this.options.onChangeUsers?.(this.users);
      }
    } else if (msg.UserCursor !== undefined) {
      const { id, data } = msg.UserCursor;
      if (id !== this.me) {
        this.userCursors[id] = data;
        this.lastActive[id] = Date.now();
        this.updateCursors();
        if (this.following === id) this.revealUser(id);
      }
    }
  }

  /**
   * Reconciles local state with the server's full copy of the document. This
   * happens on every (re)connection, and whenever the server asks us to
   * resynchronize, e.g. after a restart or a rejected edit.
   */
  private handleSnapshot(revision: number, text: string) {
    const local = this.lastValue;
    const oldServer = this.serverText();
    const outstanding = this.outstanding;
    const buffer = this.buffer;
    const pending = composeOps(outstanding, buffer);

    this.revision = revision;
    this.serverBase = text;
    this.serverOps = [];
    this.outstanding = undefined;
    this.buffer = undefined;
    this.live = true;
    this.reconnectAttempts = 0;
    this.synced = true;
    this.options.editor.updateOptions({ readOnly: false });
    if (this.awaitingAuth) {
      this.awaitingAuth = false;
      if (this.lastAttempt) this.storePassword(this.lastAttempt.password);
      this.lastAttempt = undefined;
      this.options.onAuthenticated?.();
    }
    // The server ignores these until we're authenticated, so (re)send them.
    this.sendInfo();
    this.sendCursorData();
    this.options.onReady?.();

    if (this.forceAdopt) {
      // Our last edit was rejected; take the server's copy as-is.
      this.forceAdopt = false;
      this.setText(text);
      return;
    }
    if (local === text) {
      // Already in sync (e.g. our pending edit was applied before we dropped).
      return;
    }
    if (pending && oldServer === text) {
      // The server has exactly what we last saw, so our pending edits still
      // apply cleanly on top of it.
      this.outstanding = pending;
      this.sendOperation(pending);
      return;
    }
    if (outstanding && buffer && oldServer !== null) {
      // The outstanding edit made it to the server, but the buffer didn't.
      if (outstanding.apply(oldServer) === text) {
        this.outstanding = buffer;
        this.sendOperation(buffer);
        return;
      }
    }
    if (revision === 0 && text === "" && !this.knownLocked) {
      // The server has never seen this document, most likely because it
      // restarted without persistence. Restore it from our copy. The server
      // only accepts this if nobody else has restored it first.
      const op = OpSeq.new();
      op.insert(local);
      this.outstanding = op;
      this.sendOperation(op, true);
      return;
    }
    // The server's copy has diverged from ours: the server wins.
    this.setText(text);
    if (pending) {
      this.options.onNotice?.({ type: "conflict", localText: local });
    }
  }

  private handleReject(reason: RejectReason) {
    // The server dropped our outstanding edit and will send a snapshot next.
    // Stop sending until then, and adopt the snapshot when it arrives.
    this.outstanding = undefined;
    this.buffer = undefined;
    this.live = false;
    this.forceAdopt = true;
    if (reason === "NotEmpty") {
      return; // Another client restored the document first; nothing lost.
    }
    if (typeof reason === "object" && "TooLarge" in reason) {
      this.options.onNotice?.({ type: "too-large", max: reason.TooLarge.max });
    } else if (typeof reason === "object" && "Invalid" in reason) {
      this.options.onNotice?.({ type: "rejected", message: reason.Invalid });
    }
  }

  /** Returns the server's text as of `this.revision`, or null if unknown. */
  private serverText(): string | null {
    let text: string | undefined = this.serverBase;
    for (const op of this.serverOps) {
      text = op.apply(text);
      if (text === undefined) return null;
    }
    this.serverBase = text;
    this.serverOps = [];
    return text;
  }

  /** Records an operation that the server has applied. */
  private trackServerOp(operation: OpSeq) {
    this.serverOps.push(operation);
    if (this.serverOps.length >= 200) {
      this.serverText(); // Materialize to keep the list bounded.
    }
  }

  private serverAck() {
    if (!this.outstanding) {
      console.warn("Received serverAck with no outstanding operation.");
      return;
    }
    this.trackServerOp(this.outstanding);
    this.outstanding = this.buffer;
    this.buffer = undefined;
    if (this.outstanding) {
      this.sendOperation(this.outstanding);
    }
  }

  private applyServer(operation: OpSeq) {
    this.trackServerOp(operation);
    if (this.outstanding) {
      const pair = this.outstanding.transform(operation)!;
      this.outstanding = pair.first();
      operation = pair.second();
    }
    if (this.buffer) {
      const pair = this.buffer.transform(operation)!;
      this.buffer = pair.first();
      operation = pair.second();
    }
    this.applyOperation(operation);
  }

  private applyClient(operation: OpSeq) {
    if (this.live && !this.outstanding) {
      this.sendOperation(operation);
      this.outstanding = operation;
    } else if (!this.buffer) {
      this.buffer = operation;
    } else {
      this.buffer = this.buffer.compose(operation);
    }
    this.transformCursors(operation);
  }

  private sendOperation(operation: OpSeq, restore = false) {
    const op = operation.to_string();
    const extra = restore ? `,"restore":true` : "";
    this.ws?.send(
      `{"Edit":{"revision":${this.revision},"operation":${op}${extra}}}`,
    );
  }

  private sendInfo() {
    if (this.myInfo) {
      this.ws?.send(`{"ClientInfo":${JSON.stringify(this.myInfo)}}`);
    }
  }

  private sendCursorData() {
    if (!this.buffer) {
      this.ws?.send(`{"CursorData":${JSON.stringify(this.cursorData)}}`);
    }
  }

  private setLastValue(value: string) {
    this.lastValue = value;
    this.astral = SURROGATE.test(value);
  }

  /**
   * Replaces the editor's content with `text`, editing only the range that
   * differs so that cursors and scroll position stay put.
   */
  private setText(text: string) {
    const old = this.model.getValue();
    if (old !== text) {
      let start = 0;
      const minLength = Math.min(old.length, text.length);
      while (
        start < minLength &&
        old.charCodeAt(start) === text.charCodeAt(start)
      ) {
        start++;
      }
      let endOld = old.length;
      let endNew = text.length;
      while (
        endOld > start &&
        endNew > start &&
        old.charCodeAt(endOld - 1) === text.charCodeAt(endNew - 1)
      ) {
        endOld--;
        endNew--;
      }
      // Don't split a surrogate pair at either end of the changed range.
      if (start > 0 && isLowSurrogate(old.charCodeAt(start))) start--;
      if (endOld < old.length && isLowSurrogate(old.charCodeAt(endOld))) {
        endOld++;
        endNew++;
      }
      const from = this.model.getPositionAt(start);
      const to = this.model.getPositionAt(endOld);
      this.ignoreChanges = true;
      this.model.pushEditOperations(
        this.options.editor.getSelections(),
        [
          {
            range: {
              startLineNumber: from.lineNumber,
              startColumn: from.column,
              endLineNumber: to.lineNumber,
              endColumn: to.column,
            },
            text: text.slice(start, endNew),
            forceMoveMarkers: true,
          },
        ],
        () => null,
      );
      this.ignoreChanges = false;
    }
    this.setLastValue(this.model.getValue());
    this.updateCursors();
  }

  private applyOperation(operation: OpSeq) {
    if (operation.is_noop()) return;

    this.ignoreChanges = true;
    const ops: (string | number)[] = JSON.parse(operation.to_string());
    // Codepoint offsets equal UTF-16 offsets unless astral characters are
    // involved, in which case fall back to the slow conversion.
    const astral =
      this.astral ||
      ops.some((op) => typeof op === "string" && SURROGATE.test(op));
    let index = 0;

    for (const op of ops) {
      if (typeof op === "string") {
        // Insert
        const pos = unicodePosition(this.model, index, astral);
        index += unicodeLength(op);
        this.model.pushEditOperations(
          this.options.editor.getSelections(),
          [
            {
              range: {
                startLineNumber: pos.lineNumber,
                startColumn: pos.column,
                endLineNumber: pos.lineNumber,
                endColumn: pos.column,
              },
              text: op,
              forceMoveMarkers: true,
            },
          ],
          () => null,
        );
      } else if (op >= 0) {
        // Retain
        index += op;
      } else {
        // Delete
        const chars = -op;
        const from = unicodePosition(this.model, index, astral);
        const to = unicodePosition(this.model, index + chars, astral);
        this.model.pushEditOperations(
          this.options.editor.getSelections(),
          [
            {
              range: {
                startLineNumber: from.lineNumber,
                startColumn: from.column,
                endLineNumber: to.lineNumber,
                endColumn: to.column,
              },
              text: "",
              forceMoveMarkers: true,
            },
          ],
          () => null,
        );
      }
    }

    this.setLastValue(this.model.getValue());
    this.ignoreChanges = false;

    this.transformCursors(operation);
  }

  private transformCursors(operation: OpSeq) {
    for (const data of Object.values(this.userCursors)) {
      data.cursors = data.cursors.map((c) => operation.transform_index(c));
      data.selections = data.selections.map(([s, e]) => [
        operation.transform_index(s),
        operation.transform_index(e),
      ]);
    }
    this.updateCursors();
  }

  private updateCursors() {
    const decorations: editor.IModelDeltaDecoration[] = [];

    const now = Date.now();
    let nextFade = Infinity;
    for (const [id, data] of Object.entries(this.userCursors)) {
      if (id in this.users) {
        const { hue, name } = this.users[id as any];
        generateCssStyles(hue);
        generateNameLabel(Number(id), name, hue);
        // Name labels show while someone is active, then fade.
        const idleIn = (this.lastActive[id as any] ?? 0) + LABEL_MS - now;
        if (idleIn > 0) nextFade = Math.min(nextFade, idleIn);
        const label = `remote-name remote-name-${id}${idleIn > 0 ? "" : " remote-name-idle"}`;

        for (const cursor of data.cursors) {
          const position = unicodePosition(this.model, cursor, this.astral);
          decorations.push({
            options: {
              className: `remote-cursor-${hue} ${label}`,
              stickiness: 1,
              zIndex: 2,
            },
            range: {
              startLineNumber: position.lineNumber,
              startColumn: position.column,
              endLineNumber: position.lineNumber,
              endColumn: position.column,
            },
          });
        }
        for (const selection of data.selections) {
          const position = unicodePosition(
            this.model,
            selection[0],
            this.astral,
          );
          const positionEnd = unicodePosition(
            this.model,
            selection[1],
            this.astral,
          );
          decorations.push({
            options: {
              className: `remote-selection-${hue}`,
              hoverMessage: {
                value: name,
              },
              stickiness: 1,
              zIndex: 1,
            },
            range: {
              startLineNumber: position.lineNumber,
              startColumn: position.column,
              endLineNumber: positionEnd.lineNumber,
              endColumn: positionEnd.column,
            },
          });
        }
      }
    }

    this.oldDecorations = this.model.deltaDecorations(
      this.oldDecorations,
      decorations,
    );
    window.clearTimeout(this.labelTimer);
    if (nextFade !== Infinity && !this.disposed) {
      this.labelTimer = window.setTimeout(
        () => this.updateCursors(),
        nextFade + 50,
      );
    }
  }

  private onChange(event: editor.IModelContentChangedEvent) {
    if (this.ignoreChanges) return;
    // Typing takes back control of the view.
    this.stopFollowing();

    const content = this.lastValue;
    // Fast path: without astral characters, UTF-16 lengths are codepoint counts.
    const length = this.astral ? unicodeLength : (s: string) => s.length;
    const contentLength = length(content);
    let offset = 0;

    let operation = OpSeq.new();
    operation.retain(contentLength);
    event.changes.sort((a, b) => b.rangeOffset - a.rangeOffset);
    for (const change of event.changes) {
      // The following dance is necessary to convert from UTF-16 indices (evil
      // encoding-dependent JavaScript representation) to portable Unicode
      // codepoint indices.
      const { text, rangeOffset, rangeLength } = change;
      const initialLength = length(content.slice(0, rangeOffset));
      const deletedLength = length(
        content.slice(rangeOffset, rangeOffset + rangeLength),
      );
      const restLength = contentLength + offset - initialLength - deletedLength;
      const changeOp = OpSeq.new();
      changeOp.retain(initialLength);
      changeOp.delete(deletedLength);
      changeOp.insert(text);
      changeOp.retain(restLength);
      operation = operation.compose(changeOp)!;
      offset += changeOp.target_len() - changeOp.base_len();
    }

    const targetLength = operation.target_len();
    if (
      targetLength > this.maxDocChars &&
      targetLength > operation.base_len()
    ) {
      // Too big for the server: undo it locally rather than sending an edit
      // that would be rejected.
      this.setText(content);
      this.options.onNotice?.({ type: "too-large", max: this.maxDocChars });
      return;
    }

    this.setLastValue(this.model.getValue());
    this.applyClient(operation);
  }

  private onCursor(event: editor.ICursorPositionChangedEvent) {
    const cursors = [event.position, ...event.secondaryPositions];
    this.cursorData.cursors = cursors.map((p) =>
      unicodeOffset(this.model, p, this.astral),
    );
  }

  private onSelection(event: editor.ICursorSelectionChangedEvent) {
    const selections = [event.selection, ...event.secondarySelections];
    this.cursorData.selections = selections.map((s) => [
      unicodeOffset(this.model, s.getStartPosition(), this.astral),
      unicodeOffset(this.model, s.getEndPosition(), this.astral),
    ]);
  }
}

type UserOperation = {
  id: number;
  operation: any;
};

type CursorData = {
  cursors: number[];
  selections: [number, number][];
};

type RejectReason =
  | "NotEmpty"
  | { TooLarge: { max: number } }
  | { Invalid: string };

type ServerMsg = {
  Identity?: number;
  Config?: {
    max_doc_chars: number;
    passwords: boolean;
    persistent: boolean;
    keep_days: number;
  };
  AuthFailed?: "WrongPassword" | "TooManyAttempts";
  Locked?: boolean;
  PasswordError?: string;
  Snapshot?: { revision: number; text: string };
  Reject?: RejectReason;
  History?: {
    start: number;
    operations: UserOperation[];
  };
  Language?: string;
  UserInfo?: {
    id: number;
    info: UserInfo | null;
  };
  UserCursor?: {
    id: number;
    data: CursorData;
  };
};

/** Composes two optional operations, the second applied after the first. */
function composeOps(a?: OpSeq, b?: OpSeq): OpSeq | undefined {
  if (a && b) return a.compose(b);
  return a ?? b;
}

function isLowSurrogate(code: number): boolean {
  return code >= 0xdc00 && code <= 0xdfff;
}

/** Returns the number of Unicode codepoints in a string. */
function unicodeLength(str: string): number {
  let length = 0;
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  for (const c of str) ++length;
  return length;
}

/** Returns the number of Unicode codepoints before a position in the model. */
function unicodeOffset(
  model: editor.ITextModel,
  pos: IPosition,
  astral: boolean,
): number {
  const offsetUTF16 = model.getOffsetAt(pos);
  if (!astral) return offsetUTF16;
  return unicodeLength(model.getValue().slice(0, offsetUTF16));
}

/** Returns the position after a certain number of Unicode codepoints. */
function unicodePosition(
  model: editor.ITextModel,
  offset: number,
  astral: boolean,
): IPosition {
  if (!astral) return model.getPositionAt(offset);
  const value = model.getValue();
  let offsetUTF16 = 0;
  for (const c of value) {
    // Iterate over Unicode codepoints
    if (offset <= 0) break;
    offsetUTF16 += c.length;
    offset -= 1;
  }
  return model.getPositionAt(offsetUTF16);
}

/** How long a collaborator's name label stays up after they move or type. */
const LABEL_MS = 3000;

const nameStyles = new Map<number, HTMLStyleElement>();

/** Adds or updates the name label shown above a remote user's cursor. */
function generateNameLabel(id: number, name: string, hue: number) {
  if (nameStyles.size === 0) {
    const base = document.createElement("style");
    base.textContent = `
      .monaco-editor .remote-name { position: relative; }
      .monaco-editor .remote-name::after {
        position: absolute; left: -2px; bottom: 100%;
        padding: 1px 6px; border-radius: 4px 4px 4px 0;
        font: 600 10px/1.45 "Geist Variable", system-ui, sans-serif;
        letter-spacing: 0.01em;
        color: #fff; white-space: nowrap; pointer-events: none; z-index: 5;
        transition: opacity 300ms ease;
      }
      .monaco-editor.vs-dark .remote-name::after { color: #17171b; }
      .monaco-editor .remote-name-idle::after { opacity: 0; }
    `;
    document.head.appendChild(base);
  }
  // B4: in dark mode, a lighter pill with dark ink, as on the website.
  const css = `.monaco-editor .remote-name-${id}::after { content: ${JSON.stringify(name)}; background: hsl(${hue}, 70%, 42%); }
    .monaco-editor.vs-dark .remote-name-${id}::after { background: hsl(${hue}, 70%, 64%); }`;
  let style = nameStyles.get(id);
  if (!style) {
    style = document.createElement("style");
    document.head.appendChild(style);
    nameStyles.set(id, style);
  }
  if (style.textContent !== css) style.textContent = css;
}

/** Cache for private use by `generateCssStyles()`. */
const generatedStyles = new Set<number>();

/** Add CSS styles for a remote user's cursor and selection. */
function generateCssStyles(hue: number) {
  if (!generatedStyles.has(hue)) {
    generatedStyles.add(hue);
    // Dark themes get a deeper, translucent selection so text stays legible.
    const css = `
      .monaco-editor .remote-selection-${hue} {
        background-color: hsla(${hue}, 90%, 80%, 0.5);
      }
      .monaco-editor .remote-cursor-${hue} {
        border-left: 2px solid hsl(${hue}, 90%, 25%);
      }
      .monaco-editor.vs-dark .remote-selection-${hue} {
        background-color: hsla(${hue}, 70%, 50%, 0.28);
      }
      .monaco-editor.vs-dark .remote-cursor-${hue} {
        border-left-color: hsl(${hue}, 85%, 65%);
        box-shadow: -1px 0 8px hsla(${hue}, 85%, 65%, 0.55);
      }
    `;
    const element = document.createElement("style");
    const text = document.createTextNode(css);
    element.appendChild(text);
    document.head.appendChild(element);
  }
}

export default CoCode;
