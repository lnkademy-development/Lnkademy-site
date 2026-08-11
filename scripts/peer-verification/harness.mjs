import { CDP, until } from "./cdp.mjs";

const BASE = "http://localhost:3000";

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

export class Session {
  constructor(cdp, label) {
    this.cdp = cdp;
    this.label = label;
  }
  async goto(path) {
    await this.cdp.send("Page.navigate", { url: BASE + path });
    await this.waitIdle();
  }
  async waitIdle(timeout = 20000) {
    await until(
      async () => {
        const r = await this.eval(`document.readyState`);
        return r === "complete";
      },
      timeout,
      300
    );
    await sleep(400);
  }
  async eval(expr) {
    const r = await this.cdp.send("Runtime.evaluate", {
      expression: expr,
      returnByValue: true,
      awaitPromise: true,
    });
    if (r.exceptionDetails) {
      throw new Error(
        this.label + " eval threw: " + JSON.stringify(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text)
      );
    }
    return r.result?.value;
  }
  async text() {
    return this.eval(`document.body.innerText`);
  }
  async fill(selector, value) {
    const ok = await this.eval(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) return false;
      const setter = Object.getOwnPropertyDescriptor(el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, "value").set;
      setter.call(el, ${JSON.stringify(value)});
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    })()`);
    if (!ok) throw new Error(`${this.label}: fill failed, no element for ${selector}`);
    await sleep(80);
  }
  async selectOption(selector, value) {
    const ok = await this.eval(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) return false;
      el.value = ${JSON.stringify(value)};
      el.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    })()`);
    if (!ok) throw new Error(`${this.label}: select failed, no element for ${selector}`);
    await sleep(120);
  }
  async clickByLabel(label) {
    const ok = await this.eval(`(() => {
      const els = [...document.querySelectorAll("button")];
      const el = els.find((b) => b.getAttribute("aria-label") === ${JSON.stringify(label)} || b.innerText.trim() === ${JSON.stringify(label)});
      if (!el) return false;
      el.click();
      return true;
    })()`);
    if (!ok) throw new Error(`${this.label}: click failed, no button "${label}"`);
    await sleep(200);
  }
  async clickByText(text, selector = "button") {
    const ok = await this.eval(`(() => {
      const els = [...document.querySelectorAll(${JSON.stringify(selector)})];
      const el = els.find((e) => e.innerText.trim().includes(${JSON.stringify(text)}));
      if (!el) return false;
      el.click();
      return true;
    })()`);
    if (!ok) throw new Error(`${this.label}: click failed, no ${selector} with text "${text}"`);
    await sleep(200);
  }
  async waitText(text, timeout = 20000) {
    await until(
      async () => {
        const t = await this.text();
        return t.includes(text);
      },
      timeout,
      300
    );
  }
}

export async function launch() {
  const cdp = await CDP.launch();
  await cdp.send("Emulation.setLocaleOverride", { locale: "en-US" });
  await cdp.send("Page.enable");
  await cdp.send("Runtime.enable");
  return new Session(cdp, "browser");
}

export async function login(session, email, password) {
  await session.goto("/en/sign-in");
  await session.fill("#email", email);
  await session.fill("#password", password);
  await session.clickByLabel("Sign in");
  await until(
    async () => (await session.eval(`location.pathname`)) !== "/en/sign-in",
    15000,
    300
  );
  await session.waitIdle();
}

export { sleep };
