/* Lista e gera os áudios das vozes gravadas (ElevenLabs).
   Sem argumentos: só conta trechos e caracteres, sem chamar a API.
   Gerar: ELEVENLABS_API_KEY=... node scripts/build_voice.cjs --gerar --autorizado [pt|en|es]
   --autorizado confirma a aprovação por escrito da ElevenLabs para app infantil
   (https://elevenlabs.io/use-policy). Só gera o que ainda não existe. */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { loadEngine } = require('../tests/load-engine.cjs');

const APP = path.join(__dirname, '..', 'download', 'conta-comigo');
const VOZES = { feminina: 'wnIF8T6nt7nys2cNJJ15', masculina: 'TN0q02MsSRDjsSlCUISw' };
const IDIOMAS = ['pt', 'en', 'es'];

/* Trechos de um idioma. As contas são ditas em dois pedaços; histórias e dinheiro ficam
   na voz do aparelho nesta fase. */
function trechos(E, lang) {
  return JSON.parse(E.ev(`(() => {
    const d = I18N.${lang}, out = new Set();
    const fala = (s) => TTS.segments(TTS.stripEmoji(s)).forEach((x) => out.add(x.text));
    const n = (v) => numWord('${lang}', v);
    const preenche = (s, o) => s.replace(/\\{(\\w)\\}/g, (m, k) => n(o[k]));
    const contas = (chave, as, bs) => {
      const corte = /^(.*?) ([^{}]*\\{[bs]\\}.*)$/.exec(d[chave]);
      const [ini, fim] = chave === 'miss' ? [] : [corte[1], corte[2]];
      as.forEach((a) => out.add(preenche(ini, { a })));
      bs.forEach((b) => out.add(preenche(fim, { b, s: b })));
    };
    const faixa = (i, f) => Array.from({ length: f - i + 1 }, (_, k) => i + k);
    contas('t_add', faixa(1, 49), faixa(1, 49));
    contas('t_sub', faixa(2, 30), faixa(1, 29));
    contas('t_mul', faixa(2, 13), faixa(2, 12));
    contas('t_div', faixa(4, 144), faixa(2, 12));
    contas('t_miss', faixa(1, 49), faixa(3, 50));
    faixa(1, 100).forEach((v) => { fala(preenche(d.t_double, { n: v })); fala(preenche(d.t_half, { n: v })); });
    faixa(0, 59).forEach((v) => fala(n(v)));
    ['t_see', 't_cmp', 't_eq', 't_seq', 'hint', 'breathe_done', 's_sample_txt'].forEach((k) => fala(d[k]));
    d.praise.forEach(fala);
    return JSON.stringify([...out]);
  })()`));
}

const arquivo = (texto) => crypto.createHash('sha1').update(texto).digest('hex').slice(0, 12) + '.mp3';

async function gerar(voz, texto, destino, chave) {
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOZES[voz]}?output_format=mp3_22050_32`, {
    method: 'POST',
    headers: { 'xi-api-key': chave, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: texto, model_id: 'eleven_multilingual_v2' }),
  });
  if (!r.ok) throw new Error(`ElevenLabs ${r.status}: ${(await r.text()).slice(0, 300)}`);
  fs.writeFileSync(destino, Buffer.from(await r.arrayBuffer()));
}

function gravarIndice(E) {
  const indice = {};
  for (const lang of IDIOMAS) for (const voz of Object.keys(VOZES)) {
    const dir = path.join(APP, 'audio', lang, voz);
    for (const txt of trechos(E, lang)) {
      if (fs.existsSync(path.join(dir, arquivo(txt)))) ((indice[lang] = indice[lang] || {})[voz] = indice[lang][voz] || {})[txt] = arquivo(txt);
    }
  }
  fs.writeFileSync(path.join(APP, 'js', 'voz-indice.js'),
    '/* gerado por scripts/build_voice.cjs: não edite à mão. Vazio = sem áudio gravado no pacote. */\nwindow.CC_VOZ = ' + JSON.stringify(indice) + ';\n');
}

async function main(args) {
  const E = loadEngine();
  const idiomas = IDIOMAS.filter((l) => args.includes(l));
  const alvo = idiomas.length ? idiomas : IDIOMAS;
  let total = 0;
  for (const lang of alvo) {
    const lista = trechos(E, lang);
    const chars = lista.join('').length;
    total += chars * Object.keys(VOZES).length;
    console.log(`${lang}: ${lista.length} trechos, ${chars} caracteres por voz`);
  }
  console.log(`total com ${Object.keys(VOZES).length} vozes: ${total} caracteres`);
  if (!args.includes('--gerar')) return;
  if (!args.includes('--autorizado')) throw new Error('Falta --autorizado: só gere com a aprovação por escrito da ElevenLabs.');
  const chave = process.env.ELEVENLABS_API_KEY;
  if (!chave) throw new Error('Falta ELEVENLABS_API_KEY.');
  try {
    for (const lang of alvo) for (const voz of Object.keys(VOZES)) {
      const dir = path.join(APP, 'audio', lang, voz);
      fs.mkdirSync(dir, { recursive: true });
      for (const txt of trechos(E, lang)) {
        const destino = path.join(dir, arquivo(txt));
        if (!fs.existsSync(destino)) await gerar(voz, txt, destino, chave);
      }
    }
  } finally { gravarIndice(E); }
}

if (require.main === module) main(process.argv.slice(2)).catch((e) => { console.error(e.message); process.exit(1); });
module.exports = { trechos };
