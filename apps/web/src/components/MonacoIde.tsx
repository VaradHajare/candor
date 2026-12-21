"use client";

import React, { useEffect, useRef, useState } from "react";
import Editor, { OnMount } from "@monaco-editor/react";
import * as Y from "yjs";

export interface RemoteCursor {
  peerId: string;
  name: string;
  line: number;
  column: number;
}

interface MonacoIdeProps {
  value: string;
  language: string;
  onChange: (val: string) => void;
  roomId?: string;
  userName?: string;
  role?: string;
  readOnly?: boolean;
  height?: string;
  onLargePaste?: (chars: number, snippet: string) => void;
  onRemoteCursor?: (cursor: RemoteCursor | null) => void;
}

function mapMonacoLanguage(lang: string): string {
  const l = lang.toLowerCase();
  if (l === "sql" || l === "postgresql") return "sql";
  if (l === "python" || l === "python3") return "python";
  if (l === "javascript" || l === "js") return "javascript";
  if (l === "typescript" || l === "ts") return "typescript";
  if (l === "cpp" || l === "c++") return "cpp";
  if (l === "java") return "java";
  if (l === "go") return "go";
  return "plaintext";
}

export function MonacoIde({
  value,
  language,
  onChange,
  roomId,
  userName = "User",
  role = "CANDIDATE",
  readOnly = false,
  height = "100%",
  onLargePaste,
  onRemoteCursor,
}: MonacoIdeProps) {
  const prevLenRef = useRef(value.length);
  const ydocRef = useRef<Y.Doc | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const applyingRemoteRef = useRef(false);
  const [wsConnected, setWsConnected] = useState(false);

  // Real Yjs CRDT sync over WebSocket when roomId is provided (Live Collaborative Interview Room)
  useEffect(() => {
    if (!roomId) return;
    const rtUrl =
      process.env.NEXT_PUBLIC_REALTIME_URL || "ws://localhost:4001";
    const doc = new Y.Doc();
    ydocRef.current = doc;
    const yText = doc.getText("code");

    let ws: WebSocket | null = null;
    try {
      ws = new WebSocket(
        `${rtUrl}?roomId=${encodeURIComponent(roomId)}&name=${encodeURIComponent(userName)}&role=${encodeURIComponent(role)}`
      );
      wsRef.current = ws;

      ws.onopen = () => {
        setWsConnected(true);
      };

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data)) as Record<string, unknown>;
          if (
            (msg.type === "yjs-sync" || msg.type === "yjs-update") &&
            typeof msg.update === "string"
          ) {
            const binary = Uint8Array.from(atob(msg.update), (c) =>
              c.charCodeAt(0)
            );
            applyingRemoteRef.current = true;
            Y.applyUpdate(doc, binary);
            const nextText = yText.toString();
            if (nextText.length > 0) {
              onChange(nextText);
            }
            applyingRemoteRef.current = false;
          } else if (msg.type === "cursor" && onRemoteCursor) {
            onRemoteCursor({
              peerId: String(msg.peerId || ""),
              name: String(msg.name || "Peer"),
              line: Number(msg.line || 1),
              column: Number(msg.column || 1),
            });
          }
        } catch {
          // Ignore malformed WS frame
        }
      };

      ws.onclose = () => setWsConnected(false);
      ws.onerror = () => setWsConnected(false);

      doc.on("update", (update: Uint8Array) => {
        if (applyingRemoteRef.current) return;
        if (ws && ws.readyState === WebSocket.OPEN) {
          let binStr = "";
          update.forEach((b) => (binStr += String.fromCharCode(b)));
          ws.send(
            JSON.stringify({
              type: "yjs-update",
              update: btoa(binStr),
            })
          );
        }
      });
    } catch {
      setWsConnected(false);
    }

    return () => {
      ws?.close();
      doc.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId]);

  const handleMount: OnMount = (editor) => {
    editor.onDidPaste((ev) => {
      const model = editor.getModel();
      if (!model) return;
      const pastedText = model.getValueInRange(ev.range);
      if (pastedText.length >= 45 && onLargePaste) {
        onLargePaste(pastedText.length, pastedText.slice(0, 120));
      }
    });

    editor.onDidChangeCursorPosition((ev) => {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            type: "cursor",
            line: ev.position.lineNumber,
            column: ev.position.column,
          })
        );
      }
    });
  };

  function handleCodeChange(next: string | undefined) {
    const safeVal = next ?? "";
    const delta = safeVal.length - prevLenRef.current;
    prevLenRef.current = safeVal.length;

    // Detect sudden burst insertion (e.g. automated macro or clipboard injection > 80 chars in 1 tick)
    if (delta >= 80 && onLargePaste) {
      onLargePaste(delta, safeVal.slice(-120));
    }

    onChange(safeVal);

    if (roomId && ydocRef.current && !applyingRemoteRef.current) {
      const yText = ydocRef.current.getText("code");
      if (yText.toString() !== safeVal) {
        ydocRef.current.transact(() => {
          yText.delete(0, yText.length);
          yText.insert(0, safeVal);
        });
      }
    }
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-white">
      {roomId && (
        <div className="pointer-events-none absolute right-3 top-2 z-10 flex items-center gap-1.5 rounded border border-[#E2E8F0] bg-white/95 px-2 py-0.5 text-[11px] text-[#64748B]">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              wsConnected ? "bg-[#10B981]" : "bg-amber-400"
            }`}
          />
          <span>{wsConnected ? "Yjs Live Sync" : "Local Sync"}</span>
        </div>
      )}
      <Editor
        height={height}
        language={mapMonacoLanguage(language)}
        value={value}
        theme="vs"
        onMount={handleMount}
        onChange={handleCodeChange}
        options={{
          readOnly,
          fontSize: 13.5,
          fontFamily: "var(--font-jetbrains-mono), Menlo, Consolas, monospace",
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          lineNumbersMinChars: 3,
          padding: { top: 14, bottom: 14 },
          automaticLayout: true,
          tabSize: 2,
          wordWrap: "on",
          renderLineHighlight: "gutter",
        }}
      />
    </div>
  );
}
