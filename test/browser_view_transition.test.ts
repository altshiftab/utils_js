import assert from "node:assert/strict";
import {afterEach, test} from "node:test";

import {updateWithViewTransition, viewTransitionSettled} from "../src/browser/view_transition.js";
import {installStubs, type Stubs} from "./browser_stubs.js";

let stubs: Stubs | null = null;

afterEach(() => {
    stubs?.restore();
    stubs = null;
});

test("the update runs inside a transition when one is available", async () => {
    stubs = installStubs({viewTransitions: true});

    let updated = false;
    await updateWithViewTransition(() => void (updated = true));

    assert.equal(updated, true);
    assert.equal(stubs.transitionCount, 1);
});

test("the update runs directly when the API is missing", async () => {
    stubs = installStubs({viewTransitions: false});

    let updated = false;
    await updateWithViewTransition(() => void (updated = true));

    assert.equal(updated, true);
    assert.equal(stubs.transitionCount, 0);
});

test("reduced motion skips the transition", async () => {
    stubs = installStubs({viewTransitions: true, reducedMotion: true});

    let updated = false;
    await updateWithViewTransition(() => void (updated = true));

    assert.equal(updated, true);
    assert.equal(stubs.transitionCount, 0);
});

test("an asynchronous update is awaited", async () => {
    stubs = installStubs({viewTransitions: true});

    let resolved = false;
    await updateWithViewTransition(async () => {
        await new Promise(resolve => setImmediate(resolve));
        resolved = true;
    });

    assert.equal(resolved, true);
});

// A transition is settled once it has ended, however it ended: what waits for it -- a modal dialog --
// waits for the one running, and for one started while it waited, and not at all where none runs.
test("viewTransitionSettled waits for the transition running", async () => {
    stubs = installStubs({viewTransitions: true});

    let settled = false;
    const settle = () => viewTransitionSettled().then(() => void (settled = true));

    await settle();
    assert.equal(settled, true, "none running");

    let endFirst!: () => void;
    stubs.transitionFinished = new Promise<void>(resolve => endFirst = resolve);
    await updateWithViewTransition(() => undefined);
    settled = false;
    const waiting = settle();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(settled, false, "the update done, the transition still running");

    let failSecond!: (reason: unknown) => void;
    stubs.transitionFinished = new Promise<void>((_, reject) => failSecond = reject);
    await updateWithViewTransition(() => undefined);
    endFirst();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(settled, false, "another started while it waited");

    failSecond(new Error("skipped"));
    await waiting;
    assert.equal(settled, true, "ended, though by failing");
});

test("viewTransitionSettled does not wait where no transition is made", async () => {
    stubs = installStubs({viewTransitions: true, reducedMotion: true});

    await updateWithViewTransition(() => undefined);
    let settled = false;
    await viewTransitionSettled().then(() => void (settled = true));
    assert.equal(settled, true);
});
