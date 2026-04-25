const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const PORT = process.env.PORT || 3000;

const users = {
  bitsom: "househelp",
  admin: "welcome123"
};

const sessions = new Map();

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".ico": "image/x-icon"
};

function sendJson(response, statusCode, payload, cookie) {
  const headers = {
    "Content-Type": "application/json; charset=utf-8"
  };

  if (cookie) {
    headers["Set-Cookie"] = cookie;
  }

  response.writeHead(statusCode, headers);
  response.end(JSON.stringify(payload));
}

function parseCookies(cookieHeader = "") {
  return cookieHeader.split(";").reduce((cookies, item) => {
    const [key, ...rest] = item.trim().split("=");
    if (!key) {
      return cookies;
    }

    cookies[key] = decodeURIComponent(rest.join("="));
    return cookies;
  }, {});
}

function readBody(request) {
  return new Promise((resolve, reject) => {
    let body = "";

    request.on("data", (chunk) => {
      body += chunk;

      if (body.length > 1e6) {
        request.destroy();
        reject(new Error("Request body too large"));
      }
    });

    request.on("end", () => resolve(body));
    request.on("error", reject);
  });
}

function getSessionUser(request) {
  const cookies = parseCookies(request.headers.cookie);
  const sessionId = cookies.sessionId;

  if (!sessionId || !sessions.has(sessionId)) {
    return null;
  }

  return sessions.get(sessionId);
}

function serveStaticFile(response, filePath) {
  const extension = path.extname(filePath);
  const contentType = mimeTypes[extension] || "application/octet-stream";

  fs.readFile(filePath, (error, content) => {
    if (error) {
      response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("Not found");
      return;
    }

    response.writeHead(200, { "Content-Type": contentType });
    response.end(content);
  });
}

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url, `http://${request.headers.host}`);

  if (request.method === "POST" && url.pathname === "/api/login") {
    try {
      const body = await readBody(request);
      const { userId, password } = JSON.parse(body || "{}");

      if (!userId || !password) {
        sendJson(response, 400, { message: "User ID and password are required." });
        return;
      }

      const expectedPassword = users[userId];

      if (!expectedPassword || expectedPassword !== password) {
        sendJson(response, 401, { message: "Invalid credentials." });
        return;
      }

      const sessionId = crypto.randomUUID();
      sessions.set(sessionId, userId);

      sendJson(
        response,
        200,
        { userId },
        `sessionId=${sessionId}; HttpOnly; Path=/; SameSite=Lax`
      );
      return;
    } catch (error) {
      sendJson(response, 400, { message: "Invalid login request." });
      return;
    }
  }

  if (request.method === "GET" && url.pathname === "/api/session") {
    const userId = getSessionUser(request);

    if (!userId) {
      sendJson(response, 401, { message: "Not authenticated." });
      return;
    }

    sendJson(response, 200, { userId });
    return;
  }

  if (request.method === "POST" && url.pathname === "/api/logout") {
    const cookies = parseCookies(request.headers.cookie);
    const sessionId = cookies.sessionId;

    if (sessionId) {
      sessions.delete(sessionId);
    }

    sendJson(
      response,
      200,
      { message: "Logged out." },
      "sessionId=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax"
    );
    return;
  }

  const publicPath = path.join(__dirname, "public");
  const requestedFile =
    url.pathname === "/" ? path.join(publicPath, "index.html") : path.join(publicPath, url.pathname);

  if (!requestedFile.startsWith(publicPath)) {
    response.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Forbidden");
    return;
  }

  serveStaticFile(response, requestedFile);
});

server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
