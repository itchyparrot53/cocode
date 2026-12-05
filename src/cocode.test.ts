import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import CoCode, { CoCodeOptions } from "./cocode";
import { FakeEditor, FakeSocket } from "./testing/fakes";

const ME = 1;
const OTHER = 2;

let editor: FakeEditor;
let client: CoCode;
let options: Record<string, ReturnType<typeof vi.fn>>;

function start(extra: Partial<CoCodeOptions> = {}) {
  editor = new FakeEditor();
  options = {
    onNotice: vi.fn(),
    onAuthRequired: vi.fn(),
    onAuthenticated: vi.fn(),
    onFollowStop: vi.fn(),
    onReady: vi.fn(),
  };
  client = new CoCode({
    uri: "ws://test/api/socket/pad",
    editor: editor as never,
    passwordKey: "pad",
    ...options,
    ...extra,
  } as CoCodeOptions);
  return FakeSocket.last;
}

/** Opens the socket and plays the server's greeting. */
function handshake(
  socket: FakeSocket,
  { revision = 0, text = "", maxDocChars = 1 << 20, locked = false } = {},
) {
  socket.open();
  socket.receive({ Identity: ME });
  socket.receive({
    Config: {
      max_doc_chars: maxDocChars,
      passwords: true,
      persistent: true,
      keep_days: 0,
    },
  });
  if (locked) {
    socket.receive("AuthRequired");
  } else {
    socket.receive({ Snapshot: { revision, text } });
  }
}

/** Drops the connection and lets the client reconnect. */
function reconnect(): FakeSocket {
  FakeSocket.last.close();
  vi.advanceTimersByTime(20000);
  return FakeSocket.last;
}

const ack = (start: number, operation: unknown) => ({
  History: { start, operations: [{ id: ME, operation }] },
});
const remote = (start: number, operation: unknown) => ({
  History: { start, operations: [{ id: OTHER, operation }] },
});

beforeEach(() => {
  FakeSocket.all = [];
  vi.useFakeTimers();
  vi.stubGlobal("WebSocket", FakeSocket);
  sessionStorage.clear();
});

