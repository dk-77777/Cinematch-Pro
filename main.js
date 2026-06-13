/**
 * CineMatch Pro – main.js
 * Responsabilidades:
 *  - Definir a classe Filme (modelo de dados)
 *  - Gerenciar o localStorage (ler, salvar, remover)
 *  - Controlar o formulário de cadastro (index.html)
 *
 * Regras:
 *  - Apenas const e let (var é proibido)
 *  - Código comentado e organizado
 */

'use strict';

/* ============================================================
   CLASSE FILME
   Representa um filme na videoteca.
   ============================================================ */
class Filme {
  /**
   * @param {string} titulo   - Nome do filme
   * @param {string} genero   - Gênero (ex: "Drama")
   * @param {number} duracao  - Duração em minutos
   * @param {string} capa     - URL da imagem de capa
   * @param {string} youtube  - ID do vídeo no YouTube
   */
  constructor(titulo, genero, duracao, capa, youtube) {
    // Identificador único baseado no timestamp
    this.id       = Date.now().toString();
    this.titulo   = titulo.trim();
    this.genero   = genero;
    this.duracao  = parseInt(duracao, 10);
    this.capa     = capa.trim();
    this.youtube  = youtube.trim();
    // Data de cadastro (ISO string)
    this.cadastradoEm = new Date().toISOString();
  }

  /**
   * Gera a URL embed do trailer no YouTube.
   * Formato: https://www.youtube.com/embed/ID_DO_VIDEO
   * @returns {string} URL de embed
   */
  getTrailerUrl() {
    return `https://www.youtube.com/embed/${this.youtube}`;
  }

  /**
   * Retorna a duração formatada como "Xh Ymin" ou "Ymin".
   * @returns {string} Duração legível
   */
  getDuracaoFormatada() {
    const horas    = Math.floor(this.duracao / 60);
    const minutos  = this.duracao % 60;
    if (horas === 0) return `${minutos}min`;
    if (minutos === 0) return `${horas}h`;
    return `${horas}h ${minutos}min`;
  }
}

/* ============================================================
   GERENCIAMENTO DO LOCALSTORAGE
   Chave usada para armazenar os filmes.
   ============================================================ */
const STORAGE_KEY = 'cinematch_filmes';

/**
 * Retorna o array de filmes salvo no localStorage.
 * Se não houver dados, retorna um array vazio.
 * @returns {Filme[]} Array de objetos Filme
 */
const getFilmes = () => {
  try {
    const dados = localStorage.getItem(STORAGE_KEY);
    // Parse o JSON e reconstrói cada objeto como instância de Filme
    if (dados) {
      const parsed = JSON.parse(dados);
      return parsed.map(obj => Object.assign(new Filme('', '', 0, '', ''), obj));
    }
  } catch (erro) {
    console.error('[CineMatch] Erro ao ler localStorage:', erro);
  }
  return [];
};

/**
 * Salva o array de filmes no localStorage.
 * @param {Filme[]} filmes - Array de filmes a persistir
 */
const salvarFilmes = (filmes) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(filmes));
  } catch (erro) {
    console.error('[CineMatch] Erro ao salvar localStorage:', erro);
  }
};

/**
 * Adiciona um novo filme ao localStorage.
 * @param {Filme} filme - Instância de Filme a salvar
 */
const adicionarFilme = (filme) => {
  const filmes = getFilmes();
  filmes.push(filme);
  salvarFilmes(filmes);
};

/**
 * Remove um filme pelo ID.
 * @param {string} id - ID único do filme
 */
const removerFilme = (id) => {
  const filmes = getFilmes().filter(f => f.id !== id);
  salvarFilmes(filmes);
};

/**
 * Remove todos os filmes (limpa o acervo).
 */
const limparAcervo = () => {
  localStorage.removeItem(STORAGE_KEY);
};

/* ============================================================
   LÓGICA DO FORMULÁRIO (apenas em index.html)
   ============================================================ */

