# Conta Comigo — Arquivos gerados

Extensão de navegador (Chrome + Firefox) de matemática lúdica para crianças a partir de 4 anos.
Versão atual: **v2.8.2**

## ⚠️ A extensão parece igual? Como atualizar e confirmar

Versões carregadas manualmente **não se atualizam sozinhas** — se o jogo parece o de antes, o navegador provavelmente ainda está com a build antiga. Para confirmar em 1 segundo: abra o jogo e olhe o **topo da tela** — desde a v2.4.1 há um **selo de versão** (ex.: `v2.8.2`) ao lado de 🔥. Sem selo = build anterior à 2.4.1.

**Importante sobre o progresso:** recarregar a extensão (botão ↻ em `chrome://extensions`) **preserva** estrelas, conquistas e perfis; **remover e reinstalar apaga**. Antes de remover, salve um **backup datado** pelo 💾 da tela de Conquistas ou pelo painel dos responsáveis; depois restaure em *Dados → Restaurar em outro aparelho*.

**Atualizar (Chrome/Edge/Brave):** com a extensão ainda instalada, clique em ↻ Recarregar no cartão da extensão e escolha a pasta nova descompactada (preserva tudo). Ou: salvar o backup → remover → carregar o zip novo → restaurar o backup.
**Atualizar (Firefox):** `about:debugging#/runtime/this-firefox` → *Recarregar*.

## Novidades da v2.8.2

- **Vozes gravadas novas** (feminina e masculina, geradas com o Kokoro-82M), agora também nas histórias e no dinheiro.

## Novidades da v2.8.1

- **Contraste revisado em todos os temas e no alto contraste**: o título deixou de usar degradê no texto (virou uma faixa colorida logo abaixo), o anel de foco do teclado ficou visível no tema Espaço, e no alto contraste os botões de ícone, as missões e os pontos de progresso ganharam borda branca.
- **Dica mais clara**: a resposta sugerida ganhou contorno tracejado (o foco do teclado continua sólido) e a lâmpada.
- **Textos maiores**: o painel dos responsáveis passou a 16 px, e a loja e as conquistas, a 14 px no mínimo.
- **Controle por voz**: "Jogar agora", "Próximo prêmio" e os itens da loja ainda caros têm nomes que começam pelo texto que aparece na tela.
- **Mapa de domínio**: antes das primeiras rodadas, um aviso único no lugar de 13 linhas iguais de "Poucos dados".
- **Celular**: o ➕ do fundo some em telas estreitas (caía atrás do mascote), e o efeito de passar o mouse só vale onde existe mouse.

## Novidades da v2.8.0

- **Jogar agora**: um toque grande na tela inicial com a sugestão do dia; boas-vindas com o nome da criança falado.
- **Fim de rodada e loja**: quantas estrelas faltam para o mascote mudar; a loja mostra primeiro o que já é da criança; missões e conquistas dizem o objetivo ao toque.
- **Contar arrastando** (protótipo, só em Contar): o objeto vai para a cesta e o jogo fala o número. Tocar ou Enter continua funcionando.
- **Painel dos responsáveis**: resumo da semana em uma frase; mapa de domínio só com 20 questões; semanas com datas.
- **Backup**: salvar e restaurar. Restaurar mostra quem, quantas estrelas e a data antes de trocar, avisa se o backup é mais antigo, e dá para desfazer por 7 dias.
- **Vibração leve** (só nos apps Android e iPhone): pode ser desligada no painel.

- **Progresso protegido**: o jogo, o painel dos responsáveis e a nova aba não se sobrescrevem mais (antes, um painel aberto podia devolver as estrelas ao valor antigo).
- **Sincronização por perfil**: funciona com vários perfis (antes falhava em silêncio acima de 8 KB) e o painel mostra se deu certo.
- **Acessibilidade**: o leitor de tela não diz a resposta ao contar; contar funciona pelo teclado; Comparar mantém A, B e = na ordem das caixas; contadores da barra com nome; Esc fecha avisos; balão de fala fica mais tempo sem voz.
- **Por região**: moeda do modo Dinheiro (real, euro, dólar, libra, peso ou só moedas) e voz e palavra do troco em espanhol.
- **Painel**: tom de voz por perfil mostra o valor certo; "Modos jogados" no lugar do "Mistão x/12".

