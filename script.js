/* Xperience Hub — homepage progressive enhancements only.
   Without JS the page remains a fully readable vertical document. */

(function () {
  "use strict";

  var prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------------------------------------------------------
     1. Scroll reveal — gentle fade / rise as sections enter
     --------------------------------------------------------- */
  var revealEls = Array.prototype.slice.call(document.querySelectorAll("[data-reveal]"));

  if (prefersReduced || !("IntersectionObserver" in window)) {
    revealEls.forEach(function (el) { el.classList.add("is-visible"); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -8% 0px" });

    revealEls.forEach(function (el) { io.observe(el); });
  }

  /* ---------------------------------------------------------
     2. Sticky nav — hairline border once scrolled past the top
     --------------------------------------------------------- */
  var nav = document.querySelector("[data-nav]");
  if (nav) {
    var onScroll = function () {
      nav.classList.toggle("is-stuck", window.scrollY > 8);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  /* ---------------------------------------------------------
     3. Mobile menu toggle
     --------------------------------------------------------- */
  var toggle = document.querySelector("[data-nav-toggle]");
  var menu = document.querySelector("[data-nav-menu]");

  if (nav && toggle && menu) {
    var setOpen = function (open) {
      if (open) {
        nav.setAttribute("data-nav-open", "");
        menu.hidden = false;
      } else {
        nav.removeAttribute("data-nav-open");
        menu.hidden = true;
      }
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    };

    toggle.addEventListener("click", function () {
      setOpen(!nav.hasAttribute("data-nav-open"));
    });

    // Close after choosing a destination.
    menu.addEventListener("click", function (e) {
      if (e.target.closest("a")) setOpen(false);
    });

    window.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && nav.hasAttribute("data-nav-open")) setOpen(false);
    });
  }

  /* ---------------------------------------------------------
     4. CTA wiring
     All [data-cta] links share one destination. Set APPLY_URL
     (an application form, WhatsApp link, mailto, etc.) to route
     every Apply / Strategy Call button at once. Until set, the
     buttons anchor to the offer section (#start).
     --------------------------------------------------------- */
  var APPLY_URL = ""; // e.g. "https://wa.me/2126XXXXXXXX" or "https://forms.gle/..."

  if (APPLY_URL) {
    document.querySelectorAll("a[data-cta]").forEach(function (a) {
      a.setAttribute("href", APPLY_URL);
      a.setAttribute("target", "_blank");
      a.setAttribute("rel", "noopener");
    });
  }
})();
