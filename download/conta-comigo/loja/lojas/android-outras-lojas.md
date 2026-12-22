# Lojas Android além do Google Play — Conta Comigo

O jogo vai dentro do app e não usa serviços do Google, então o **mesmo APK assinado** do workflow
*Android* serve a todas. Sem os secrets da chave o CI gera `…-sem-assinatura`, que **nenhuma loja
aceita**.

## Antes de tudo: verificação de desenvolvedor do Android

Desde 30/09/2026, no Brasil, na Indonésia, em Singapura e na Tailândia, aparelhos Android
certificados conferem se o app é de um desenvolvedor verificado, **inclusive quando vem de outra
loja** ([guia oficial](https://developer.android.com/developer-verification/guides)).

- A conta do Play Console já conta como verificada para o que sai pelo Play.
- O APK das outras lojas é assinado com a **chave de upload**, diferente da chave do *Play App
  Signing*. Registre o pacote `com.klivfy.conta.comigo.matematica` **também com essa chave**, pelo
  Play Console, antes de publicar fora do Play.
- Assinaturas diferentes significam que quem instalou por uma loja não atualiza por outra sem
  desinstalar (e perde o progresso, salvo backup).

## Lojas

| Loja | Enviar | Conta e exigências | Alcance |
|---|---|---|---|
| **Samsung Galaxy Store** | APK ou AAB | [Seller Portal](https://seller.samsungapps.com). Para distribuir app (mesmo gratuito) fora da Coreia é preciso virar *Commercial Seller*: documento de empresa (a Samsung recomenda D-U-N-S) em inglês; a aprovação leva dias ([requisitos](https://developer.samsung.com/galaxy-store/prepare.html)) | Aparelhos Samsung |
| **Huawei AppGallery** (Android/EMUI) | APK | [AppGallery Connect](https://developer.huawei.com/consumer/en/appgallery/), conta verificada. Não serve ao HarmonyOS NEXT: veja [`huawei.md`](huawei.md) | Huawei com Android |
| **Amazon Appstore** | APK ou AAB | [Amazon Developer](https://developer.amazon.com/apps-and-games). Só tablets Fire e Fire TV. Marque só tablets: o jogo não foi testado com controle remoto | Fire, incluindo Fire Kids |
| **Xiaomi GetApps** | APK | Conta Xiaomi de desenvolvedor | Xiaomi |
| **Uptodown** | APK | [Developers Console](https://en.uptodown.com/developers-console), gratuito | América Latina e Espanha |
| **Aptoide** | APK | Conta de desenvolvedor Aptoide | Geral |
| **F-Droid** | — | Não se aplica: exige licença livre | — |

**Textos e imagens:** os do [Google Play](google-play.md), tirando menções ao Google Play. Os limites
de campos e os tamanhos de imagem mudam de loja para loja: confira no painel de cada uma.

**Antes de cada envio:** instale o APK num aparelho daquela marca e teste voz, Voltar, backup e os
links do rodapé (o WebView do Fire OS e de alguns Huawei é mais antigo).

## Dados da empresa (cadastro nas lojas)

Klivfy Tecnologia e Consultoria em TI LTDA · CNPJ 68.027.889/0001-34
Rua Pais Leme, 215, Conj 1713, Pinheiros, São Paulo/SP, CEP 05424-150
