/** wawoff2 (Google's woff2 in WebAssembly) ships no types; readme-hero.ts uses only this. */
declare module 'wawoff2' {
  export function decompress(woff2: Uint8Array): Promise<Uint8Array>;
}
