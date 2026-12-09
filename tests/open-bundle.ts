import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { createServer, type Server } from "node:http";
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join, relative } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const dist = join(root, "dist");
const chromeBin = "/usr/bin/google-chrome";

const mime: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
};

interface CdpMessage {
  id?: number;
  method?: string;
  params?: { request?: { url?: string } };
  result?: unknown;
  error?: { message?: string };
}

interface PageReport {
  banner: string;
  lab: string;
  options: number;
  counts: Record<string, number>;
  priorityLine: string;
  resources: string[];
}

function walk(dir: string): string[] {
  const files: string[] = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      files.push(...walk(path));
    } else {
      files.push(path);
    }
  }
  return files;
}

function startServer(): Promise<{ server: Server; port: number }> {
  const server = createServer((request, response) => {
    const raw = request.url ?? "/";
    const pathname = decodeURIComponent(raw.split("?")[0] ?? "/");
    const rel = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
    const full = join(dist, rel);
    const fromRoot = relative(dist, full);
    if (fromRoot.startsWith("..")) {
      response.writeHead(400);
      response.end("bad path");
      return;
    }
    try {
      const body = readFileSync(full);
      response.writeHead(200, { "content-type": mime[extname(full)] ?? "application/octet-stream" });
      response.end(body);
    } catch {
      response.writeHead(404);
      response.end("missing");
    }
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") {
        throw new Error("No port");
      }
      resolve({ server, port: address.port });
    });
  });
}

function connect(url: string): Promise<WebSocket> {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(url);
    socket.addEventListener("open", () => resolve(socket));
    socket.addEventListener("error", () => reject(new Error(`socket failed for ${url}`)));
  });
}

function session(socket: WebSocket) {
  let next = 1;
  const pending = new Map<number, { resolve: (value: unknown) => void; reject: (error: Error) => void }>();
  const listeners: Array<(message: CdpMessage) => void> = [];
  socket.addEventListener("message", (event) => {
    const message = JSON.parse(String(event.data)) as CdpMessage;
    if (message.id) {
      const waiter = pending.get(message.id);
      if (!waiter) {
        return;
      }
      pending.delete(message.id);
      if (message.error) {
        waiter.reject(new Error(message.error.message ?? "cdp error"));
      } else {
        waiter.resolve(message.result);
      }
      return;
    }
    for (const listener of listeners) {
      listener(message);
    }
  });
  return {
    send(method: string, params: Record<string, unknown> = {}): Promise<unknown> {
      const id = next;
      next += 1;
      socket.send(JSON.stringify({ id, method, params }));
      return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject });
      });
    },
    on(listener: (message: CdpMessage) => void): void {
      listeners.push(listener);
    },
  };
}

async function waitForVersion(port: number): Promise<void> {
  const deadline = Date.now() + 10000;
  let last = "chrome debugging port did not open";
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json/version`);
      if (response.ok) {
        return;
      }
      last = `status ${response.status}`;
    } catch (error) {
      last = error instanceof Error ? error.message : "fetch failed";
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(last);
}

async function openPage(
  debugPort: number,
  pageUrl: string,
): Promise<{ socket: WebSocket; urls: string[]; report: PageReport | undefined }> {
  const created = await fetch(`http://127.0.0.1:${debugPort}/json/new?${encodeURIComponent("about:blank")}`, {
    method: "PUT",
  });
  if (!created.ok) {
    throw new Error(`json/new status ${created.status}`);
  }
  const target = (await created.json()) as { webSocketDebuggerUrl?: string };
  if (!target.webSocketDebuggerUrl) {
    throw new Error("chrome target has no socket");
  }
  const socket = await connect(target.webSocketDebuggerUrl);
  const page = session(socket);
  const urls: string[] = [];
  page.on((message) => {
    if (message.method === "Network.requestWillBeSent" && message.params?.request?.url) {
      urls.push(message.params.request.url);
    }
  });
  await page.send("Network.enable");
  await page.send("Page.enable");
  const loaded = new Promise<void>((resolve) => {
    page.on((message) => {
      if (message.method === "Page.loadEventFired") {
        resolve();
      }
    });
  });
  await page.send("Page.navigate", { url: pageUrl });
  await Promise.race([
    loaded,
    new Promise<void>((_, reject) => setTimeout(() => reject(new Error("page load timed out")), 8000)),
  ]);
  const evaluated = await page.send("Runtime.evaluate", {
    expression: `(() => {
      const banner = document.querySelector("#banner-text");
      const lab = document.querySelector(".lab-mark");
      const select = document.querySelector("#scenario");
      const expected = ["basic-route", "queue-overflow", "rona-reroute", "priority-caller", "precision-queue", "ready-not-eligible", "self-service"];
      const counts = {};
      let priorityLine = "";
      for (const id of expected) {
        select.value = id;
        select.dispatchEvent(new Event("change"));
        const timeline = document.querySelector("#timeline");
        const step = document.querySelector("#step");
        let guard = 0;
        while (Number(timeline.value) < Number(timeline.max) && guard < 40) {
          step.click();
          guard += 1;
        }
        const lines = [...document.querySelectorAll("#explanation-log [data-decision]")].map((node) => node.textContent);
        counts[id] = lines.length;
        if (id === "priority-caller") {
          priorityLine = lines.find((line) => line && line.includes("was served before")) || "";
        }
      }
      return {
        banner: banner ? banner.textContent : "",
        lab: lab ? lab.textContent : "",
        options: select.options.length,
        counts,
        priorityLine,
        resources: performance.getEntriesByType("resource").map((entry) => entry.name)
      };
    })()`,
    returnByValue: true,
  });
  const payload = evaluated as { result?: { value?: PageReport } } | undefined;
  return { socket, urls, report: payload?.result?.value };
}

