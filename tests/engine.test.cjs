'use strict';
/* Testes do motor (download/conta-comigo/js/engine.js): hash da senha,
   validação do backup e geradores de questões. Rodar: node --test tests/*.test.cjs */
const test = require('node:test');
const assert = require('node:assert/strict');
const nodeCrypto = require('crypto');
const { loadEngine } = require('./load-engine.cjs');

const E = loadEngine();
/* resultados cruzam de contexto via JSON (arrays de outro "realm" não são deepEqual) */
const j = (code) => JSON.parse(E.ev('JSON.stringify(' + code + ')'));

test('SHA-256 em JS puro bate com vetores conhecidos e com o node', () => {
  assert.equal(E.ev('ccSha256Hex("")'), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  assert.equal(E.ev('ccSha256Hex("abc")'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  for (const txt of ['a:picole', 'faca-ceia:çãõáéíóú123!@#', 'x'.repeat(200)]) {
    const want = nodeCrypto.createHash('sha256').update(txt, 'utf8').digest('hex');
    assert.equal(E.ev('ccSha256Hex(' + E.put('t', txt) + ')'), want, txt.slice(0, 20));
  }
});

test('PBKDF2 em JS puro bate com o node (inclui senha > 64 bytes e acentos)', () => {
  const cases = [['senha123', 'abc', 1], ['senha123', 'abc', 2], ['pão de queijo', '00ff', 1000], ['p'.repeat(100), 'sal', 50]];
  for (const [pw, salt, iter] of cases) {
    const want = nodeCrypto.pbkdf2Sync(pw, salt, iter, 32, 'sha256').toString('hex');
    assert.equal(E.ev('ccPbkdf2Hex(' + E.put('pw', pw) + ', ' + E.put('s', salt) + ', ' + iter + ')'), want, pw.slice(0, 12) + ' × ' + iter);
  }
});

test('senha nova: PBKDF2 com 600 mil rodadas via WebCrypto, confere certo e errado', async () => {
  const salt = E.ev('PASS.salt()');
  assert.match(salt, /^[0-9a-f]{32}$/);
  const h = await E.ev('PASS.hash("girafa7", ' + E.put('s', salt) + ')');
  assert.match(h, /^pbkdf2\$600000\$[0-9a-f]{64}$/);
  assert.equal(h.split('$')[2], nodeCrypto.pbkdf2Sync('girafa7', salt, 600000, 32, 'sha256').toString('hex'));
  assert.equal(await E.ev('PASS.verify("girafa7", __in.s, ' + E.put('h', h) + ')'), true);
  assert.equal(await E.ev('PASS.verify("girafa8", __in.s, __in.h)'), false);
  assert.equal(E.ev('PASS.needsUpgrade(__in.h)'), false);
});

test('senha antiga (SHA-256 de uma rodada) ainda entra e pede atualização', async () => {
  const legacy = nodeCrypto.createHash('sha256').update('abcd:1234').digest('hex');
  assert.equal(await E.ev('PASS.verify("1234", "abcd", ' + E.put('h', legacy) + ')'), true);
  assert.equal(await E.ev('PASS.verify("1235", "abcd", __in.h)'), false);
  assert.equal(E.ev('PASS.needsUpgrade(__in.h)'), true);
  // formatos estranhos não passam
  assert.equal(await E.ev('PASS.verify("1234", "abcd", "pbkdf2$99999999$' + 'a'.repeat(64) + '")'), false);
  assert.equal(await E.ev('PASS.verify("1234", "abcd", "<b>")'), false);
});

test('sem WebCrypto: fallback em JS com 100 mil rodadas, e o hash vale nos dois lados', async () => {
  const N = loadEngine({ subtle: false });
  const h = await N.ev('PASS.hash("girafa7", "sal1")');
  assert.match(h, /^pbkdf2\$100000\$[0-9a-f]{64}$/);
  assert.equal(h.split('$')[2], nodeCrypto.pbkdf2Sync('girafa7', 'sal1', 100000, 32, 'sha256').toString('hex'));
  assert.equal(await N.ev('PASS.verify("girafa7", "sal1", ' + N.put('h', h) + ')'), true);
  assert.equal(N.ev('PASS.needsUpgrade(__in.h)'), false); // aqui não há WebCrypto para subir
  assert.equal(E.ev('PASS.needsUpgrade(' + E.put('h', h) + ')'), true); // onde há, sobe para 600 mil
});

function backupWith(review, extra) {
  const p = Object.assign({ id: 'p1', name: 'Ana', avatar: '🦊', stars: 10, review }, extra || {});
  return JSON.stringify({ v: 2, updatedAt: 1, activeId: 'p1', profiles: [p], settings: { lang: 'pt' } });
}

test('backup com HTML nos cartões de revisão: o cartão é descartado', () => {
  const evil = '<meta http-equiv="refresh" content="0;url=https://example.com">';
  const review = [
    { m: 'comparar', lv: 3, f: { a: evil, b: 1 }, box: 1, due: '2020-01-01' },
    { m: 'sequencia', lv: 2, f: { s: '<a href=x>', d: 1 }, box: 1, due: '2020-01-01' },
    { m: 'historia', lv: 2, f: { op: '<i>', a: 1, b: 2, g: 0, k: 0, it: 0, ni: 0 }, box: 1, due: '2020-01-01' },
    { m: 'dinheiro', lv: 3, f: { kind: 'change', p: 5, v: '9<br>' }, box: 1, due: '2020-01-01' },
    { m: 'contar', lv: 1, f: { it: 99, n: 3 }, box: 1, due: '2020-01-01' },
    { m: 'contar', lv: 1, f: { it: 0, n: 1e9 }, box: 1, due: '2020-01-01' },
    { m: 'constructor', lv: 1, f: { a: 1 }, box: 1, due: '2020-01-01' },
    { m: 'somar', lv: 2, f: { it: 1, a: 2, b: 3 }, box: 2, due: '2020-01-01' }, // legítimo
  ];
  const d = j('parseDB(' + E.put('raw', backupWith(review)) + ')');
  assert.deepEqual(d.profiles[0].review, [{ m: 'somar', lv: 2, f: { it: 1, a: 2, b: 3 }, box: 2, due: '2020-01-01' }]);
});

test('cartão ruim que escape da validação vira uma questão comum, sem HTML', () => {
  const card = { m: 'comparar', lv: 3, f: { a: '<meta http-equiv="refresh" content="0">', b: 1 } };
  const q = j('makeFromCard(' + E.put('c', card) + ')');
  assert.doesNotMatch(q.visual, /meta|refresh/);
  assert.doesNotMatch(q.display, /</);
});

test('normalizeDB: chaves perigosas, tipos errados, tema e idioma fora da lista', () => {
  const raw = backupWith([], {
    levels: JSON.parse('{"somar": 3, "__proto__": {"x": 1}, "dividir": "<b>"}'),
    recent: { somar: 'abc', contar: [true, 0, 1] },
    lvl: { somar: { 1: { r: '<i>', w: 2 } }, contar: 'x' },
    today: { d: '2099-01-01', rounds: 0, done: false, modes: 'abc' },
    stickers: [0, 0, 3, -1, 999, '<b>'], ach: { a1: 1, 'a b': 1 },
    owned: { themes: ['classico', { x: 1 }], hats: 'x', pets: [] },
  }).replace('"settings":{"lang":"pt"}', '"settings":{"lang":"xx","theme":"x\\"]","volume":50}');
  const d = j('parseDB(' + E.put('raw', raw) + ')');
  const p = d.profiles[0];
  assert.deepEqual(p.levels, { somar: 3, dividir: 1 });
  assert.deepEqual(p.recent, { contar: [true, false, true] });
  assert.deepEqual(p.lvl, { somar: { 1: { r: 0, w: 2 } }, contar: {} });
  assert.deepEqual(p.today.modes, {});
  assert.deepEqual(p.stickers, [0, 3]);
  assert.deepEqual(p.ach, { a1: 1 });
  assert.deepEqual(p.owned, { themes: ['classico'], hats: [], pets: ['fox'] });
  assert.equal(d.settings.lang, 'pt'); // volta ao idioma do navegador simulado
  assert.equal(d.settings.theme, 'auto');
  assert.equal(d.settings.volume, 1);
});

test('backup e sync não levam a senha; importar mantém a senha do aparelho', () => {
  E.ev(`DB = parseDB(JSON.stringify({ v: 2, activeId: 'p1', profiles: [{ id: 'p1' }],
    settings: { passHash: 'pbkdf2$600000$${'a'.repeat(64)}', passSalt: 's', passHint: 'gato', passSetAt: 5, passTries: 1 } }))`);
  const out = j('shareableDB(DB)');
  for (const k of ['passHash', 'passSalt', 'passHint', 'passSetAt', 'passTries', 'passLockUntil']) assert.equal(k in out.settings, false, k);
  assert.equal(E.ev('DB.settings.passHint'), 'gato'); // o original não muda
  // backup antigo trazendo outra senha: vale a local
  const old = backupWith([]).replace('"settings":{"lang":"pt"}', '"settings":{"passHash":"' + 'b'.repeat(64) + '","passSalt":"x","passHint":"outra"}');
  const merged = j('keepLocalSecrets(parseDB(' + E.put('raw', old) + '), DB).settings');
  assert.equal(merged.passHint, 'gato');
  assert.equal(merged.passSalt, 's');
});

test('geradores: resposta entre as opções, opções únicas, e o cartão de revisão passa na validação', () => {
  const modes = ['contar', 'somar', 'subtrair', 'faltar', 'comparar', 'sequencia', 'dobrar', 'multiplicar', 'dividir', 'historia', 'dinheiro'];
  for (const lang of ['pt', 'en', 'es']) {
    E.ev('LANG = "' + lang + '"');
    for (const m of modes) {
      for (let lv = 1; lv <= 5; lv++) {
        for (let i = 0; i < 30; i++) {
          const q = j('GENS.' + m + '(' + lv + ')');
          const opts = q.options.map(String);
          assert.ok(opts.includes(String(q.answer)), m + ' nv' + lv + ': resposta fora das opções');
          assert.equal(new Set(opts).size, opts.length, m + ' nv' + lv + ': opções repetidas');
          assert.ok(opts.length >= 2 && opts.length <= 4, m + ' nv' + lv + ': ' + opts.length + ' opções');
          const back = j('cleanReviewF("' + m + '", ' + E.put('f', q.f) + ')');
          assert.deepEqual(back, q.f, m + ' nv' + lv + ': cartão legítimo recusado ' + JSON.stringify(q.f));
          const again = j('makeFromCard({ m: "' + m + '", lv: ' + lv + ', f: ' + JSON.stringify(q.f) + ' })');
          assert.equal(String(again.answer), String(q.answer), m + ' nv' + lv + ': revisão muda a resposta');
        }
      }
    }
  }
  E.ev('LANG = "pt"');
});

test('alto contraste: o antigo hc vira contrast (sim → on, não → segue o sistema)', () => {
  const s = (settings) => j('parseDB(' + E.put('raw', JSON.stringify({ v: 2, activeId: 'p1', profiles: [{ id: 'p1' }], settings })) + ').settings');
  assert.equal(s({ hc: true }).contrast, 'on');
  assert.equal(s({ hc: false }).contrast, 'auto');
  assert.equal(s({}).contrast, 'auto');
  assert.equal(s({ contrast: 'off', hc: true }).contrast, 'off');
  assert.equal(s({ contrast: '<x>' }).contrast, 'auto');
  assert.equal('hc' in s({ hc: true }), false);
});

/* ---------- regras de recompensa ---------- */
const profile = (extra) => j('Object.assign(newProfile("p1", "Ana", "🦊"), ' + JSON.stringify(extra || {}) + ')');
function run(code, p) {
  E.put('p', p);
  const out = JSON.parse(E.ev('JSON.stringify((function (p) { const r = ' + code + '; return { r, p }; })(__in.p))'));
  return out;
}

test('answerReward: estrelas, pontos por rapidez, chefe e combo', () => {
  const rw = (a) => j('answerReward(' + JSON.stringify(a) + ')');
  assert.deepEqual(rw({ firstTry: true, kind: 'normal', level: 2, speedRatio: 1, combo: 1 }), { stars: 2, combo: 0, points: 320 });
  assert.deepEqual(rw({ firstTry: true, kind: 'normal', level: 2, speedRatio: 0, combo: 5 }), { stars: 2, combo: 2, points: 200 });
  assert.deepEqual(rw({ firstTry: false, kind: 'normal', level: 3, speedRatio: 1, combo: 0 }), { stars: 1, combo: 0, points: 120 });
  assert.deepEqual(rw({ firstTry: true, kind: 'boss', level: 1, speedRatio: 0.5, combo: 2 }), { stars: 4, combo: 0, points: 260 });
  assert.equal(rw({ firstTry: true, kind: 'duel', level: 5, speedRatio: 1, combo: 1 }).points, 0);
  assert.equal(rw({ firstTry: true, kind: 'diag', level: 5, speedRatio: 1, combo: 1 }).points, 0);
  assert.equal(rw({ firstTry: true, kind: 'normal', level: 9, speedRatio: 7, combo: 1 }).points, 800); // nível e rapidez limitados
});

test('scoreCorrect / scoreWrong: estatísticas do perfil e pausa a cada 3 erros', () => {
  let o = run('scoreCorrect(p, { firstTry: true, kind: "normal", level: 1, speedRatio: 0, combo: 5, mode: "dividir" })', profile({ fatigue: 2, bestCombo: 3 }));
  assert.equal(o.p.stars, 4); assert.equal(o.p.points, 100); assert.equal(o.p.firsts, 1); assert.equal(o.p.rights, 1);
  assert.equal(o.p.fatigue, 0); assert.equal(o.p.bestCombo, 5); assert.equal(o.p.firstDiv, true);
  o = run('[scoreWrong(p), scoreWrong(p), scoreWrong(p)]', profile());
  assert.deepEqual(o.r, [false, false, true]); assert.equal(o.p.wrongs, 3);
});

test('missões: avançam pelo evento certo e pagam 3 ⭐ uma vez só', () => {
  const p = profile({ missions: { d: 'x', list: [{ id: 'rounds2', p: 1, done: false }, { id: 'first5', p: 0, done: false }] } });
  let o = run('advanceMissions(p, "round").map((d) => d.id)', p);
  assert.deepEqual(o.r, ['rounds2']); assert.equal(o.p.stars, 3); assert.equal(o.p.missionsDone, 1);
  o = run('advanceMissions(p, "round").length', o.p);
  assert.equal(o.r, 0); assert.equal(o.p.stars, 3);
});

test('conquistas: em ordem, e as estrelas de uma já contam para a próxima', () => {
  const o = run('unlockAchievements(p)', profile({ stars: 45, rounds: 10 }));
  assert.deepEqual(o.r, ['a1', 'a2', 'a4']); // 45 + 5 (a1) = 50 libera a2 na mesma passada
  assert.equal(o.p.stars, 60);
});

test('finishRound: ofensiva, meta do dia, chefe, persistência, baú e recordes', () => {
  const now = 'new Date(2026, 9, 28, 12)';
  const base = { lastPlay: '2026-10-27', streak: 2, rounds: 4, today: { d: '2026-10-28', rounds: 2, done: false, modes: {} } };
  let o = run('finishRound(p, { kind: "normal", mode: "somar", firsts: 4, wrongs: 1, total: 5, points: 900 }, { goalRounds: 3, now: ' + now + ' })', profile(base));
  assert.equal(o.p.streak, 3); assert.equal(o.p.lastPlay, '2026-10-28');
  assert.equal(o.r.goalStars, 5); assert.equal(o.p.today.done, true);
  assert.equal(o.r.boss, 'boss_ready'); assert.equal(o.p.bossReady, true);  // 5ª rodada
  assert.equal(o.p.persistRounds, 1);
  assert.equal(o.r.chest, 3); assert.equal(o.p.chests[3], 1);                  // 3 dias seguidos
  assert.equal(o.r.newRecord, true); assert.equal(o.p.bestPts.somar, 900);
  assert.ok(o.r.achs.includes('a13'));                                         // persistência vale na mesma rodada
  assert.equal(o.p.weeks.length, 1); assert.equal(o.p.weeks[0].rights, 4);
  // ofensiva quebrada volta a 1; chefe vencido com 70% de primeira
  o = run('finishRound(p, { kind: "boss", firsts: 7, wrongs: 3, total: 10, points: 50 }, { goalRounds: 0, now: ' + now + ' })', profile({ lastPlay: '2026-10-20', streak: 9 }));
  assert.equal(o.p.streak, 1); assert.equal(o.r.boss, 'boss_win'); assert.equal(o.p.bossWon, true); assert.ok(o.r.achs.includes('a7'));
});

test('finishRound: recorde do Contra o Tempo já libera a medalha de 10 acertos', () => {
  const o = run('finishRound(p, { kind: "tempo", firsts: 12, wrongs: 0, total: 9999, points: 0 }, { goalRounds: 0 })', profile({ bestSurvive: 8 }));
  assert.deepEqual(o.r.survive, { n: 12, record: true });
  assert.equal(o.p.bestSurvive, 12);
  assert.ok(o.r.achs.includes('a18'));
});

test('finishRound: avaliação define o nível de todos os modos', () => {
  const o = run('finishRound(p, { kind: "diag", firsts: 5, wrongs: 3, total: 8, points: 0, diagOK: 5 }, {})', profile());
  assert.equal(o.r.diagLevel, 3); assert.equal(o.p.assessed, true);
  assert.equal(o.p.levels.somar, 3); assert.equal(o.p.levels.mistar, undefined);
});

test('baú: 10 ⭐ por dia do marco e uma figurinha que faltava', () => {
  const o = run('openChestReward(p, 7)', profile({ stickers: [0, 1, 2] }));
  assert.equal(o.r.stars, 70); assert.equal(o.p.stars, 70 + 5 * o.r.achs.length);
  assert.ok(o.r.sticker > 2 && o.p.stickers.includes(o.r.sticker));
});

/* ---------- apps Capacitor (Android e iOS): backup e botão Voltar ---------- */
function fakeCapacitor(opts) {
  const o = opts || {};
  const calls = [];
  const listeners = {};
  const cap = {
    isNativePlatform: () => true,
    isPluginAvailable: (n) => !(o.missing || []).includes(n),
    Plugins: {
      Filesystem: { writeFile: (a) => { calls.push(['writeFile', a]); return Promise.resolve({ uri: 'file:///cache/' + a.path }); } },
      Share: { share: (a) => { calls.push(['share', a]); return o.cancel ? Promise.reject(new Error('Share canceled')) : Promise.resolve({}); } },
      App: {
        addListener: (ev, cb) => { listeners[ev] = cb; return Promise.resolve({ remove() {} }); },
        minimizeApp: () => { calls.push(['minimize']); return Promise.resolve(); },
        exitApp: () => { calls.push(['exit']); return Promise.resolve(); },
      },
    },
  };
  return { cap, calls, listeners };
}

test('backup no app: grava no cache e entrega à folha de compartilhar', async () => {
  const f = fakeCapacitor();
  const E = loadEngine({ capacitor: f.cap });
  const ok = await E.ev('saveTextFile("conta-comigo-backup-2026-10-28.json", "{\\"v\\":2}", "Guardar")');
  assert.equal(ok, true);
  assert.deepEqual(JSON.parse(JSON.stringify(f.calls[0])), ['writeFile', { path: 'conta-comigo-backup-2026-10-28.json', data: '{"v":2}', directory: 'CACHE', encoding: 'utf8' }]);
  assert.equal(f.calls[1][0], 'share');
  assert.deepEqual(JSON.parse(JSON.stringify(f.calls[1][1].files)), ['file:///cache/conta-comigo-backup-2026-10-28.json']);
  assert.equal(f.calls[1][1].dialogTitle, 'Guardar');
});

test('backup no app: cancelar a folha de compartilhar resolve false', async () => {
  const f = fakeCapacitor({ cancel: true });
  const E = loadEngine({ capacitor: f.cap });
  assert.equal(await E.ev('saveTextFile("b.json", "{}")'), false);
});

test('backup no app sem os plugins de arquivo: não usa Share pela metade', () => {
  const f = fakeCapacitor({ missing: ['Share'] });
  const E = loadEngine({ capacitor: f.cap });
  assert.equal(E.ev('!!NATIVE_FS && !NATIVE_SHARE'), true);
  // cai no download comum, que neste contexto sem DOM falha e resolve false
  return E.ev('saveTextFile("b.json", "{}")').then((ok) => { assert.equal(ok, false); assert.equal(f.calls.length, 0); });
});

test('Voltar do Android: a página trata, volta uma página ou minimiza o app', () => {
  const f = fakeCapacitor();
  const E = loadEngine({ capacitor: f.cap });
  let handled = true;
  E.ctx.__handler = () => handled;
  E.ev('onNativeBack(() => __handler())');
  const back = f.listeners.backButton;
  assert.equal(typeof back, 'function');
  back({ canGoBack: false });
  assert.equal(f.calls.length, 0, 'a página tratou: nada mais acontece');
  handled = false;
  back({ canGoBack: true });
  assert.equal(E.ctx.__backs, 1, 'painel → jogo: history.back()');
  back({ canGoBack: false });
  assert.deepEqual(f.calls, [['minimize']], 'no início: minimiza');
});

test('fora do app o Voltar nativo não é registrado', () => {
  const E = loadEngine();
  assert.equal(E.ev('onNativeBack(() => true); IN_NATIVE_APP'), false);
});

test('Contar marca que a quantidade é a pergunta; Comparar mantém A, B, = na ordem', () => {
  const c = j('genContar(2)');
  assert.equal(c.countQuest, true, 'a descrição da cena não pode dar o total');
  for (let i = 0; i < 30; i++) {
    const q = j('genComparar(3)');
    assert.deepEqual(q.options, ['A', 'B', '='], 'o nível 3 mostra os três botões na mesma ordem');
    assert.equal(j('genComparar(1)').options.length, 2);
  }
});

test('modesPlayed: conta só modos que existem e usa o total de MODES (nunca passa de 12)', () => {
  const total = E.ev('Object.keys(MODES).length');
  const p = E.put('pl', { contar: 1, somar: 3, naoExiste: 9, __proto__x: 1 });
  assert.deepEqual(j('modesPlayed({ played: ' + p + ' })'), { n: 2, total });
  assert.deepEqual(j('modesPlayed({ played: {} })'), { n: 0, total });
});

test('balão: fica mais tempo sem voz e respeita o tempo extra dos responsáveis', () => {
  const ms = (g) => E.ev('bubbleMs(' + E.put('g', g) + ')');
  assert.equal(ms({}), 2400, 'com voz: o padrão de sempre');
  assert.equal(ms({ mute: true }), 6000, 'mudo: o balão é a única legenda');
  assert.equal(ms({ voiceOn: false }), 6000);
  assert.equal(ms({ timeScale: 2 }), 4800);
  assert.equal(ms({ mute: true, timeScale: 9 }), 18000, 'o fator para em 3');
});

test('moeda: pela região do aparelho, e só moedas quando não dá para saber', () => {
  const cur = (tags) => E.ev('currencyFromTags(' + E.put('tg', tags) + ')');
  assert.equal(cur(['pt-BR']), 'BRL');
  assert.equal(cur(['pt-PT']), 'EUR');
  assert.equal(cur(['en-US']), 'USD');
  assert.equal(cur(['en-GB']), 'GBP');
  assert.equal(cur(['es-MX']), 'MXN');
  assert.equal(cur(['es-ES']), 'EUR');
  assert.equal(cur(['en-AU']), 'GENERIC', 'região fora da lista: não chuta moeda');
  assert.equal(cur(['en']), 'GENERIC');
  assert.equal(cur(['es']), 'GENERIC');
  assert.equal(cur(['pt']), 'BRL');
  assert.equal(cur(['en', 'pt-BR']), 'BRL', 'a primeira tag com região manda');
});

test('moeda: o texto e a pergunta do modo Dinheiro usam a moeda escolhida, nos três idiomas', () => {
  const dinheiro = (lang, cur, f) => {
    const e = loadEngine({ lang });
    e.ev('DB.settings.lang = ' + JSON.stringify(lang) + '; DB.settings.currency = ' + JSON.stringify(cur) + '; LANG = ' + JSON.stringify(lang));
    return JSON.parse(e.ev('JSON.stringify(genDinheiro(3, ' + JSON.stringify(f) + '))'));
  };
  const c5 = { kind: 'coins5', c5: 2, c1: 3 };
  assert.equal(dinheiro('pt', 'BRL', c5).display, 'R$ ?');
  assert.equal(dinheiro('en', 'USD', c5).display, '$ ?');
  assert.equal(dinheiro('es', 'EUR', c5).display, '€ ?');
  assert.equal(dinheiro('pt', 'GENERIC', c5).display, '🪙 ?');
  assert.match(dinheiro('pt', 'EUR', c5).tts, /5 euros/);
  assert.match(dinheiro('en', 'GBP', { kind: 'coins', n: 3 }).tts, /How many pounds/);
  assert.match(dinheiro('es', 'MXN', { kind: 'change', p: 12, v: 20 }).tts, /pesos/);
  assert.match(dinheiro('pt', 'GENERIC', { kind: 'change', p: 12, v: 20 }).tts, /moedas/);
  for (const l of ['pt', 'en', 'es']) assert.doesNotMatch(dinheiro(l, 'USD', c5).tts, /\{m\}|reais|reales/, 'sem sobra de {m} nem de real fixo');
});

test('moeda: backup com valor estranho volta para automática', () => {
  const bad = E.put('d', { v: 2, activeId: 'p1', profiles: [{ id: 'p1', name: 'A' }], settings: { currency: '<img src=x onerror=alert(1)>' } });
  assert.equal(j('parseDB(JSON.stringify(' + bad + ')).settings.currency'), 'auto');
  const ok = E.put('d2', { v: 2, activeId: 'p1', profiles: [{ id: 'p1', name: 'A' }], settings: { currency: 'EUR' } });
  assert.equal(j('parseDB(JSON.stringify(' + ok + ')).settings.currency'), 'EUR');
});

test('espanhol: região do aparelho, idioma pedido à voz e palavra do troco', () => {
  const reg = (tags) => E.ev('esRegionFromTags(' + E.put('tg', tags) + ')');
  assert.equal(reg(['es-MX']), 'MX');
  assert.equal(reg(['en-US', 'es-419']), '419');
  assert.equal(reg(['es']), '');
  assert.equal(reg(['pt-BR']), '');
  const falar = (lang) => loadEngine({ lang }).ev('speechLang("es")');
  assert.equal(falar('es-ES'), 'es-ES');
  assert.equal(falar('es-MX'), 'es-MX');
  assert.equal(falar('es-AR'), 'es-MX', 'o motor do app não tem es-AR: cai na voz latino-americana');
  assert.equal(falar('es-US'), 'es-US');
  assert.equal(falar('es'), 'es-MX', 'sem região: a maioria dos falantes é latino-americana');
  assert.equal(loadEngine({ lang: 'pt-BR' }).ev('speechLang("pt")'), 'pt-BR');
  assert.equal(loadEngine({ lang: 'en-GB' }).ev('speechLang("en")'), 'en-US');
  const troco = (lang) => loadEngine({ lang }).ev('esChangeWord()');
  assert.equal(troco('es-AR'), 'vuelto');
  assert.equal(troco('es-CL'), 'vuelto');
  assert.equal(troco('es-MX'), 'cambio');
  assert.equal(troco('es-ES'), 'cambio');
});

test('espanhol: a voz da região do aparelho vence, e voz robótica não ganha por região', () => {
  const escolhe = (lang, vozes) => {
    const e = loadEngine({ lang });
    e.ev('DB.settings.lang = "es"; TTS.voices = ' + e.put('v', vozes));
    return e.ev('TTS.pickVoice("es").name');
  };
  const mx = { name: 'Google español de México', lang: 'es-MX', voiceURI: 'mx', localService: false };
  const es = { name: 'Google español', lang: 'es-ES', voiceURI: 'es', localService: false };
  const us = { name: 'Google español de Estados Unidos', lang: 'es-US', voiceURI: 'us', localService: false };
  assert.equal(escolhe('es-MX', [es, mx]), mx.name);
  assert.equal(escolhe('es-ES', [mx, es]), es.name);
  assert.equal(escolhe('es-AR', [es, us]), us.name, 'sem es-AR: a latino-americana mais próxima, não a da Espanha');
  assert.equal(escolhe('es-MX', [es]), es.name, 'sem voz da região: usa a que existe');
  const robo = { name: 'eSpeak es-419', lang: 'es-419', voiceURI: 'e', localService: true };
  assert.equal(escolhe('es-MX', [robo, es]), es.name, 'a voz robótica da região não passa a natural de outra');
});

test('espanhol: a pergunta do troco usa a palavra da região', () => {
  const troco = (lang) => {
    const e = loadEngine({ lang });
    e.ev('DB.settings.lang = "es"; DB.settings.currency = "GENERIC"; LANG = "es"');
    return JSON.parse(e.ev('JSON.stringify(genDinheiro(3, { kind: "change", p: 12, v: 20 }))')).tts;
  };
  assert.match(troco('es-AR'), /¿Cuál es el vuelto\?/);
  assert.match(troco('es-MX'), /¿Cuál es el cambio\?/);
  assert.doesNotMatch(troco('es-ES'), /\{c\}|vuelto/);
});

/* ---------- v2.7: cookies, voz e efeitos sonoros ---------- */
test('consentimento: sem escolha tudo o que é opcional fica desligado, e a escolha só vale neste aparelho', () => {
  E.ev(`DB = parseDB(JSON.stringify({ v: 2, activeId: 'p1', profiles: [{ id: 'p1' }], settings: {} }))`);
  assert.equal(E.ev('Consent.decided()'), false);
  assert.equal(E.ev('Consent.allows("essential")'), true);
  assert.equal(E.ev('Consent.allows("stats")'), false);
  assert.equal(E.ev('Consent.allows("track")'), false);
  E.ev('Consent.set(true, false)');
  assert.equal(E.ev('Consent.decided()'), true);
  assert.equal(E.ev('Consent.allows("stats")'), true);
  assert.equal(E.ev('Consent.allows("track")'), false);
  E.ev('Consent.rejectAll()');
  assert.equal(E.ev('Consent.allows("stats") || Consent.allows("track")'), false);
  E.ev('Consent.acceptAll()');
  assert.equal(E.ev('Consent.allows("stats") && Consent.allows("track")'), true);
  // nunca vai no backup nem na sincronização, e importar mantém a escolha local
  const out = j('shareableDB(DB)');
  for (const k of ['consentAt', 'consentStats', 'consentTrack']) assert.equal(k in out.settings, false, k);
  const incoming = 'JSON.parse(JSON.stringify({ v: 2, activeId: "p1", profiles: [{ id: "p1" }], settings: { consentAt: 1, consentStats: false, consentTrack: false } }))';
  const kept = j('keepLocalSecrets(parseDB(JSON.stringify(' + incoming + ')), DB).settings');
  assert.equal(kept.consentStats, true);
  assert.equal(kept.consentTrack, true);
});

test('consentimento: backup importado não consegue ligar rastreamento sem data de escolha', () => {
  const d = j(`parseDB(JSON.stringify({ v: 2, activeId: 'p1', profiles: [{ id: 'p1' }],
    settings: { consentAt: 0, consentStats: true, consentTrack: true } })).settings`);
  assert.equal(d.consentStats, false);
  assert.equal(d.consentTrack, false);
  const bad = j(`parseDB(JSON.stringify({ v: 2, activeId: 'p1', profiles: [{ id: 'p1' }],
    settings: { consentAt: 'x', consentStats: 'sim', consentTrack: 1 } })).settings`);
  assert.equal(bad.consentAt, 0);
  assert.equal(bad.consentStats, false);
  assert.equal(bad.consentTrack, false);
  const ok = j(`parseDB(JSON.stringify({ v: 2, activeId: 'p1', profiles: [{ id: 'p1' }],
    settings: { consentAt: 5, consentStats: true, consentTrack: 'sim' } })).settings`);
  assert.equal(ok.consentStats, true);
  assert.equal(ok.consentTrack, false);
});

test('voz: quem nunca mexeu nos controles recebe o tom natural novo; escolha própria fica', () => {
  const s = (o) => j(`parseDB(JSON.stringify({ v: 2, activeId: 'p1', profiles: [{ id: 'p1' }], settings: ${JSON.stringify(o)} })).settings`);
  const old = s({ vRate: 0.95, vPitch: 1.15 });
  assert.equal(old.vRate, E.ev('VOICE_RATE'));
  assert.equal(old.vPitch, E.ev('VOICE_PITCH'));
  assert.ok(old.vPitch < 1.1, 'o tom padrão não pode voltar a soar fino');
  const mine = s({ vRate: 0.8, vPitch: 1.3 });
  assert.equal(mine.vRate, 0.8);
  assert.equal(mine.vPitch, 1.3);
});

test('voz: frases ganham tipo (pergunta, exclamação, afirmação) para a entonação', () => {
  const seg = j('TTS.segments("Quanto é 2 mais 3? Muito bem! Vamos lá.")');
  assert.deepEqual(seg.map((x) => x.kind), ['q', 'e', 's']);
  assert.ok(seg.every((x) => x.pause > 0 && x.pause <= 380));
});

test('voz: sem rede, voz que depende de internet perde para a instalada no aparelho', () => {
  const net = { name: 'Google português do Brasil', voiceURI: 'pt-br-x-abc-network', lang: 'pt-BR', localService: false };
  const loc = { name: 'Voz do aparelho', voiceURI: 'pt-br-x-abc-local', lang: 'pt-BR', localService: true };
  const score = (v) => E.ev('TTS.scoreVoice(' + E.put('v', v) + ')');
  E.ctx.navigator.onLine = true;
  const onlineGap = score(net) - score(loc);
  E.ctx.navigator.onLine = false;
  try { assert.ok(score(loc) > score(net), 'offline: a local vence'); }
  finally { delete E.ctx.navigator.onLine; }
  assert.ok(onlineGap > -80, 'o corte só vale offline');
});

test('efeitos sonoros: tocam notas, respeitam mudo e o interruptor de efeitos, nunca estouram', () => {
  let starts = 0;
  const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} });
  const node = () => ({ connect() {}, gain: param(), frequency: param(), detune: param(), Q: param(), threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(), start() { starts++; }, stop() {} });
  class FakeAudio {
    constructor() { this.currentTime = 0; this.sampleRate = 8000; this.state = 'running'; this.destination = {}; }
    createGain() { return node(); } createOscillator() { return node(); } createBiquadFilter() { return node(); }
    createDynamicsCompressor() { return node(); } createConvolver() { return node(); } createBufferSource() { return node(); }
    createBuffer(ch, n) { const d = new Float32Array(n); return { getChannelData: () => d }; }
    resume() {}
  }
  E.ctx.window.AudioContext = FakeAudio;
  E.ev(`DB = parseDB(JSON.stringify({ v: 2, activeId: 'p1', profiles: [{ id: 'p1' }], settings: {} }))`);
  E.ev('ensureAudio()');
  const all = ['tap', 'correct', 'wrong', 'star', 'fanfare', 'cash'];
  for (const k of all) { starts = 0; E.ev('SFX.' + k + '()'); assert.ok(starts > 0, k + ' deve tocar'); }
  for (let i = 0; i < 20; i++) all.forEach((k) => E.ev('SFX.' + k + '()')); // sem exceções em rajada
  E.ev('G().mute = true'); starts = 0; all.forEach((k) => E.ev('SFX.' + k + '()'));
  assert.equal(starts, 0, 'mudo não toca');
  E.ev('G().mute = false; G().sfxOn = false'); starts = 0; all.forEach((k) => E.ev('SFX.' + k + '()'));
  assert.equal(starts, 0, 'efeitos desligados não tocam');
  E.ev('G().sfxOn = true');
});

