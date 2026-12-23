# Linux — Conta Comigo

**Pacotes:** workflow *Linux (Electron)* (artefato `conta-comigo-linux-<versão>`): AppImage, `.deb` e
`.snap`, x64. Local: `python scripts/build_pwa.py`, copiar `download/conta-comigo-pwa/*` para
`native/windows/app/` e `npm run dist:linux` em `native/windows/`.

## Snap Store (Ubuntu)

1. Conta em <https://snapcraft.io> e `sudo snap install snapcraft --classic`.
2. `snapcraft login` e `snapcraft register conta-comigo-matematica`.
3. `snapcraft upload --release=stable conta-comigo-linux-<versão>-amd64.snap`.
4. Ficha em <https://snapcraft.io/snaps>: textos da [Microsoft Store](microsoft-store-windows.md)
   (sem a seção do Windows), capturas `imagens/<idioma>/desktop-1920x1080/`, categoria Educação.

## AppImage e `.deb`

Anexar a uma *release* do GitHub. O AppImage também pode ser listado no
[AppImageHub](https://appimage.github.io/).

## Flathub

**Não há manifesto aqui, de propósito.** A regra do Flathub não aceita manifesto nem pedido de
inclusão escritos ou abertos com ajuda de IA
([mudança de 2026](https://linuxiac.com/flathub-reverses-ai-generated-app-ban-now-requires-disclosure/);
leia o texto atual em <https://docs.flathub.org/docs/for-app-authors/requirements>). Se quiser o
Flathub, uma pessoa escreve o manifesto e abre o pedido. ID: `com.klivfy.conta.comigo.matematica`,
que exige provar o domínio `klivfy.com`.

## Antes de publicar

Testar num Ubuntu real a voz (depende do `speech-dispatcher` do sistema; sem ele o jogo fica mudo,
mas jogável) e o backup.

## Dados da empresa (cadastro nas lojas)

Klivfy Tecnologia e Consultoria em TI LTDA · CNPJ 68.027.889/0001-34
Rua Pais Leme, 215, Conj 1713, Pinheiros, São Paulo/SP, CEP 05424-150
