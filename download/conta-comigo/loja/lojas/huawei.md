# Huawei — Conta Comigo

A Huawei tem hoje dois mundos:

| Aparelho | Pacote | Loja |
|---|---|---|
| Huawei com EMUI ou HarmonyOS até a 4 (base Android) | o APK do Android | AppGallery ([`android-outras-lojas.md`](android-outras-lojas.md)) |
| **HarmonyOS 5 ou mais novo (NEXT)** | app próprio, `native/harmonyos` | AppGallery para HarmonyOS |

## HarmonyOS NEXT: o que pesar antes

- Os celulares com HarmonyOS 5+ são vendidos **só na China**
  ([situação na Europa](https://harmonyos.eu/harmonyos-in-europe/)). O público em pt, en e es é quase
  nenhum, e publicar na China continental tem exigências próprias (registro ICP).
- A voz do sistema (Core Speech Kit) é documentada só para chinês. Não se sabe se o ArkWeb fala pelo
  `speechSynthesis`; sem voz, a criança que ainda não lê perde muito.

## Estado do projeto

Casca ArkTS que abre o jogo de dentro do pacote. **Nunca foi compilada.** Falta, no DevEco Studio:

1. `python3 scripts/build_harmony.py` e abrir `native/harmonyos` (o DevEco pode pedir para atualizar
   a versão do SDK e do hvigor).
2. Testar: o jogo carrega de `rawfile` (a CSP `'self'` pode precisar de ajuste), o progresso persiste
   depois de fechar o app, voz, painel dos responsáveis e Voltar.
3. **Backup:** salvar e restaurar arquivo não têm ponte nativa ainda; provavelmente não funcionam.
4. Conta verificada no AppGallery Connect, certificado e perfil de assinatura (nunca no Git), gerar o
   `.app` e enviar.

## Dados da empresa (cadastro nas lojas)

Klivfy Tecnologia e Consultoria em TI LTDA · CNPJ 68.027.889/0001-34
Rua Pais Leme, 215, Conj 1713, Pinheiros, São Paulo/SP, CEP 05424-150
