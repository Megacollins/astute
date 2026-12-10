export const CURRENCIES = [
  { code: "usd", label: "US dollar", locale: "en-US" },
  { code: "eur", label: "Euro", locale: "de-DE" },
  { code: "gbp", label: "British pound", locale: "en-GB" },
  { code: "ngn", label: "Nigerian naira", locale: "en-NG" },
  { code: "inr", label: "Indian rupee", locale: "en-IN" },
  { code: "cad", label: "Canadian dollar", locale: "en-CA" },
  { code: "aud", label: "Australian dollar", locale: "en-AU" },
  { code: "brl", label: "Brazilian real", locale: "pt-BR" },
  { code: "php", label: "Philippine peso", locale: "en-PH" },
  { code: "zar", label: "South African rand", locale: "en-ZA" },
  { code: "jpy", label: "Japanese yen", locale: "ja-JP" },
] as const;

export type CurrencyCode = (typeof CURRENCIES)[number]["code"];

export function guessCurrency(): CurrencyCode {
  if (typeof navigator === "undefined") return "usd";
  const region = (navigator.language.split("-")[1] || "").toUpperCase();
  const map: Record<string, CurrencyCode> = {
    GB: "gbp", NG: "ngn", IN: "inr", CA: "cad", AU: "aud", BR: "brl", PH: "php", ZA: "zar", JP: "jpy",
    DE: "eur", FR: "eur", ES: "eur", IT: "eur", NL: "eur", IE: "eur", PT: "eur", BE: "eur", AT: "eur", FI: "eur",
  };
  return map[region] || "usd";
}

export function formatMoney(amount: number, currency: CurrencyCode, opts: { compact?: boolean } = {}) {
  const c = CURRENCIES.find((x) => x.code === currency) ?? CURRENCIES[0];
  const abs = Math.abs(amount);
  const digits = abs !== 0 && abs < 1 ? 2 : abs >= 1000 ? 0 : 2;
  return new Intl.NumberFormat(c.locale, {
    style: "currency",
    currency: currency.toUpperCase(),
    notation: opts.compact && abs >= 100_000 ? "compact" : "standard",
    minimumFractionDigits: opts.compact && abs >= 100_000 ? 0 : digits,
    maximumFractionDigits: opts.compact && abs >= 100_000 ? 1 : digits,
  }).format(amount);
}

export function formatTokenAmount(n: number) {
  const abs = Math.abs(n);
  if (abs >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
  if (abs >= 1e3) return n.toLocaleString("en-US", { maximumFractionDigits: 0 });
  if (abs >= 1) return n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  return n.toPrecision(3);
}

export function shortAddress(a: string, n = 4) {
  return a.length <= n * 2 + 1 ? a : `${a.slice(0, n)}…${a.slice(-n)}`;
}

/** Groups an address into blocks of four characters, the way people compare them. */
export function groupAddress(a: string) {
  return a.match(/.{1,4}/g) ?? [a];
}

export function ageFrom(iso: string | null | undefined, now = Date.now()) {
  if (!iso) return null;
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return null;
  const days = (now - t) / 86_400_000;
  if (days < 1) {
    const h = Math.max(1, Math.round(days * 24));
    return { days, label: `${h} hour${h === 1 ? "" : "s"}` };
  }
  if (days < 60) {
    const d = Math.round(days);
    return { days, label: `${d} day${d === 1 ? "" : "s"}` };
  }
  if (days < 730) return { days, label: `${Math.round(days / 30.4)} months` };
  return { days, label: `${(days / 365).toFixed(1)} years` };
}

export function formatDate(iso: string | number) {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}
