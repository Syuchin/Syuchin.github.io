function getResolvedTheme() {
  const explicit = document.documentElement.dataset.theme;
  if (explicit === "dark" || explicit === "light") {
    return explicit;
  }
  return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function setupThemeToggle(onThemeChange) {
  const toggle = document.querySelector("[data-theme-toggle]");
  if (!toggle) {
    return;
  }

  const syncLabel = () => {
    const isDark = getResolvedTheme() === "dark";
    toggle.setAttribute("aria-label", isDark ? "Switch to light theme" : "Switch to dark theme");
    toggle.setAttribute("aria-pressed", isDark ? "true" : "false");
  };

  toggle.addEventListener("click", () => {
    const next = getResolvedTheme() === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("theme-preference", next);
    } catch (_) {}
    syncLabel();
    if (typeof onThemeChange === "function") {
      onThemeChange(next);
    }
  });

  syncLabel();
}

function setupHeader() {
  const menuButton = document.querySelector("[data-menu-button]");
  const siteNav = document.querySelector("[data-site-nav]");

  if (!menuButton || !siteNav) {
    return;
  }

  const closeMenu = () => {
    menuButton.setAttribute("aria-expanded", "false");
    siteNav.classList.remove("is-open");
    document.body.classList.remove("menu-open");
  };

  const openMenu = () => {
    menuButton.setAttribute("aria-expanded", "true");
    siteNav.classList.add("is-open");
    document.body.classList.add("menu-open");
  };

  menuButton.addEventListener("click", () => {
    const isExpanded = menuButton.getAttribute("aria-expanded") === "true";
    if (isExpanded) {
      closeMenu();
      return;
    }
    openMenu();
  });

  siteNav.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", closeMenu);
  });

  document.addEventListener("click", (event) => {
    if (
      siteNav.classList.contains("is-open") &&
      !siteNav.contains(event.target) &&
      !menuButton.contains(event.target)
    ) {
      closeMenu();
    }
  });

  window.addEventListener("resize", () => {
    if (window.innerWidth > 820) {
      closeMenu();
    }
  });
}

let updateNavIndicator = () => {};

function setupGlidingNav() {
  const track = document.querySelector("[data-nav-track]");
  const indicator = document.querySelector("[data-nav-indicator]");
  if (!track || !indicator) {
    return;
  }

  const moveTo = (target) => {
    if (!target || window.innerWidth <= 820) {
      indicator.style.opacity = "0";
      return;
    }
    const trackRect = track.getBoundingClientRect();
    const linkRect = target.getBoundingClientRect();
    indicator.style.width = `${linkRect.width}px`;
    indicator.style.transform = `translateX(${linkRect.left - trackRect.left}px)`;
    indicator.style.opacity = "1";
  };

  updateNavIndicator = () => {
    const active = track.querySelector(".pill-link.is-active, .pill-link[aria-current='page']");
    moveTo(active);
  };

  track.querySelectorAll(".pill-link").forEach((link) => {
    link.addEventListener("mouseenter", () => moveTo(link));
    link.addEventListener("focus", () => moveTo(link));
  });

  track.addEventListener("mouseleave", updateNavIndicator);
  window.addEventListener("resize", updateNavIndicator, { passive: true });
  window.requestAnimationFrame(updateNavIndicator);
}

