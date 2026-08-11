import { spawn } from "node:child_process";
import { once } from "node:events";
import wsPkg from "./../../node_modules/next/dist/compiled/ws/index.js";
const { WebSocket } = wsPkg;

export class CDP {
  constructor(socketUrl) {
    this.ws = new WebSocket(socketUrl, { perMessageDeflate: false });
    this.id = 0;
    this.pending = new Map();
    this.listeners = new Map();
  }

  static async launch() {
    const port = 9333;
    const chrome = spawn(
      "/usr/bin/google-chrome",
      [
        "--headless=new",
        "--no-sandbox",
        "--disable-gpu",
        "--disable-dev-shm-usage",
        "--remote-allow-origins=*",
        "--remote-debugging-port=" + port,
        "about:blank",
      ],
      { stdio: "ignore" }
    );
    let socketUrl;
    for (let i = 0; i < 60; i++) {
      try {
        const res = await fetch(`http://localhost:${port}/json/list`);
        const pages = await res.json();
        const page = pages.find((p) => p.type === "page");
        if (page) {
          socketUrl = page.webSocketDebuggerUrl;
          break;
        }
      } catch {
        await new Promise((r) => setTimeout(r, 500));
      }
    }
    if (!socketUrl) throw new Error("CDP: failed to get page websocket url");
    const cdp = new CDP(socketUrl);
    await cdp.open();
    return cdp;
  }

  open() {
    return new Promise((resolve, reject) => {
      this.ws.on("message", (data) => {
        let msg;
        try {
          msg = JSON.parse(data.toString());
        } catch {
          return;
        }
        if (msg.id && this.pending.has(msg.id)) {
          const { resolve: res, reject: rej } = this.pending.get(msg.id);
          this.pending.delete(msg.id);
          if (msg.error) rej(new Error("CDP error: " + JSON.stringify(msg.error)));
          else res(msg.result);
        } else if (msg.method) {
          const subs = this.listeners.get(msg.method);
          if (subs) for (const fn of subs) fn(msg.params);
        }
      });
      this.ws.on("error", (e) => reject(e));
      this.ws.on("open", resolve);
    });
  }

  on(method, fn) {
    if (!this.listeners.has(method)) this.listeners.set(method, []);
    this.listeners.get(method).push(fn);
  }

  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async close() {
    try {
      this.ws.close();
    } catch {}
  }
}

export function until(fn, timeout = 15000, interval = 250) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const tick = async () => {
      try {
        const r = await fn();
        if (r) return resolve(r);
      } catch {}
      if (Date.now() - start > timeout) return reject(new Error("until: timed out"));
      setTimeout(tick, interval);
    };
    tick();
  });
}
