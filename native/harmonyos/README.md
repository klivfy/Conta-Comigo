# HarmonyOS NEXT (Huawei)

Casca ArkTS com o componente `Web` (ArkWeb), que abre o mesmo jogo da PWA de dentro do pacote.
O HarmonyOS NEXT **não roda APK**: esta pasta é um app separado do Android.

**Estado: projeto base, ainda não compilado nem testado.** O DevEco Studio não roda no CI nem no
ambiente em que isto foi escrito. Antes de publicar, siga `download/conta-comigo/loja/lojas/huawei.md`.

```bash
python3 scripts/build_harmony.py   # copia o jogo para rawfile/www e gera os ícones
```
Depois abra `native/harmonyos` no DevEco Studio, configure a assinatura e gere o `.app`.
