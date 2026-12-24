declare module "qjs:std" {
  export const out: { puts(text: string): void; flush(): void };
  export const err: { puts(text: string): void; flush(): void };
  export function getenv(name: string): string | undefined;
  export function exit(code: number): never;
  export function loadFile(path: string): string | null;
}

declare module "qjs:os" {
  export const setTimeout: (callback: () => void, ms?: number) => unknown;
  export const clearTimeout: (timer: unknown) => void;
  export function setReadHandler(fd: number, handler: (() => void) | null): void;
  export function read(fd: number, buffer: ArrayBufferLike, offset: number, size: number): number;
  export function write(fd: number, buffer: ArrayBufferLike, offset: number, size: number): number;
  export function pipe(): [number, number] | null;
  export function close(fd: number): number;
  export function exec(
    args: string[],
    options: { block: false; stdin?: number; stdout?: number },
  ): number;
  export function waitpid(pid: number, options: number): [number, number];
  export function signal(signal: number, handler: (() => void) | null | undefined): void;
  export const SIGPIPE: number;
  export function open(path: string, flags: number, mode?: number): number;
  export function mkdir(path: string, mode?: number): number;
  export function remove(path: string): number;
  export function rename(from: string, to: string): number;
  export const O_WRONLY: number;
  export const O_CREAT: number;
  export const O_EXCL: number;
}