/* ---------- v2.7.1: nome padrão e nomes dos objetos no idioma do jogo ---------- */
test('nome padrão sai no idioma do jogo; nome escolhido nunca muda', () => {
  const name = (lang, n) => { E.ev('LANG = "' + lang + '"'); return E.ev('pName(' + E.put('p', { name: n }) + ')'); };
  assert.equal(name('pt', 'Jogador'), 'Jogador');
  assert.equal(name('en', 'Jogador'), 'Player');
  assert.equal(name('es', 'Jogador'), 'Jugador');
  assert.equal(name('en', ''), 'Player');
  assert.equal(name('en', 'Bia'), 'Bia');
  E.ev('LANG = "pt"');
});

test('objetos: histórias e dicas usam o nome e o gênero do idioma do jogo', () => {
  const word = (lang, i, n) => { E.ev('LANG = "' + lang + '"'); return E.ev('itemWord(ITEMS[' + i + '], ' + n + ')'); };
  const fem = (lang, i) => { E.ev('LANG = "' + lang + '"'); return E.ev('itemFem(ITEMS[' + i + '])'); };
  assert.equal(word('pt', 0, 3), 'maçãs');
  assert.equal(word('en', 0, 3), 'apples');
  assert.equal(word('en', 0, 1), 'apple');
  assert.equal(word('es', 6, 2), 'galletas');
  assert.equal(fem('pt', 1), false); // morango
  assert.equal(fem('es', 1), true);  // fresa
  const all = j('ITEMS.map((it) => [it.en && it.en.length, it.es && it.es.length])');
  all.forEach(([en, es], i) => { assert.equal(en, 2, 'en do item ' + i); assert.equal(es, 3, 'es do item ' + i); });
  // a história em inglês não pode trazer palavra portuguesa do objeto
  E.ev('LANG = "en"');
  for (let k = 0; k < 40; k++) {
    const q = j('GENS.historia(2)');
    assert.ok(!/maçã|morango|balão|peixe|borboleta|biscoito|pintinho|uva|flor|estrela/.test(q.tts), q.tts);
  }
  E.ev('LANG = "pt"');
});