function setupCardSpotlights() {
  const cards = Array.from(document.querySelectorAll(".spotlight-card"));
  if (!cards.length) {
    return;
  }

  cards.forEach((card) => {
    card.addEventListener("pointermove", (event) => {
      const rect = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${event.clientX - rect.left}px`);
      card.style.setProperty("--my", `${event.clientY - rect.top}px`);
    });
  });
}

function setupScrollReveals() {
  const targets = Array.from(document.querySelectorAll("[data-reveal]"));
  if (!targets.length) {
    return;
  }

  const reducedMotion =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reducedMotion || !("IntersectionObserver" in window)) {
    targets.forEach((el) => el.classList.add("is-visible"));
    return;
  }

  document.documentElement.classList.add("js-ready");

  const revealAboveOrInView = () => {
    const cutoff = window.innerHeight + 120;
    targets.forEach((el) => {
      if (el.classList.contains("is-visible")) {
        return;
      }
      if (el.getBoundingClientRect().top <= cutoff) {
        el.classList.add("is-visible");
        observer.unobserve(el);
      }
    });
  };

  const observer = new IntersectionObserver(
    (entries) => {
      let stagger = 0;
      entries.forEach((entry) => {
        if (!entry.isIntersecting) {
          return;
        }
        const el = entry.target;
        el.style.transitionDelay = `${Math.min(stagger * 35, 140)}ms`;
        stagger += 1;
        el.classList.add("is-visible");
        observer.unobserve(el);
      });
    },
    {
      rootMargin: "120px 0px 120px 0px",
      threshold: 0,
    }
  );

  targets.forEach((el) => observer.observe(el));
  window.addEventListener("hashchange", () => {
    window.requestAnimationFrame(revealAboveOrInView);
    window.setTimeout(revealAboveOrInView, 350);
  });
  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener("click", () => {
      window.setTimeout(revealAboveOrInView, 120);
      window.setTimeout(revealAboveOrInView, 450);
    });
  });
  window.addEventListener("scroll", revealAboveOrInView, { passive: true });
  revealAboveOrInView();
}

function setupSectionObserver() {
  if (!document.body.classList.contains("page-home")) {
    return;
  }

  const navLinks = Array.from(document.querySelectorAll("[data-section-link]"));
  const sections = Array.from(
    new Set(
      navLinks
        .map((link) => document.querySelector(link.getAttribute("href")))
        .filter(Boolean)
    )
  );

  if (!navLinks.length || !sections.length || !("IntersectionObserver" in window)) {
    return;
  }

  const setActive = (id) => {
    navLinks.forEach((link) => {
      const matches = link.getAttribute("href") === `#${id}`;
      link.classList.toggle("is-active", matches);
      if (matches) {
        link.setAttribute("aria-current", "location");
      } else {
        link.removeAttribute("aria-current");
      }
    });
    updateNavIndicator();
  };

  const visible = new Map();
  const syncActive = () => {
    if (window.scrollY < 90) {
      setActive(sections[0].id);
      return;
    }

    const nearBottom =
      window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 28;
    if (nearBottom) {
      setActive(sections[sections.length - 1].id);
      return;
    }

    let activeId = null;
    let bestRatio = -1;
    visible.forEach((ratio, id) => {
      if (ratio > bestRatio) {
        bestRatio = ratio;
        activeId = id;
      }
    });

    if (activeId) {
      setActive(activeId);
    }
  };

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          visible.set(entry.target.id, entry.intersectionRatio);
        } else {
          visible.delete(entry.target.id);
        }
      });
      syncActive();
    },
    {
      rootMargin: "-14% 0px -56% 0px",
      threshold: [0.05, 0.2, 0.4],
    }
  );

  sections.forEach((section) => observer.observe(section));
  window.addEventListener("scroll", syncActive, { passive: true });
  setActive(sections[0].id);
}