test("T3 static bundle opens with no network calls", async () => {
  const files = walk(dist);
  assert.equal(files.length > 0, true);
  const external = /https?:\/\//i;
  for (const file of files) {
    const text = readFileSync(file, "utf8");
    assert.equal(external.test(text), false, relative(dist, file));
  }
  const html = readFileSync(join(dist, "index.html"), "utf8");
  assert.match(html, /Teaching lab, not a Cisco product, not production routing/);
  assert.match(html, /connect-src 'none'/);
  assert.match(html, />LAB</);

  const { server, port } = await startServer();
  const userDir = mkdtempSync(join(tmpdir(), "ucce-sandbox-"));
  const debugPort = 9334;
  const chrome: ChildProcess = spawn(
    chromeBin,
    [
      "--headless=new",
      "--disable-gpu",
      "--no-sandbox",
      "--disable-dev-shm-usage",
      "--disable-background-networking",
      "--disable-component-update",
      "--disable-default-apps",
      "--disable-sync",
      "--no-first-run",
      "--disable-extensions",
      "--metrics-recording-only",
      `--remote-debugging-port=${debugPort}`,
      `--user-data-dir=${userDir}`,
      "about:blank",
    ],
    { stdio: "ignore" },
  );

  let socket: WebSocket | null = null;
  try {
    await waitForVersion(debugPort);
    const opened = await openPage(debugPort, `http://127.0.0.1:${port}/`);
    socket = opened.socket;
    const report = opened.report;
    assert.ok(report, "page script returned no report");
    assert.equal(report.banner, "Teaching lab, not a Cisco product, not production routing.");
    assert.equal(report.lab, "LAB");
    assert.equal(report.options, 7);
    assert.deepEqual(report.counts, {
      "basic-route": 3,
      "queue-overflow": 5,
      "rona-reroute": 5,
      "priority-caller": 6,
      "precision-queue": 4,
      "ready-not-eligible": 2,
      "self-service": 3,
    });
    assert.match(report.priorityLine, /Sage Holt \(priority\) was served before Quinn Moss/);

    const hosts = new Set<string>();
    for (const url of [...opened.urls, ...report.resources]) {
      const host = new URL(url).host;
      hosts.add(host);
      assert.equal(host, `127.0.0.1:${port}`, url);
    }
    console.log(`T3 files=${files.length} requests=${opened.urls.length} hosts=${[...hosts].join(",") || "none"}`);
    console.log(`T3 banner=${report.banner}`);
    console.log(`T3 log counts=${JSON.stringify(report.counts)}`);
  } finally {
    socket?.close();
    chrome.kill("SIGKILL");
    await new Promise<void>((resolve) => server.close(() => resolve()));
    rmSync(userDir, { recursive: true, force: true });
  }
});
