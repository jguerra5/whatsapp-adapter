// netlify/functions/wa-inbound.js
// Receives inbound WhatsApp events from Webex Connect flow
// Stores them in Netlify Blobs (key-value store)

const store = {};  // In-memory store (use Netlify Blobs in production)

// Simple in-memory queue — persists during function warm state
// For production, use Netlify Blobs or an external store like Upstash Redis
let messageQueue = [];
const MAX_QUEUE  = 100;

exports.handler = async function(event, context) {
  const headers = {
    "Access-Control-Allow-Origin":  "*",
    "Access-Control-Allow-Headers": "Content-Type, X-Api-Key",
    "Content-Type": "application/json",
  };

  if (event.httpMethod === "OPTIONS") return { statusCode: 200, headers, body: "" };

  // ── POST: receive new inbound message from Webex Connect ──────────────────
  if (event.httpMethod === "POST") {
    try {
      const body = JSON.parse(event.body || "{}");

      const msg = {
        id:          body.transId     || Date.now().toString(),
        phone:       body.waId        || body.from || "",
        message:     body.message     || "",
        username:    body.username    || "",
        timestamp:   body.timestamp   || Date.now(),
        receivedAt:  Date.now(),
        status:      "new",           // new | seen | accepted | ended
        conversationId: body.conversationId || "",
        taskId:      body.taskId      || "",
      };

      // Add to queue (keep last MAX_QUEUE messages)
      messageQueue.unshift(msg);
      if (messageQueue.length > MAX_QUEUE) messageQueue = messageQueue.slice(0, MAX_QUEUE);

      console.log("[wa-inbound] New message from:", msg.phone, "| msg:", msg.message?.slice(0, 50));

      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({ success: true, id: msg.id }),
      };
    } catch(e) {
      console.error("[wa-inbound] Error:", e.message);
      return { statusCode: 500, headers, body: JSON.stringify({ error: e.message }) };
    }
  }

  // ── GET: widget polls for new messages ────────────────────────────────────
  if (event.httpMethod === "GET") {
    const since = parseInt(event.queryStringParameters?.since || "0");

    // Return messages newer than 'since' timestamp
    const fresh = messageQueue.filter(m => m.receivedAt > since);

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ messages: fresh, timestamp: Date.now() }),
    };
  }

  // ── PATCH: update message status ──────────────────────────────────────────
  if (event.httpMethod === "PATCH") {
    try {
      const body = JSON.parse(event.body || "{}");
      const { id, status } = body;
      const msg = messageQueue.find(m => m.id === id);
      if (msg) msg.status = status;
      return { statusCode: 200, headers, body: JSON.stringify({ success: true }) };
    } catch(e) {
      return { statusCode: 500, headers, body: JSON.stringify({ error: e.message }) };
    }
  }

  return { statusCode: 405, headers, body: "Method Not Allowed" };
};
