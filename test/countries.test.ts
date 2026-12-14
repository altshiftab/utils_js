import assert from "node:assert/strict";
import {test} from "node:test";

import {countryCodes, countryName, countryOptions, isCountryCode} from "../src/countries/countries.js";

// The list is ISO 3166-1's 249 codes and Kosovo's, each once, in order, and each one the runtime
// knows a name for: a code mistyped into one no country has would be named by itself.
test("the country codes", () => {
    assert.equal(countryCodes.length, 250, "ISO 3166-1's 249 and XK");
    assert.equal(new Set(countryCodes).size, countryCodes.length, "each once");
    assert.deepEqual([...countryCodes].sort(), countryCodes, "in order");
    const names = new Intl.DisplayNames(["en"], {type: "region"});
    for (const code of countryCodes) {
        assert.match(code, /^[A-Z]{2}$/, code);
        assert.notEqual(names.of(code), code, `${code} has a name`);
    }
});

test("isCountryCode", () => {
    const testCases = [
        {name: "a country", code: "IN", expected: true},
        {name: "a territory", code: "AX", expected: true},
        {name: "Kosovo", code: "XK", expected: true},
        {name: "lower case", code: "in", expected: false},
        {name: "a group of countries", code: "EU", expected: false},
        {name: "unknown", code: "ZZ", expected: false},
        {name: "three letters", code: "IND", expected: false},
        {name: "nothing", code: "", expected: false},
    ];
    for (const testCase of testCases)
        assert.equal(isCountryCode(testCase.code), testCase.expected, testCase.name);
});

test("countryName", () => {
    const testCases = [
        {name: "in English", code: "IN", locale: "en", expected: "India"},
        {name: "in Swedish", code: "IN", locale: "sv", expected: "Indien"},
        {name: "Kosovo", code: "XK", locale: "sv", expected: "Kosovo"},
        // Read back from storage, and not a country's: shown as it is, rather than as a group's name.
        {name: "not a country's", code: "EU", locale: "en", expected: "EU"},
        {name: "nothing", code: "", locale: "en", expected: ""},
    ];
    for (const testCase of testCases)
        assert.equal(countryName(testCase.code, testCase.locale), testCase.expected, testCase.name);
});

// Every country once, by its name in the locale, in that locale's order.
test("countryOptions", () => {
    const testCases = [
        {name: "English", locale: "en", india: "India", before: ["Sweden", "Switzerland"]},
        // Å sorts after Z in Swedish, and Åland with it.
        {name: "Swedish", locale: "sv", india: "Indien", before: ["Zimbabwe", "Åland"]},
    ];
    for (const testCase of testCases) {
        const options = countryOptions(testCase.locale);
        assert.deepEqual(options.map(option => option.code).sort(), [...countryCodes], `${testCase.name}: every country once`);
        assert.equal(options.find(option => option.code === "IN")?.name, testCase.india, `${testCase.name}: named`);
        const names = options.map(option => option.name);
        const [first, second] = testCase.before;
        assert.ok(names.indexOf(first) < names.indexOf(second), `${testCase.name}: ${first} before ${second}`);
    }
});
