'use strict';
/* Vozes gravadas: escolha, montagem da frase em pedaços e reserva na voz do aparelho. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine } = require('./load-engine.cjs');
const { trechos } = require('../scripts/build_voice.cjs');

/* motor com um índice falso: cada trecho gravável vira um "arquivo" com o próprio texto */
function comVoz(lang, tocados) {
  class Audio {
    constructor(src) { this.src = src; tocados.push(src); }
    play() { setTimeout(() => this.onended(), 0); }
    pause() {}
  }
  const E = loadEngine({ globals: { Audio } });
  E.ev(`DB = parseDB(JSON.stringify({ v: 2, activeId: 'p1', profiles: [{ id: 'p1' }], settings: {} }))`);
  const indice = Object.fromEntries(trechos(E, lang).map((x) => [x, x]));
  E.ctx.window.CC_VOZ = { [lang]: { feminina: indice } };
  return E;
}

test('toda conta gerada tem os pedaços gravados, nos três idiomas', () => {
  for (const lang of ['pt', 'en', 'es']) {
    const E = comVoz(lang, []);
    const faltam = E.ev(`(() => {
      LANG = '${lang}'; G().lang = '${lang}'; G().unlockAll = true; G().vozGravada = 'feminina';
      const faltam = new Set();
      for (const m of ['contar', 'somar', 'subtrair', 'faltar', 'comparar', 'sequencia', 'dobrar', 'multiplicar'])
        for (let lv = 1; lv <= 5; lv++) for (let i = 0; i < 300; i++) {
          const tts = GENS[m](lv).tts;
          if (!TTS.gravada(tts)) faltam.add(tts);
        }
      return [...faltam].slice(0, 5).join(' | ');
    })()`);
    assert.equal(faltam, '', lang);
  }
});

test('escolha: o perfil vence a geral e, sem áudio, fica a voz do aparelho', () => {
  const E = comVoz('pt', []);
  E.ev("G().lang = 'pt'; G().vozGravada = 'feminina'; delete P().vozGravada");
  assert.equal(E.ev("vozEscolhida('pt')"), 'feminina');
  assert.equal(E.ev("vozEscolhida('en')"), '');
  E.ev("P().vozGravada = 'aparelho'");
  assert.equal(E.ev("vozEscolhida('pt')"), '');
  E.ev("P().vozGravada = 'masculina'"); // sem áudio masculino no índice
  assert.equal(E.ev("vozEscolhida('pt')"), '');
  assert.equal(E.ev("vozPartes({}, 'constructor')"), null);
});

test('toca os pedaços em ordem', async () => {
  const tocados = [];
  const E = comVoz('pt', tocados);
  E.ev("G().lang = 'pt'; G().vozGravada = 'feminina'; delete P().vozGravada; TTS.speak('Quanto é vinte e um mais treze?')");
  await new Promise((ok) => setTimeout(ok, 700));
  assert.deepEqual(tocados, ['audio/pt/feminina/Quanto é vinte e um', 'audio/pt/feminina/mais treze?']);
});

test('backup: valor inválido de voz gravada é descartado', () => {
  const E = loadEngine();
  const r = JSON.parse(E.ev(`JSON.stringify(normalizeDB({ profiles: [Object.assign(newProfile('a'), { vozGravada: '<x>' })], settings: { vozGravada: 7 } }))`));
  assert.equal(r.profiles[0].vozGravada, undefined);
  assert.equal(r.settings.vozGravada, 'aparelho');
});
