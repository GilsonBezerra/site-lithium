import test from "node:test";
import assert from "node:assert/strict";
import { regionOf, mergeRates, normalizeCep, DEFAULT_RATES, UFS } from "./shipping";
import { generateOrderCode, normalizeOrderCode } from "./order-code";

test("toda UF do país tem região", () => {
  assert.equal(UFS.length, 27);
  for (const uf of UFS) assert.ok(regionOf(uf), uf);
  assert.equal(regionOf(" sp "), "SE");
  assert.equal(regionOf("AM"), "N");
  assert.equal(regionOf("XX"), null);
  assert.equal(regionOf(""), null);
});

test("valores salvos sobrescrevem os padrões e o resto fica", () => {
  const rates = mergeRates([{ region: "SE", price: "19.90" }, { region: "ZZ", price: 1 }]);
  assert.equal(rates.SE, 19.9);
  assert.equal(rates.N, DEFAULT_RATES.N);
  assert.equal(Object.keys(rates).length, 5);
});

test("CEP aceita com ou sem traço, recusa o resto", () => {
  assert.equal(normalizeCep("01310-100"), "01310100");
  assert.equal(normalizeCep("01310100"), "01310100");
  for (const v of ["0131010", "abc", "", null, 1310100]) assert.equal(normalizeCep(v), null, String(v));
});

test("código do pedido tem formato fixo e volta igual depois de normalizado", () => {
  for (let i = 0; i < 200; i++) {
    const code = generateOrderCode();
    assert.match(code, /^LI-[2-9A-HJKMNP-Z]{6}$/);
    assert.equal(normalizeOrderCode(code.toLowerCase()), code);
    assert.equal(normalizeOrderCode(code.replace("-", " ")), code);
  }
  for (const v of ["LI-123", "LI-ABCDE0", "", null, "LI-ABCDEFG"]) assert.equal(normalizeOrderCode(v), null, String(v));
});