// Aguarda o DOM estar completamente carregado
document.addEventListener('DOMContentLoaded', () => {

  // Tenta obter o formulário – só existe em index.html
  const form = document.getElementById('movie-form');
  if (!form) return; // Se não existir, encerra aqui (estamos em catalogo.html)

  // Referências aos campos do formulário
  const campoTitulo  = document.getElementById('titulo');
  const campoGenero  = document.getElementById('genero');
  const campoDuracao = document.getElementById('duracao');
  const campoCapa    = document.getElementById('capa');
  const campoYoutube = document.getElementById('youtube');

  // Área de feedback (mensagem de sucesso/erro)
  const feedbackEl = document.getElementById('feedback-msg');

  /**
   * Exibe uma mensagem de feedback ao usuário.
   * @param {string} mensagem - Texto a exibir
   * @param {'success'|'error'} tipo - Tipo de mensagem
   */
  const exibirFeedback = (mensagem, tipo) => {
    feedbackEl.textContent = mensagem;
    feedbackEl.className   = `feedback-msg ${tipo}`;
    feedbackEl.removeAttribute('hidden');

    // Remove o feedback automaticamente após 4 segundos
    setTimeout(() => {
      feedbackEl.setAttribute('hidden', '');
      feedbackEl.className = 'feedback-msg';
    }, 4000);
  };

  /**
   * Limpa todos os campos do formulário e recoloca o foco
   * no primeiro campo para melhor UX.
   */
  const limparFormulario = () => {
    form.reset();
    campoTitulo.focus();
  };

  /**
   * Valida os campos do formulário antes de salvar.
   * @returns {string|null} Mensagem de erro ou null se válido
   */
  const validarFormulario = () => {
    const titulo   = campoTitulo.value.trim();
    const genero   = campoGenero.value;
    const duracao  = parseInt(campoDuracao.value, 10);
    const capa     = campoCapa.value.trim();
    const youtube  = campoYoutube.value.trim();

    if (!titulo)                          return 'O título do filme é obrigatório.';
    if (!genero)                          return 'Selecione o gênero do filme.';
    if (isNaN(duracao) || duracao <= 0)   return 'Informe uma duração válida (em minutos).';
    if (!capa)                            return 'Informe a URL da capa do filme.';
    if (!youtube)                         return 'Informe o ID do vídeo no YouTube.';

    // Validação básica do ID do YouTube (11 caracteres alfanuméricos + hífens/underscores)
    const youtubeRegex = /^[a-zA-Z0-9_-]{6,20}$/;
    if (!youtubeRegex.test(youtube))      return 'ID do YouTube inválido. Ex: zSWdZVtXT7E';

    return null; // Sem erros
  };

  /* ---- Handler de envio do formulário ---- */
  form.addEventListener('submit', (evento) => {
    // Previne o comportamento padrão de recarregar a página
    evento.preventDefault();

    // Validação
    const erroValidacao = validarFormulario();
    if (erroValidacao) {
      exibirFeedback(erroValidacao, 'error');
      return;
    }

    // Cria o objeto Filme com os valores dos campos
    const novoFilme = new Filme(
      campoTitulo.value,
      campoGenero.value,
      campoDuracao.value,
      campoCapa.value,
      campoYoutube.value
    );

    // Persiste no localStorage
    adicionarFilme(novoFilme);

    // Feedback positivo e limpeza do formulário
    exibirFeedback(`✅ "${novoFilme.titulo}" foi adicionado à sua videoteca!`, 'success');
    limparFormulario();
  });

}); // fim DOMContentLoaded

/* ============================================================
   EXPORTAÇÃO GLOBAL (para uso em display.js e catalogo.html)
   ============================================================ */
// Expõe as funções utilitárias e a classe no escopo global
// (sem módulos ES6, pois o projeto usa scripts simples)
window.CineMatch = {
  Filme,
  getFilmes,
  salvarFilmes,
  adicionarFilme,
  removerFilme,
  limparAcervo,
};
