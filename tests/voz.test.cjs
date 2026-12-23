'use strict';
/* Vozes gravadas: escolha, montagem da frase em pedaços e reserva na voz do aparelho. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine } = require('./load-engine.cjs');
const { trechos } = require('../scripts/build_voice.cjs');

/* motor com um índice falso: cada trecho gravável vira um "arquivo" com o próprio texto */
function comVoz(lang, tocados) {
  class Audio {
    play() { tocados.push(this.src); if (this.src) setTimeout(() => this.onended && this.onended(), 0); }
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
    E.ev(`G().currency = '${{ pt: 'BRL', en: 'USD', es: 'MXN' }[lang]}'`);
    const faltam = E.ev(`(() => {
      LANG = '${lang}'; G().lang = '${lang}'; G().unlockAll = true; G().vozGravada = 'feminina';
      const faltam = new Set();
      for (const m of ['contar', 'somar', 'subtrair', 'faltar', 'comparar', 'sequencia', 'dobrar', 'multiplicar', 'dividir', 'historia', 'dinheiro'])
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
  assert.equal(r.settings.vozGravada, 'feminina');
  const antigo = JSON.parse(E.ev(`JSON.stringify(normalizeDB({ profiles: [Object.assign(newProfile('a'), { vVoice: 'x' })], settings: { vVoice: 'y' } }))`));
  assert.equal(antigo.settings.vozGravada, 'aparelho', 'quem já escolheu uma voz do aparelho continua com ela');
  assert.equal(antigo.profiles[0].vozGravada, 'aparelho');
});

test('elogio e consolo saem sem o nome; pergunta sem gravação vai inteira para o aparelho', () => {
  for (const lang of ['pt', 'en', 'es']) {
    const E = comVoz(lang, []);
    const r = JSON.parse(E.ev(`(() => {
      LANG = '${lang}'; G().lang = '${lang}'; G().vozGravada = 'feminina'; P().name = 'Bia';
      const mudos = [];
      for (const k of ['praise', 'greet', 'pr_fast', 'pr_persist', 'pr_end', 'pr_record', 'cm_err_plain'])
        for (const s of I18N.${lang}[k]) if (!TTS.gravada(s.replace('{name}', 'Bia').replace('{n}', 120), { parcial: true })) mudos.push(s);
      for (const s of I18N.${lang}.pr_boss) if (!TTS.gravada(s.replace('{name}', 'Bia') + ' ' + t('t_see'))) mudos.push(s);
      return JSON.stringify({ mudos, semAudio: TTS.gravada('Sem gravação? ' + t('t_see')) });
    })()`));
    assert.deepEqual(r, { mudos: [], semAudio: null }, lang);
  }
});

test('áudio que não abre: a frase inteira sai pela voz do aparelho', async () => {
  const falas = [];
  class Audio { play() { return Promise.reject(new Error('sem rede')); } pause() {} }
  const E = loadEngine({ globals: { Audio, SpeechSynthesisUtterance: function (x) { this.text = x; } }, window: { speechSynthesis: { speak: (u) => falas.push(u.text), cancel() {}, getVoices: () => [] } } });
  E.ev(`DB = parseDB(JSON.stringify({ v: 2, activeId: 'p1', profiles: [{ id: 'p1' }], settings: {} })); G().lang = 'pt'`);
  E.ctx.window.CC_VOZ = { pt: { feminina: { 'Quantos você vê?': 'a.mp3' } } };
  E.ev("TTS.speak('Quantos você vê?')");
  await new Promise((ok) => setTimeout(ok, 20));
  assert.deepEqual(falas, ['Quantos você vê?']);
});

test('PWA baixa só as vozes que os perfis usam, no idioma atual', () => {
  const E = loadEngine();
  E.ev(`DB = parseDB(JSON.stringify({ v: 2, activeId: 'p1', profiles: [{ id: 'p1' }, { id: 'p2', vozGravada: 'aparelho' }], settings: { lang: 'pt' } }))`);
  E.ctx.window.CC_VOZ = { pt: { feminina: { a: '1.mp3' }, masculina: { a: '2.mp3' } }, en: { feminina: { a: '3.mp3' } } };
  assert.equal(E.ev('vozArquivos().join()'), 'audio/pt/feminina/1.mp3');
  E.ev("DB.profiles[1].vozGravada = 'masculina'");
  assert.equal(E.ev('vozArquivos().join()'), 'audio/pt/feminina/1.mp3,audio/pt/masculina/2.mp3');
});
