# Diretório de Assets — Geração 100% Procedural

Conforme a arquitetura definida para **SOBREVIVÊNCIA ZUMBI — BODYCAM PS2**, este projeto **não utiliza modelos 3D, texturas, imagens ou arquivos de áudio externos**.

Todos os recursos visuais e sonoros são sintetizados em tempo de execução pelo próprio código:

- **Texturas Low-Poly PS2 (`js/utils.js`)**: geradas via `HTMLCanvasElement` (32×32 a 128×128) com paleta reduzida, matriz de dithering Bayer 4×4 e `THREE.NearestFilter`.
- **Itens 3D, Armadilhas e Ícones Pixel-Art (`js/items.js`, `js/loot.js`, `js/combat.js`)**: 26 itens de sobrevivência, combate e armadilhas distribuídos em 5 raridades com malhas 3D low-poly multi-peças (com sub-grupos articulados de ferrolho, carregador, pump, êmbolo e mandíbulas), animações bimanuais exclusivas em 1ª pessoa (`js/player.js`) e ícones 32×32 desenhados via Canvas API.
- **Zumbis Articulados e Efeitos de Combate (`js/zombies.js`, `js/combat.js`)**: 7 classes distintas de infectados (`WALKER`, `RUNNER`, `BRUTE`, `CRAWLER`, `SPITTER`, `SCREAMER`, `STALKER`) com texturas pixeladas procedurais de pele e roupas, silhuetas e rostos facetados, membros articulados e ragdolls físicos limitados com Cannon ES, hitboxes por cabeça, tronco e membros, cotovelos e joelhos articulados, projéteis ácidos, clarão de disparo, ejeção de cápsulas e feridas localizadas em camadas, gotas e poças de sangue low-poly configuráveis.
- **Geometrias e Cenários (`js/world.js`, `js/environment.js`)**: cabana multi-nível com escadas apoiadas em longarinas/pilares de madeira, janelas de guilhotina deslizantes, barricadas modulares de 1 a 5 tábuas com pregos, portas articuladas, árvores instanciadas (`InstancedMesh`) e POIs.
- **Áudio e Pós-Processamento**: sintetizados via Web Audio API e shaders GLSL em `js/audio.js` e `js/postfx.js`; volume e efeitos de lente são configuráveis.