/* ---------- v2.7.2: cronômetro desligado por padrão ---------- */
test('cronômetro de pontos vem desligado em instalação nova (sem pressão para 4 e 5 anos)', () => {
  assert.equal(E.ev('DEFAULT_SETTINGS.timer'), false);
});

/* ---------- v2.8.0: "Jogar agora" (N3) e progresso do mascote (N2) ---------- */
test('recommendNext: chefe, depois revisão devida, depois o modo mais fraco ainda não jogado hoje', () => {
  const r = E.ev(`(() => {
    const p = P(); p.stars = 200; p.bossReady = false; p.review = []; p.today = { d: '', rounds: 0, done: false, modes: {} }; p.recent = {};
    const out = {};
    p.bossReady = true; out.boss = recommendNext().kind; p.bossReady = false;
    p.review = [{ m: 'somar', lv: 1, f: { a: 1, b: 2 }, box: 1, due: '2000-01-01' }]; out.rev = recommendNext();
    p.review = [];
    p.recent = { contar: [true, true, true, true, true], somar: [false, false, false, true, true], comparar: [true, true, true, true, true] };
    out.weak = recommendNext().mode;
    p.today.modes = { somar: 1 }; out.skipPlayed = recommendNext().mode;
    out.never = ['mistar', 'tempo'].indexOf(recommendNext().mode) < 0;
    return JSON.stringify(out);
  })()`);
  const o = JSON.parse(r);
  assert.equal(o.boss, 'boss');
  assert.equal(o.rev.kind, 'review'); assert.equal(o.rev.n, 1);
  assert.equal(o.weak, 'somar');
  assert.notEqual(o.skipPlayed, 'somar');
  assert.ok(o.never);
});
test('mascotProgress: ovo até 30, filhote até 100, adulto cheio', () => {
  assert.deepEqual(j('mascotProgress(15)'), { pct: 50, need: 15, to: 'baby' });
  assert.deepEqual(j('mascotProgress(65)'), { pct: 50, need: 35, to: 'big' });
  assert.deepEqual(j('mascotProgress(150)'), { pct: 100, need: 0, to: null });
});

