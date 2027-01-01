# Infinity Book

Um painel para organizar a vida inteira em um lugar só, rodando no seu próprio servidor. Cada pessoa entra com a conta dela, é chamada pelo nome e tem um livro separado: os dados ficam em um arquivo próprio, que nenhuma outra conta alcança.

![Tela de início no computador](docs/inicio.jpg)

![Minha semana no computador](docs/semana.jpg)

![Meu dia, sono, hábitos e livros no celular](docs/meu-dia.jpg)

![Diário, autocuidado, skin care e nerd out no celular](docs/cuidar.jpg)

![Finanças: início, contas e cartões no celular](docs/financas.jpg)

![Início, 52 primeiras vezes, filmes e finanças no celular](docs/celular.jpg)

As fotos usam dados de exemplo.

## O que tem dentro

- **Caixa de entrada:** escreva uma frase ("pagar internet dia 5 R$ 100", "ler Dom Casmurro") e ela vai para o lugar certo. São regras, sem IA e sem custo. Quando você muda o lugar, ela aprende.
- **Anotações:** um papel para digitar e escrever à mão no mesmo lugar, com caneta, lápis, marca-texto e borracha, caixinhas de marcar, quatro tipos de papel, zoom com dois dedos, pastas e busca. Com uma caneta de tablet, só ela escreve e o dedo move a página.
- **Meu dia:** tarefas de hoje, três anéis de progresso, foco de 25 minutos, humor, água, sono, passos, suplementos, medalhas, Top 10 do ano e quadro dos sonhos.
- **Estudos:** ENEM (conteúdos por prioridade, revisão espaçada, simulados e redações), assuntos por diversão, idiomas com revisão de palavras, dúvidas.
- **Rotina:** tarefas por lista, calendário (minha semana com foco e números, horários em blocos, mês, eventos com feriados nacionais, aniversários). Escreva "dentista ter 16h" e entra no horário, hábitos, casa, finanças.
- **Finanças:** extrato com busca, calendário de contas fixas e entradas que se repetem, faturas por cartão, parcelas, limite por categoria, metas com quanto guardar por dia e quando você chega lá, investimentos com rendimento pelo valor que você atualiza, dívidas e o ano inteiro em gráficos. Dá para lançar escrevendo "mercado 84,90 ontem", criar categorias, trocar as cores, baixar em .csv, fazer backup e abrir um exemplo com valores inventados. Cada gasto pode ser só seu, dividido em dois ou pago pela outra pessoa, e as telas mostram Eu, Nós dois ou só o outro.
- **Eu:** diário guiado com três perguntas por dia e leitura do mês, autocuidado (unhas, cabelo, consultas, exames) que calcula a próxima vez, skin care com a ordem dos produtos e o que comprar, treino e alimentação: cardápio com cinco refeições e a parte de outra pessoa separada, mercado dividido por seções (verduras, legumes, cereais, mistura…) que puxa os ingredientes do cardápio, e receitas.
- **Nerd out:** roleta de ideias, hobbies, descobertas e desafios curtos para a hora de abrir o feed.
- **Cultura:** livros com sequência, estante e trilha de perguntas, filmes e séries com nota, "onde parei" e retrospectiva do ano.
- **Vida:** CNH, viagens com mapa, quero comprar (skin care, roupas, makes, calçados, com foto, valor, onde encontrar e o quanto é necessário), 52 primeiras vezes.
- **Metas** por ano, com barra de progresso.

Funciona no celular e no computador, tem tema claro e escuro, cores pastéis para os ícones (em Ajustes) e pode ser adicionado à tela inicial.

### As perguntas da trilha de leitura

O painel não usa chave de IA. Em Livros, Trilha, ele copia um pedido pronto; você cola em uma conversa com o Claude e traz a resposta de volta. Também dá para escrever as suas perguntas.

## Instalar

Precisa de Docker (com `docker compose`) e do Tailscale já conectado na máquina.

```bash
curl -fsSL https://raw.githubusercontent.com/igotheigo/Infinity_Book/main/instalar.sh -o /tmp/instalar.sh && bash /tmp/instalar.sh
```

O instalador baixa o código para `/opt/infinity-book`, monta a imagem, sobe o serviço em uma porta que só a própria máquina alcança e publica em HTTPS dentro da sua rede com `tailscale serve`. No fim ele mostra o endereço, parecido com `https://sua-maquina.sua-rede.ts.net:8450`.

Se o Tailscale mostrar um link pedindo para ligar os certificados HTTPS, abra, aprove e o instalador continua.

**A primeira conta criada é a que administra.** Abra o endereço e crie a sua logo depois de instalar. As outras pessoas são criadas em Ajustes, Pessoas, com senha provisória.

## Atualizar

Rode o mesmo comando. Ele guarda a versão atual e uma cópia dos dados antes de trocar, e volta sozinho se a versão nova não subir.

## Seus dados

| O quê | Onde |
| --- | --- |
| Contas e sessões | `/opt/infinity-book/data/system.db` |
| Livro de cada pessoa | `/opt/infinity-book/data/users/<id>/book.db` |
| Cópias diárias (7 dias) | `/opt/infinity-book/data/backups/` |
| Cópias feitas antes de atualizar | `/opt/infinity-book/copias/` |

As cópias diárias ficam no mesmo disco. Para ter uma fora do servidor, use Ajustes, Baixar cópia, que leva tudo da sua conta, inclusive as fotos.

Quem administra o painel não vê o livro dos outros, mas quem tem acesso ao servidor consegue abrir os arquivos: eles não são criptografados em disco.

Esqueceu a senha? No servidor:

```bash
cd /opt/infinity-book
sudo docker compose exec infinity-book node server/cli.js contas
sudo docker compose exec infinity-book node server/cli.js nova-senha <usuario>
```

## Mexer no código

Não há dependências para instalar nem etapa de montagem. Com Node 22.13 ou mais novo:

```bash
npm start   # http://localhost:8080, dados em ./data
npm test
```

- `server/`: Node puro com o SQLite que já vem nele.
- `web/js/areas/`: uma tela por arquivo.
- `web/js/lib/inbox.js`: as regras da caixa de entrada. Para ensinar uma palavra nova a todo mundo, mexa em `RULES` e acrescente a frase em `test/inbox.test.js`.
- `web/css/base.css`: as cores ficam todas no começo do arquivo.

Créditos do que vem de fora em [CREDITOS.md](CREDITOS.md).
