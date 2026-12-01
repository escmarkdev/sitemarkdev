(function () {
  'use strict';

  const hero = document.querySelector('[data-cinematic-hero]');
  if (!hero) return;

  const stage = hero.querySelector('.cinematic-stage');
  const canvas = hero.querySelector('.cinematic-canvas');
  const ctx = canvas && canvas.getContext('2d');
  const title = hero.querySelector('#cinematicTitle');
  const description = hero.querySelector('#cinematicDescription');
  const sceneNumber = hero.querySelector('#cinematicScene');
  const progressBar = hero.querySelector('#cinematicProgress');
  const mobile = window.matchMedia('(max-width: 768px)').matches;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Mantém integralmente as chamadas e a narrativa da hero atual da ESC.
  const scenes = [
    { title: 'Ideias que <span>transformam.</span>', description: 'Toda grande mudança começa com uma ideia. A ESC conecta visão, estratégia e tecnologia para transformar possibilidades em projetos reais.' },
    { title: 'Tecnologia para <span>ir além.</span>', description: 'Desenvolvemos sites, sistemas e plataformas digitais que simplificam processos e ampliam o potencial de cada negócio.' },
    { title: 'Estratégia, criatividade <span>e conexão.</span>', description: 'Marketing e comunicação aproximam marcas das pessoas certas, criando presença, relevância e novas oportunidades.' },
    { title: 'Soluções que impulsionam <span>negócios.</span>', description: 'Design, tecnologia e inteligência trabalhando juntos para construir experiências digitais e resultados consistentes.' },
    { title: 'O próximo passo começa <span>aqui.</span>', description: 'ESC Sistemas & Comunicação. Tecnologia, estratégia e criatividade para levar sua empresa mais longe.' }
  ];

  let total = 120;
  let frames = [];
  let desiredFrame = 0;
  let currentFrame = 0;
  let lastDrawn = -1;
  let currentScene = -1;
  let renderQueued = false;
  let animationId = 0;

  function resizeCanvas() {
    if (!canvas || !ctx || !stage) return;
    const rect = stage.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.round(rect.width * dpr));
    const height = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      lastDrawn = -1;
      drawFrame(Math.round(currentFrame), true);
    }
  }

  function drawFrame(index, force) {
    if (!ctx || !canvas) return;
    const frameIndex = Math.max(0, Math.min(total - 1, index));
    if (frameIndex === lastDrawn && !force) return;
    const img = frames[frameIndex];
    if (!img || !img.complete || !img.naturalWidth) return;

    const canvasWidth = canvas.width;
    const canvasHeight = canvas.height;
    const scale = Math.max(canvasWidth / img.naturalWidth, canvasHeight / img.naturalHeight);
    const width = img.naturalWidth * scale;
    const height = img.naturalHeight * scale;

    ctx.clearRect(0, 0, canvasWidth, canvasHeight);
    ctx.drawImage(img, (canvasWidth - width) / 2, (canvasHeight - height) / 2, width, height);
    lastDrawn = frameIndex;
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
    if (sceneNumber) {
      sceneNumber.textContent = String(index + 1).padStart(2, '0') + ' / 05';
    }
  }

  function getProgress() {
    const rect = hero.getBoundingClientRect();
    const scrollable = Math.max(1, hero.offsetHeight - window.innerHeight);
    return Math.max(0, Math.min(1, -rect.top / scrollable));
  }

  // Interpolação cinematográfica da referência: suaviza o scrub e encerra
  // o requestAnimationFrame assim que alcança o frame correspondente ao scroll.
  function animateToTarget() {
    const difference = desiredFrame - currentFrame;
    if (reduceMotion || Math.abs(difference) < 0.35) {
      currentFrame = desiredFrame;
    } else {
      currentFrame += difference * 0.18;
    }

    drawFrame(Math.round(currentFrame));

    if (Math.abs(desiredFrame - currentFrame) >= 0.35) {
      animationId = window.requestAnimationFrame(animateToTarget);
    } else {
      currentFrame = desiredFrame;
      drawFrame(Math.round(currentFrame));
      animationId = 0;
    }
  }

  function updateFromScroll() {
    renderQueued = false;
    const progress = getProgress();
    desiredFrame = Math.round(progress * (total - 1));
    setScene(progress);
    if (progressBar) progressBar.style.width = (progress * 100).toFixed(2) + '%';

    if (!animationId) {
      animationId = window.requestAnimationFrame(animateToTarget);
    }
  }

  function requestRender() {
    if (renderQueued) return;
    renderQueued = true;
    window.requestAnimationFrame(updateFromScroll);
  }

  function loadOne(index, folder) {
    const img = new Image();
    img.decoding = 'async';
    frames[index] = img;
    img.onload = () => {
      const target = Math.round(currentFrame);
      if (index === target || (lastDrawn === -1 && index === 0)) {
        drawFrame(index, true);
      }
    };
    img.onerror = () => { frames[index] = null; };
    img.src = 'assets/frames/esc-hero/' + folder + '/f_' +
      String(index + 1).padStart(4, '0') + '.webp';
  }

  async function loadSequence() {
    try {
      const response = await fetch('assets/frames/esc-hero/manifest.json', { cache: 'force-cache' });
      if (response.ok) {
        const manifest = await response.json();
        if (Number.isInteger(manifest.total) && manifest.total > 1) total = manifest.total;
      }
    } catch (_) {
      // O poster mantém a abertura visual enquanto os frames são carregados.
    }

    frames = new Array(total);
    const folder = mobile ? 'mobile' : 'desktop';
    const queue = [];

    // Mesma ordem progressiva da referência, com carregamento assíncrono.
    for (const step of [8, 4, 2, 1]) {
      for (let i = 0; i < total; i += step) {
        if (!queue.includes(i)) queue.push(i);
      }
    }

    let cursor = 0;
    const batch = () => {
      for (let n = 0; n < 6 && cursor < queue.length; n++) {
        loadOne(queue[cursor++], folder);
      }
      if (cursor < queue.length) window.setTimeout(batch, 40);
    };
    batch();
  }
  resizeCanvas();
  if ('ResizeObserver' in window) {
    new ResizeObserver(resizeCanvas).observe(stage);
  } else {
    window.addEventListener('resize', resizeCanvas, { passive: true });
  }

  window.addEventListener('scroll', requestRender, { passive: true });
  window.addEventListener('resize', requestRender, { passive: true });
  requestRender();
  loadSequence();
})();