// netlify/functions/webex-api.js
// Proxy for all Webex CC API calls — avoids CORS issues from browser/iframe

exports.handler = async function(event, context) {
  const headers = {
    "Access-Control-Allow-Origin":  "*",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Content-Type": "application/json",
  };

  if (event.httpMethod === "OPTIONS") return { statusCode: 200, headers, body: "" };

  try {
    const body        = JSON.parse(event.body || "{}");
    const { path, method, data, token, region } = body;

    if (!token) return { statusCode: 401, headers, body: JSON.stringify({ error: "Missing token" }) };
    if (!path)  return { statusCode: 400, headers, body: JSON.stringify({ error: "Missing path" }) };

    const baseApi  = `https://api.wxcc-${region || "us1"}.cisco.com`;
    const url      = `${baseApi}${path}`;
    const reqMethod = method || "GET";

    const fetchOpts = {
      method:  reqMethod,
      headers: {
        Authorization:  `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    };
    if (data && reqMethod !== "GET") fetchOpts.body = JSON.stringify(data);

    const res  = await fetch(url, fetchOpts);
    const text = await res.text();

    let parsed;
    try { parsed = JSON.parse(text); } catch(e) { parsed = { raw: text }; }

    return {
      statusCode: res.status,
      headers,
      body: JSON.stringify(parsed),
    };

  } catch(e) {
    console.error("webex-api error:", e);
    return { statusCode: 500, headers, body: JSON.stringify({ error: e.message }) };
  }
};
