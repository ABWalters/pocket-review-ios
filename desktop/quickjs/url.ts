// The part of `URL` the screens use to tell what an https address points at: absolute http and
// https addresses only. Anything a browser might read differently is refused.
export class Url {
  readonly protocol: string;
  readonly username: string;
  readonly password: string;
  readonly hostname: string;
  readonly port: string;
  readonly pathname: string;
  private readonly rest: string;

  constructor(raw: string) {
    const found = /^(https?:)\/\/([^/?#]*)([^?#]*)(.*)$/i.exec(raw);
    const [, protocol = "", authority = "", path = "", rest = ""] = found ?? [];
    const parts = /^(?:([^:@]*)(?::([^@]*))?@)?([a-z0-9.-]+)(?::(\d*))?$/i.exec(authority);
    if (!found || !parts || /[\x00-\x20\x7f\\]/.test(raw)) throw new TypeError("invalid URL");
    this.protocol = protocol.toLowerCase();
    this.username = parts[1] ?? "";
    this.password = parts[2] ?? "";
    this.hostname = parts[3]!.toLowerCase();
    this.port = parts[4] ?? "";
    const out: string[] = [];
    const segments = path.split("/").slice(1);
    segments.forEach((segment, index) => {
      const dots = segment.replace(/%2e/gi, ".");
      if (dots === "..") out.pop();
      if (dots !== "." && dots !== "..") out.push(segment);
      else if (index === segments.length - 1) out.push("");
    });
    this.pathname = `/${out.join("/")}`;
    this.rest = rest;
  }

  toString(): string {
    const port = this.port ? `:${this.port}` : "";
    return `${this.protocol}//${this.hostname}${port}${this.pathname}${this.rest}`;
  }
}
