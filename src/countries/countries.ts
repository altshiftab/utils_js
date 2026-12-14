// The countries a person may be of, or live in, by their ISO 3166-1 alpha-2 codes: every code the
// standard assigns, to a country or a territory alike, and Kosovo's XK, which it does not assign but
// which the EU, CLDR and the browsers use, and which a Kosovar passport is read as. A field that asks
// for one keeps the code, and names it in the reader's language where it is shown, so that what is
// stored does not depend on the language it was chosen in.
export const countryCodes: readonly string[] = [
    "AD", "AE", "AF", "AG", "AI", "AL", "AM", "AO", "AQ", "AR", "AS", "AT", "AU", "AW", "AX", "AZ",
    "BA", "BB", "BD", "BE", "BF", "BG", "BH", "BI", "BJ", "BL", "BM", "BN", "BO", "BQ", "BR", "BS",
    "BT", "BV", "BW", "BY", "BZ",
    "CA", "CC", "CD", "CF", "CG", "CH", "CI", "CK", "CL", "CM", "CN", "CO", "CR", "CU", "CV", "CW",
    "CX", "CY", "CZ",
    "DE", "DJ", "DK", "DM", "DO", "DZ",
    "EC", "EE", "EG", "EH", "ER", "ES", "ET",
    "FI", "FJ", "FK", "FM", "FO", "FR",
    "GA", "GB", "GD", "GE", "GF", "GG", "GH", "GI", "GL", "GM", "GN", "GP", "GQ", "GR", "GS", "GT",
    "GU", "GW", "GY",
    "HK", "HM", "HN", "HR", "HT", "HU",
    "ID", "IE", "IL", "IM", "IN", "IO", "IQ", "IR", "IS", "IT",
    "JE", "JM", "JO", "JP",
    "KE", "KG", "KH", "KI", "KM", "KN", "KP", "KR", "KW", "KY", "KZ",
    "LA", "LB", "LC", "LI", "LK", "LR", "LS", "LT", "LU", "LV", "LY",
    "MA", "MC", "MD", "ME", "MF", "MG", "MH", "MK", "ML", "MM", "MN", "MO", "MP", "MQ", "MR", "MS",
    "MT", "MU", "MV", "MW", "MX", "MY", "MZ",
    "NA", "NC", "NE", "NF", "NG", "NI", "NL", "NO", "NP", "NR", "NU", "NZ",
    "OM",
    "PA", "PE", "PF", "PG", "PH", "PK", "PL", "PM", "PN", "PR", "PS", "PT", "PW", "PY",
    "QA",
    "RE", "RO", "RS", "RU", "RW",
    "SA", "SB", "SC", "SD", "SE", "SG", "SH", "SI", "SJ", "SK", "SL", "SM", "SN", "SO", "SR", "SS",
    "ST", "SV", "SX", "SY", "SZ",
    "TC", "TD", "TF", "TG", "TH", "TJ", "TK", "TL", "TM", "TN", "TO", "TR", "TT", "TV", "TW", "TZ",
    "UA", "UG", "UM", "US", "UY", "UZ",
    "VA", "VC", "VE", "VG", "VI", "VN", "VU",
    "WF", "WS",
    "XK",
    "YE", "YT",
    "ZA", "ZM", "ZW",
];

const known = new Set(countryCodes);

/** Whether the code is one of countryCodes, as they are written: upper case. */
export function isCountryCode(code: string): boolean {
    return known.has(code);
}

/** A country as a field offers it: its code, and its name in the reader's language. */
export interface CountryOption {
    code: string;
    name: string;
}

/**
 * The country's name in the locale given, or in the runtime's own without one; the code itself for
 * one the runtime has no name for, and for one that is not a country's at all, so that a value read
 * back from storage is shown as it is rather than as something else.
 */
export function countryName(code: string, locale?: string): string {
    if (!isCountryCode(code))
        return code;
    return new Intl.DisplayNames(locale === undefined ? undefined : [locale], {type: "region"}).of(code) ?? code;
}

/**
 * Every country, named in the locale given and in its alphabetical order, as a list to choose one
 * from is read: Sverige among the S's in Swedish, Sweden in English.
 */
export function countryOptions(locale?: string): CountryOption[] {
    const locales = locale === undefined ? undefined : [locale];
    const names = new Intl.DisplayNames(locales, {type: "region"});
    const collator = new Intl.Collator(locales);
    return countryCodes
        .map(code => ({code, name: names.of(code) ?? code}))
        .sort((a, b) => collator.compare(a.name, b.name));
}
