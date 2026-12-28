// Banco de ideias das 52 primeiras vezes: título, categoria, custo estimado em reais e duração em horas.
export const CATS = [['comida', 'Comida', 1], ['aprender', 'Aprender algo', 0], ['movimento', 'Movimento', 3], ['passeio', 'Passeio', 2], ['cultura', 'Cultura', 4]];
export default `Cozinhar um prato tailandês|comida|50|2
Provar três queijos que você nunca comeu|comida|45|1
Fazer pão do zero|comida|15|4
Comer em um restaurante de um país novo|comida|80|2
Tomar café da manhã em uma padaria desconhecida|comida|30|1
Fazer massa fresca em casa|comida|20|2
Montar um piquenique|comida|40|3
Provar uma fruta que você nunca comeu|comida|12|1
Fazer sushi em casa|comida|60|2
Pedir ao garçom para escolher o prato|comida|70|2
Fazer sorvete sem máquina|comida|25|2
Aprender a receita de família com quem a inventou|comida|20|3
Fazer uma aula de cerâmica|aprender|120|2
Aprender a tirar foto só com luz natural|aprender|0|2
Aprender dez sinais em Libras|aprender|0|1
Desenhar o que você vê da janela|aprender|0|1
Tocar a primeira música em um instrumento|aprender|0|3
Aprender uma mágica com cartas|aprender|15|2
Costurar um botão e uma barra|aprender|10|1
Montar um terrário|aprender|50|2
Aprender a jogar xadrez|aprender|0|2
Fazer um origami difícil|aprender|5|2
Escrever uma carta à mão e enviar|aprender|5|1
Aprender a identificar cinco constelações|aprender|0|2
Fazer uma aula de dança|movimento|40|1
Ver o sol nascer caminhando|movimento|0|2
Fazer uma trilha nova|movimento|20|5
Andar de patins|movimento|40|2
Fazer uma aula de yoga|movimento|30|1
Experimentar escalada em parede|movimento|70|2
Pedalar até um bairro que você não conhece|movimento|0|3
Nadar em um lugar novo|movimento|20|3
Fazer uma aula de remo ou caiaque|movimento|90|2
Correr cinco quilômetros sem parar|movimento|0|1
Jogar um esporte que você nunca jogou|movimento|20|2
Tomar banho de cachoeira|movimento|30|6
Descer em um ponto de ônibus aleatório e explorar|passeio|10|3
Conhecer uma cidade em um bate-volta|passeio|100|9
Visitar o ponto turístico que você sempre deixa para depois|passeio|30|3
Ir a uma feira de antiguidades|passeio|20|2
Dormir em um lugar diferente|passeio|200|24
Passar uma tarde inteira sem celular|passeio|0|4
Visitar um jardim botânico|passeio|20|3
Assistir ao pôr do sol em um mirante|passeio|10|2
Andar de barco|passeio|50|3
Fazer trabalho voluntário por um dia|passeio|0|4
Ir ao cinema sozinho|cultura|35|3
Ver uma peça de teatro|cultura|50|3
Ir ao show de uma banda que você não conhece|cultura|40|3
Visitar um museu em dia gratuito|cultura|0|3
Assistir a um filme mudo|cultura|0|2
Ouvir um álbum clássico inteiro de olhos fechados|cultura|0|1
Ler um livro em um dia|cultura|0|6
Ir a um sarau ou leitura aberta|cultura|0|3
Assistir a uma ópera ou concerto|cultura|40|3
Visitar um templo de uma religião que não é a sua|cultura|0|2`.split('\n').map((l) => { const [title, cat, cost, hours] = l.split('|'); return { title, cat, cost: Number(cost) * 100, hours: Number(hours) }; });
