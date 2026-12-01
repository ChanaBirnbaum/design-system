export declare function loadedTokensVersion(doc?: Document): string;
export declare function ensureTokensCss(load: () => Promise<unknown> | unknown, builtAgainst?: string): Promise<'injected' | 'present' | 'mismatch'>;
export declare function setColorScheme(scheme: 'light' | 'dark', root?: HTMLElement): void;
