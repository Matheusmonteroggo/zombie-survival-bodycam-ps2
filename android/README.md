# Noite na Mata — Cliente Android (APK)

Shell **WebView** nativo que abre o deploy do Render em tela cheia, do mesmo jeito
que o cliente desktop (`desktop/`) abre. O jogo continua 100% no servidor: o APK
não empacota o jogo, então qualquer update publicada no Render chega ao celular
sem precisar gerar um APK novo.

## O que o app faz

- Carrega `https://zombie-survival-bodycam-ps2.onrender.com/` em tela cheia imersiva.
- Trava em paisagem (`sensorLandscape`) e mantém a tela ligada.
- Habilita WebGL, `localStorage`, áudio sem gesto e WebSocket (Socket.IO).
- Libera o **microfone** para o chat de voz 3D do co-op (permissão pedida na primeira vez que você toca em **🎙 ATIVAR VOZ 3D**).
- Tela de loading própria com aviso de "servidor acordando" (Render free).
- Tela de erro com botão **TENTAR NOVAMENTE** para falhas de rede e 502/503.
- Botão voltar: sai da página ou abre o diálogo "Sair do jogo".
- Suporta o botão **TELA CHEIA** do jogo (Fullscreen API).
- Links externos abrem no navegador do celular.

## Requisitos para buildar

- **JDK 17+** (`javac`, `keytool`).
- **Android SDK** com:
  - `platforms;android-35`
  - `build-tools;35.0.0`
- Não precisa de Gradle nem Android Studio.

Se o SDK não estiver no caminho padrão (`%LOCALAPPDATA%\Android\Sdk`), passe
`-SdkRoot` e/ou `-JdkHome` para o script.

## Gerar o APK

```powershell
powershell -ExecutionPolicy Bypass -File android\build-apk.ps1
```

Saída:

```text
android\dist\NoiteNaMata-1.6.2.apk
```

O script compila recursos (`aapt2`), Java (`javac`), converte para DEX (`d8`),
alinha (`zipalign`) e assina (`apksigner`).

## Instalar no celular

1. Copie o APK para o celular (USB, Google Drive, WhatsApp, etc.).
2. Abra o arquivo e permita "instalar de fontes desconhecidas" para o app de
   arquivos/navegador usado.
3. O app abre em paisagem com a tela de loading e conecta no Render.

Requisito mínimo: **Android 8.0 (API 26)**.

## Assinatura (importante)

A primeira build cria:

- `android/keystore/noite-na-mata.jks` — chave de assinatura
- `android/keystore/keystore.properties` — senhas

Os dois ficam fora do Git. **Faça backup dessa pasta.** Para instalar uma
atualização por cima da versão anterior, o APK precisa ser assinado com a mesma
chave; se perder o keystore, será preciso desinstalar o app antes de instalar o
novo.

## Microfone (chat de voz 3D)

O chat de voz usa `getUserMedia` dentro do WebView. Para funcionar:

1. O app declara `RECORD_AUDIO` no manifesto e pede a permissão em runtime na
   primeira vez que o jogo chama o microfone.
2. O `WebChromeClient` concede apenas `RESOURCE_AUDIO_CAPTURE` para origens
   `*.onrender.com`; câmera e outros recursos continuam negados.
3. Se você negar o pedido, o botão **🎙 ATIVAR VOZ 3D** pode ser tocado de novo.
   Se marcar "não perguntar novamente", o app mostra um atalho para as
   configurações de permissões.

A escuta 3D dos aliados funciona mesmo sem o microfone; só a sua transmissão
fica desativada.

## Atualizar o jogo

- **Conteúdo do jogo:** publique no Render normalmente. O APK já carrega a versão
  nova ao abrir (não precisa rebuildar).
- **Mudou o shell Android** (tela de loading, permissões, URL etc.): rode o script
  de build de novo e suba a `versionCode`/`versionName` no
  `app/src/main/AndroidManifest.xml` (e nos parâmetros do script, se quiser).
