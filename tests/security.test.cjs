const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const apiSource = fs.readFileSync(path.join(root, "static/js/api.js"), "utf8");
const windowStub = { MC_LEIS: "https://leis.tecnocivismo.com.br" };
vm.runInNewContext(apiSource, { window: windowStub, URL });
const MC = windowStub.MC;

test("escapa texto potencialmente ativo antes de interpolar em HTML", () => {
  assert.equal(MC.esc('<img src=x onerror="alert(1)">'), "&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
});

test("fontes externas aceitam apenas HTTPS sem credenciais", () => {
  assert.equal(MC.externalUrl("https://example.org/fonte"), "https://example.org/fonte");
  for (const value of [
    "javascript:alert(1)",
    "http://example.org",
    "//example.org/fonte",
    "https://usuario:senha@example.org/fonte",
    "not a URL"
  ]) {
    assert.equal(MC.externalUrl(value), null, value);
  }
});

test("IDs de foto precisam ser inteiros positivos seguros", () => {
  assert.equal(MC.fotoUrl(42), "/api/mapa/fotos/42");
  for (const id of [0, -1, 1.5, "01", "1/../../x", "9007199254740992", ""]) {
    assert.equal(MC.fotoUrl(id), null, String(id));
  }
});

test("capa aceita somente a rota local de foto com ID validado", () => {
  assert.equal(MC.capaUrl("/api/mapa/fotos/23"), "/api/mapa/fotos/23");
  for (const value of [
    "https://evil.example/foto.jpg",
    "//evil.example/foto.jpg",
    "/api/mapa/fotos/0",
    "/api/mapa/fotos/23?next=https://evil.example",
    "/api/mapa/fotos/../23"
  ]) {
    assert.equal(MC.capaUrl(value), null, value);
  }
});

test("URLs legislativas aceitam slugs simples e recusam traversal", () => {
  assert.equal(MC.leisUrl("PL_10-2025"), "https://leis.tecnocivismo.com.br/proposicoes/PL_10-2025/");
  assert.equal(MC.leisUrl("../admin"), "https://leis.tecnocivismo.com.br/proposicoes/");
  assert.equal(MC.leisUrl('x" onmouseover="alert(1)'), "https://leis.tecnocivismo.com.br/proposicoes/");
});

test("seed demonstrativo nunca marca registros de exemplo como publicados", () => {
  const seed = fs.readFileSync(path.join(root, "sql/seed_exemplo.sql"), "utf8");
  const casos = seed.match(/^\('MC-\d{4}'.*$/gm) || [];
  const eventos = seed.match(/^SELECT id, .* FROM mapa_problemas WHERE codigo = 'MC-\d{4}';$/gm) || [];
  const acoesVinculadas = seed.match(/^\s*'.*, id, 0$/gm) || [];
  const opinioes = seed.match(/^SELECT '.*id, NULL, 0$/gm) || [];
  assert.equal(casos.length, 8);
  assert.ok(casos.every((line) => /, 0\)[;,]?$/.test(line)));
  assert.equal(eventos.length, 19);
  assert.ok(eventos.every((line) => /, 0 FROM mapa_problemas /.test(line)));
  assert.equal(acoesVinculadas.length, 3);
  assert.match(seed, /'A lista dos pontos trocados ainda não foi publicada\.', NULL, 0\);/);
  assert.equal(opinioes.length, 6);
  assert.match(seed, /DELETE FROM mapa_opinioes\s+WHERE fonte_url LIKE 'https:\/\/exemplo\.invalid\/%';/);
  assert.match(seed, /DELETE FROM mapa_acoes\s+WHERE fonte_url LIKE 'https:\/\/exemplo\.invalid\/%';/);
});

test("robots.txt anuncia sitemaps no domínio canônico do Mapa", () => {
  const robots = fs.readFileSync(path.join(root, "static/robots.txt"), "utf8");
  assert.match(robots, /^Sitemap: https:\/\/mapa-cidadao\.tecnocivismo\.com\.br\/sitemap\.xml$/m);
  assert.match(robots, /^Sitemap: https:\/\/mapa-cidadao\.tecnocivismo\.com\.br\/sitemap-casos\.xml$/m);
  assert.doesNotMatch(robots, /pinheiro-ma\.pages\.dev/);
});