test('shopSort: o que é da criança vem primeiro, depois o mais perto de comprar', () => {
  const code = (stars) => 'shopSort([{id:"a",price:60},{id:"b",price:30},{id:"c",price:0},{id:"d",price:45},{id:"e",price:30}], (x) => x.id === "c", ' + stars + ').map((x) => x.id).join("")';
  assert.equal(j(code(0)), 'cbeda');    // dela primeiro, depois preço crescente; empate mantém a ordem
  assert.equal(j(code(40)), 'cbeda');   // b e e compráveis, d falta 5, a falta 20
  assert.equal(j(code(100)), 'cabde');  // tudo comprável: ordem original
});

test('parentSummary: só afirma com evidência (3 respostas) e sugere o modo mais fraco', () => {
  const run = (rounds, recent) => j('parentSummary({weeks:[{k:"2026-S44",rounds:' + rounds + ',rights:0}],recent:' + JSON.stringify(recent) + '},"2026-S44")');
  assert.deepEqual(run(0, {}), { rounds: 0, best: null, next: null });
  assert.deepEqual(run(4, { contar: [true, true, true, true, true], somar: [true, false, false, true, false] }), { rounds: 4, best: 'contar', next: 'somar' });
  // menos de 3 respostas não conta; mistar e tempo nunca viram sugestão
  assert.deepEqual(run(2, { contar: [false, false], mistar: [false, false, false], tempo: [false, false, false] }), { rounds: 2, best: null, next: null });
  assert.deepEqual(j('parentSummary({weeks:[],recent:{}},"2026-S44")'), { rounds: 0, best: null, next: null });
});

