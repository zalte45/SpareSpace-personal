import { apiClient } from "./apiClient.js";

/**
 * Conversation & Messaging Domain API Module
 * Routes directly to backend endpoints under /api/conversation
 */

/**
 * Creates a new conversation for a listing or retrieves an existing one.
 * Backend endpoint: POST /api/conversation
 */
export async function createOrGetConversation(listingId) {
  return apiClient.post("/conversation", { listingId });
}

/**
 * Fetches all conversations for the authenticated user, including
 * latest message preview, unread counts, and online status.
 * Backend endpoint: GET /api/conversation
 */
export async function getConversations() {
  return apiClient.get("/conversation");
}

/**
 * Fetches message history for a specific conversation with cursor-based pagination.
 * Backend endpoint: GET /api/conversation/:conversationId/messages?limit=&cursor=
 */
export async function getMessages(conversationId, { limit = 20, cursor = null } = {}) {
  const params = new URLSearchParams();
  if (limit) params.append("limit", String(limit));
  if (cursor) params.append("cursor", String(cursor));

  const query = params.toString();
  const endpoint = query
    ? `/conversation/${conversationId}/messages?${query}`
    : `/conversation/${conversationId}/messages`;

  return apiClient.get(endpoint);
}

/**
 * Sends a message within a conversation via REST API.
 * Backend endpoint: POST /api/conversation/:conversationId/message
 */
export async function sendMessage({ conversationId, data, content }) {
  const text = data ?? content;
  return apiClient.post(`/conversation/${conversationId}/message`, {
    data: text,
  });
}

/**
 * Marks all unread received messages in a conversation as read.
 * Backend endpoint: PATCH /api/conversation/:conversationId/read
 */
export async function markConversationRead(conversationId) {
  return apiClient.patch(`/conversation/${conversationId}/read`);
}

const messageApi = {
  createOrGetConversation,
  getConversations,
  getMessages,
  sendMessage,
  markConversationRead,
};

export default messageApi;
