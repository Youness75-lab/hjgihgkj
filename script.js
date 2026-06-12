/* AQLUMA homepage — progressive enhancements only.
   Without JS the page is a fully readable vertical document. */
(() => {
  "use strict";

  /* -----------------------------------------------------------------
     CTA configuration.
     Preferred production value: WhatsApp deep link with prefilled ADO,
     e.g. "https://wa.me/2126XXXXXXXX?text=ADO"
     Until configured, CTAs anchor to the final section (#recevoir).
  ------------------------------------------------------------------ */
  const ADO_CTA_URL = "TODO_ADD_WHATSAPP_OR_INSTAGRAM_LINK";

  if (!ADO_CTA_URL.startsWith("TODO")) {
    for (const link of document.querySelectorAll("a[data-cta]")) {
      link.href = ADO_CTA_URL;
      link.target = "_blank";
      link.rel = "noopener";
    }
  }

  const motionOK = window.matchMedia("(prefers-reduced-motion: no-preference)");
  const desktop = window.matchMedia("(min-width: 64em)");

  /* -----------------------------------------------------------------
     Horizontal journey (desktop + motion OK).
     The wrapper gets extra height; the inner pin is sticky; vertical
     scroll progress translates the horizontal track. Native scrolling
     is preserved — no wheel hijacking.
  ------------------------------------------------------------------ */
  const journey = document.querySelector(".journey");
  const track = document.querySelector(".journey__track");
  const progressItems = Array.from(
    document.querySelectorAll(".journey__progress [data-world]")
  );
  const worldStarts = Array.from(
    document.querySelectorAll("[data-world-start]")
  );

  let horizontalOn = false;
  let maxShift = 0;
  let worldEdges = [];
  let ticking = false;

  function measure() {
    if (!horizontalOn) return;
    journey.style.height = "";
    track.style.transform = "translate3d(0,0,0)";
    maxShift = Math.max(0, track.scrollWidth - window.innerWidth);
    journey.style.height = `${maxShift + window.innerHeight}px`;
    worldEdges = worldStarts.map((el) => ({
      world: el.dataset.worldStart,
      left: el.offsetLeft,
    }));
    render();
  }

  function render() {
    if (!horizontalOn) return;
    const start = journey.offsetTop;
    const shift = Math.min(maxShift, Math.max(0, window.scrollY - start));
    track.style.transform = `translate3d(${-shift}px, 0, 0)`;

    // progress indicator: active world = last one whose panel has reached
    // the middle of the viewport
    const probe = shift + window.innerWidth * 0.5;
    let active = null;
    for (const edge of worldEdges) {
      if (probe >= edge.left) active = edge.world;
    }
    for (const item of progressItems) {
      const isActive = item.dataset.world === active;
      item.classList.toggle("is-active", isActive);
      if (isActive) item.setAttribute("aria-current", "step");
      else item.removeAttribute("aria-current");
    }
  }

  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      render();
    });
  }

  function enableHorizontal() {
    if (horizontalOn || !journey || !track) return;
    horizontalOn = true;
    document.documentElement.classList.add("js-horizontal");
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", measure);
    measure();
  }

  function disableHorizontal() {
    if (!horizontalOn) return;
    horizontalOn = false;
    document.documentElement.classList.remove("js-horizontal");
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("resize", measure);
    journey.style.height = "";
    track.style.transform = "";
    for (const item of progressItems) {
      item.classList.remove("is-active");
      item.removeAttribute("aria-current");
    }
  }

  function syncMode() {
    if (desktop.matches && motionOK.matches) enableHorizontal();
    else disableHorizontal();
  }

  desktop.addEventListener("change", syncMode);
  motionOK.addEventListener("change", syncMode);
  syncMode();

  /* -----------------------------------------------------------------
     Scroll reveals. Content is visible by default; the .js-reveal class
     opts in to the animated entrance only when motion is allowed.
  ------------------------------------------------------------------ */
  if (motionOK.matches && "IntersectionObserver" in window) {
    document.documentElement.classList.add("js-reveal");
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-in");
            io.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.15, rootMargin: "0px 0px -5% 0px" }
    );
    for (const el of document.querySelectorAll("[data-reveal]")) io.observe(el);
  }

  /* -----------------------------------------------------------------
     Quiet sticky CTA (mobile only via CSS): shows once the hero has
     been scrolled past, hides while the final CTA or footer is on
     screen so it never doubles a visible button.
  ------------------------------------------------------------------ */
  const sticky = document.querySelector(".sticky-cta");
  const hero = document.querySelector(".hero");
  const finalSection = document.getElementById("recevoir");
  const cohortCta = document.querySelector(".cohort__cta");

  if (sticky && hero && finalSection && "IntersectionObserver" in window) {
    let heroGone = false;
    const endTargets = new Map();

    const update = () => {
      const endVisible = [...endTargets.values()].some(Boolean);
      sticky.hidden = !(heroGone && !endVisible);
    };

    new IntersectionObserver(
      ([entry]) => {
        heroGone = !entry.isIntersecting;
        update();
      },
      { rootMargin: "-15% 0px 0px 0px" }
    ).observe(hero);

    const endObserver = new IntersectionObserver(
      (entries) => {
        for (const e of entries) endTargets.set(e.target, e.isIntersecting);
        update();
      },
      { threshold: 0.05 }
    );
    endObserver.observe(finalSection);
    if (cohortCta) endObserver.observe(cohortCta);
  }
})();
