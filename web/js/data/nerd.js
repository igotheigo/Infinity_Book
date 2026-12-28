// Interesses e banco de ideias do Nerd out: título | interesse | tipo | minutos.
export const CATS = ['Cinema', 'Séries', 'Livros', 'Culinária', 'Mitologia', 'História', 'Arte', 'Música', 'Mãos à obra', 'Ciência', 'Natureza', 'Moda'];
export const TYPES = { t: ['Tema', 'lightbulb'], r: ['Receita', 'utensils'], p: ['Projeto', 'palette'], e: ['Experiência', 'compass'] };
export const IDEAS = `Diretoras do cinema francês|Cinema|t|40
Como o som nasceu no cinema|Cinema|t|30
O cinema novo e Glauber Rocha|Cinema|t|40
Por que os filmes noir são escuros|Cinema|t|30
Montar uma sessão com três curtas brasileiros|Cinema|e|60
Escrever o final alternativo de um filme|Cinema|p|30
Assistir a um clássico em preto e branco|Cinema|e|90
Como se escreve um episódio piloto|Séries|t|30
A história das novelas brasileiras|Séries|t|40
Mapa dos personagens da sua série favorita|Séries|p|40
Rever um episódio prestando atenção só na luz|Séries|e|50
Por que gostamos de finais em aberto|Séries|t|20
Realismo mágico na América Latina|Livros|t|40
A vida de Carolina Maria de Jesus|Livros|t|40
Ler um conto inteiro em voz alta|Livros|e|25
Visitar uma biblioteca do seu bairro|Livros|e|90
Fazer um marcador de página bordado|Livros|p|60
Escrever uma carta para um personagem|Livros|p|20
Como nasceu o romance policial|Livros|t|30
A origem do matcha|Culinária|t|20
De onde veio a feijoada|Culinária|t|25
Pão de frigideira|Culinária|r|40
Nhoque de batata do zero|Culinária|r|90
Pão de queijo caseiro|Culinária|r|60
Bolinho de chuva|Culinária|r|30
Molho pesto com o que tiver em casa|Culinária|r|20
Geleia de uma fruta da estação|Culinária|r|50
Cozinhar um prato de outro país|Culinária|e|90
Escrever o caderno de receitas da família|Culinária|p|60
Deusas da mitologia grega|Mitologia|t|40
Os orixás e suas histórias|Mitologia|t|40
Lendas indígenas do Brasil|Mitologia|t|30
O que é o Ragnarök|Mitologia|t|30
Mitos da criação em cinco culturas|Mitologia|t|45
Desenhar a árvore dos deuses gregos|Mitologia|p|45
Inventar a sua própria criatura mítica|Mitologia|p|30
A história do salto alto|História|t|20
A vida em Pompeia antes do vulcão|História|t|35
A Biblioteca de Alexandria|História|t|30
As rainhas do Egito antigo|História|t|40
Como era a sua cidade há cem anos|História|e|60
Entrevistar a pessoa mais velha da família|História|e|60
Montar a sua árvore genealógica|História|p|90
Impressionismo em dez quadros|Arte|t|30
A vida de Tarsila do Amaral|Arte|t|35
Por que a Mona Lisa é famosa|Arte|t|20
Movimentos artísticos do século XX|Arte|t|45
Copiar um quadro com lápis de cor|Arte|p|60
Desenhar a sua mão três vezes|Arte|p|15
Visitar um museu e escolher uma obra só|Arte|e|90
Aquarela de um céu|Arte|p|40
Como nasceu o samba|Música|t|35
O que faz um acorde soar triste|Música|t|25
Ouvir um disco inteiro sem fazer mais nada|Música|e|45
A história da Tropicália|Música|t|40
Montar a trilha sonora da sua infância|Música|p|30
Aprender um ritmo com as mãos na mesa|Música|e|15
Conhecer um instrumento que você nunca ouviu|Música|t|15
Bordar as suas iniciais|Mãos à obra|p|60
Fazer uma vela em casa|Mãos à obra|p|60
Origami de tsuru|Mãos à obra|p|15
Colagem com revistas velhas|Mãos à obra|p|40
Consertar uma roupa que está parada|Mãos à obra|p|30
Aprender os pontos básicos do crochê|Mãos à obra|p|60
Modelar um vasinho de argila|Mãos à obra|p|60
Encadernar um caderno simples|Mãos à obra|p|60
A origem dos perfumes|Ciência|t|30
Por que o céu é azul e o pôr do sol é laranja|Ciência|t|15
Como os buracos negros foram descobertos|Ciência|t|35
Por que a gente sonha|Ciência|t|25
Cientistas brasileiras que você deveria conhecer|Ciência|t|40
Cultivar cristais de sal|Ciência|p|30
Achar três constelações no céu|Ciência|e|20
Como as abelhas conversam|Natureza|t|20
Reconhecer cinco árvores da sua rua|Natureza|e|30
Plantar um tempero na janela|Natureza|p|30
Caminhar sem celular prestando atenção nos sons|Natureza|e|30
Os biomas brasileiros|Natureza|t|40
Montar um terrário pequeno|Natureza|p|60
A história da alta-costura|Moda|t|35
A estética de Sofia Coppola|Moda|t|30
Como o jeans virou uniforme do mundo|Moda|t|25
Montar três combinações com roupa esquecida|Moda|p|30
Tingir uma camiseta|Moda|p|60
Visitar um brechó com um tema em mente|Moda|e|90`.split('\n').map((l) => { const [title, cat, type, min] = l.split('|'); return { title, cat, type, min: Number(min) }; });
// Desafios curtos para trocar pelo feed: texto | minutos | interesse
export const DARES = `Olhe pela janela e conte cinco coisas que nunca reparou|5|Natureza
Alongue o corpo inteiro, do pescoço aos pés|5|
Desenhe o objeto mais próximo sem tirar o lápis do papel|5|Arte
Escreva três frases sobre o cheiro da sua casa|5|Livros
Ouça uma música de olhos fechados até o fim|5|Música
Mande um áudio para alguém que você não vê há tempo|5|
Leia dez páginas do livro que está parado|15|Livros
Dobre um origami do começo ao fim|15|Mãos à obra
Arrume uma gaveta, só uma|15|
Descubra a história de uma palavra que você usa sempre|15|História
Prepare um chá ou café com calma e tome sentado|15|Culinária
Leia sobre um deus de uma mitologia que você não conhece|15|Mitologia
Dê uma volta no quarteirão sem o celular|15|Natureza
Faça uma receita de três ingredientes|30|Culinária
Desenhe um cômodo da casa de memória e depois compare|30|Arte
Conserte algo pequeno que está quebrado|30|Mãos à obra
Ouça metade de um disco sem fazer mais nada|30|Música
Leia sobre um inventor e conte a história para alguém|30|Ciência
Monte três roupas com peças esquecidas|30|Moda
Escreva uma página à mão sobre o seu dia ideal|30|Livros
Comece um projeto manual que você vem adiando|60|Mãos à obra
Cozinhe algo que você nunca fez|60|Culinária
Leia por uma hora em um lugar diferente|60|Livros
Assista a um documentário sem outra tela por perto|60|Cinema
Caminhe até um lugar bonito e volte|60|Natureza
Jogue um jogo de tabuleiro ou de cartas com alguém|60|`.split('\n').map((l) => { const [title, min, cat] = l.split('|'); return { title, min: Number(min), cat }; });
