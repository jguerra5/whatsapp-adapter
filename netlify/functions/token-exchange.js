// netlify/functions/token-exchange.js
// Secure token exchange — Client Secret never exposed to browser

exports.handler = async function(event, context) {
  const headers = {
    "Access-Control-Allow-Origin":  "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Content-Type": "application/json",
  };

  if (event.httpMethod === "OPTIONS") return { statusCode: 200, headers, body: "" };
  if (event.httpMethod !== "POST")    return { statusCode: 405, headers, body: "Method Not Allowed" };

  try {
    const { code, code_verifier, redirect_uri } = JSON.parse(event.body || "{}");
    if (!code) return { statusCode: 400, headers, body: JSON.stringify({ error: "Missing code" }) };

    const clientId     = process.env.WEBEX_CLIENT_ID;
    const clientSecret = process.env.WEBEX_CLIENT_SECRET;
    if (!clientId || !clientSecret) {
      return { statusCode: 500, headers, body: JSON.stringify({ error: "Missing env vars: WEBEX_CLIENT_ID and WEBEX_CLIENT_SECRET" }) };
    }

    const params = new URLSearchParams({
      grant_type:    "authorization_code",
      client_id:     clientId,
      client_secret: clientSecret,
      code,
      redirect_uri:  redirect_uri,
    });
    if (code_verifier) params.append("code_verifier", code_verifier);

    const response = await fetch("https://webexapis.com/v1/access_token", {
      method:  "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body:    params.toString(),
    });

    const data = await response.json();
    if (!response.ok) {
      return { statusCode: response.status, headers, body: JSON.stringify({ error: data.message || "Token exchange failed" }) };
    }

    return {
      statusCode: 200, headers,
      body: JSON.stringify({
        access_token:  data.access_token,
        refresh_token: data.refresh_token || "",
        expires_in:    data.expires_in || 3600,
      }),
    };
  } catch(e) {
    return { statusCode: 500, headers, body: JSON.stringify({ error: e.message }) };
  }
};
