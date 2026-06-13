/**
 * CineMatch Pro – display.js
 * Responsabilidades:
 *  - Ler filmes do localStorage (via window.CineMatch)
 *  - Renderizar dinamicamente os cards no catálogo (catalogo.html)
 *  - Calcular e exibir as estatísticas no painel aside
 *  - Gerenciar busca por título e filtro por gênero
 *  - Lidar com remoção individual e limpeza do acervo
 *
 * Regras:
 *  - Apenas const e let (var é proibido)
 *  - Código comentado e organizado
 *  - Dependências: main.js (carregado antes deste arquivo)
 */

'use strict';

/* ============================================================
   INICIALIZAÇÃO – espera o DOM carregar
   ============================================================ */
document.addEventListener('DOMContentLoaded', () => {

  // Este script só atua na página de catálogo
  const catalogGrid = document.getElementById('catalog-grid');
  if (!catalogGrid) return;

  /* ----------------------------------------------------------
     REFERÊNCIAS AOS ELEMENTOS DO DOM
     ---------------------------------------------------------- */
  const totalFilmesEl   = document.getElementById('total-filmes');
  const totalMinutosEl  = document.getElementById('total-minutos');
  const totalHorasEl    = document.getElementById('total-horas');
  const generoFavEl     = document.getElementById('genero-favorito');

  const emptyStateEl    = document.getElementById('empty-state');
  const noResultsEl     = document.getElementById('no-results');

  const buscaInput      = document.getElementById('busca');
  const filtroGeneroSel = document.getElementById('filtro-genero');

  const btnLimpar       = document.getElementById('btn-limpar');

  /* ----------------------------------------------------------
     ESTADO LOCAL
     Lista de filmes atualmente exibidos (após filtros).
     ---------------------------------------------------------- */
  let filmesExibidos = [];

  /* ==========================================================
     ESTATÍSTICAS
     ========================================================== */

  /**
   * Calcula e atualiza o painel de estatísticas do aside.
   * Usa filter() e reduce() conforme requisito.
   * @param {Filme[]} filmes - Array com todos os filmes cadastrados
   */
  const atualizarEstatisticas = (filmes) => {

    // Total de filmes: length do array
    const total = filmes.length;

    // Soma total de minutos usando reduce()
    const totalMinutos = filmes.reduce((acumulador, filme) => {
      return acumulador + (Number(filme.duracao) || 0);
    }, 0);

    // Conversão para horas e minutos
    const horas   = Math.floor(totalMinutos / 60);
    const minutos = totalMinutos % 60;
    const duracaoFormatada = horas > 0
      ? `${horas}h ${minutos}min`
      : `${minutos}min`;

    // Gênero mais frequente usando reduce() para contar ocorrências
    const contagemGeneros = filmes.reduce((mapa, filme) => {
      const g = filme.genero || 'Outro';
      mapa[g] = (mapa[g] || 0) + 1;
      return mapa;
    }, {});

    // Encontra o gênero com maior contagem com filter() + reduce()
    const generoFavorito = Object.keys(contagemGeneros).length > 0
      ? Object.keys(contagemGeneros).reduce((a, b) =>
          contagemGeneros[a] >= contagemGeneros[b] ? a : b
        )
      : '—';

    // Atualiza os elementos no DOM
    totalFilmesEl.textContent  = total;
    totalMinutosEl.textContent = totalMinutos.toLocaleString('pt-BR');
    totalHorasEl.textContent   = total > 0 ? duracaoFormatada : '0h 0min';
    generoFavEl.textContent    = generoFavorito;
  };

  /* ==========================================================
     CRIAÇÃO DE CARDS
     ========================================================== */

  /**
   * Cria e retorna o elemento HTML de um card de filme.
   * @param {Filme} filme - Objeto com os dados do filme
   * @returns {HTMLElement} Elemento article do card
   */
  const criarCardFilme = (filme) => {

    // Cria o elemento article (semântica HTML5)
    const article = document.createElement('article');
    article.className = 'movie-card';
    article.setAttribute('role', 'listitem');
    article.dataset.id = filme.id;

    // Gera a URL embed do trailer
    const trailerUrl = typeof filme.getTrailerUrl === 'function'
      ? filme.getTrailerUrl()
      : `https://www.youtube.com/embed/${filme.youtube}`;

    // Formatação da duração
    const duracaoFormatada = typeof filme.getDuracaoFormatada === 'function'
      ? filme.getDuracaoFormatada()
      : `${filme.duracao}min`;

    // Título truncado (CSS já cuida do overflow, mas o attr title exibe completo ao hover)
    const tituloSeguro  = escapeHtml(filme.titulo);
    const generoSeguro  = escapeHtml(filme.genero);

    // Monta o HTML interno do card
    article.innerHTML = `
      <!-- Área da capa do filme -->
      <div class="movie-card__cover-wrapper">
        <img
          src="${escapeAttr(filme.capa)}"
          alt="Capa do filme ${tituloSeguro}"
          class="movie-card__cover"
          loading="lazy"
          onerror="this.src='https://via.placeholder.com/300x450/16161A/8A8A9A?text=Capa+Indisponível'; this.alt='Capa indisponível';"
        />
        <!-- Badge com o gênero -->
        <span class="movie-card__badge" title="${generoSeguro}">${generoSeguro}</span>
      </div>

      <!-- Corpo do card: título e metadados -->
      <div class="movie-card__body">
        <h3 class="movie-card__title" title="${tituloSeguro}">${tituloSeguro}</h3>
        <div class="movie-card__meta">
          <span class="movie-card__duration">⏱️ ${duracaoFormatada}</span>
        </div>
      </div>

      <!-- Trailer incorporado via iframe YouTube -->
      <iframe
        class="movie-card__trailer"
        src="${trailerUrl}"
        title="Trailer de ${tituloSeguro} no YouTube"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowfullscreen
        loading="lazy"
      ></iframe>

      <!-- Rodapé do card com botão de remover -->
      <div class="movie-card__footer">
        <button
          class="btn-remove"
          data-id="${filme.id}"
          aria-label="Remover o filme ${tituloSeguro} do acervo"
        >🗑️ Remover</button>
      </div>
    `;

    // Evento de remoção individual do card
    const btnRemover = article.querySelector('.btn-remove');
    btnRemover.addEventListener('click', () => {
      const confirmacao = confirm(`Remover "${filme.titulo}" da sua videoteca?`);
      if (confirmacao) {
        window.CineMatch.removerFilme(filme.id);
        renderizarCatalogo(); // Re-renderiza após remover
      }
    });

    return article;
  };

  /* ==========================================================
     RENDERIZAÇÃO DO CATÁLOGO
     ========================================================== */

  /**
   * Renderiza os cards de filmes no grid, aplicando filtros de busca e gênero.
   * Usa forEach() conforme requisito.
   */
  const renderizarCatalogo = () => {
    // Lê os dados atuais do localStorage
    const todosFilmes = window.CineMatch.getFilmes();

    // Atualiza estatísticas com todos os filmes (não apenas filtrados)
    atualizarEstatisticas(todosFilmes);

    // Preenche as opções do filtro de gênero dinamicamente
    preencherFiltroGenero(todosFilmes);

    // Obtém os valores de busca e filtro
    const termoBusca  = buscaInput ? buscaInput.value.trim().toLowerCase() : '';
    const generoFiltro = filtroGeneroSel ? filtroGeneroSel.value : '';

    // Filtra os filmes com base na busca e no gênero selecionado
    filmesExibidos = todosFilmes.filter(filme => {
      const tituloOk = filme.titulo.toLowerCase().includes(termoBusca);
      const generoOk = !generoFiltro || filme.genero === generoFiltro;
      return tituloOk && generoOk;
    });

    // Limpa o grid antes de re-renderizar
    catalogGrid.innerHTML = '';

    // Gerencia estados de vazio / sem resultados
    if (todosFilmes.length === 0) {
      // Nenhum filme cadastrado
      if (emptyStateEl) emptyStateEl.removeAttribute('hidden');
      if (noResultsEl)  noResultsEl.setAttribute('hidden', '');
      return;
    }

    if (emptyStateEl) emptyStateEl.setAttribute('hidden', '');

    if (filmesExibidos.length === 0) {
      // Filmes existem, mas nenhum corresponde ao filtro
      if (noResultsEl) noResultsEl.removeAttribute('hidden');
      return;
    }

    if (noResultsEl) noResultsEl.setAttribute('hidden', '');

    // Renderiza cada filme com forEach()
    filmesExibidos.forEach(filme => {
      const card = criarCardFilme(filme);
      catalogGrid.appendChild(card);
    });
  };

  /**
   * Preenche o select de filtro de gêneros com as opções disponíveis
   * nos filmes cadastrados, evitando duplicatas.
   * @param {Filme[]} filmes - Array com todos os filmes
   */
  const preencherFiltroGenero = (filmes) => {
    if (!filtroGeneroSel) return;

    // Coleta o valor atual selecionado para restaurar após recriar as options
    const valorAtual = filtroGeneroSel.value;

    // Extrai gêneros únicos usando filter() + indexOf (sem Set, puro JS)
    const generos = filmes
      .map(f => f.genero)
      .filter((genero, index, self) => genero && self.indexOf(genero) === index)
      .sort();

    // Recria as opções do select
    filtroGeneroSel.innerHTML = '<option value="">Todos os gêneros</option>';

    generos.forEach(genero => {
      const option = document.createElement('option');
      option.value       = genero;
      option.textContent = genero;
      filtroGeneroSel.appendChild(option);
    });

    // Restaura seleção anterior se ainda válida
    if (generos.includes(valorAtual)) {
      filtroGeneroSel.value = valorAtual;
    }
  };

  /* ==========================================================
     UTILITÁRIOS DE SEGURANÇA
     ========================================================== */

  /**
   * Escapa caracteres especiais HTML para evitar XSS.
   * @param {string} texto - Texto a escapar
   * @returns {string} Texto seguro para inserção no HTML
   */
  const escapeHtml = (texto) => {
    const div = document.createElement('div');
    div.appendChild(document.createTextNode(String(texto ?? '')));
    return div.innerHTML;
  };

  /**
   * Escapa aspas para uso em atributos HTML.
   * @param {string} texto - Texto a escapar
   * @returns {string} Texto seguro para atributos
   */
  const escapeAttr = (texto) => {
    return String(texto ?? '').replace(/"/g, '&quot;');
  };

  /* ==========================================================
     EVENTOS DE INTERAÇÃO
     ========================================================== */

  // Busca em tempo real ao digitar no campo de pesquisa
  if (buscaInput) {
    buscaInput.addEventListener('input', () => {
      renderizarCatalogo();
    });
  }

  // Filtro por gênero ao alterar o select
  if (filtroGeneroSel) {
    filtroGeneroSel.addEventListener('change', () => {
      renderizarCatalogo();
    });
  }

  // Botão de limpar todo o acervo
  if (btnLimpar) {
    btnLimpar.addEventListener('click', () => {
      const totalFilmes = window.CineMatch.getFilmes().length;

      if (totalFilmes === 0) {
        alert('Sua videoteca já está vazia!');
        return;
      }

      const confirmacao = confirm(
        `Tem certeza que deseja remover todos os ${totalFilmes} filme(s) do acervo?\n\nEssa ação não pode ser desfeita.`
      );

      if (confirmacao) {
        window.CineMatch.limparAcervo();
        renderizarCatalogo(); // Atualiza a tela após limpar
      }
    });
  }

  /* ==========================================================
     RENDERIZAÇÃO INICIAL
     Executa ao carregar a página de catálogo.
     ========================================================== */
  renderizarCatalogo();

}); // fim DOMContentLoaded
