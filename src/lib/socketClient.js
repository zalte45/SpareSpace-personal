import { io } from "socket.io-client";
import { BASE_URL, executeTokenRefresh } from "../api/apiClient.js";

/**
 * Derives the Socket.IO server origin from the REST API base URL.
 * Example: "http://localhost:3000/api" -> "http://localhost:3000"
 */
export function getSocketUrl() {
  const envSocketUrl =
    typeof import.meta !== "undefined" && import.meta.env?.VITE_SOCKET_URL;
  if (envSocketUrl) {
    return envSocketUrl.replace(/\/$/, "");
  }
  return BASE_URL.replace(/\/api\/?$/, "");
}

let socketInstance = null;
let refreshAttemptedForSocket = false;
let isManuallyDisconnected = false;

export function getSocket() {
  if (!socketInstance) {
    socketInstance = io(getSocketUrl(), {
      withCredentials: true,
      autoConnect: false,
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: 8,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10000,
    });

    socketInstance.on("connect", () => {
      refreshAttemptedForSocket = false;
    });

    socketInstance.on("connect_error", async (err) => {
      if (isManuallyDisconnected) return;
      const msg = (err?.message || "").toLowerCase();
      const isAuthError =
        msg.includes("token") ||
        msg.includes("session") ||
        msg.includes("expired") ||
        msg.includes("unauthorized");

      if (isAuthError && !refreshAttemptedForSocket) {
        refreshAttemptedForSocket = true;
        try {
          await executeTokenRefresh();
          if (!isManuallyDisconnected && socketInstance) {
            socketInstance.connect();
          }
        } catch {
          // Refresh failed; central API client listener handles logout
        }
      }
    });
  }
  return socketInstance;
}

export function connectSocket() {
  isManuallyDisconnected = false;
  const socket = getSocket();
  if (!socket.connected && !socket.active) {
    socket.connect();
  }
  return socket;
}

export function disconnectSocket() {
  isManuallyDisconnected = true;
  refreshAttemptedForSocket = false;
  if (socketInstance) {
    socketInstance.disconnect();
  }
}

export function emitWithAck(event, payload, timeoutMs = 8000) {
  return new Promise((resolve, reject) => {
    const socket = socketInstance;
    if (!socket || !socket.connected) {
      reject(new Error("Socket is not connected"));
      return;
    }

    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(new Error("Request timed out. Please try again."));
      }
    }, timeoutMs);

    socket.emit(event, payload, (response) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);

      if (response && response.success === false) {
        reject(new Error(response.message || "Operation failed"));
      } else {
        resolve(response);
      }
    });
  });
}

const socketClient = {
  getSocket,
  getSocketUrl,
  connectSocket,
  disconnectSocket,
  emitWithAck,
};

export default socketClient;