function setupPublicationFilters() {
  const buttons = Array.from(document.querySelectorAll("[data-pub-filter]"));
  const pillarButtons = Array.from(document.querySelectorAll("[data-pillar-filter]"));
  const pubSection = document.getElementById("publications");

  if (!buttons.length || !pubSection) {
    return;
  }

  const entries = Array.from(pubSection.querySelectorAll(".pub-entry"));
  const groups = Array.from(pubSection.querySelectorAll("[data-year-group]"));

  const applyFilter = (mode) => {
    buttons.forEach((button) => {
      const active = button.dataset.pubFilter === mode;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", active ? "true" : "false");
    });

    entries.forEach((entry) => {
      let show = true;
      if (mode === "lead") {
        show = entry.dataset.lead === "true";
      } else if (mode === "preprint") {
        show = entry.dataset.kind === "preprint";
      } else if (mode === "workflow" || mode === "diagnosis" || mode === "multimodal") {
        show = entry.dataset.topic === mode;
      }

      entry.hidden = !show;
      if (show) {
        entry.classList.add("is-visible");
      }
    });

    groups.forEach((group) => {
      const hasVisible = Boolean(group.querySelector(".pub-entry:not([hidden])"));
      group.hidden = !hasVisible;
    });
  };

  buttons.forEach((button) => {
    button.addEventListener("click", () => {
      applyFilter(button.dataset.pubFilter || "all");
    });
  });

  pillarButtons.forEach((pillar) => {
    pillar.addEventListener("click", () => {
      const mode = pillar.dataset.pillarFilter || "all";
      applyFilter(mode);
      pubSection.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });
}

function setupBibtexDrawers() {
  document.querySelectorAll("[data-cite-toggle]").forEach((button) => {
    button.addEventListener("click", () => {
      const entry = button.closest(".pub-entry");
      const drawer = entry ? entry.querySelector(".bibtex-drawer") : null;
      if (!drawer) {
        return;
      }
      const nextOpen = drawer.hidden;
      drawer.hidden = !nextOpen;
      button.classList.toggle("is-open", nextOpen);
      button.setAttribute("aria-expanded", nextOpen ? "true" : "false");
    });
  });

  document.querySelectorAll("[data-copy-bib]").forEach((button) => {
    button.addEventListener("click", async () => {
      const drawer = button.closest(".bibtex-drawer");
      const code = drawer ? drawer.querySelector("code") : null;
      if (!code) {
        return;
      }
      const text = code.textContent || "";
      try {
        await navigator.clipboard.writeText(text);
        const orig = button.textContent;
        button.textContent = "Copied ✓";
        window.setTimeout(() => {
          button.textContent = orig;
        }, 1600);
      } catch (_) {
        button.textContent = "Select & Copy";
      }
    });
  });
}

function animateCounter(el, target) {
  const reducedMotion =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reducedMotion || !Number.isFinite(target) || target <= 0) {
    el.textContent = formatNumber(target);
    return;
  }

  const duration = 680;
  const start = performance.now();
  const step = (now) => {
    const progress = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - progress, 3);
    el.textContent = formatNumber(Math.round(target * eased));
    if (progress < 1) {
      window.requestAnimationFrame(step);
    }
  };
  window.requestAnimationFrame(step);
}

async function syncHeroScholarStats() {
  const citationsEl = document.querySelector("[data-live-citations]");
  const hIndexEl = document.querySelector("[data-live-hindex]");
  if (!citationsEl && !hIndexEl) {
    return;
  }

  try {
    const response = await fetch("data/scholar_data.json", { cache: "no-store" });
    if (!response.ok) {
      return;
    }
    const data = await response.json();
    if (citationsEl && typeof data.total_citations === "number") {
      animateCounter(citationsEl, data.total_citations);
    }
    if (hIndexEl && typeof data.h_index === "number") {
      hIndexEl.textContent = formatNumber(data.h_index);
    }
  } catch (_) {}
}

function formatDate(value) {
  if (!value) {
    return "Unavailable";
  }

  const monthOnly = String(value).match(/^(\d{4})-(\d{2})$/);
  if (monthOnly) {
    const dt = new Date(Date.UTC(Number(monthOnly[1]), Number(monthOnly[2]) - 1, 1));
    return new Intl.DateTimeFormat("en", {
      year: "numeric",
      month: "short",
      timeZone: "UTC",
    }).format(dt);
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("en", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(parsed);
}

function formatShortMonth(value) {
  const match = String(value || "").match(/^(\d{4})-(\d{2})$/);
  if (!match) {
    return formatDate(value);
  }
  const dt = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, 1));
  const mon = new Intl.DateTimeFormat("en", { month: "short", timeZone: "UTC" }).format(dt);
  return `${mon} '${match[1].slice(2)}`;
}

function formatNumber(value) {
  return new Intl.NumberFormat("en-US").format(value || 0);
}

function isValidUrl(value) {
  return typeof value === "string" && /^https?:\/\//.test(value);
}

