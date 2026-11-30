// Fundos com a mesma forma (classes quanta-*, ver custom.css) não piscam
// entre slides vizinhos. O reveal.js faz fade cruzado entre o fundo antigo e
// o novo, e no meio do fade os dois triângulos sobrepostos ficam
// translúcidos. Ele só pula o fade quando os dois fundos têm o mesmo
// data-background-hash, calculado apenas dos atributos data-background-*;
// aqui as classes quanta-* entram nesse hash.
// Reveal.getSlides() não devolve os slides com data-visibility="uncounted"
// (os passos de :passos: a partir do segundo); sem hash neles, a forma
// sairia e voltaria a cada passo. Por isso percorremos as <section> folha.
(function () {
  function marcar() {
    Array.prototype.filter.call(document.querySelectorAll('.reveal .slides section'), function (s) {
      return !s.querySelector('section');
    }).forEach(function (slide) {
      var classes = Array.prototype.filter.call(slide.classList, function (c) {
        return c.indexOf('quanta-') === 0;
      });
      var fundo = Reveal.getSlideBackground(slide);
      if (!classes.length || !fundo) return;
      fundo.setAttribute('data-background-hash',
                         (fundo.getAttribute('data-background-hash') || '') +
                         '|' + classes.sort().join(' '));
    });
  }

  if (Reveal.isReady()) marcar();
  else Reveal.on('ready', marcar);
})();

// Títulos no auto-animate. O reveal.js leva o título do slide anterior ao do
// novo com translate + scale(largura, altura) das caixas. Do slide metade
// (título numa coluna de meia largura) para um slide comum (título na
// largura toda) a escala em x é 0,5: a letra seria esmagada no meio do
// caminho. Aqui sobra só o translate, e o título centralizado desliza do
// centro da caixa antiga ao da nova, no seu próprio tamanho. Títulos
// alinhados à esquerda só perdem a escala.
// O evento autoanimate sai depois de a folha de estilo ser montada e antes
// de a transição começar, então dá para editá-la.
(function () {
  Reveal.on('autoanimate', function (evento) {
    var css = evento.sheet.innerHTML;
    evento.toSlide.querySelectorAll('h1, h2, h3, h4, h5, h6').forEach(function (h) {
      var id = h.dataset.autoAnimateTarget;
      if (!id) return;
      var alvo = '[data-auto-animate-target="' + id + '"] {';
      var inicio = css.indexOf(alvo);
      if (inicio < 0) return;
      var fim = css.indexOf('}', inicio);
      var regra = css.slice(inicio, fim);
      var escala = /scale\(([^,]+), ([^)]+)\)/.exec(regra);
      if (!escala) return;
      var translado = /translate\(([^,]+)px, ([^)]+)px\)/.exec(regra);
      var dx = translado ? parseFloat(translado[1]) : 0;
      var dy = translado ? parseFloat(translado[2]) : 0;
      if (getComputedStyle(h).textAlign === 'center') {
        dx += h.offsetWidth * (parseFloat(escala[1]) - 1) / 2;
        dy += h.offsetHeight * (parseFloat(escala[2]) - 1) / 2;
      }
      css = css.slice(0, inicio) +
            regra.replace(/transform: [^;]*;/,
                          'transform: translate(' + dx + 'px, ' + dy + 'px) !important;') +
            css.slice(fim);
    });
    evento.sheet.innerHTML = css;
  });
})();

// Imagens no auto-animate. O Org exporta uma figura como <div class="figure">
// <p><img></p></div>, e o reveal.js pareia o <p> (conteúdo vazio) e a <img>.
// Cada um recebe o seu translate, e o <img> dentro do <p> já deslocado
// soma os dois: a imagem sai do dobro da distância e volta ao lugar. Os
// invólucros sem texto que contêm outro elemento animado ficam parados; só
// o elemento de dentro se move.
(function () {
  Reveal.on('autoanimate', function (evento) {
    var css = evento.sheet.innerHTML;
    evento.toSlide.querySelectorAll('[data-auto-animate-target]').forEach(function (el) {
      var id = el.dataset.autoAnimateTarget;
      if (!id || id === 'unmatched' || el.textContent.trim() ||
          !el.querySelector('[data-auto-animate-target]')) return;
      var alvo = '[data-auto-animate-target="' + id + '"] {';
      var inicio = css.indexOf(alvo);
      if (inicio < 0) return;
      var fim = css.indexOf('}', inicio);
      css = css.slice(0, inicio) +
            css.slice(inicio, fim).replace(/transform: [^;]*;/, 'transform: none !important;') +
            css.slice(fim);
    });
    evento.sheet.innerHTML = css;
  });
})();

// Logo do canto superior direito, branca sobre o azul da forma metade e
// colorida sobre o branco, com o corte na borda esquerda do azul enquanto
// ele desliza (ver .quanta-logo em custom.css). A borda é lida da posição
// real do fundo a cada quadro, só enquanto há transição, então vale
// qualquer duração ou curva do reveal.js. O valor vai só para o contêiner
// da logo: escrevê-lo em .reveal ou no viewport reavaliaria o estilo da
// árvore toda, que tem KaTeX.
(function () {
  var logo = document.createElement('div');
  logo.className = 'quanta-logo';
  ['cor', 'branca'].forEach(function (nome) {
    var camada = document.createElement('div');
    camada.className = 'quanta-logo-' + nome;
    logo.appendChild(camada);
  });

  // Borda esquerda do azul, em px da janela, ou Infinity sem azul visível.
  // O fundo .quanta-metade ocupa a largura toda e o azul é a metade
  // direita dele; getBoundingClientRect já inclui o deslocamento da
  // transição e o do .stack em que o fundo de um slide vertical fica.
  function borda() {
    var menor = Infinity;
    if (Reveal.isOverview()) return menor;
    document.querySelectorAll('.reveal .backgrounds .slide-background.quanta-metade')
      .forEach(function (fundo) {
        if (getComputedStyle(fundo).visibility !== 'visible') return;
        var r = fundo.getBoundingClientRect();
        if (r.width > 0) menor = Math.min(menor, r.left + r.width / 2);
      });
    return menor;
  }

  var aplicado = null;
  function aplicar() {
    var x = borda();
    if (x === aplicado) return x;
    aplicado = x;
    logo.style.setProperty('--x',
      x === Infinity ? '1000vw' : (x - logo.getBoundingClientRect().left) + 'px');
    return x;
  }

  // Continua enquanto a borda se mexer, no mínimo 0,4 s (a transição de
  // fundo pode demorar um quadro para começar) e no máximo 3 s.
  var rodando = false, inicio = 0, parado = 0;
  function quadro(agora) {
    var antes = aplicado;
    aplicar();
    parado = aplicado === antes ? parado + 1 : 0;
    if (agora - inicio < 3000 && (agora - inicio < 400 || parado < 6)) {
      requestAnimationFrame(quadro);
    } else {
      rodando = false;
    }
  }
  function seguir() {
    inicio = performance.now();
    parado = 0;
    if (!rodando) {
      rodando = true;
      requestAnimationFrame(quadro);
    }
  }

  function iniciar() {
    Reveal.getViewportElement().appendChild(logo);
    aplicar();
    Reveal.on('slidechanged', seguir);
    Reveal.on('overviewshown', seguir);
    Reveal.on('overviewhidden', seguir);
    window.addEventListener('resize', function () {
      aplicado = null;
      seguir();
    });
  }

  if (Reveal.isReady()) iniciar();
  else Reveal.on('ready', iniciar);
})();
