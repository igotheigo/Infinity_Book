export const AREAS = [
  { id: 'inicio', label: 'Início', icon: 'house', fixed: true },
  { id: 'entrada', label: 'Caixa de entrada', icon: 'inbox', fixed: true },
  { id: 'enem', label: 'ENEM', icon: 'graduation-cap', group: 'Estudos' },
  { id: 'diversao', label: 'Por diversão', icon: 'lightbulb', group: 'Estudos' },
  { id: 'idiomas', label: 'Idiomas', icon: 'languages', group: 'Estudos' },
  { id: 'duvidas', label: 'Dúvidas', icon: 'circle-question-mark', group: 'Estudos' },
  { id: 'tarefas', label: 'Tarefas', icon: 'square-check-big', group: 'Rotina', fixed: true },
  { id: 'calendario', label: 'Calendário', icon: 'calendar', group: 'Rotina', fixed: true },
  { id: 'habitos', label: 'Hábitos', icon: 'flame', group: 'Rotina' },
  { id: 'casa', label: 'Casa', icon: 'brush-cleaning', group: 'Rotina' },
  { id: 'financas', label: 'Finanças', icon: 'wallet', group: 'Rotina' },
  { id: 'livros', label: 'Livros', icon: 'book-open', group: 'Cultura' },
  { id: 'filmes', label: 'Filmes e séries', icon: 'clapperboard', group: 'Cultura' },
  { id: 'treino', label: 'Treino e alimentação', icon: 'dumbbell', group: 'Vida' },
  { id: 'cnh', label: 'CNH', icon: 'car', group: 'Vida' },
  { id: 'viagens', label: 'Viagens e rolês', icon: 'plane', group: 'Vida' },
  { id: 'wishlist', label: 'Wishlist', icon: 'gift', group: 'Vida' },
  { id: 'primeiras', label: '52 primeiras vezes', icon: 'sparkles', group: 'Vida' },
  { id: 'metas', label: 'Metas', icon: 'target', group: 'Futuro' },
  { id: 'ajustes', label: 'Ajustes', icon: 'settings', fixed: true },
];
// Cada tela registra aqui como abrir o próprio formulário; busca e calendário usam isto.
export const EDIT = {};
export const FOUND = {
  task: ['title', 'tarefas', 'square-check-big'], event: ['title', 'calendario', 'calendar'], birthday: ['name', 'calendario/aniversarios', 'cake'],
  subject: ['title', 'enem', 'graduation-cap'], topic: ['title', 'diversao', 'lightbulb'], lang: ['name', 'idiomas', 'languages'], word: ['front', 'idiomas', 'languages'],
  doubt: ['title', 'duvidas', 'circle-question-mark'], habit: ['name', 'habitos', 'flame'], chore: ['title', 'casa/rotina', 'brush-cleaning'], shop: ['title', 'casa/compras', 'shopping-cart'],
  tx: ['desc', 'financas', 'wallet'], bill: ['desc', 'financas', 'receipt'], saving: ['name', 'financas', 'piggy-bank'], book: ['title', 'livros', 'book-open'], watch: ['title', 'filmes', 'clapperboard'],
  recipe: ['title', 'treino/receitas', 'utensils'], trip: ['title', 'viagens', 'plane'], outing: ['title', 'viagens/roles', 'map-pin'], wish: ['title', 'wishlist', 'gift'],
  first: ['title', 'primeiras/ideias', 'sparkles'], goal: ['title', 'metas', 'target'], cnhstep: ['title', 'cnh', 'car'],
};
