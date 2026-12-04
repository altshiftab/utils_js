/**
 * Minimal stand-ins for the browser globals the `src/browser` modules reach for. Only the surface
 * those modules actually touch is implemented; anything else is intentionally absent so that a
 * module growing a new dependency on the environment shows up as a failure here.
 */

export type Listener = (event: any) => unknown;

export class LocationStub {
    reloadCount = 0;
    hrefAssignments: string[] = [];
    #url: URL;

    constructor(href: string) {
        this.#url = new URL(href);
    }

    get href() {
        return this.#url.href;
    }

    set href(value: string) {
        this.hrefAssignments.push(value);
        this.#url = new URL(value, this.#url);
    }

    get pathname() {
        return this.#url.pathname;
    }

    reload() {
        this.reloadCount++;
    }
}

export interface FetchCall {
    input: unknown;
    init: RequestInit | undefined;
}

export interface StubOptions {
    href?: string;
    // Omitted leaves `startViewTransition` off `document`, as in a browser without the API.
    viewTransitions?: boolean;
    reducedMotion?: boolean;
    navigation?: boolean;
    respond?: (call: FetchCall) => Response | Promise<Response>;
    // What `navigator.onLine` starts as; the stub's `onLine` changes it afterwards.
    onLine?: boolean;
}

export interface TimeoutStub {
    callback: () => unknown;
    ms: number | undefined;
    cleared: boolean;
}

export interface Stubs {
    fetchCalls: FetchCall[];
    intervals: {callback: () => unknown; ms: number | undefined}[];
    timeouts: TimeoutStub[];
    onLine: boolean;
    location: LocationStub;
    sessionStorageData: Map<string, string>;
    visibilityState: DocumentVisibilityState;
    now: number;
    transitionCount: number;
    // What the next transition started ends with: its finished promise, resolved at once where unset,
    // as a transition with nothing to animate ends.
    transitionFinished: Promise<void> | null;
    // The key of the Navigation API's current history entry, which a test moves as it navigates.
    navigationEntryKey: string;
    dispatch(type: string, event?: unknown): Promise<void>;
    dispatchDocument(type: string, event?: unknown): Promise<void>;
    dispatchNavigate(event: unknown): Promise<void>;
    restore(): void;
}

function globals() {
    return globalThis as unknown as Record<string, unknown>;
}

export function installStubs(options: StubOptions = {}): Stubs {
    const {
        href = "https://example.test/",
        viewTransitions = false,
        reducedMotion = false,
        navigation = false,
        respond = () => new Response(null, {status: 204}),
        onLine = true,
    } = options;

    const names = [
        "addEventListener", "document", "window", "location", "matchMedia",
        "sessionStorage", "setInterval", "setTimeout", "clearTimeout", "fetch", "Date", "navigator",
    ];
    const saved = names.map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const);

    const listeners = new Map<string, Listener[]>();
    const documentListeners = new Map<string, Listener[]>();
    const navigateListeners = new Map<string, Listener[]>();

    function add(map: Map<string, Listener[]>) {
        return (type: string, listener: Listener) => {
            const existing = map.get(type);
            if (existing) {
                existing.push(listener);
            } else {
                map.set(type, [listener]);
            }
        };
    }

    async function fire(map: Map<string, Listener[]>, type: string, event: unknown) {
        for (const listener of map.get(type) ?? [])
            await listener(event);
    }

    const stubs: Stubs = {
        fetchCalls: [],
        intervals: [],
        timeouts: [],
        onLine,
        location: new LocationStub(href),
        sessionStorageData: new Map(),
        visibilityState: "visible",
        now: 1_000_000,
        transitionCount: 0,
        transitionFinished: null,
        navigationEntryKey: "entry-0",
        dispatch: (type, event) => fire(listeners, type, event),
        dispatchDocument: (type, event) => fire(documentListeners, type, event),
        dispatchNavigate: event => fire(navigateListeners, "navigate", event),
        restore() {
            for (const [name, descriptor] of saved) {
                if (descriptor) {
                    Object.defineProperty(globalThis, name, descriptor);
                } else {
                    delete globals()[name];
                }
            }
        },
    };

    const documentStub: Record<string, unknown> = {
        addEventListener: add(documentListeners),
        get visibilityState() {
            return stubs.visibilityState;
        },
    };

    if (viewTransitions) {
        documentStub.startViewTransition = (callback: () => unknown) => {
            stubs.transitionCount++;
            const finished = stubs.transitionFinished ?? Promise.resolve();
            stubs.transitionFinished = null;
            return {updateCallbackDone: Promise.resolve(callback()), finished};
        };
    }

    const windowStub: Record<string, unknown> = {location: stubs.location};
    if (navigation)
        windowStub.navigation = {
            addEventListener: add(navigateListeners),
            get currentEntry() {
                return {key: stubs.navigationEntryKey};
            },
        };

    Object.assign(globals(), {
        addEventListener: add(listeners),
        document: documentStub,
        window: windowStub,
        location: stubs.location,
        matchMedia: (query: string) => ({
            media: query,
            matches: reducedMotion && query.includes("prefers-reduced-motion"),
        }),
        sessionStorage: {
            getItem: (key: string) => stubs.sessionStorageData.get(key) ?? null,
            setItem: (key: string, value: string) => void stubs.sessionStorageData.set(key, value),
            removeItem: (key: string) => void stubs.sessionStorageData.delete(key),
        },
        // Captured rather than scheduled: `refreshSession` never surrenders the handle, so a real
        // interval would outlive the test and keep the runner alive.
        setInterval: (callback: () => unknown, ms?: number) => {
            stubs.intervals.push({callback, ms});
            return stubs.intervals.length;
        },
        // Captured too, for the same reason, and so that a test runs a retry when it chooses. The
        // handle is the index plus one, so that clearing marks the right one.
        setTimeout: (callback: () => unknown, ms?: number) => {
            stubs.timeouts.push({callback, ms, cleared: false});
            return stubs.timeouts.length;
        },
        clearTimeout: (handle?: number) => {
            const timeout = handle === undefined ? undefined : stubs.timeouts[handle - 1];
            if (timeout)
                timeout.cleared = true;
        },
        fetch: (input: unknown, init?: RequestInit) => {
            const call = {input, init};
            stubs.fetchCalls.push(call);
            return Promise.resolve(respond(call));
        },
    });

    // Node has a navigator of its own, held by a getter, so it is replaced rather than assigned to.
    Object.defineProperty(globalThis, "navigator", {
        configurable: true,
        value: {
            get onLine() {
                return stubs.onLine;
            },
        },
    });

    // Only `Date.now` is redirected; the rest of `Date` stays intact.
    const RealDate = saved.find(([name]) => name === "Date")?.[1]?.value as DateConstructor;
    globals().Date = new Proxy(RealDate, {
        get: (target, property, receiver) =>
            property === "now" ? () => stubs.now : Reflect.get(target, property, receiver),
    });

    return stubs;
}

export function readBody(call: FetchCall): any {
    return JSON.parse(String(call.init?.body));
}

/** Lets the pending microtask queue drain, for paths that never settle a promise of their own. */
export async function tick(count = 2): Promise<void> {
    for (let i = 0; i < count; i++)
        await new Promise(resolve => setImmediate(resolve));
}
