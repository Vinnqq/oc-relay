import http from "node:http";
import https from "node:https";

const TARGET = "https://api.openai.com";
const PORT = process.env.PORT || 3000;

const server = http.createServer((req, res) => {
  if (req.url === "/__trace") {
    https.get("https://www.cloudflare.com/cdn-cgi/trace", (r) => {
      res.writeHead(r.statusCode || 200, { "content-type": "text/plain; charset=utf-8" });
      r.pipe(res);
    }).on("error", (e) => { res.writeHead(502); res.end(String(e)); });
    return;
  }

  const target = new URL(TARGET + req.url);
  const headers = { ...req.headers, host: target.host };
  delete headers["accept-encoding"];
  delete headers["connection"];

  const up = https.request(
    { hostname: target.hostname, port: 443, path: target.pathname + target.search, method: req.method, headers },
    (ur) => {
      const outHeaders = { ...ur.headers };
      delete outHeaders["content-encoding"];
      delete outHeaders["transfer-encoding"];
      delete outHeaders["connection"];
      res.writeHead(ur.statusCode || 502, outHeaders);
      ur.pipe(res);
    }
  );

  up.on("error", (e) => {
    if (!res.headersSent) res.writeHead(502, { "content-type": "text/plain" });
    res.end("relay error: " + e.message);
  });

  req.pipe(up);
});

server.listen(PORT, () => console.log("relay listening on " + PORT));
