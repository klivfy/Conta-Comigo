/* Lista e gera os áudios das vozes gravadas (Kokoro-82M, Apache 2.0), em download/conta-comigo/audio/.
   Sem --gerar, só conta o que falta. Para gerar precisa de ffmpeg e, uma vez, do Python (3.10 a 3.12):
     python -m venv .venv-voz && .venv-voz/bin/pip install -r scripts/requirements-voz.txt
     CC_PYTHON=.venv-voz/bin/python node scripts/build_voice.cjs --gerar [pt|en|es] [feminina|masculina]
   Roda na própria máquina, sem chave e sem custo (o modelo é baixado na primeira vez).
   --indice refaz só js/voz-indice.js. Mudou um texto falado? Rode de novo: gera só o que falta.
   Trocou de voz ou de modelo? Apague audio/ antes, senão o que já existe fica. */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const os = require('os');
const readline = require('readline');
const { spawn, spawnSync } = require('child_process');
const { loadEngine } = require('../tests/load-engine.cjs');

const APP = path.join(__dirname, '..', 'download', 'conta-comigo');
const VOZES = ['feminina', 'masculina']; // o nome da voz no modelo está em voz_kokoro.py
const IDIOMAS = ['pt', 'en', 'es'];

/* Gravações de um idioma. Cada uma é uma frase natural, cortada depois nos trechos que o app
   toca: [["Quanto é vinte", "mais treze?"], ...]. Gravar a frase inteira evita número solto
   engolido e dá a entonação certa aos pedaços. Pontos ficam na voz do aparelho. "Orgulhosa" só entra na voz feminina. */
function tomadas(E, lang, voz) {
  const lista = JSON.parse(E.ev(`(() => {
    LANG = '${lang}';
    const d = I18N.${lang}, out = [];
    const n = (v) => numWord('${lang}', v);
    const faixa = (i, f) => { const r = []; for (let v = i; v <= f; v++) r.push(v); return r; };
    /* frase pronta, sem o nome da criança e separada como o app separa */
    const fala = (s) => {
      const seg = TTS.segments(semNome(TTS.stripEmoji(s), '{name}')).map((x) => x.text);
      out.push(seg.filter((t) => !/[{}]|:$/.test(t)));
    };
    /* casa os primeiros números com os segundos: cada frase rende um trecho novo de cada */
    const conta = (chave, as, bs) => {
      const m = d[chave];
      const corte = chave === 't_miss' ? m.lastIndexOf(' ') : m.indexOf(' ', m.indexOf('{a}'));
      const por = (s, v) => s.replace(/[{][a-z][}]/, n(v));
      for (let i = 0; i < Math.max(as.length, bs.length); i++)
        out.push([por(m.slice(0, corte), as[i % as.length]), por(m.slice(corte + 1), bs[i % bs.length])]);
    };
    const produtos = [];
    [[2, 3], [2, 5], [3, 6], [4, 9], [6, 12]].forEach(([i, f]) => faixa(i, f).forEach((g) => faixa(i, f).forEach((k) => produtos.push(g * k))));
    ['t_see', 't_cmp', 't_eq', 't_seq', 'hint', 'breathe_done', 's_sample_txt', 'pr_tempo'].forEach((k) => fala(d[k]));
    for (let v = 0; v <= 50; v += 5) out.push(faixa(v, Math.min(50, v + 4)).map(n));
    conta('t_add', faixa(1, 49), faixa(1, 49).reverse());
    conta('t_sub', faixa(2, 30), faixa(1, 29));
    conta('t_miss', faixa(1, 49), faixa(3, 50));
    conta('t_mul', faixa(2, 7), faixa(2, 12));
    conta('t_div', [...new Set(produtos)], faixa(2, 12));
    faixa(1, 50).forEach((v) => { fala(d.t_double.replace('{n}', n(v))); if (v > 1) fala(d.t_half.replace('{n}', n(v * 2))); });
    ['praise', 'greet', 'pr_fast', 'pr_persist', 'pr_end', 'pr_boss', 'pr_record', 'cm_err_plain'].forEach((k) => d[k].forEach(fala));
    d.pr_combo.forEach((s) => [3, 5, 7, 9].forEach((c) => fala(s.replace('{n}', c))));
    d.cm_err_item.forEach((s) => ITEMS.forEach((it) => fala(s.replace('{item}', itemWord(it, 2))
      .replace('{art}', itemFem(it) ? (LANG === 'es' ? 'las' : 'as') : (LANG === 'es' ? 'los' : 'os')))));
    /* histórias: quem + quantos + o que aconteceu, combinados na hora */
    const MOEDAS = { pt: ['BRL'], en: ['USD'], es: ['EUR', 'MXN'] };
    const parte = (chave, o) => TTS.segments(d[chave]).map((x) => x.text.replace(/[{](\\w+)[}]/g, (m, k) => (k in o ? o[k] : m)));
    const nomes = NAMES.${lang};
    const objetos = [];
    /* "três uvas, quatro uvas...": em lista, para gastar menos caracteres que uma história por objeto */
    ITEMS.forEach((it) => { for (let v = 1; v <= 49; v += 5) {
      const l = faixa(v, Math.min(49, v + 4)).map((x) => n(x) + ' ' + itemWord(it, x));
      objetos.push(...l); out.push(l);
    } });
    const junta = (modelo, i, o) => {
      const [antes, depois] = modelo.split(/ ?[{][akg][}] [{]item[}]/);
      return [antes.replace('{name}', nomes[i % nomes.length]), objetos[i % objetos.length], ...(depois === '.' ? [] : [depois.trim().replace('{b}', o.b).replace('{g}', o.b)])];
    };
    const s1 = TTS.segments(d.st_1), s2 = TTS.segments(d.st_2), s3 = TTS.segments(d.st_3), s4 = TTS.segments(d.st_4);
    faixa(0, 97).forEach((i) => out.push(junta((i % 2 ? s1 : s2)[0].text, i, { b: n(1 + (i >> 1)) })));
    faixa(0, 7).forEach((i) => out.push(junta(s4[0].text, i, { b: n(2 + i % 5) })));
    faixa(2, 5).forEach((k) => { ITEMS.forEach((it) => out.push([s3[0].text.replace('{k}', n(k)).replace('{item}', itemWord(it, k))])); out.push([s3[1].text.replace('{g}', n(k))]); });
    [s1, s2, s3, s4].forEach((s) => out.push([s[s.length - 1].text]));
    /* dinheiro, na moeda mais comum de cada idioma */
    MOEDAS.${lang}.forEach((c) => {
      const m = CURRENCIES[c].w.${lang};
      fala(d.t_m_coins.replace('{m}', m)); fala(d.t_2x2.split('{m}').join(m));
      faixa(2, 40).forEach((p) => out.push([parte('t_change', { p: n(p), m })[0]]));
    });
    faixa(3, 60).forEach((v) => out.push([parte('t_change', { v: n(v) })[1]]));
    (LANG === 'es' ? ['cambio', 'vuelto', 'vuelta'] : ['']).forEach((c) => out.push([parte('t_change', { c })[2]]));
    return JSON.stringify(out);
  })()`));
  return lista.map((p) => (voz === 'masculina' ? p.filter((t) => !/orgulhosa|orgullosa/i.test(t)) : p)).filter((p) => p.length);
}
const trechos = (E, lang, voz) => [...new Set(tomadas(E, lang, voz).flat())];