test('masteryLabel: sem veredito com menos de 20 questões; depois começando, praticando, domina', () => {
  assert.equal(E.ev('masteryLabel(5,0)'), 'few');
  assert.equal(E.ev('masteryLabel(10,9)'), 'few');
  assert.equal(E.ev('masteryLabel(20,0)'), 'high');
  assert.equal(E.ev('masteryLabel(16,4)'), 'high');
  assert.equal(E.ev('masteryLabel(15,5)'), 'mid');
  assert.equal(E.ev('masteryLabel(10,10)'), 'mid');
  assert.equal(E.ev('masteryLabel(9,11)'), 'low');
});

test('weekRange: a chave da semana vira domingo a sábado e bate com weekKey', () => {
  const r = j('(() => { const x = weekRange("2026-S44"); return [fmtDate(x.start), fmtDate(x.end), weekKey(x.start), weekKey(x.end)]; })()');
  assert.deepEqual(r, ['2026-10-25', '2026-10-31', '2026-S44', '2026-S44']);
  assert.equal(E.ev('weekRange("S44")'), null);
  assert.equal(E.ev('weekRange(undefined)'), null);
  // virada de ano: o weekKey reinicia em 1º de janeiro, então a semana 1 e a última são parciais
  const y = j('(() => { const x = weekRange("2026-S01"); return [fmtDate(x.start), fmtDate(x.end), weekKey(x.start), weekKey(x.end)]; })()');
  assert.deepEqual(y, ['2026-01-01', '2026-01-03', '2026-S01', '2026-S01']);
  const z = j('(() => { const x = weekRange("2026-S53"); return x ? [fmtDate(x.start), fmtDate(x.end)] : null; })()');
  assert.deepEqual(z, ['2026-12-27', '2026-12-31']);
});