function buildTrendRow(title, info) {
  const row = document.createElement("article");
  row.className = "trend-row";

  const year = document.createElement("div");
  year.className = "trend-year";
  year.textContent = info.year || "N/A";
  row.appendChild(year);

  const main = document.createElement("div");
  main.className = "trend-main";

  const titleEl = document.createElement("h3");
  titleEl.className = "trend-title";
  if (isValidUrl(info.url)) {
    const link = document.createElement("a");
    link.href = info.url;
    link.target = "_blank";
    link.rel = "noopener";
    link.textContent = title;
    titleEl.appendChild(link);
  } else {
    titleEl.textContent = title;
  }
  main.appendChild(titleEl);

  const meta = document.createElement("p");
  meta.className = "trend-meta";
  const count = info.citations || 0;
  meta.textContent = `${formatNumber(count)} ${count === 1 ? "citation" : "citations"}`;
  main.appendChild(meta);

  row.appendChild(main);

  const links = document.createElement("div");
  links.className = "trend-links";

  if (isValidUrl(info.citation_url)) {
    const citationsLink = document.createElement("a");
    citationsLink.href = info.citation_url;
    citationsLink.target = "_blank";
    citationsLink.rel = "noopener";
    citationsLink.textContent = "Citations";
    links.appendChild(citationsLink);
  }

  if (isValidUrl(info.url)) {
    const detailsLink = document.createElement("a");
    detailsLink.href = info.url;
    detailsLink.target = "_blank";
    detailsLink.rel = "noopener";
    detailsLink.textContent = "Scholar";
    links.appendChild(detailsLink);
  }

  row.appendChild(links);
  return row;
}

let cachedScholarData = null;

function renderTrendCharts(data) {
  if (typeof Chart === "undefined" || !data) {
    return;
  }

  const isDark = getResolvedTheme() === "dark";
  const accent = isDark ? "#7cb3ff" : "#0f4c81";
  const gridColor = isDark ? "rgba(248, 250, 252, 0.08)" : "rgba(15, 23, 42, 0.065)";
  const textColor = isDark ? "#cbd5e1" : "#475569";

  const trend = data.citation_trend || [];
  const trendCanvas = document.getElementById("citation-trend-chart");

  if (trendCanvas) {
    const existing = Chart.getChart(trendCanvas);
    if (existing) {
      existing.destroy();
    }

    const ctx = trendCanvas.getContext("2d");
    const gradient = ctx.createLinearGradient(0, 0, 0, 320);
    gradient.addColorStop(0, isDark ? "rgba(124, 179, 255, 0.22)" : "rgba(15, 76, 129, 0.14)");
    gradient.addColorStop(1, isDark ? "rgba(124, 179, 255, 0)" : "rgba(15, 76, 129, 0)");

    new Chart(trendCanvas, {
      type: "line",
      data: {
        labels: trend.map((entry) => formatShortMonth(entry.date)),
        datasets: [
          {
            label: "Total citations",
            data: trend.map((entry) => entry.citations),
            borderColor: accent,
            backgroundColor: gradient,
            borderWidth: 2,
            fill: true,
            tension: 0.3,
            pointRadius: 2.5,
            pointHoverRadius: 5,
            pointBackgroundColor: accent,
            pointBorderWidth: 0,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            padding: 10,
            cornerRadius: 8,
            displayColors: false,
            callbacks: {
              label: (ctx) => `${formatNumber(ctx.parsed.y)} citations`,
            },
          },
        },
        scales: {
          x: {
            ticks: { color: textColor, maxTicksLimit: 10 },
            grid: { display: false },
            border: { display: false },
          },
          y: {
            beginAtZero: true,
            ticks: { color: textColor },
            grid: { color: gridColor },
            border: { display: false },
          },
        },
      },
    });
  }
}