/* vírgula entre os pedaços sem pontuação: dá a pausa curta onde o corte cai */
const frase = (partes) => partes.map((p, i) => (i < partes.length - 1 && !/[.!?…:;,]$/.test(p) ? p + ',' : p)).join(' ');
const arquivo = (texto) => crypto.createHash('sha1').update(texto).digest('hex').slice(0, 12) + '.mp3';

const HZ = 44100;
function ffmpeg(args, input) {
  const r = spawnSync('ffmpeg', ['-loglevel', 'error', '-y', ...args], { input, maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Error('ffmpeg: ' + (r.stderr || r.error));
  return r.stdout;
}
/* energia média de 10 ms em torno da amostra i */
function rms(pcm, i) {
  let s = 0, c = 0;
  for (let k = Math.max(0, i - 220); k < Math.min(pcm.length, i + 220); k++) { s += pcm[k] * pcm[k]; c++; }
  return Math.sqrt(s / Math.max(1, c));
}

/* um processo Python fica aberto por idioma, para carregar o modelo uma vez só */
function sintetizador(lang) {
  const p = spawn(process.env.CC_PYTHON || 'python3', [path.join(__dirname, 'voz_kokoro.py'), lang], { stdio: ['pipe', 'pipe', 'inherit'] });
  const linhas = readline.createInterface({ input: p.stdout })[Symbol.asyncIterator]();
  let falha = null;
  p.on('error', (e) => { falha = e; });
  p.stdin.on('error', () => { /* o processo morreu: o erro sai na leitura */ });
  return {
    async pedir(pedido) {
      p.stdin.write(JSON.stringify(pedido) + '\n');
      const { value, done } = await linhas.next();
      if (done) throw falha || new Error('voz_kokoro.py parou (veja a mensagem acima).');
      return JSON.parse(value);
    },
    fechar: () => p.stdin.end(),
  };
}

async function gerar(sint, voz, partes, dir, tmp) {
  const wav = path.join(tmp, 'frase.wav');
  const { cortes: emendas } = await sint.pedir({ voz, partes, saida: wav });
  const cru = ffmpeg(['-i', wav, '-ac', '1', '-ar', String(HZ), '-f', 's16le', '-']);
  const pcm = new Int16Array(cru.buffer.slice(cru.byteOffset, cru.byteOffset + (cru.length & ~1)));
  /* volume igual em todas as frases: média das partes faladas em -20 dBFS, sem estourar o pico */
  let soma = 0, qtd = 0, pico = 1;
  for (let i = 220; i < pcm.length; i += 441) { const e = rms(pcm, i); if (e > 300) { soma += e * e; qtd++; } }
  for (const v of pcm) pico = Math.max(pico, Math.abs(v));
  const ganho = Math.min(3277 / Math.sqrt(soma / Math.max(1, qtd)), 27500 / pico);
  /* corta no ponto mais silencioso entre o fim de um pedaço e o começo do outro */
  const cortes = [0];
  emendas.forEach(([fim, inicio]) => {
    const de = Math.round((fim - 0.03) * HZ);
    const ate = Math.round((inicio + 0.03) * HZ);
    let melhor = de, menor = Infinity;
    for (let i = de; i <= Math.max(de, ate); i += 110) { const e = rms(pcm, i); if (e < menor) { menor = e; melhor = i; } }
    cortes.push(melhor);
  });
  cortes.push(pcm.length);
  partes.forEach((p, i) => {
    let a = cortes[i], b = cortes[i + 1];
    while (a < b && rms(pcm, a) * ganho < 90) a += 110;
    while (b > a && rms(pcm, b) * ganho < 90) b -= 110;
    a = Math.max(cortes[i], a - 880); b = Math.min(cortes[i + 1], b + 1760);
    const out = new Int16Array(Math.max(0, b - a));
    for (let k = 0; k < out.length; k++) out[k] = Math.round(pcm[a + k] * ganho * Math.min(1, k / 220, (out.length - k) / 440));
    ffmpeg(['-f', 's16le', '-ar', String(HZ), '-ac', '1', '-i', 'pipe:0', '-ar', '24000', '-b:a', '24k', '-map_metadata', '-1', path.join(dir, arquivo(p))],
      Buffer.from(out.buffer));
  });
}

function gravarIndice(E) {
  const indice = {};
  for (const lang of IDIOMAS) for (const voz of VOZES) {
    const dir = path.join(APP, 'audio', lang, voz);
    for (const txt of trechos(E, lang, voz)) {
      if (fs.existsSync(path.join(dir, arquivo(txt)))) ((indice[lang] = indice[lang] || {})[voz] = indice[lang][voz] || {})[txt] = arquivo(txt);
    }
  }
  fs.writeFileSync(path.join(APP, 'js', 'voz-indice.js'),
    '/* gerado por scripts/build_voice.cjs: não edite à mão. Vazio = sem áudio gravado no pacote. */\nwindow.CC_VOZ = ' + JSON.stringify(indice) + ';\n');
}

async function main(args) {
  const E = loadEngine();
  const escolhe = (todos) => { const r = todos.filter((x) => args.includes(x)); return r.length ? r : todos; };
  const falta = [];
  for (const lang of escolhe(IDIOMAS)) for (const voz of escolhe(VOZES)) {
    const dir = path.join(APP, 'audio', lang, voz);
    const tem = new Set(trechos(E, lang, voz).filter((x) => fs.existsSync(path.join(dir, arquivo(x)))));
    const antes = falta.length;
    for (const partes of tomadas(E, lang, voz)) {
      if (partes.every((p) => tem.has(p))) continue;
      partes.forEach((p) => tem.add(p));
      falta.push({ lang, voz, partes, dir });
    }
    const novas = falta.slice(antes);
    console.log(`${lang} ${voz}: ${trechos(E, lang, voz).length} trechos, faltam ${novas.length} frases (${novas.reduce((s, f) => s + frase(f.partes).length, 0)} caracteres)`);
  }
  console.log(`total a gerar: ${falta.reduce((s, f) => s + frase(f.partes).length, 0)} caracteres`);
  if (args.includes('--gerar')) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cc-voz-'));
    try {
      /* o que já foi gravado fica, então dá para repetir o comando */
      for (const lang of IDIOMAS) {
        const doIdioma = falta.filter((f) => f.lang === lang);
        if (!doIdioma.length) continue;
        const sint = sintetizador(lang);
        try {
          for (const [i, f] of doIdioma.entries()) {
            fs.mkdirSync(f.dir, { recursive: true });
            await gerar(sint, f.voz, f.partes, f.dir, tmp);
            if ((i + 1) % 250 === 0 || i + 1 === doIdioma.length) console.log(`${lang}: ${i + 1}/${doIdioma.length}`);
          }
        } finally { sint.fechar(); }
      }
    } finally {
      gravarIndice(E);
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  } else if (args.includes('--indice')) gravarIndice(E);
}

if (require.main === module) main(process.argv.slice(2)).catch((e) => { console.error(e.message); process.exit(1); });
module.exports = { trechos, arquivo };
