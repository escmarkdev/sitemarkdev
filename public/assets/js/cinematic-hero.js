(function () {
  'use strict';

  const hero = document.querySelector('[data-cinematic-hero]');
  if (!hero) return;

  const stage = hero.querySelector('.cinematic-stage');
  const canvas = hero.querySelector('.cinematic-canvas');
  const ctx = canvas && canvas.getContext('2d');
  const title = hero.querySelector('#cinematicTitle');
  const description = hero.querySelector('#cinematicDescription');
  const brand = hero.querySelector('#cinematicBrand');
  const sceneNumber = hero.querySelector('#cinematicScene');
  const progressBar = hero.querySelector('#cinematicProgress');
  const mobile = window.matchMedia('(max-width: 768px)').matches;

  const scenes = [
    { title: 'Ideias que <span>transformam.</span>', description: 'Toda grande mudança começa com uma ideia. A ESC conecta visão, estratégia e tecnologia para transformar possibilidades em projetos reais.' },
    { title: 'Tecnologia para <span>ir além.</span>', description: 'Desenvolvemos sites, sistemas e plataformas digitais que simplificam processos e ampliam o potencial de cada negócio.' },
    { title: 'Estratégia, criatividade <span>e conexão.</span>', description: 'Marketing e comunicação aproximam marcas das pessoas certas, criando presença, relevância e novas oportunidades.' },
    { title: 'Soluções que impulsionam <span>negócios.</span>', description: 'Design, tecnologia e inteligência trabalhando juntos para construir experiências digitais e resultados consistentes.' },
    { title: 'O próximo passo começa <span>aqui.</span>', description: 'ESC Sistemas & Comunicação. Tecnologia, estratégia e criatividade para levar sua empresa mais longe.' }
  ];

  let total = 295;
  let frames = [];
  let desiredFrame = 0;
  let lastDrawn = -1;
  let currentScene = -1;
  let renderQueued = false;

  function resizeCanvas() {
    if (!canvas || !ctx || !stage) return;
    const rect = stage.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      lastDrawn = -1;
      drawFrame(desiredFrame, true);
    }
  }

  function drawFrame(index, force) {
    if (!ctx || !canvas) return;
    const frame = Math.max(0, Math.min(total - 1, index));
    if (frame === lastDrawn && !force) return;
    const img = frames[frame];
    if (!img || !img.complete || !img.naturalWidth) return;
    const cw = canvas.width, ch = canvas.height;
    const scale = Math.max(cw / img.naturalWidth, ch / img.naturalHeight);
    const w = img.naturalWidth * scale, h = img.naturalHeight * scale;
    ctx.clearRect(0, 0, cw, ch);
    ctx.drawImage(img, (cw - w) / 2, (ch - h) / 2, w, h);
    lastDrawn = frame;
    stage.classList.add('is-ready');
  }

  function setScene(progress) {
    const index = Math.min(scenes.length - 1, Math.floor(progress * scenes.length));
    if (index === currentScene) return;
    currentScene = index;
    const scene = scenes[index];
    const copy = title && title.closest('.cinematic-copy');
    if (copy) {
      copy.classList.add('is-changing');
      window.setTimeout(() => {
        title.innerHTML = scene.title;
        description.textContent = scene.description;
        copy.classList.remove('is-changing');
      }, 160);
    }
    if (sceneNumber) sceneNumber.textContent = String(index + 1).padStart(2, '0') + ' / 05';
    if (brand) brand.classList.toggle('is-visible', index === 4);
  }

  function getProgress() {
    const rect = hero.getBoundingClientRect();
    const scrollable = Math.max(1, hero.offsetHeight - window.innerHeight);
    return Math.max(0, Math.min(1, -rect.top / scrollable));
  }

  function renderFromScroll() {
    renderQueued = false;
    const progress = getProgress();
    desiredFrame = Math.round(progress * (total - 1));
    drawFrame(desiredFrame);
    setScene(progress);
    if (progressBar) progressBar.style.width = (progress * 100).toFixed(2) + '%';
  }

  function requestRender() {
    if (renderQueued) return;
    renderQueued = true;
    window.requestAnimationFrame(renderFromScroll);
  }

  function loadOne(index, folder) {
    return new Promise(resolve => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        frames[index] = img;
        // A chegada de qualquer outro frame nunca altera a imagem exibida.
        // Só desenha se este for exatamente o frame solicitado pelo scroll.
        if (index === desiredFrame) drawFrame(index, true);
        resolve();
      };
      img.onerror = () => { frames[index] = null; resolve(); };
      const directory = folder ? folder + '/' : '';
      img.src = 'assets/frames/esc-hero/' + directory + 'frame-' + String(index + 1).padStart(4, '0') + '.webp';
    });
  }

  async function loadSequence() {
    try {
      const response = await fetch('assets/frames/esc-hero/manifest.json', { cache: 'force-cache' });
      if (response.ok) {
        const manifest = await response.json();
        if (Number.isInteger(manifest.frameCount) && manifest.frameCount > 1) total = manifest.frameCount;
      }
    } catch (_) { /* mantém o total padrão e o poster como fallback */ }

    frames = new Array(total);
    const folder = mobile ? 'mobile' : '';

    // Carrega a sequência em passadas, mas o carregamento não anima o Canvas.
    for (const step of [8, 4, 2, 1]) {
      const indexes = [];
      for (let i = 0; i < total; i += step) if (!frames[i]) indexes.push(i);
      for (let i = 0; i < indexes.length; i += 8) {
        await Promise.all(indexes.slice(i, i + 8).map(index => loadOne(index, folder)));
      }
    }
    drawFrame(desiredFrame, true);
  }

  resizeCanvas();
  if ('ResizeObserver' in window) new ResizeObserver(resizeCanvas).observe(stage);
  else window.addEventListener('resize', resizeCanvas, { passive: true });

  window.addEventListener('scroll', requestRender, { passive: true });
  window.addEventListener('resize', requestRender, { passive: true });
  requestRender();
  loadSequence();
})();