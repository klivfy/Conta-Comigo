import { webview } from '@kit.ArkWeb';
import { common, Want } from '@kit.AbilityKit';

/* Mesmos endereços de LEGAL em js/engine.js (tests/engine.test.cjs confere que não se afastam). */
const LEGAL_URLS: string[] = [
  'https://klivfy.com/privacidade',
  'https://klivfy.com/termos-de-uso',
  'https://klivfy.com/suporte',
];

@Entry
@Component
struct Index {
  private controller: webview.WebviewController = new webview.WebviewController();

  // botão Voltar: volta dentro do jogo; na primeira tela, o sistema minimiza o app
  onBackPress(): boolean {
    if (this.controller.accessBackward()) {
      this.controller.backward();
      return true;
    }
    return false;
  }

  build() {
    Column() {
      Web({ src: $rawfile('www/index.html'), controller: this.controller })
        .domStorageAccess(true) // o progresso fica no localStorage
        .fileAccess(false)
        .geolocationAccess(false)
        .onLoadIntercept((event) => {
          const url = event.data.getRequestUrl();
          if (url.startsWith('resource://')) {
            return false;
          }
          // única saída: os canais oficiais, no navegador do sistema; o resto é bloqueado
          if (LEGAL_URLS.includes(url)) {
            const want: Want = { action: 'ohos.want.action.viewData', uri: url };
            (getContext(this) as common.UIAbilityContext).startAbility(want);
          }
          return true;
        })
    }
    .width('100%')
    .height('100%')
  }
}