async function initTrendsPage() {
  if (!document.body.classList.contains("page-trends")) {
    return;
  }

  const status = document.getElementById("trends-status");
  const totalCitations = document.getElementById("total-citations");
  const hIndex = document.getElementById("h-index");
  const totalPapers = document.getElementById("total-papers");
  const monthlyGrowth = document.getElementById("monthly-growth");
  const lastUpdated = document.getElementById("trends-last-updated");
  const papersContainer = document.getElementById("papers-container");

  try {
    const response = await fetch("data/scholar_data.json", { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    cachedScholarData = data;
    const papers = Object.entries(data.papers || {}).sort(
      (left, right) => (right[1].citations || 0) - (left[1].citations || 0)
    );
    const trend = data.citation_trend || [];
    const latest = trend[trend.length - 1];
    const previous = trend[trend.length - 2];
    const growth = latest && previous ? latest.citations - previous.citations : 0;

    if (totalCitations) {
      totalCitations.textContent = formatNumber(data.total_citations || 0);
    }
    if (hIndex) {
      hIndex.textContent = formatNumber(data.h_index || 0);
    }
    if (totalPapers) {
      totalPapers.textContent = formatNumber(papers.length);
    }
    if (monthlyGrowth) {
      monthlyGrowth.textContent = `${growth >= 0 ? "+" : ""}${formatNumber(growth)}`;
    }
    if (lastUpdated) {
      lastUpdated.textContent = formatDate(data.last_updated);
    }

    if (papersContainer) {
      papersContainer.innerHTML = "";
      papers.forEach(([title, info]) => {
        papersContainer.appendChild(buildTrendRow(title, info));
      });
    }

    renderTrendCharts(data);

    if (status) {
      status.hidden = true;
    }
  } catch (error) {
    if (status) {
      status.hidden = false;
      status.classList.add("error");
      status.textContent = `Unable to load citation data right now. ${error.message}`;
    }
  }
}

function setupInteractiveBackground() {
  const canvas = document.querySelector("[data-bg-field]");
  if (!canvas || !canvas.getContext) {
    return;
  }

  const ctx = canvas.getContext("2d");
  const reducedMotion =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const spacing = 36;
  const radius = 175;
  let width = 0;
  let height = 0;
  let dpr = 1;
  let points = [];
  let rafId = null;

  const pointer = {
    x: -9999,
    y: -9999,
    tx: -9999,
    ty: -9999,
    active: false,
    strength: 0,
  };

  const buildGrid = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    points = [];
    const cols = Math.ceil(width / spacing) + 1;
    const rows = Math.ceil(height / spacing) + 1;
    const offsetX = (width - (cols - 1) * spacing) / 2;
    const offsetY = (height - (rows - 1) * spacing) / 2;

    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const bx = offsetX + c * spacing;
        const by = offsetY + r * spacing;
        points.push({ bx, by, x: bx, y: by });
      }
    }
  };

  const drawFrame = () => {
    rafId = null;
    ctx.clearRect(0, 0, width, height);

    const isDark = getResolvedTheme() === "dark";
    const baseRgb = isDark ? "226, 232, 240" : "15, 23, 42";
    const accentRgb = isDark ? "124, 179, 255" : "15, 76, 129";
    const baseAlpha = isDark ? 0.085 : 0.065;

    const targetStrength = pointer.active && !reducedMotion ? 1 : 0;
    pointer.strength += (targetStrength - pointer.strength) * 0.12;
    if (pointer.active) {
      if (pointer.x < -5000) {
        pointer.x = pointer.tx;
        pointer.y = pointer.ty;
      } else {
        pointer.x += (pointer.tx - pointer.x) * 0.16;
        pointer.y += (pointer.ty - pointer.y) * 0.16;
      }
    }

    if (pointer.strength > 0.01) {
      const aura = ctx.createRadialGradient(
        pointer.x,
        pointer.y,
        0,
        pointer.x,
        pointer.y,
        radius * 1.35
      );
      aura.addColorStop(0, `rgba(${accentRgb}, ${(isDark ? 0.07 : 0.042) * pointer.strength})`);
      aura.addColorStop(1, `rgba(${accentRgb}, 0)`);
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, width, height);
    }

    const nearPoints = [];
    let moving = pointer.strength > 0.01;

    for (let i = 0; i < points.length; i += 1) {
      const pt = points[i];
      let targetX = pt.bx;
      let targetY = pt.by;
      let influence = 0;

      if (pointer.strength > 0.01) {
        const dx = pt.bx - pointer.x;
        const dy = pt.by - pointer.y;
        const dist = Math.hypot(dx, dy);
        if (dist < radius) {
          const t = 1 - dist / radius;
          const smooth = t * t * (3 - 2 * t) * pointer.strength;
          influence = smooth;
          if (dist > 0.1) {
            const push = smooth * 9.5;
            targetX = pt.bx + (dx / dist) * push;
            targetY = pt.by + (dy / dist) * push;
          }
          if (dist < radius * 0.62) {
            nearPoints.push({ pt, dist, smooth });
          }
        }
      }

      pt.x += (targetX - pt.x) * 0.18;
      pt.y += (targetY - pt.y) * 0.18;
      if (Math.abs(pt.x - targetX) > 0.08 || Math.abs(pt.y - targetY) > 0.08) {
        moving = true;
      }

      const dotRadius = 1.05 + influence * 1.15;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, dotRadius, 0, Math.PI * 2);
      if (influence > 0.04) {
        ctx.fillStyle = `rgba(${accentRgb}, ${(baseAlpha + influence * (isDark ? 0.38 : 0.34)).toFixed(3)})`;
      } else {
        ctx.fillStyle = `rgba(${baseRgb}, ${baseAlpha})`;
      }
      ctx.fill();
    }

    if (nearPoints.length > 1 && pointer.strength > 0.05) {
      ctx.lineWidth = 0.75;
      for (let i = 0; i < nearPoints.length; i += 1) {
        for (let j = i + 1; j < nearPoints.length; j += 1) {
          const a = nearPoints[i];
          const b = nearPoints[j];
          const d = Math.hypot(a.pt.x - b.pt.x, a.pt.y - b.pt.y);
          if (d < spacing * 1.55) {
            const lineAlpha = Math.min(a.smooth, b.smooth) * (isDark ? 0.2 : 0.14);
            ctx.strokeStyle = `rgba(${accentRgb}, ${lineAlpha.toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(a.pt.x, a.pt.y);
            ctx.lineTo(b.pt.x, b.pt.y);
            ctx.stroke();
          }
        }
      }
    }

    if (moving || (pointer.active && Math.hypot(pointer.tx - pointer.x, pointer.ty - pointer.y) > 0.4)) {
      rafId = window.requestAnimationFrame(drawFrame);
    }
  };

  const scheduleDraw = () => {
    if (!rafId) {
      rafId = window.requestAnimationFrame(drawFrame);
    }
  };

  buildGrid();
  drawFrame();

  if (!reducedMotion) {
    window.addEventListener(
      "pointermove",
      (event) => {
        if (event.pointerType === "touch") {
          return;
        }
        pointer.tx = event.clientX;
        pointer.ty = event.clientY;
        pointer.active = true;
        scheduleDraw();
      },
      { passive: true }
    );

    window.addEventListener("pointerleave", () => {
      pointer.active = false;
      scheduleDraw();
    });

    document.addEventListener("visibilitychange", () => {
      if (document.hidden && rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    });
  }

  window.addEventListener(
    "resize",
    () => {
      buildGrid();
      scheduleDraw();
    },
    { passive: true }
  );

  return scheduleDraw;
}

document.addEventListener("DOMContentLoaded", () => {
  const redrawBg = setupInteractiveBackground();
  setupThemeToggle(() => {
    if (typeof redrawBg === "function") {
      redrawBg();
    }
    if (cachedScholarData) {
      renderTrendCharts(cachedScholarData);
    }
  });
  setupHeader();
  setupGlidingNav();
  setupCardSpotlights();
  setupScrollReveals();
  setupSectionObserver();
  setupPublicationFilters();
  setupBibtexDrawers();
  syncHeroScholarStats();
  initTrendsPage();
});