test('dragResist e dropHit: borda que segura e cesta com folga', () => {
  assert.equal(E.ev('dragResist(50,0,100)'), 50);
  const near = (code, want) => assert.ok(Math.abs(Number(E.ev(code)) - want) < 0.01, code);
  near('dragResist(-100,0,100)', -42.02);
  near('dragResist(300,0,100)', 100 + 48 * (1 - Math.exp(-200 / 48)));
  assert.ok(Number(E.ev('dragResist(-100000,0,100)')) > -48.001, 'nunca passa de 48px fora');
  assert.ok(Number(E.ev('dragResist(-10,0,100)')) > Number(E.ev('dragResist(-100,0,100)')), 'quanto mais puxa, mais fundo (monotônico)');
  assert.equal(E.ev('dropHit(105,50,{left:0,right:100,top:0,bottom:100},0)'), false);
  assert.equal(E.ev('dropHit(105,50,{left:0,right:100,top:0,bottom:100},16)'), true);
  assert.equal(E.ev('dropHit(50,50,{left:0,right:100,top:0,bottom:100})'), true);
});

test('háptica (N5): só no app, desligável, muda no calmo, sem notificação de erro e sem zumbido', () => {
  assert.equal(E.ev('hapticOK({hapticsOn:true}, false)'), true);
  assert.equal(E.ev('hapticOK({hapticsOn:false}, false)'), false);
  assert.equal(E.ev('hapticOK({hapticsOn:true}, true)'), false);
  assert.equal(E.ev('hapticOK({}, false)'), true); // perfil antigo sem o campo: ligada
  // no navegador não há plugin: nada a fazer e nada quebra
  assert.equal(E.ev('NATIVE_HAPTICS'), null);
  E.ev('HAPT.play("success")');
  // no app: ponte simulada
  const calls = [];
  const H = loadEngine({ capacitor: { isNativePlatform: () => true, isPluginAvailable: () => true, Plugins: {
    Preferences: { get: () => Promise.resolve({ value: null }), set: () => Promise.resolve() },
    Haptics: { impact: (o) => calls.push(['i', o.style]), notification: (o) => calls.push(['n', o.type]) } } } });
  const go = (code) => { calls.length = 0; H.ev('HAPT.last = 0'); H.ev(code); return calls.slice(); };
  assert.deepEqual(go('SFX.correct()'), [['n', 'SUCCESS']]);
  assert.deepEqual(go('SFX.wrong()'), [['i', 'LIGHT']]);
  assert.deepEqual(go('SFX.star()'), [['i', 'MEDIUM']]);
  assert.deepEqual(go('SFX.tap(); SFX.tap()'), [['i', 'LIGHT']]); // a 2ª, dentro de 60 ms, não vibra
  H.ev('G().hapticsOn = false');
  assert.deepEqual(go('SFX.correct()'), []);
  H.ev('G().hapticsOn = true; G().mute = true; G().sfxOn = false');
  assert.deepEqual(go('SFX.correct()'), [['n', 'SUCCESS']]); // sem som, ainda vibra
  H.ctx.document.body.classList.contains = (c) => c === 'calmo';
  assert.deepEqual(go('SFX.correct()'), []);
  H.ctx.document.body.classList.contains = (c) => c === 'rm';
  assert.deepEqual(go('SFX.correct()'), []);
});

test('háptica: backup antigo sem o campo fica ligado; valor estranho vira booleano', () => {
  const run = (settings) => j('parseDB(' + E.put('raw', JSON.stringify({ v: 2, activeId: 'p1', profiles: [{ id: 'p1' }], settings })) + ').settings.hapticsOn');
  assert.equal(run({}), true);
  assert.equal(run({ hapticsOn: false }), false);
  assert.equal(run({ hapticsOn: 0 }), false);
  assert.equal(run({ hapticsOn: 'talvez' }), true);
});

test('restorePreview: resume o backup e avisa quando ele é mais antigo e tem menos estrelas', () => {
  const pv = (loc, inc) => j('restorePreview(' + JSON.stringify(loc) + ',' + JSON.stringify(inc) + ')');
  const db = (at, ...stars) => ({ updatedAt: at, profiles: stars.map((st, i) => ({ name: 'P' + i, avatar: '🦊', stars: st })) });
  const novo = pv(db(1000, 50), db(2000, 120, 30));
  assert.equal(novo.older, false);
  assert.equal(novo.stars, 150);
  assert.deepEqual(novo.profiles.map((x) => x.name), ['P0', 'P1']);
  const velho = pv(db(2000, 150), db(1000, 40));
  assert.equal(velho.older, true);
  assert.equal(velho.lose, 110);
  // mais antigo na data, mas com mais estrelas (outro aparelho jogou mais): não é "perda"
  assert.equal(pv(db(2000, 40), db(1000, 150)).older, false);
  // campos faltando não quebram
  assert.deepEqual(pv({}, {}).profiles, []);
});

