import https from "node:https";

export const config = { maxDuration: 300 };

export default function handler(req, res) {
  const u = new URL(req.url, "http://local");
  const path = u.searchParams.get("path") || "/v1/responses";

  if (path === "/__trace") {
    https.get("https://www.cloudflare.com/cdn-cgi/trace", (r) => {
      res.writeHead(r.statusCode || 200, { "content-type": "text/plain; charset=utf-8" });
      r.pipe(res);
    }).on("error", (e) => { res.writeHead(502); res.end(String(e)); });
    return;
  }

  let body;
  if (req.method !== "GET" && req.method !== "HEAD") {
    if (Buffer.isBuffer(req.body)) body = req.body;
    else if (typeof req.body === "string") body = Buffer.from(req.body);
    else if (req.body !== undefined && req.body !== null) body = Buffer.from(JSON.stringify(req.body));
  }

  const headers = { ...req.headers, host: "api.openai.com" };
  delete headers["accept-encoding"];
  delete headers["connection"];
  delete headers["content-length"];
  delete headers["transfer-encoding"];
  delete headers["x-forwarded-for"];
  delete headers["x-forwarded-host"];
  delete headers["x-forwarded-proto"];
  delete headers["x-vercel-forwarded-for"];
  if (body) headers["content-length"] = String(body.length);

  const up = https.request(
    { hostname: "api.openai.com", port: 443, path, method: req.method, headers },
    (ur) => {
      const out = { ...ur.headers };
      delete out["content-encoding"];
      delete out["transfer-encoding"];
      delete out["connection"];
      res.writeHead(ur.statusCode || 502, out);
      ur.pipe(res);
    }
  );

  up.on("error", (e) => {
    if (!res.headersSent) res.writeHead(502, { "content-type": "text/plain" });
    res.end("relay error: " + e.message);
  });

  if (body) up.write(body);
  up.end();
}
