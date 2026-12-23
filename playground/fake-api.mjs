// A small REST API with its data in memory. Restarting the server resets it.
const seed = () => [
  { id: 1, name: "Aroha Ngata", email: "aroha@example.com", role: "admin" },
  { id: 2, name: "Ben Carter", email: "ben@example.com", role: "editor" },
  { id: 3, name: "Chloe Wu", email: "chloe@example.com", role: "viewer" },
  { id: 4, name: "Dev Patel", email: "dev@example.com", role: "admin" },
  { id: 5, name: "Emma Olsen", email: "taken@example.com", role: "viewer" }
];

let users = seed();

const readBody = async req => {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return Buffer.concat(chunks);
};

const validate = (user, id) => {
  const errors = {};
  if (!user.name) errors.name = "Required";
  if (!user.email) errors.email = "Required";
  if (users.some(other => other.id !== id && other.email === user.email)) {
    errors.email = "Already taken";
  }
  return Object.keys(errors).length ? errors : undefined;
};

const list = searchParams => {
  const filters = [...new Set(searchParams.keys())].filter(
    key => !key.startsWith("_")
  );
  const found = users.filter(user =>
    filters.every(key => searchParams.getAll(key).includes(String(user[key])))
  );
  const sort = searchParams.get("_sort");
  if (sort) {
    found.sort((a, b) =>
      String(a[sort]).localeCompare(String(b[sort]), "en", { numeric: true })
    );
  }
  const limit = searchParams.get("_limit");
  return limit ? found.slice(0, Number(limit)) : found;
};

const handle = async (req, res) => {
  const send = (status, data) => {
    res.statusCode = status;
    if (data === undefined) return res.end();
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(data));
  };
  const { method } = req;
  const { pathname, searchParams } = new URL(req.url, "http://localhost");
  const body = await readBody(req);

  if (pathname === "/reset") {
    users = seed();
    return send(204);
  }
  if (pathname === "/me") {
    return req.headers.authorization
      ? send(200, { ...users[0], authorization: req.headers.authorization })
      : send(401, { message: "Send an access token" });
  }
  if (pathname === "/upload" || pathname === "/notes") {
    return send(200, {
      receivedType: req.headers["content-type"] ?? null,
      receivedBytes: body.length
    });
  }
  if (pathname === "/text") {
    res.setHeader("Content-Type", "text/plain");
    return res.end("Hello, this is not JSON");
  }
  if (pathname === "/slow") {
    await new Promise(resolve => setTimeout(resolve, 2000));
    return send(200, { message: "Done after 2 seconds" });
  }
  if (pathname === "/drop") {
    // Promises more data than it sends, then closes the connection
    res.writeHead(200, {
      "Content-Type": "application/json",
      "Content-Length": 1000
    });
    res.write('{"id": 1, "name": ');
    return setTimeout(() => res.destroy(), 100);
  }
  if (pathname === "/error") return send(500, { message: "Server broke" });

  const [, id] = pathname.match(/^\/users(?:\/(\d+))?\/?$/) ?? [null, null];
  if (id === null) return send(404, { message: `No such page: ${pathname}` });

  let input;
  if (["POST", "PUT", "PATCH"].includes(method)) {
    try {
      input = JSON.parse(body.toString());
    } catch {
      return send(400, { message: "The body is not valid JSON" });
    }
    if (typeof input !== "object" || input === null || Array.isArray(input)) {
      return send(400, { message: "The body must be a JSON object" });
    }
  }

  if (id === undefined) {
    if (method === "GET") return send(200, list(searchParams));
    if (method !== "POST") return send(405, { message: "Use GET or POST" });
    const errors = validate(input);
    if (errors) return send(422, { message: "Invalid user", errors });
    const user = { ...input, id: Math.max(0, ...users.map(u => u.id)) + 1 };
    users = [...users, user];
    return send(201, user);
  }

  const current = users.find(user => user.id === Number(id));
  if (!current) return send(404, { message: `User ${id} does not exist` });
  if (method === "GET") return send(200, current);
  if (method === "DELETE") {
    users = users.filter(user => user !== current);
    return send(204);
  }
  if (method === "PUT" || method === "PATCH") {
    // PUT replaces the whole user, PATCH changes only the fields it gets
    const next =
      method === "PUT"
        ? { ...input, id: current.id }
        : { ...current, ...input, id: current.id };
    const errors = validate(next, current.id);
    if (errors) return send(422, { message: "Invalid user", errors });
    users = users.map(user => (user === current ? next : user));
    return send(200, next);
  }
  return send(405, { message: "Use GET, PUT, PATCH or DELETE" });
};

export const fakeApi = {
  name: "fake-api",
  configureServer: server => {
    server.middlewares.use("/api", handle);
  }
};
