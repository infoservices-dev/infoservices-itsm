import { DurableObject } from "cloudflare:workers";

const INACTIVITY_TIMEOUT_MS = 30 * 60 * 1000;
const API_PORT = 3000;

interface Env {
  ASSETS: Fetcher;
  API: DurableObjectNamespace<ApiContainer>;
  DATABASE_URL?: string;
  JWT_SECRET?: string;
  NODE_ENV: string;
  JWT_EXPIRES_IN: string;
  PORT: string;
  STORAGE_DRIVER: string;
  STORAGE_DIR: string;
  FRONTEND_ORIGIN?: string;
}

export class ApiContainer extends DurableObject<Env> {
  private starting: Promise<void> | undefined;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    const container = ctx.container;
    if (container?.running) {
      void ctx.blockConcurrencyWhile(() => container.setInactivityTimeout(INACTIVITY_TIMEOUT_MS));
    }
  }

  async fetch(request: Request): Promise<Response> {
    const origin = new URL(request.url).origin;
    this.starting ??= this.startAndWait(origin).finally(() => {
      this.starting = undefined;
    });
    await this.starting;
    const url = new URL(request.url);
    url.protocol = "http:";
    url.host = "container";
    const forwarded = new Request(url, request);
    forwarded.headers.delete("host");
    return this.ctx.container!.getTcpPort(API_PORT).fetch(forwarded);
  }

  private async startAndWait(origin: string): Promise<void> {
    const container = this.ctx.container;
    if (!container) throw new Error("The API container is not configured.");
    if (!container.running) {
      const databaseUrl = this.env.DATABASE_URL;
      const jwtSecret = this.env.JWT_SECRET;
      if (!databaseUrl || !jwtSecret) {
        throw new Error("Set the DATABASE_URL and JWT_SECRET Worker secrets before starting the API.");
      }
      const extraOrigin = this.env.FRONTEND_ORIGIN;
      const frontendOrigin = extraOrigin && extraOrigin !== origin ? `${origin},${extraOrigin}` : origin;
      container.start({
        image: container.images.base,
        instance: "standard-1",
        enableInternet: true,
        env: {
          NODE_ENV: this.env.NODE_ENV,
          DATABASE_URL: databaseUrl,
          JWT_SECRET: jwtSecret,
          JWT_EXPIRES_IN: this.env.JWT_EXPIRES_IN,
          PORT: this.env.PORT,
          FRONTEND_ORIGIN: frontendOrigin,
          STORAGE_DRIVER: this.env.STORAGE_DRIVER,
          STORAGE_DIR: this.env.STORAGE_DIR,
          SEED_ON_START: "false",
        },
      });
    }
    await container.setInactivityTimeout(INACTIVITY_TIMEOUT_MS);
    const port = container.getTcpPort(API_PORT);
    let lastError: unknown;
    for (let attempt = 0; attempt < 90; attempt += 1) {
      try {
        const response = await port.fetch("http://container/api/v1/health", { signal: AbortSignal.timeout(5000) });
        await response.body?.cancel();
        if (!response.ok) throw new Error(`Health check returned ${response.status}`);
        return;
      } catch (error) {
        lastError = error;
        await scheduler.wait(2000);
      }
    }
    throw new Error("The API container did not become ready.", { cause: lastError });
  }
}

export default {
  fetch(request: Request, env: Env): Promise<Response> {
    const pathname = new URL(request.url).pathname;
    if (pathname === "/api" || pathname.startsWith("/api/")) {
      return env.API.getByName("api").fetch(request);
    }
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
