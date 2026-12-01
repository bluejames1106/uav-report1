"use strict";

const { readFile } = require("node:fs/promises");
const { createServer } = require("node:http");
const { extname, join } = require("node:path");

const host = "127.0.0.1";
const port = Number(process.env.PORT ?? "3000");
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new RangeError("PORT must be an integer between 1 and 65535.");
}

const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
};
const pages = ["dashboard", "history", "livemap", "setting", "uav-control"];
const files = ["index.html", "login.css", "login.js", "404.html"];
for (const page of pages) {
  files.push(page + ".html", page + ".css", page + ".js");
}
const routes = new Map(files.map((file) => ["/" + file, file]));
routes.set("/", "index.html");

function send(response, method, status, contentType, body, headers = {}) {
  response.writeHead(status, {
    "Content-Type": contentType,
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-cache",
    "X-Content-Type-Options": "nosniff",
    ...headers,
  });
  response.end(method === "HEAD" ? undefined : body);
}

const server = createServer(async (request, response) => {
  const method = request.method;
  const textType = "text/plain; charset=utf-8";
  if (method !== "GET" && method !== "HEAD") {
    send(response, method, 405, textType, "Method not allowed.\n", {
      Allow: "GET, HEAD",
    });
    return;
  }

  let pathname;
  try {
    pathname = new URL(request.url, "http://localhost").pathname;
  } catch {
    send(response, method, 400, textType, "Bad request.\n");
    return;
  }

  const file = routes.get(pathname);
  try {
    const body = await readFile(join(__dirname, file ?? "404.html"));
    const contentType = contentTypes[extname(file ?? "404.html")];
    send(response, method, file ? 200 : 404, contentType, body);
  } catch (error) {
    if (error.code === "ENOENT") {
      send(response, method, 404, textType, "Not found.\n");
    } else {
      console.error("Unable to serve page:", error.code);
      send(response, method, 500, textType, "Unable to serve page.\n");
    }
  }
});

server.on("error", (error) => {
  console.error("Unable to start UAV dashboard:", error.message);
  process.exitCode = 1;
});

server.listen(port, host, () => {
  console.log("UAV dashboard: http://localhost:" + port);
});