afterEach(() => {
  client?.dispose();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("syncing", () => {
  it("loads the snapshot and makes the editor editable", () => {
    const socket = start();
    expect(editor.options.readOnly).toBe(true);
    handshake(socket, { revision: 3, text: "hello" });
    expect(editor.model.value).toBe("hello");
    expect(editor.options.readOnly).toBe(false);
    expect(options.onReady).toHaveBeenCalled();
  });

  it("sends local edits at the current revision and continues after acks", () => {
    const socket = start();
    handshake(socket, { revision: 4, text: "" });
    editor.type(0, "hi");
    expect(socket.sentOf("Edit")).toEqual([{ revision: 4, operation: ["hi"] }]);
    socket.receive(ack(4, ["hi"]));
    editor.type(2, "!");
    expect(socket.sentOf("Edit")[1]).toEqual({
      revision: 5,
      operation: [2, "!"],
    });
  });

  it("buffers edits while one is in flight, then sends them together", () => {
    const socket = start();
    handshake(socket);
    editor.type(0, "a");
    editor.type(1, "b");
    editor.type(2, "c");
    expect(socket.sentOf("Edit")).toHaveLength(1);
    socket.receive(ack(0, ["a"]));
    expect(socket.sentOf("Edit")[1]).toEqual({
      revision: 1,
      operation: [1, "bc"],
    });
  });

  it("applies collaborators' edits", () => {
    const socket = start();
    handshake(socket, { revision: 0, text: "world" });
    socket.receive(remote(0, ["hello "]));
    expect(editor.model.value).toBe("hello world");
  });

  it("merges a collaborator's edit with an unacknowledged local one", () => {
    const socket = start();
    handshake(socket, { revision: 0, text: "--" });
    editor.type(2, "mine");
    socket.receive(remote(0, ["theirs", 2]));
    expect(editor.model.value).toBe("theirs--mine");
    // Once acknowledged, the next edit builds on both.
    socket.receive(ack(1, [8, "mine"]));
    editor.type(0, ">");
    expect(socket.sentOf("Edit").at(-1).revision).toBe(2);
  });
});

describe("reconnecting", () => {
  it("resends a pending edit when the server never received it", () => {
    let socket = start();
    handshake(socket, { revision: 0, text: "" });
    editor.type(0, "x");
    socket = reconnect();
    handshake(socket, { revision: 0, text: "" });
    expect(socket.sentOf("Edit")).toEqual([{ revision: 0, operation: ["x"] }]);
    expect(editor.model.value).toBe("x");
  });

  it("doesn't duplicate an edit the server applied before the drop", () => {
    let socket = start();
    handshake(socket, { revision: 0, text: "" });
    editor.type(0, "x");
    socket = reconnect();
    handshake(socket, { revision: 1, text: "x" });
    expect(socket.sentOf("Edit")).toEqual([]);
    expect(editor.model.value).toBe("x");
  });

  it("restores the pad when the server lost it", () => {
    let socket = start();
    handshake(socket, { revision: 1, text: "hello" });
    socket = reconnect();
    handshake(socket, { revision: 0, text: "" });
    expect(socket.sentOf("Edit")).toEqual([
      { revision: 0, operation: ["hello"], restore: true },
    ]);
  });

  it("takes the server's copy on conflict and offers the local one", () => {
    let socket = start();
    handshake(socket, { revision: 1, text: "abc" });
    editor.type(3, "X");
    socket = reconnect();
    handshake(socket, { revision: 5, text: "zzz" });
    expect(editor.model.value).toBe("zzz");
    expect(options.onNotice).toHaveBeenCalledWith({
      type: "conflict",
      localText: "abcX",
    });
  });
});

describe("limits", () => {
  it("undoes a paste that's too large without sending it", () => {
    const socket = start();
    handshake(socket, { maxDocChars: 10 });
    editor.type(0, "x".repeat(20));
    expect(editor.model.value).toBe("");
    expect(socket.sentOf("Edit")).toEqual([]);
    expect(options.onNotice).toHaveBeenCalledWith({
      type: "too-large",
      max: 10,
    });
  });

  it("adopts the server's copy after a rejected edit", () => {
    const socket = start();
    handshake(socket, { revision: 0, text: "ok" });
    editor.type(2, "!!!");
    socket.receive({ Reject: { TooLarge: { max: 4 } } });
    socket.receive({ Snapshot: { revision: 0, text: "ok" } });
    expect(editor.model.value).toBe("ok");
    expect(options.onNotice).toHaveBeenCalledWith({
      type: "too-large",
      max: 4,
    });
  });
});

describe("passwords", () => {
  it("asks for the password and remembers it for reconnects", () => {
    let socket = start();
    handshake(socket, { locked: true });
    expect(options.onAuthRequired).toHaveBeenCalledWith(null);
    expect(editor.options.readOnly).toBe(true);

    client.authenticate("wrong");
    socket.receive({ AuthFailed: "WrongPassword" });
    expect(options.onAuthRequired).toHaveBeenLastCalledWith("wrong");

    client.authenticate("hunter22");
    socket.receive({ Snapshot: { revision: 1, text: "secret" } });
    expect(options.onAuthenticated).toHaveBeenCalled();
    expect(editor.model.value).toBe("secret");

    // On reconnect the remembered password is sent without asking.
    options.onAuthRequired.mockClear();
    socket = reconnect();
    handshake(socket, { locked: true });
    expect(socket.sentOf("Auth")).toEqual(["hunter22"]);
    expect(options.onAuthRequired).not.toHaveBeenCalled();
  });

  it("asks again if the remembered password stops working", () => {
    sessionStorage.setItem("cocode:password:pad", "old");
    const socket = start();
    handshake(socket, { locked: true });
    expect(socket.sentOf("Auth")).toEqual(["old"]);
    socket.receive({ AuthFailed: "WrongPassword" });
    expect(options.onAuthRequired).toHaveBeenCalledWith(null);
    expect(sessionStorage.getItem("cocode:password:pad")).toBeNull();
  });

  it("never restores content into a pad it knows was locked", () => {
    let socket = start();
    handshake(socket, { locked: true });
    client.authenticate("hunter22");
    socket.receive({ Snapshot: { revision: 1, text: "secret" } });
    socket = reconnect();
    handshake(socket, { revision: 0, text: "" });
    expect(socket.sentOf("Edit")).toEqual([]);
  });

  it("remembers a password this tab sets once the server confirms it", () => {
    const socket = start();
    handshake(socket);
    client.setPassword("hunter22");
    expect(socket.sentOf("SetPassword")).toEqual(["hunter22"]);
    expect(sessionStorage.getItem("cocode:password:pad")).toBeNull();
    socket.receive({ Locked: true });
    expect(sessionStorage.getItem("cocode:password:pad")).toBe("hunter22");
  });
});

describe("following", () => {
  it("keeps a collaborator's cursor in view until we type", () => {
    const socket = start();
    handshake(socket, { revision: 0, text: "line one\nline two" });
    socket.receive({
      UserInfo: { id: OTHER, info: { name: "Rogue Daemon", hue: 20 } },
    });
    socket.receive({
      UserCursor: { id: OTHER, data: { cursors: [12], selections: [] } },
    });

    client.follow(OTHER);
    expect(editor.revealed.at(-1)).toEqual({ lineNumber: 2, column: 4 });
    socket.receive({
      UserCursor: { id: OTHER, data: { cursors: [2], selections: [] } },
    });
    expect(editor.revealed.at(-1)).toEqual({ lineNumber: 1, column: 3 });

    editor.type(0, "x");
    expect(options.onFollowStop).toHaveBeenCalled();
    const count = editor.revealed.length;
    socket.receive({
      UserCursor: { id: OTHER, data: { cursors: [5], selections: [] } },
    });
    expect(editor.revealed).toHaveLength(count);
  });
});