## Novidades da v2.6.3

- **Contagem no idioma do jogo**: ao tocar nos objetos para contar, a narração fala "one, two, three" em inglês e "uno, dos, tres" em espanhol (antes falava sempre em português).
- **Identificador único** `com.klivfy.conta.comigo.matematica` em Android, iPhone/iPad/Mac e Windows (regra em `IDENTIFICADORES.md`, conferida pelo `sync_check`). O Firefox mantém `conta-comigo@klivfy.com`.
- **Android**: `minSdk` 26 (Android 8.0) e `targetSdk` 37 (mínimos do Capacitor 9), R8 ligado com arquivo de desofuscação no `.aab` (0,8 MB) e AGP 9.4.1.
- **Windows**: arquivos renomeados para `conta-comigo-windows-<versão>-x64-<instalador|portatil|loja>`; o instalador usa o identificador novo.
- **Lojas**: pacote de publicação das 5 lojas em pt, en e es (`conta-comigo/loja/`), política de privacidade trilíngue e vídeo promocional.

## Novidades da v2.6.2

- **Responsividade total** — o mesmo jogo se adapta de **320px** (celular pequeno) a **1920px+** (monitor): herói empilha em telas estreitas, tipografia fluida (`clamp`), grades que se reorganizam e nada transborda (testado em 320/360/768/844×390/1440/1920).
- **Modo paisagem (celular deitado)** — quando a altura é curta, topbar compacta, herói em linha única e jogo encaixa sem rolagem.
- **Toque aprimorado** — alvos ≥44px, `touch-action: manipulation` (sem atraso de 300ms/zoom duplo) e feedback por pressão em telas sem hover.
- **Apps e PWA** — `dvh` + `safe-area` (notch/barra de gestos) e `viewport-fit=cover` no jogo.
- **Vozes humanizadas (Fase 2 do estudo de voz)** — lista de vozes **agrupada por qualidade** (🌟 naturais → ⚡ neurais/rede → padrão → básicas), detector que prioriza "Online (Natural)" do Edge, Premium/Enhanced da Apple e Google de rede e afasta motores robóticos (eSpeak, Pico…), **nota "Voz ativa"** nas opções e **guia gratuito** para obter vozes mais humanas por plataforma (Edge, Windows, Android, iPhone/Mac, Linux/Piper) — tudo em PT/EN/ES.
- Estudo completo: `Conta-Comigo-Estudo-Vozes-Humanizadas-v2.pdf` (comparativo e roteiro).

## Novidades da v2.5.0

- **Contra o Tempo** — novo desafio: 60 segundos de fôlego com recorde próprio por perfil.
- **Baús de recompensa** por ofensiva (3/7/14/21/30 dias): estrelas + figurinha garantida.
- **5 mascotes adultas** na loja (raposa, panda, dino, unicórnio, robô) + 3 temas novos (Oceano, Doces, Neve) + 3 acessórios novos.
- **Álbum com 36 figurinhas** (+12) e **20 conquistas** (2 secretas).
- **Persistência reforçada**: backup datado de um clique (vitrine de conquistas e painel), lembrete da idade do backup, estado blindado contra migrações.
- **Android**: pacote **PWA instalável e offline** (`conta-comigo-pwa-android-2.5.0.zip`), build Firefox com `gecko_android` (Firefox 113+) e rota Play Store via TWA documentada.
- Estudo completo: `Conta-Comigo-Estudo-Funcoes-Recompensas-e-Android.pdf` (30 funções: 10 alta / 10 média / 10 baixa).

