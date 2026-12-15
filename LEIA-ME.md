# Arena Futebol V12.11 — versão organizada em pastas

Base: V12.10. Motor, layouts, câmeras, física, regras, torcida visual, Arena Studio e chaves de armazenamento preservados. Não há dependências externas de áudio em tempo de execução.

## Publicação no GitHub Pages
1. Exporte as configurações do jogo atual para um arquivo de backup. Baixe também o index.html atual, se desejar uma cópia independente.
2. Extraia o ZIP. Não publique o ZIP fechado.
3. Confira Settings > Pages, branch e pasta de publicação do site existente (normalmente main e /(root)). Se for /docs, use essa pasta.
4. Na pasta de publicação, mantenha o nome index.html. Envie index.html, css/, js/ e audios/ preservando as subpastas. Em um computador, use Add file > Upload files e arraste o conteúdo extraído. Inclua .nojekyll se possível. O README é opcional. O index.html existente é substituído pelo novo no commit; não precisa apagá-lo antes. Se quiser testar antes de publicar, crie uma branch e depois faça merge.
5. Confirme o commit; veja Actions/Pages e confira se o deploy foi concluído. Abra o endereço original do jogo, atualize a página e confirme V12.11. As configurações salvas no mesmo domínio/origem continuam usando as mesmas chaves.
6. No celular, se o seletor de arquivos não preservar pastas, use um computador ou o aplicativo Git que preserve caminhos. Não envie todos os arquivos soltos na raiz.

## Áudio
Os 15 sons da V12.10 estão incluídos. Os 12 áudios de voz foram convertidos para MP3; os três efeitos já existentes mantêm seus bytes originais. Para trocar uma voz, baixe o MP3 da página indicada, renomeie exatamente conforme a tabela e substitua o arquivo em audios/narracao/. As mudanças não exigem editar index.html ou arena.js. Atualize o navegador depois da troca. O MP3 de defesa é opcional, e sua falta não impede o jogo.

| Som | Nome do arquivo | Página para ouvir e clicar em Baixar MP3 |
|---|---|---|
| ISSD - Começou | comecou.mp3 | https://www.myinstants.com/pt/instant/issd-comecou-2732/ |
| ISSD - Acabou | acabou.mp3 | https://www.myinstants.com/pt/instant/issd-acabou-12569/ |
| ISSD - Meio Tempo | meio-tempo.mp3 | https://www.myinstants.com/pt/instant/issd-meio-tempo-39252/ |
| ISSD - Goal Goal | gol-gol.mp3 | https://www.myinstants.com/pt/instant/issd-goal-goal-26619/ |
| ISSD - GOAL | gol-longo.mp3 | https://www.myinstants.com/pt/instant/issd-goal-95478/ |
| ISSD - Não | nao.mp3 | https://www.myinstants.com/pt/instant/issd-nao-59892/ |
| ISSD - Autogol | autogol.mp3 | https://www.myinstants.com/en/instant/issd-autogol-13448/ |
| ISSD - A Bomba | a-bomba.mp3 | https://www.myinstants.com/en/instant/issd-a-bomba-34037/ |
| ISSD - Cabeçada | cabecada.mp3 | https://www.myinstants.com/en/instant/issd-cabecada-30669/ |
| ISSD - Grande Jogada | grande-jogada.mp3 | https://www.myinstants.com/pt/instant/issd-grande-jogada-81082/ |
| ISSD - Perigo | perigo.mp3 | https://www.myinstants.com/pt/instant/issd-perigo-99353/ |
| ISSD - Repetição | repeticao.mp3 | https://www.myinstants.com/pt/instant/issd-repeticao-88917/ |
| ISSD - Tirou (novo, opcional) | defesa.mp3 | https://www.myinstants.com/pt/instant/issd-tirou-32131/ |

O áudio de gol longo é reproduzido na sua duração original após o primeiro áudio do gol. Confira se o MP3 escolhido contém somente o grito prolongado desejado. Não foi feita edição de um arquivo do Myinstants, pois o novo áudio não foi fornecido. A defesa utiliza a detecção de finalização no alvo já existente e, nos pênaltis, a confirmação de cobrança perdida após toque do goleiro.

Torcida, quique e apito continuam em audios/efeitos/. Não foram encontrados equivalentes confirmados nesta coleção. O limiar de A bomba permanece acima de 1000 px/s. Os canais de exportação do Arena Studio continuam com as preferências anteriores.

## Biblioteca opcional (não ativada no jogo)
- Oe Goleiro: https://www.myinstants.com/pt/instant/issd-oe-goleiro-38454/
- Uh Quase: https://www.myinstants.com/pt/instant/issd-uh-quase-84433/
- Saque do Goleiro: https://www.myinstants.com/pt/instant/issd-saque-do-goleiro-16691/
- Interceptou: https://www.myinstants.com/pt/instant/issd-interceptou-33325/
- Passe Longo: https://www.myinstants.com/pt/instant/issd-passe-longo-15474/
- Pro Gol: https://www.myinstants.com/pt/instant/issd-pro-gol-41689/
- Tempo Extra: https://www.myinstants.com/pt/instant/issd-tempo-extra-60289/
- Partida Empatada: https://www.myinstants.com/pt/instant/issd-partida-empatada-56016/
- Oe Penalti: https://www.myinstants.com/pt/instant/issd-oe-penalti-40705/
- Jogo Bonito: https://www.myinstants.com/pt/instant/issd-jogo-bonito-24965/
- Forte Bomba: https://www.myinstants.com/pt/instant/issd-forte-bomba-59047/
Coleção: https://www.myinstants.com/pt/search/?name=futebol%2096

Esses sons adicionais podem ser guardados separadamente para futura integração. Não têm gatilhos novos nesta migração para manter o comportamento original. Disponibilidade no Myinstants não equivale a licença para redistribuição pública. Confirme os direitos antes de publicar o pacote ou exportar vídeos com esses áudios.

## Teste local
Use um servidor HTTP local (por exemplo, Live Server do VS Code ou `python -m http.server 8000` no diretório extraído, abrindo http://localhost:8000). Abrir index.html diretamente pelo explorador de arquivos (file://) pode bloquear o fetch de áudio. O GitHub Pages fornece HTTPS; não precisa instalar Python para usá-lo.

## Validação
Node --check: aprovado. Chromium: 15 sons decodificados; 12 combinações de layouts e modos renderizadas; nenhum erro JavaScript durante o teste. Navegação HTTP bloqueada no ambiente de teste: os arquivos foram reagrupados somente no teste e as respostas de fetch simuladas com os próprios arquivos do ZIP. Publicação real, Safari/iPhone, partidas completas e novos MP3 do Myinstants pendentes de homologação. Não foi realizado upload para o GitHub.
