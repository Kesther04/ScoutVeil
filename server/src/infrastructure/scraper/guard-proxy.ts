import {
  createServer,
  request as httpRequest,
  type IncomingMessage,
  type OutgoingHttpHeaders,
} from "http";
import net from "net";
import type { Duplex } from "stream";
import { resolvePublicHost, type ResolvedAddress } from "./url-guard";

/** The scraper's only way to the network. The browser is told to use this
 *  proxy for everything, and it connects to public addresses only.
 *
 *  Checking a hostname first and letting the browser look it up again isn't
 *  enough: a page can redirect one of its own requests to an internal address,
 *  and a domain can answer differently the second time. Here the address that
 *  was checked is the address that's connected to. */
export type GuardProxy = {
  server: string;
  /** Hosts that were asked for and refused. */
  refused: ReadonlySet<string>;
  close: () => void;
};

const CONNECT_TIMEOUT_MS = 15_000;

export async function startGuardProxy(): Promise<GuardProxy> {
  const refused = new Set<string>();
  const sockets = new Set<Duplex>();
  const track = <Socket extends Duplex>(socket: Socket): Socket => {
    sockets.add(socket);
    socket.on("close", () => sockets.delete(socket));
    // A site hanging up mid-way is normal, and the other end closes with it
    socket.on("error", () => socket.destroy());
    return socket;
  };

  const connect = async (hostname: string, port: number): Promise<net.Socket | null> => {
    const addresses = await resolvePublicHost(hostname);
    if (!addresses) {
      refused.add(hostname);
      return null;
    }
    const socket = track(
      net.connect({
        host: hostname,
        port,
        lookup: answerWith(addresses),
        autoSelectFamily: true,
        // The default of 250 ms gives up on servers that are only far away
        autoSelectFamilyAttemptTimeout: 3_000,
      })
    );
    socket.setTimeout(CONNECT_TIMEOUT_MS, () => socket.destroy());
    socket.once("connect", () => socket.setTimeout(0));
    return socket;
  };

  // Plain http: the browser sends the full address in the request line
  const server = createServer((request, response) => {
    void (async () => {
      const url = new URL(request.url ?? "");
      if (url.protocol !== "http:") return response.writeHead(400).end();
      const socket = await connect(url.hostname, Number(url.port || 80));
      if (!socket) return response.writeHead(403).end();

      const upstream = httpRequest({
        method: request.method,
        path: url.pathname + url.search,
        headers: forwardable(request),
        createConnection: () => socket,
      });
      upstream.on("response", (answer) => {
        response.writeHead(answer.statusCode ?? 502, answer.headers);
        answer.pipe(response);
      });
      upstream.on("error", () => response.destroy());
      response.on("close", () => socket.destroy());
      request.pipe(upstream);
    })().catch(() => response.destroy());
  });

  // https: a tunnel, so what's inside stays between the browser and the site
  server.on("connect", (request: IncomingMessage, client: Duplex, head: Buffer) => {
    void (async () => {
      track(client);
      const { hostname, port } = new URL(`http://${request.url}`);
      const socket = await connect(hostname, Number(port || 80));
      if (!socket) return client.end("HTTP/1.1 403 Forbidden\r\n\r\n");

      socket.once("connect", () => {
        client.write("HTTP/1.1 200 Connection Established\r\n\r\n");
        socket.write(head);
        socket.pipe(client).pipe(socket);
      });
      socket.on("close", () => client.destroy());
      client.on("close", () => socket.destroy());
    })().catch(() => client.destroy());
  });
  server.on("connection", track);

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  return {
    server: `http://127.0.0.1:${(server.address() as net.AddressInfo).port}`,
    refused,
    close: () => {
      server.close();
      sockets.forEach((socket) => socket.destroy());
    },
  };
}

/** A lookup that only knows the addresses already checked. */
function answerWith(addresses: ResolvedAddress[]): net.LookupFunction {
  return (_hostname, options, callback) => {
    if (options.all) return callback(null, addresses);
    const [first] = addresses;
    callback(null, first!.address, first!.family);
  };
}

function forwardable({ headers }: IncomingMessage): OutgoingHttpHeaders {
  const rest: OutgoingHttpHeaders = { ...headers, connection: "close" };
  delete rest["proxy-connection"];
  delete rest["proxy-authorization"];
  return rest;
}
