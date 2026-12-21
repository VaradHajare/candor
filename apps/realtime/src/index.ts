import http from "node:http";
import { WebSocketServer, WebSocket } from "ws";
import * as Y from "yjs";

const PORT = Number(process.env.REALTIME_PORT || 4001);

interface RoomState {
  doc: Y.Doc;
  clients: Map<
    WebSocket,
    {
      peerId: string;
      name: string;
      role: string;
      speakingMs: number;
      handRaised: boolean;
    }
  >;
}

const rooms = new Map<string, RoomState>();

function getOrCreateRoom(roomId: string): RoomState {
  let room = rooms.get(roomId);
  if (!room) {
    room = {
      doc: new Y.Doc(),
      clients: new Map(),
    };
    rooms.set(roomId, room);
  }
  return room;
}

function broadcastJson(
  room: RoomState,
  data: Record<string, unknown>,
  exclude?: WebSocket
) {
  const raw = JSON.stringify(data);
  for (const ws of room.clients.keys()) {
    if (ws !== exclude && ws.readyState === WebSocket.OPEN) {
      ws.send(raw);
    }
  }
}

function broadcastParticipants(room: RoomState) {
  const participants = Array.from(room.clients.values());
  broadcastJson(room, { type: "participants", participants });
}

const server = http.createServer((req, res) => {
  if (req.url === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        status: "ok",
        service: "candor-realtime",
        activeRooms: rooms.size,
      })
    );
    return;
  }
  res.writeHead(404);
  res.end("Not found");
});

const wss = new WebSocketServer({ server });

wss.on("connection", (ws, req) => {
  const url = new URL(req.url || "/", `http://localhost:${PORT}`);
  const roomId = url.searchParams.get("roomId") || "default";
  const peerId =
    url.searchParams.get("peerId") ||
    `peer_${Math.random().toString(36).slice(2, 9)}`;
  const name = url.searchParams.get("name") || "Participant";
  const role = url.searchParams.get("role") || "CANDIDATE";

  const room = getOrCreateRoom(roomId);
  room.clients.set(ws, {
    peerId,
    name,
    role,
    speakingMs: 0,
    handRaised: false,
  });

  // Send full current Yjs document state to newly joined peer
  const fullState = Y.encodeStateAsUpdate(room.doc);
  ws.send(
    JSON.stringify({
      type: "yjs-sync",
      update: Buffer.from(fullState).toString("base64"),
      peerId,
    })
  );
  broadcastParticipants(room);

  ws.on("message", (raw) => {
    try {
      const msg = JSON.parse(raw.toString()) as Record<string, unknown>;
      const type = String(msg.type || "");

      if (type === "yjs-update" && typeof msg.update === "string") {
        const updateBytes = Uint8Array.from(
          Buffer.from(msg.update, "base64")
        );
        Y.applyUpdate(room.doc, updateBytes);
        broadcastJson(
          room,
          { type: "yjs-update", update: msg.update, from: peerId },
          ws
        );
        return;
      }

      if (type === "cursor") {
        broadcastJson(
          room,
          {
            type: "cursor",
            peerId,
            name,
            role,
            line: msg.line,
            column: msg.column,
          },
          ws
        );
        return;
      }

      if (type === "code-mode" || type === "language-change" || type === "whiteboard-update") {
        broadcastJson(room, { ...msg, from: peerId, name }, ws);
        return;
      }

      if (type === "webrtc-signal" && typeof msg.targetPeerId === "string") {
        for (const [clientWs, info] of room.clients.entries()) {
          if (
            info.peerId === msg.targetPeerId &&
            clientWs.readyState === WebSocket.OPEN
          ) {
            clientWs.send(
              JSON.stringify({
                type: "webrtc-signal",
                fromPeerId: peerId,
                fromName: name,
                signal: msg.signal,
              })
            );
          }
        }
        return;
      }

      if (type === "speaking-heartbeat") {
        const meta = room.clients.get(ws);
        if (meta && typeof msg.deltaMs === "number") {
          meta.speakingMs += Math.min(msg.deltaMs, 5000);
          broadcastParticipants(room);
        }
        return;
      }

      if (type === "raise-hand") {
        const meta = room.clients.get(ws);
        if (meta) {
          meta.handRaised = Boolean(msg.raised);
          broadcastParticipants(room);
        }
        return;
      }

      if (type === "chat" && typeof msg.text === "string") {
        broadcastJson(room, {
          type: "chat",
          peerId,
          name,
          role,
          text: msg.text.slice(0, 1000),
          timestamp: new Date().toISOString(),
        });
        return;
      }

      if (type === "proctor-broadcast" && role !== "CANDIDATE") {
        broadcastJson(room, {
          type: "proctor-broadcast",
          message: String(msg.message || ""),
          from: name,
          timestamp: new Date().toISOString(),
        });
      }
    } catch {
      // Ignore malformed frames
    }
  });

  ws.on("close", () => {
    room.clients.delete(ws);
    if (room.clients.size === 0) {
      // Keep room Yjs doc briefly or clean up empty room
      setTimeout(() => {
        const current = rooms.get(roomId);
        if (current && current.clients.size === 0) {
          rooms.delete(roomId);
        }
      }, 60_000);
    } else {
      broadcastParticipants(room);
    }
  });
});

server.listen(PORT, () => {
  console.log(`[candor-realtime] Yjs + WebRTC signaling server listening on ws://localhost:${PORT}`);
});