## Extensão (instalação manual)

| Arquivo | Uso |
|---|---|
| `conta-comigo-chrome-2.8.2.zip` | Pacote para Chrome/Edge/Brave (Manifest V3, service worker) |
| `conta-comigo-firefox-2.8.2.zip` | Pacote para Firefox computador **e Android** (event page + `gecko_android` 128+) |
| `conta-comigo-pwa-2.8.2.zip` | **Web/PWA** (computador, Android e iPhone): instalável e offline, com convite para instalar. No Android e no iPhone também existe o app local das lojas |

- Instalação e novidades: abra `conta-comigo/demo.html` no navegador.
- Pasta `conta-comigo/` = fonte única (build Chromium). As pastas `conta-comigo-firefox/` e `conta-comigo-pwa/` são geradas por `python scripts/build_packages.py` e `python scripts/build_pwa.py` e não ficam no Git.
- Novo na v2.4.1: **selo de versão visível no topo do jogo** (confirmação instantânea da build) e versão dinâmica nas opções.
- O que há de novo na v2.4.0: **voz cordial (Fase 1 do estudo)** — seleção automática de vozes naturais/neurais do sistema, prosódia por pontuação, biblioteca de falas afetuosas com o nome da criança (PT/EN/ES), voz por perfil, botão ouvir amostra, narração/efeitos separados, tempo extra por questão, reduzir movimentos, medalhas de persistência e modo sem loja.
- O que houve na v2.3.0: portão parental por senha (criada pelo adulto responsável em onboarding na primeira sessão, com lembrete de segurança, bloqueio progressivo após erros, troca de senha e redefinição de emergência) — a central de configurações deixou de ser aberta por conta de multiplicação.

## Estudos e documentos (PT-BR)

| Arquivo | Conteúdo |
|---|---|
| `Conta-Comigo-Estudo-Funcoes-Recompensas-e-Android.pdf` | 30 funções idealizadas (10 alta / 10 média / 10 baixa complexidade): desafios, prêmios, colecionáveis, temas, mascotes, loja, persistência das conquistas — e os 3 caminhos Android (PWA, Firefox AMO, Play via TWA) |
| `Conta-Comigo-Estudo-Vozes-Humanizadas-v2.pdf` | **Novo (v2.6)**: 2º estudo de voz — comparativo de modelos humanizados (Edge "Online (Natural)", tiers Apple, Google de rede, Piper/Kokoro WASM offline, nuvem com ressalvas COPPA/LGPD) e o que foi implementado |
| `Conta-Comigo-Estudo-Voz-Natural-e-Cordial.pdf` | 1º estudo de voz (v2.4): motor local aprimorado, vozes neurais do sistema, nuvem e pacote gravado — recomendação em 3 fases |
| `Conta-Comigo-Estudo-de-Expansao-e-Seguranca.docx` | Estudo de expansão e segurança: pontuação por rapidez (implementada na v2.2.0), login Google via Supabase no MV3 (sem qualquer chat/troca de mensagens), LGPD/COPPA, acessibilidade WCAG, usabilidade e plano STRIDE |
| `Conta-Comigo-Analise-de-Conceito-e-Propostas-de-Melhorias.docx` | Análise de conceito e primeiras propostas de melhorias |
| `Conta-Comigo-750-Melhorias.xlsx` | Levantamento com **750 melhorias**: 250 de alto, 250 de médio e 250 de baixo impacto, em 23 domínios, com esforço, faixa de versão e Resumo com fórmulas vivas |
| `Conta-Comigo-150-Melhorias.xlsx` | Edição complementar **inédita** com mais 150 melhorias (50 alto / 50 médio / 50 baixo), sem sobreposição com a de 750 |

## Loja

- `conta-comigo/loja/` — checklist de publicação, listagem das lojas, política de privacidade e capturas de tela.