test('app do Windows: a lista de links permitidos é a mesma de LEGAL e todo o resto segue negado', () => {
  const fs = require('fs');
  const path = require('path');
  const urls = (src, ini, fim) => {
    const i = src.indexOf(ini);
    assert.ok(i >= 0, 'bloco não encontrado: ' + ini);
    const bloco = src.slice(i, src.indexOf(fim, i));
    return [...bloco.matchAll(/'(https:\/\/[^']+)'/g)].map((m) => m[1]).sort();
  };
  const raiz = path.join(__dirname, '..');
  const main = fs.readFileSync(path.join(raiz, 'native/windows/main.js'), 'utf8');
  const eng = fs.readFileSync(path.join(raiz, 'download/conta-comigo/js/engine.js'), 'utf8');
  const doJogo = urls(eng, 'const LEGAL = Object.freeze({', '});');
  const doApp = urls(main, 'const LEGAL_URLS = [', '];');
  assert.equal(doJogo.length, 3);
  assert.deepEqual(doApp, doJogo);
  // o manipulador sempre devolve "deny" para endereços https; só file:// é permitido
  const h = main.slice(main.indexOf('setWindowOpenHandler'), main.indexOf('will-navigate'));
  assert.match(h, /startsWith\('file:\/\/'\)\) return \{ action: 'allow' \}/);
  assert.match(h, /LEGAL_URLS\.includes\(url\)\) shell\.openExternal/);
  assert.match(h, /return \{ action: 'deny' \}/);
  assert.equal((h.match(/action: 'allow'/g) || []).length, 1);
});

