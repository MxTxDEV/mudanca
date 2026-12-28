# Atlas muscular 3D — atribuição e licença

O modelo anatômico foi derivado dos modelos humanos livres de [Z-Anatomy](https://www.z-anatomy.com/), por Gauthier Kervyn e colaboradores, por sua vez baseados em BodyParts3D © The Database Center for Life Science (DBCLS; Kousaku Okubo e colaboradores).

Fonte intermediária: [Free Muscle, tiralonghipol](https://github.com/tiralonghipol/free-muscles/tree/605dd1ca351421ad874a03f673a2a3f915ab254e), arquivo `public/anatomy.glb` originalmente com 1.700.636 bytes, SHA-256 `f2100ae79cd7fc1d759248b7bbe928a461f93087b1a53a964edc47837d821c67`. O projeto efetuou seleção de estruturas, simplificação de geometria, indexação de grupos de treino e compressão Draco; consulte o [aviso de licença original](https://github.com/tiralonghipol/free-muscles/blob/605dd1ca351421ad874a03f673a2a3f915ab254e/LICENSE).

Alterações para Progress: retirada offline da compressão Draco para permitir uso sem scripts remotos, workers Blob ou WASM; agrupamento visual dos músculos em 11 regiões de treino; materiais e iluminação no visualizador, sem modificar a aparência para corresponder ao peso pessoal.

A geometria e os derivados do modelo anatômico distribuídos com Progress permanecem sob a licença **Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0)**: https://creativecommons.org/licenses/by-sa/4.0/legalcode

Origem anatômica: [Z-Anatomy Models-of-human-anatomy](https://github.com/Z-Anatomy/Models-of-human-anatomy) · [BodyParts3D](https://lifesciencedb.jp/bp3d/).

Este é um atlas anatômico esquemático educacional de geometria tridimensional, não uma medição individual, diagnóstico, representação de composição corporal nem previsão de hipertrofia.

Three.js: MIT; veja `../../vendor/three-LICENSE.txt`.
