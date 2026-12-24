"""Síntese das vozes gravadas com o Kokoro-82M (Apache 2.0), na própria máquina.

Chamado por build_voice.cjs. Lê um pedido JSON por linha no stdin
({"voz", "partes", "saida"}), grava o WAV em "saida" e responde uma linha JSON
com os cortes: para cada emenda, o intervalo (em segundos) entre o último som de
um pedaço e o primeiro do seguinte, tirado das durações que o próprio modelo prevê.
Uso: python voz_kokoro.py <pt|en|es>
"""
import json
import sys
import unicodedata

import soundfile as sf
from kokoro import KModel, KPipeline

REPO = 'hexgrad/Kokoro-82M'
CODIGO = {'pt': 'p', 'en': 'a', 'es': 'e'}
VOZES = {
    'pt': {'feminina': 'pf_dora', 'masculina': 'pm_alex'},
    'en': {'feminina': 'af_heart', 'masculina': 'am_michael'},
    'es': {'feminina': 'ef_dora', 'masculina': 'em_alex'},
}
VELOCIDADE = 0.95  # um pouco mais devagar, para criança acompanhar
HZ = 24000
AMOSTRAS_POR_QUADRO = 600  # cada unidade de pred_dur


def som(c):
    """Fonema (e não espaço nem pontuação)."""
    return unicodedata.category(c)[0] not in 'ZPS'


def main():
    lang = sys.argv[1]
    saida = sys.stdout
    sys.stdout = sys.stderr  # avisos das bibliotecas não podem entrar no protocolo
    modelo = KModel(repo_id=REPO).eval()
    fonetica = KPipeline(lang_code=CODIGO[lang], repo_id=REPO, model=False)
    packs = {}
    for linha in sys.stdin:
        pedido = json.loads(linha)
        partes = pedido['partes']
        ps, limites = '', []
        for i, parte in enumerate(partes):
            f = ' '.join(r.phonemes for r in fonetica(parte)).strip()
            if i < len(partes) - 1 and f[-1:] not in '.!?…:;,':
                f += ','  # pausa curta onde o corte cai
            f = ''.join(c for c in f if c in modelo.vocab)
            if not any(map(som, f)):
                raise SystemExit(f'sem fonemas: {parte!r}')
            if ps:
                ps += ' '
            limites.append((len(ps), len(ps) + len(f)))
            ps += f
        if len(ps) > 510:
            raise SystemExit(f'frase longa demais para o modelo: {partes!r}')
        nome = VOZES[lang][pedido['voz']]
        pack = packs.get(nome)
        if pack is None:
            pack = packs[nome] = fonetica.load_voice(nome)
        r = KPipeline.infer(modelo, ps, pack, VELOCIDADE)
        # inicio[k] = instante em que começa o fonema k (pred_dur tem uma folga em cada ponta)
        inicio = [0]
        for d in r.pred_dur.tolist():
            inicio.append(inicio[-1] + d * AMOSTRAS_POR_QUADRO / HZ)
        inicio = inicio[1:]
        cortes = []
        for (a, b), (c, d) in zip(limites, limites[1:]):
            ultimo = max(k for k in range(a, b) if som(ps[k]))
            primeiro = min(k for k in range(c, d) if som(ps[k]))
            cortes.append([inicio[ultimo + 1], inicio[primeiro]])
        sf.write(pedido['saida'], r.audio.numpy(), HZ)
        print(json.dumps({'cortes': cortes}), file=saida, flush=True)


if __name__ == '__main__':
    main()