test('app do iPhone: manifesto de privacidade declara só o que o app faz e entra no projeto Xcode', () => {
  const fs = require('fs');
  const path = require('path');
  const app = path.join(__dirname, '..', 'native/ios/ios/App');
  const xml = fs.readFileSync(path.join(app, 'App/PrivacyInfo.xcprivacy'), 'utf8');
  // sem rastreio e sem coleta de dados: é o que a ficha da loja diz
  assert.match(xml, /<key>NSPrivacyTracking<\/key>\s*<false\/>/);
  assert.match(xml, /<key>NSPrivacyTrackingDomains<\/key>\s*<array\/>/);
  assert.match(xml, /<key>NSPrivacyCollectedDataTypes<\/key>\s*<array\/>/);
  // APIs de motivo obrigatório: UserDefaults (Preferences) e carimbo de data de arquivo (Filesystem)
  const tipos = [...xml.matchAll(/<string>(NSPrivacyAccessedAPICategory\w+)<\/string>/g)].map((m) => m[1]).sort();
  assert.deepEqual(tipos, ['NSPrivacyAccessedAPICategoryFileTimestamp', 'NSPrivacyAccessedAPICategoryUserDefaults']);
  assert.match(xml, /<string>CA92\.1<\/string>/);
  assert.match(xml, /<string>C617\.1<\/string>/);
  // o arquivo precisa estar na fase Resources do alvo, senão não vai para o app
  const proj = fs.readFileSync(path.join(app, 'App.xcodeproj/project.pbxproj'), 'utf8');
  assert.match(proj, /PrivacyInfo\.xcprivacy in Resources \*\/ = \{isa = PBXBuildFile/);
  assert.match(proj, /\/\* PrivacyInfo\.xcprivacy in Resources \*\/,\n/);
});

/* ---------- correções do code-review (v2.8.0) ---------- */
test('weekKey: a hora do dia não muda a semana (sábado à tarde fica com o sábado de manhã)', () => {
  const k = (code) => E.ev('weekKey(' + code + ')');
  assert.equal(k('new Date(2026, 9, 31, 0, 0)'), '2026-S44');          // sáb 31/10
  assert.equal(k('new Date(2026, 9, 31, 15, 30)'), '2026-S44');
  assert.equal(k('new Date(2026, 9, 31, 23, 59, 59)'), '2026-S44');
  assert.equal(k('new Date(2026, 10, 1, 0, 0)'), '2026-S45');          // dom 1/11
  assert.equal(k('new Date(2026, 0, 3, 12)'), '2026-S01');             // sáb 3/1: ainda a primeira semana (parcial)
  assert.equal(k('new Date(2026, 0, 4, 12)'), '2026-S02');
});

test('ofensiva: perdoa um dia sem jogar e recomeça em 1 depois de dois', () => {
  const now = 'new Date(2026, 9, 28, 12)';
  const go = (lastPlay) => run('finishRound(p, { kind: "normal", mode: "somar", firsts: 5, wrongs: 0, total: 5, points: 0 }, { goalRounds: 0, now: ' + now + ' })',
    profile({ lastPlay, streak: 4, today: { d: '2026-10-28', rounds: 0, done: false, modes: {} } })).p.streak;
  assert.equal(go('2026-10-27'), 5);   // ontem
  assert.equal(go('2026-10-26'), 5);   // um dia sem jogar: perdoado
  assert.equal(go('2026-10-25'), 1);   // dois dias: recomeça
  assert.equal(go(''), 1);
  assert.equal(E.ev('nextStreak({ lastPlay: "2026-10-26", streak: 6 }, new Date(2026, 9, 28, 9))'), 7); // a nova aba usa a mesma regra
});

test('revisão espaçada: o cartão passa pelas caixas de 2, 4, 8 e 16 dias e só se forma ao acertar na última', () => {
  const r = JSON.parse(E.ev(`(() => {
    const p = P(); p.review = []; p.reviewWins = 0;
    const card = { m: 'somar', lv: 1, f: { a: 1, b: 2 }, box: 1, due: '2000-01-01' };
    p.review.push(card);
    const days = (c) => Math.round((new Date(c.due + 'T12:00:00') - new Date(fmtDate() + 'T12:00:00')) / 86400000);
    const out = [];
    for (let i = 0; i < 4; i++) { gradeReview(card, true); out.push([card.box, days(card), p.review.length]); }
    gradeReview(card, true); out.push([card.box, p.review.length, p.reviewWins]);
    return JSON.stringify(out);
  })()`));
  assert.deepEqual(r, [[2, 2, 1], [3, 4, 1], [4, 8, 1], [5, 16, 1], [5, 0, 5]]);
  // errar volta à caixa 1 e o cartão continua na revisão
  const w = JSON.parse(E.ev(`(() => { const p = P(); const c = { m: 'somar', lv: 1, f: { a: 1, b: 2 }, box: 4, due: '2000-01-01' }; p.review = [c]; gradeReview(c, false); return JSON.stringify([c.box, p.review.length]); })()`));
  assert.deepEqual(w, [1, 1]);
});

test('subir de nível não apaga a evidência: o melhor modo fica no resumo e não vira "o mais fraco"', () => {
  const r = JSON.parse(E.ev(`(() => {
    const p = P(); p.stars = 200; p.bossReady = false; p.review = []; p.today = { d: '', rounds: 0, done: false, modes: {} };
    p.levels = {}; p.recent = {}; p.lvl = {};
    // contar: 5 acertos seguidos sobem o nível e a janela recomeça vazia
    for (let i = 0; i < 5; i++) { bumpLvlStat('contar', 1, true); recordResult('contar', true); }
    // somar a 60%; os demais modos liberados a 80%
    p.recent.somar = [true, true, true, false, false];
    Object.keys(MODES).filter((m) => m !== 'mistar' && m !== 'tempo' && m !== 'contar' && m !== 'somar').forEach((m) => { p.recent[m] = [true, true, true, true, false]; });
    const out = { lv: p.levels.contar, window: p.recent.contar.length, acc: modeAcc(p, 'contar') };
    out.weak = recommendNext().mode;
    out.best = parentSummary(Object.assign({}, p, { weeks: [{ k: '2026-S44', rounds: 1, rights: 1 }] }), '2026-S44').best;
    return JSON.stringify(out);
  })()`));
  assert.equal(r.lv, 2); assert.equal(r.window, 0);
  assert.deepEqual(r.acc, { n: 5, acc: 1 });
  assert.equal(r.weak, 'somar');      // contar acaba de subir (100%); somar está em 60%
  assert.equal(r.best, 'contar');
});

test('backup com "__proto__" nas configurações não herda nada pelo protótipo', () => {
  const raw = backupWith([], {}).replace('"settings":{"lang":"pt"}', '"settings":{"lang":"pt","__proto__":{"passHash":"zzz","sync":true}}');
  assert.ok(raw.includes('"__proto__"'));
  E.put('raw', raw);
  assert.equal(E.ev('Object.getPrototypeOf(parseDB(__in.raw).settings) === Object.prototype'), true);
  assert.equal(E.ev('parseDB(__in.raw).settings.passHash'), '');
  assert.equal(E.ev('!!parseDB(__in.raw).settings.sync'), false);
});

test('tHtml escapa as variáveis; t() entrega como vieram (voz e aviso são texto, não HTML)', () => {
  E.put('v', '<img src=x onerror=1>"&\'');
  const html = E.ev('tHtml("switch_to", { n: __in.v })');
  assert.ok(html.includes('&lt;img src=x onerror=1&gt;&quot;&amp;&#39;'), html);
  assert.ok(!html.includes('<img'));
  assert.ok(E.ev('t("switch_to", { n: __in.v })').includes('<img'));
});

test('backup no app: apaga do cache só os backups de mais de 1 dia', async () => {
  const deleted = [];
  const day = 86400000;
  const cap = {
    isNativePlatform: () => true,
    isPluginAvailable: () => true,
    Plugins: {
      Filesystem: {
        writeFile: () => Promise.resolve({ uri: 'x' }),
        readdir: () => Promise.resolve({ files: [
          { name: 'conta-comigo-backup-2026-10-20.json', mtime: Date.now() - 3 * day },
          { name: 'conta-comigo-backup-2026-11-02.json', mtime: Date.now() - 1000 },
          { name: 'outro-arquivo.json', mtime: Date.now() - 9 * day },
        ] }),
        deleteFile: (a) => { deleted.push(a); return Promise.resolve(); },
      },
      Share: { share: () => Promise.resolve({}) },
    },
  };
  const E2 = loadEngine({ capacitor: cap });
  E2.ev('purgeBackupCache()');
  await new Promise((r) => setTimeout(r, 10));
  assert.deepEqual(JSON.parse(JSON.stringify(deleted)), [{ path: 'conta-comigo-backup-2026-10-20.json', directory: 'CACHE' }]);
});

test('painel dos responsáveis: lembrete da senha e "apagar tudo" ficam atrás da conta de adulto', () => {
  const fs = require('fs'), path = require('path');
  const root = path.join(__dirname, '..', 'download', 'conta-comigo');
  const html = fs.readFileSync(path.join(root, 'options.html'), 'utf8');
  const iAdult = html.indexOf('id="ge-adult"'), iOk = html.indexOf('id="ge-adult-ok"');
  assert.ok(iAdult > 0 && iOk > iAdult);
  assert.ok(html.indexOf('id="ge-hint"') > iOk && html.indexOf('id="ge-reset-box"') > iOk);
  const js = fs.readFileSync(path.join(root, 'js', 'options.js'), 'utf8');
  // o texto do lembrete só é escrito depois da conta certa
  assert.equal(js.split("$('#ge-hint').textContent").length - 1, 1);
  assert.ok(js.indexOf("$('#ge-hint').textContent") > js.indexOf('function geAdultCheck'));
});

test('privacidade: nenhuma tela oferece ligar uma coleta que o app não faz', () => {
  const fs = require('fs'), path = require('path');
  const root = path.join(__dirname, '..', 'download', 'conta-comigo');
  const html = fs.readFileSync(path.join(root, 'options.html'), 'utf8');
  assert.match(html, /id="set-ck-stats" disabled/);
  assert.match(html, /id="set-ck-track" disabled/);
  assert.ok(!/btn-ck-accept|btn-ck-reject/.test(html));
  const ui = fs.readFileSync(path.join(root, 'js', 'ui.js'), 'utf8');
  assert.ok(!/ck-save|ckSaved/.test(ui));
});

test('apagar tudo leva também a cópia de "desfazer restauração" e o status do sync', async () => {
  const store = { cc_state: '{}', cc_undo_restore: '{"db":"{}"}', cc_sync_status: '{"ok":true}', outra_coisa: 'fica' };
  const e = loadEngine({ store });
  await e.ev('clearSavedState()');
  assert.deepEqual(Object.keys(store), ['outra_coisa'], 'sobrou estado do jogo no localStorage: ' + Object.keys(store));
});

test('portão dos responsáveis: trava ao sair e ao voltar do cache, e não dá para chutar a conta de adulto', () => {
  const fs = require('fs'), path = require('path');
  const js = fs.readFileSync(path.join(__dirname, '..', 'download', 'conta-comigo', 'js', 'options.js'), 'utf8');
  const fn = (nome) => { const i = js.indexOf(nome); assert.ok(i > 0, nome); return js.slice(i, js.indexOf('\n}\n', i)); };
  // painel destravado não volta do cache de avançar/voltar
  assert.match(js, /addEventListener\('pagehide', showGate\)/);
  assert.match(js, /addEventListener\('pageshow', \(e\) => \{ if \(e\.persisted\) showGate\(\); \}\)/);
  assert.match(fn('function showGate'), /\$\('#ge-pwd'\)\.value = ''/);
  // a conta de adulto muda a cada erro (nos dois portões)
  assert.match(fn('function geAdultCheck'), /geAdultAsk\(\);/);
  assert.match(fn('function gateAdultCheck'), /gateAdultAsk\(\);/);
  // sal e hash entram juntos, depois do cálculo (outra página nunca lê um sem o outro)
  const sp = fn('async function savePassword');
  assert.ok(sp.indexOf('await PASS.hash') < sp.indexOf('g.passSalt = salt'));
  const gate = fn('async function tryGate');
  assert.ok(gate.indexOf('await PASS.hash') < gate.indexOf('g.passSalt = salt'));
  // trocar a senha também conta erros e respeita o bloqueio
  const troca = fn('async function tryChangePwd');
  assert.match(troca, /gateLockedNow\(\)/);
  assert.match(troca, /registerFail\(\)/);
});

test('backup hostil: pet, lastPlay e itens comprados não carregam HTML, e os legítimos continuam', () => {
  const ruim = '<img src=x onerror=alert(1)>', curto = '<svg onload=x>'; // o curto cabe nos 16 caracteres
  const raw = (p) => JSON.stringify({ v: 2, activeId: 'p1', profiles: [Object.assign({ id: 'p1' }, p)], settings: { lang: 'pt' } });
  const lê = (p) => j('parseDB(' + E.put('raw', raw(p)) + ').profiles[0]');
  const hostil = lê({ pet: ruim, lastPlay: ruim, owned: { themes: [curto, 'arcoiris'], hats: [curto, '👑'], pets: [curto, 'panda'] } });
  assert.equal(hostil.pet, '', 'pet com HTML');
  assert.equal(hostil.lastPlay, '', 'lastPlay com HTML');
  assert.deepEqual(hostil.owned, { themes: ['arcoiris'], hats: ['👑'], pets: ['panda'] }, 'item comprado com HTML sobreviveu ou o legítimo foi perdido');
  // data fora do formato e mascote com aspas também saem
  assert.equal(lê({ lastPlay: '2026-10-3' }).lastPlay, '');
  assert.equal(lê({ lastPlay: 20261030 }).lastPlay, '');
  assert.equal(lê({ pet: 'a"b' }).pet, '');
  // valores legítimos passam intactos
  const bom = lê({ pet: 'unicorn', lastPlay: '2026-10-30', owned: { themes: ['classico', 'neve'], hats: ['🕶️'], pets: ['fox', 'unicorn'] } });
  assert.equal(bom.pet, 'unicorn');
  assert.equal(bom.lastPlay, '2026-10-30');
  assert.deepEqual(bom.owned, { themes: ['classico', 'neve'], hats: ['🕶️'], pets: ['fox', 'unicorn'] });
});

test('números acima de 59 não são cortados na fala', () => {
  assert.equal(E.ev("numWord('pt', 88)"), 'oitenta e oito');
  assert.equal(E.ev("numWord('en', 99)"), 'ninety-nine');
  assert.equal(E.ev("numWord('es', 72)"), 'setenta y dos');
  for (const lang of ['pt', 'en', 'es']) assert.equal(E.ev("numWord('" + lang + "', 144)"), '144', lang);
});

test('a casca do HarmonyOS libera os mesmos endereços oficiais do engine.js', () => {
  const fs = require('fs');
  const path = require('path');
  const raiz = path.join(__dirname, '..');
  const urls = (file) => fs.readFileSync(path.join(raiz, file), 'utf8').split('LEGAL_URLS')[1].split('];')[0].match(/https:[^']+/g);
  assert.deepStrictEqual(urls('native/harmonyos/entry/src/main/ets/pages/Index.ets'), urls('native/windows/main.js'));
});
