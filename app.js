(() => {
  const S = window.SITE || {};
  const reduzir = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const celular = matchMedia("(max-width: 860px)").matches;


  /* ── Rolagem que toca o vídeo ─────────────────────────────────────────── */
  const cine = document.querySelector(".cine");
  const canvas = cine && cine.querySelector(".cine-canvas");
  if (cine && canvas && S.frames && S.frames.total) {
    const ctx = canvas.getContext("2d");
    const total = S.frames.total;
    const padrao = celular ? S.frames.mobile : S.frames.desktop;
    const src = (i) => padrao.replace("{n}", String(i + 1).padStart(4, "0"));
    const quadros = new Array(total);
    const retrato = matchMedia("(max-width: 860px) and (orientation: portrait)"); // celular em pé
    const dente = cine.querySelector(".dente");
    const ABRE = 0.07; // no celular, o começo da rolagem só apaga o dente do fundo; depois o filme anda
    const momentos = [...cine.querySelectorAll(".momento")];
    let alvo = 0, atual = 0, desenhado = -1;

    const carregar = (i) => {
      if (quadros[i]) return quadros[i];
      const img = new Image();
      img.decoding = "async";
      img.src = src(i);
      img.onload = () => { if (Math.round(atual) === i || desenhado === -1) desenhar(i, true); };
      return (quadros[i] = img);
    };

    // Carrega em passadas (1 a cada 8, depois 1 a cada 4…) para cobrir o filme inteiro cedo
    carregar(0);
    {
      const fila = [];
      for (const passo of [8, 4, 2, 1]) for (let i = 0; i < total; i += passo) if (!fila.includes(i)) fila.push(i);
      let k = 0;
      const lote = () => { for (let n = 0; n < 6 && k < fila.length; n++) carregar(fila[k++]); if (k < fila.length) setTimeout(lote, 40); };
      lote();
    }

    const pronto = (i) => quadros[i] && quadros[i].complete && quadros[i].naturalWidth;
    const maisProximo = (i) => {
      for (let d = 0; d < total; d++) {
        if (pronto(i - d)) return i - d;
        if (pronto(i + d)) return i + d;
      }
      return -1;
    };

    const ajustar = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
      desenhado = -1;
      desenhar(Math.round(atual), true);
    };

    function desenhar(i, forcar) {
      const j = maisProximo(i);
      if (j < 0 || (j === desenhado && !forcar)) return;
      const img = quadros[j];
      const cw = canvas.width, ch = canvas.height;
      const escala = Math.max(cw / img.naturalWidth, ch / img.naturalHeight); // "cover"
      const w = img.naturalWidth * escala, h = img.naturalHeight * escala;
      // Celular em pé: a bolha começa à esquerda (dente ao fundo), vai ao centro, e no fim o corte abre espaço para a folha
      const curva = (de, ate) => { const t = Math.min(1, Math.max(0, (j / (total - 1) - de) / (ate - de))); return t * t * (3 - 2 * t); };
      const foco = retrato.matches ? 0.5 + 0.07 * (1 - curva(0, 0.15)) + 0.1 * curva(0.62, 0.78) : 0.5;
      const x = Math.min(0, Math.max(cw - w, cw / 2 - w * foco));
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, x, (ch - h) / 2, w, h);
      desenhado = j;
    }

    const progresso = () => {
      const r = cine.getBoundingClientRect();
      const curso = cine.offsetHeight - innerHeight;
      return Math.min(1, Math.max(0, -r.top / (curso || 1)));
    };

    const atualizarMomentos = (p) => {
      for (const m of momentos) {
        const de = parseFloat(m.dataset.de || 0), ate = parseFloat((celular && m.dataset.ateCelular) || m.dataset.ate || 1);
        m.classList.toggle("ativo", p >= de && (p < ate || (ate >= 1 && p >= 1)));
      }
      cine.classList.toggle("andou", p > 0.02);
    };

    const quadro = () => {
      const p = progresso();
      alvo = (retrato.matches ? Math.max(0, (p - ABRE) / (1 - ABRE)) : p) * (total - 1);
      atual += (alvo - atual) * (reduzir ? 1 : 0.18); // suaviza: sensação de filme, não de slide
      if (Math.abs(alvo - atual) < 0.05) atual = alvo;
      desenhar(Math.round(atual));
      if (dente && retrato.matches) dente.style.setProperty("--some", atual >= 0.5 ? 0 : Math.max(0, 1 - p / ABRE).toFixed(3));
      atualizarMomentos(atual / (total - 1));
      requestAnimationFrame(quadro);
    };

    addEventListener("resize", ajustar);
    ajustar();
    // Com "reduzir movimento", o filme segue a rolagem sem inércia; parallax e transições ficam desligados
    requestAnimationFrame(quadro);
  }

  /* ── Parallax leve nas artes ──────────────────────────────────────────── */
  const artes = reduzir ? [] : [...document.querySelectorAll(".arte")];
  if (artes.length) {
    const mover = () => {
      for (const a of artes) {
        const r = a.parentElement.getBoundingClientRect();
        if (r.bottom < 0 || r.top > innerHeight) continue;
        const c = (r.top + r.height / 2 - innerHeight / 2) / innerHeight;
        a.style.transform = `translate3d(0, ${(c * -60).toFixed(1)}px, 0) scale(1.08)`;
      }
    };
    addEventListener("scroll", () => requestAnimationFrame(mover), { passive: true });
    mover();
  }

  /* ── Topo, revelar e ano ──────────────────────────────────────────────── */
  const topo = document.querySelector(".topo");
  const whats = document.querySelector(".whats");
  let formNaTela = false; // o botão flutuante se recolhe para não cobrir o "Enviar"
  const aoRolar = () => {
    topo && topo.classList.toggle("rolou", scrollY > 40);
    whats && whats.classList.toggle("visivel", scrollY > innerHeight * 0.6 && !formNaTela);
  };
  const formEl = document.querySelector(".form");
  if (formEl) new IntersectionObserver(([e]) => { formNaTela = e.isIntersecting; aoRolar(); }).observe(formEl);
  addEventListener("scroll", aoRolar, { passive: true });
  aoRolar();

  /* ── Menu do celular ──────────────────────────────────────────────────── */
  const botaoMenu = document.querySelector(".menu-botao");
  if (topo && botaoMenu) {
    const abrir = (sim) => {
      topo.classList.toggle("aberto", sim);
      botaoMenu.setAttribute("aria-expanded", sim);
      botaoMenu.setAttribute("aria-label", sim ? "Fechar menu" : "Abrir menu");
    };
    botaoMenu.addEventListener("click", () => abrir(!topo.classList.contains("aberto")));
    topo.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => abrir(false)));
    document.addEventListener("click", (e) => { if (e.target === topo || !topo.contains(e.target)) abrir(false); });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && topo.classList.contains("aberto")) { abrir(false); botaoMenu.focus(); }
    });
  }

  // O sorriso do menu acompanha a seção que está na tela
  const links = [...document.querySelectorAll('.menu a:not(.menu-cta)')];
  const naTela = new IntersectionObserver((es) => es.forEach((e) => {
    const l = links.find((x) => x.hash === "#" + e.target.id);
    if (l) e.isIntersecting ? l.setAttribute("aria-current", "true") : l.removeAttribute("aria-current");
  }), { rootMargin: "-50% 0px -49% 0px" });
  links.forEach((l) => { const s = document.querySelector(l.hash); if (s) naTela.observe(s); });

  // Sobre o rodapé e as avaliações (fundo escuro), o botão do WhatsApp fica claro
  const rodape = document.querySelector(".rodape-info");
  const provas = document.querySelector(".provas .avaliacoes");
  let noRodape = false, nasProvas = false;
  const tingir = () => whats.classList.toggle("no-rodape", noRodape || nasProvas);
  if (rodape && whats) new IntersectionObserver(([e]) => { noRodape = e.isIntersecting || e.boundingClientRect.top < 0; tingir(); }).observe(rodape);
  if (provas && whats) new IntersectionObserver(([e]) => { nasProvas = e.isIntersecting; tingir(); }, { rootMargin: "-82% 0px 0px 0px" }).observe(provas);

  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add("visto"); io.unobserve(e.target); }
  }), { threshold: 0.18 });
  document.querySelectorAll(".revelar").forEach((el) => io.observe(el));
  document.querySelectorAll("[data-ano]").forEach((el) => (el.textContent = new Date().getFullYear()));

  /* ── Fotos do espaço: passam sozinhas, com setas, pontos, toque e pausa ─── */
  const espaco = document.querySelector(".espaco");
  if (espaco) {
    const fotos = [...espaco.querySelectorAll(".foto")];
    const pontos = [...espaco.querySelectorAll(".ponto")];
    const nome = espaco.querySelector(".espaco-nome");
    const pausa = espaco.querySelector(".pausa");
    const palco = espaco.querySelector(".espaco-palco");
    const TEMPO = 5000;
    let n = 0, passou = 0, antes = 0, visivel = false, mouse = false, foco = false, parado = false, trocando = false;

    const ir = async (i, dir) => {
      i = (i + fotos.length) % fotos.length;
      if (i === n || trocando) return;
      trocando = true;
      const sai = fotos[n], entra = fotos[i];
      entra.loading = "eager";
      try { await entra.decode(); } catch (e) { /* segue mesmo se a foto falhar */ }
      fotos.forEach((f) => f.classList.remove("saindo"));
      sai.classList.replace("atual", "saindo");
      sai.setAttribute("aria-hidden", "true");
      entra.classList.add("atual");
      entra.removeAttribute("aria-hidden");
      pontos[n].removeAttribute("aria-current");
      pontos[n].style.removeProperty("--p");
      pontos[i].setAttribute("aria-current", "true");
      nome.textContent = entra.dataset.nome;
      n = i; passou = 0;
      const lado = dir < 0 ? "inset(0 100% 0 0)" : "inset(0 0 0 100%)";
      const curva = { duration: reduzir ? 700 : 1200, easing: "cubic-bezier(.65, 0, .15, 1)" };
      const anim = reduzir
        ? entra.animate({ opacity: [0, 1] }, curva)
        : entra.animate({ clipPath: [lado, "inset(0)"], transform: [`translateX(${dir < 0 ? -12 : 12}%) scale(1.25)`, "none"] }, curva);
      if (!reduzir) sai.animate({ transform: ["none", `translateX(${dir < 0 ? 12 : -12}%) scale(1.25)`] }, curva);
      anim.onfinish = anim.oncancel = () => { sai.classList.remove("saindo"); trocando = false; };
    };

    const relogio = (t) => {
      if (!visivel) return;
      if (!parado && !mouse && !foco && !trocando) passou += Math.min(t - antes, 100);
      antes = t;
      pontos[n].style.setProperty("--p", Math.min(1, passou / TEMPO).toFixed(3));
      if (passou >= TEMPO) ir(n + 1, 1);
      requestAnimationFrame(relogio);
    };
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting === visivel) return;
      visivel = e.isIntersecting;
      if (visivel) { fotos.forEach((f) => (f.loading = "eager")); antes = performance.now(); requestAnimationFrame(relogio); }
    }, { threshold: 0.2 }).observe(palco);

    espaco.querySelectorAll("[data-passo]").forEach((b) => b.addEventListener("click", () => ir(n + +b.dataset.passo, +b.dataset.passo)));
    pontos.forEach((b, i) => b.addEventListener("click", () => ir(i, i - n)));
    pausa.addEventListener("click", () => {
      parado = !parado;
      espaco.classList.toggle("parado", parado);
      pausa.setAttribute("aria-label", parado ? "Continuar fotos" : "Pausar fotos");
    });
    palco.addEventListener("pointerenter", (e) => { mouse = e.pointerType === "mouse"; });
    palco.addEventListener("pointerleave", () => { mouse = false; });
    espaco.addEventListener("focusin", (e) => { foco = e.target.matches(":focus-visible"); });
    espaco.addEventListener("focusout", () => { foco = false; });
    let x0 = null;
    palco.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; }, { passive: true });
    palco.addEventListener("touchend", (e) => {
      const d = e.changedTouches[0].clientX - x0;
      if (x0 !== null && Math.abs(d) > 40) ir(n + (d < 0 ? 1 : -1), d < 0 ? 1 : -1);
      x0 = null;
    }, { passive: true });
  }
  /* fim espaço */

  /* ── WhatsApp ─────────────────────────────────────────────────────────── */
  if (whats && S.whatsapp) {
    const num = String(S.whatsapp.numero || "").replace(/\D/g, "");
    whats.href = `https://wa.me/${num}?text=${encodeURIComponent(S.whatsapp.mensagem || "")}`;
    document.querySelectorAll("[data-whats]").forEach((l) => {
      l.href = l.dataset.whats ? `https://wa.me/${num}?text=${encodeURIComponent(l.dataset.whats)}` : whats.href;
    });
  }

  /* ── Antes e depois: arrastar, tocar ou usar as setas do teclado ──────── */
  document.querySelectorAll(".ad-quadro").forEach((q) => {
    const marcar = (v) => {
      v = Math.max(0, Math.min(100, v));
      q.style.setProperty("--pos", v + "%");
      q.setAttribute("aria-valuenow", Math.round(v));
      // Quando um lado quase some, a etiqueta dele some junto
      q.classList.toggle("sem-antes", v < 20);
      q.classList.toggle("sem-depois", v > 80);
    };
    const doPonteiro = (e) => { const r = q.getBoundingClientRect(); marcar(((e.clientX - r.left) / r.width) * 100); };
    let id = null;
    q.addEventListener("pointerdown", (e) => {
      id = e.pointerId; q.setPointerCapture(id); q.classList.add("arrastando"); doPonteiro(e);
    });
    q.addEventListener("pointermove", (e) => { if (e.pointerId === id) doPonteiro(e); });
    const soltar = (e) => { if (e.pointerId === id) { id = null; q.classList.remove("arrastando"); } };
    q.addEventListener("pointerup", soltar);
    q.addEventListener("pointercancel", soltar);
    q.addEventListener("keydown", (e) => {
      const atual = Number(q.getAttribute("aria-valuenow"));
      const passo = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5, Home: -100, End: 100 }[e.key];
      if (passo === undefined) return;
      e.preventDefault(); marcar(atual + passo);
    });
  });

  /* ── Tratamento escolhido: clicar no cartão destaca com a borda ──────────── */
  const cartoes = [...document.querySelectorAll(".trat")];
  const agendar = document.querySelector(".trats-fim .botao");
  cartoes.forEach((c) => c.addEventListener("click", () => {
    cartoes.forEach((x) => {
      x.classList.toggle("escolhido", x === c);
      x.querySelector("button").setAttribute("aria-pressed", x === c);
    });
    // O botão do fim da seção já leva o tratamento escolhido na mensagem
    agendar.href = c.querySelector("a").href;
  }));
  /* fim escolhido */

  /* ── Tratamento em foco: a marcação passa de cartão em cartão conforme a rolagem ── */
  const grade = document.querySelector(".trats-grade");
  if (grade) {
    let emFoco = null, pedido = 0;
    const focar = () => {
      pedido = 0;
      const base = grade.offsetParent.getBoundingClientRect().top;
      const linha = innerHeight * 0.54 - base; // um pouco abaixo do meio, por causa do topo fixo
      const linhas = [...new Set(cartoes.map((c) => c.offsetTop))];
      const fim = grade.offsetTop + grade.offsetHeight;
      let novo = null;
      if (linha >= linhas[0] && linha < fim) {
        const i = linhas.findLastIndex ? linhas.findLastIndex((t) => linha >= t) : linhas.filter((t) => linha >= t).length - 1;
        const fila = cartoes.filter((c) => c.offsetTop === linhas[i]);
        const altura = (linhas[i + 1] ?? fim) - linhas[i];
        novo = fila[Math.min(fila.length - 1, Math.floor(((linha - linhas[i]) / altura) * fila.length))];
      }
      if (novo === emFoco) return;
      emFoco && emFoco.classList.remove("em-foco");
      novo && novo.classList.add("em-foco");
      emFoco = novo;
    };
    const pedir = () => { pedido = pedido || requestAnimationFrame(focar); };
    // Rolando, quem manda é a rolagem; mexendo o mouse, quem manda é o mouse. Nunca dois marcados por isso
    addEventListener("scroll", () => { grade.classList.remove("com-mouse"); pedir(); }, { passive: true });
    addEventListener("resize", pedir);
    grade.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse" && (e.movementX || e.movementY)) grade.classList.add("com-mouse"); });
    grade.addEventListener("pointerleave", () => grade.classList.remove("com-mouse"));
    focar();
  }

  const resp = document.querySelector("[data-responsavel]");
  if (resp && S.responsavel) { resp.textContent = S.responsavel; resp.hidden = false; }

  /* ── Formulário → e-mail ──────────────────────────────────────────────── */
  const form = document.querySelector(".form");
  if (form && S.contato) {
    const status = form.querySelector(".form-status");
    const botao = form.querySelector("button[type=submit]");
    const avisar = (txt, tipo) => { status.textContent = txt; status.className = `form-status campo--inteiro ${tipo || ""}`; };

    const porWhats = !S.contato.email && !S.contato.web3formsChave;
    if (porWhats) {
      botao.textContent = "Enviar pelo WhatsApp";
      form.elements.email.required = false; // a conversa já chega pelo WhatsApp
      form.elements.email.closest(".campo").hidden = true;
    }

    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      if (form.elements._honey.value) return; // robô
      let valido = true;
      form.querySelectorAll("[required]").forEach((c) => {
        const ok = c.type === "email" ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.value) : c.value.trim().length > 1;
        c.closest(".campo").classList.toggle("erro", !ok);
        if (!ok) valido = false;
      });
      if (!valido) return avisar("Confira os campos destacados.", "falha");

      const dados = Object.fromEntries(new FormData(form));
      delete dados._honey;
      if (porWhats) {
        const num = String(S.whatsapp.numero).replace(/\D/g, "");
        const txt = [S.whatsapp.mensagem, `Nome: ${dados.nome}`, `Telefone: ${dados.telefone}`, dados.mensagem && `Mensagem: ${dados.mensagem}`].filter(Boolean).join("\n");
        const link = document.createElement("a");
        link.href = `https://wa.me/${num}?text=${encodeURIComponent(txt)}`;
        link.target = "_blank"; link.rel = "noopener"; link.textContent = "Abrir o WhatsApp";
        avisar("Sua mensagem está pronta. Se o WhatsApp não abrir sozinho, toque aqui: ", "ok");
        status.append(link);
        window.open(link.href, "_blank", "noopener");
        return;
      }
      const assunto = S.contato.assunto || `Novo contato pelo site ${S.nome || ""}`;
      let url, corpo;
      if (S.contato.web3formsChave) {
        url = "https://api.web3forms.com/submit";
        corpo = { access_key: S.contato.web3formsChave, subject: assunto, from_name: S.nome, ...dados };
      } else {
        url = `https://formsubmit.co/ajax/${encodeURIComponent(S.contato.email)}`;
        corpo = { _subject: assunto, _template: "table", _captcha: "false", ...dados };
      }

      botao.disabled = true;
      avisar("Enviando…");
      try {
        const r = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(corpo),
        });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || j.success === false || j.success === "false") throw new Error(j.message || r.status);
        form.reset();
        avisar("Recebemos seu contato. Em breve falamos com você.", "ok");
      } catch (e) {
        console.warn("Falha no envio do formulário:", e);
        avisar("Não foi possível enviar agora. Chame a gente no WhatsApp.", "falha");
      } finally {
        botao.disabled = false;
      }
    });
  }
})();
