(() => {
  const root = document.documentElement;
  root.classList.add("js-enabled");

  const prefersReducedMotion = () =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const init = () => {
    const preloader = document.getElementById("preloader");
    const navbar = document.getElementById("navbar");
    const menuToggle = document.getElementById("menuToggle");
    const menuClose = document.getElementById("menuClose");
    const primaryNav = document.getElementById("primaryNav");
    const menuOverlay = document.getElementById("menuOverlay");
    const navLinks = Array.from(document.querySelectorAll(".navbar-links a"));
    const goTopButton = document.getElementById("goTopButton");

    /* ----------------------------------------------------------------------
       1. Preloader: fast reveal + hard timeout fallback (never stuck)
       ---------------------------------------------------------------------- */
    const hidePreloader = () => {
      if (!preloader || preloader.classList.contains("hidden")) return;
      preloader.classList.add("hidden");
    };

    if (preloader) {
      if (prefersReducedMotion()) {
        hidePreloader();
      } else {
        const fastTimer = window.setTimeout(hidePreloader, 250);
        window.addEventListener(
          "load",
          () => {
            window.clearTimeout(fastTimer);
            hidePreloader();
          },
          { once: true }
        );
        // Hard safety timeout if any subresource stalls
        window.setTimeout(hidePreloader, 1200);
      }
    }

    // Reset transient UI states on bfcache restore or tab return
    const resetTransientState = () => {
      hidePreloader();
      closeMenu({ restoreFocus: false });
    };
    window.addEventListener("pageshow", resetTransientState);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        hidePreloader();
      }
    });

    /* ----------------------------------------------------------------------
       2. Accessible Mobile Drawer (Scroll lock, Esc, Focus restore)
       ---------------------------------------------------------------------- */
    let isMenuOpen = false;
    let lockedScrollY = 0;

    const openMenu = () => {
      if (!primaryNav || !menuOverlay || !menuToggle || isMenuOpen) return;
      isMenuOpen = true;
      lockedScrollY = window.scrollY;
      root.style.setProperty("--scroll-lock-y", `${lockedScrollY}px`);
      primaryNav.classList.add("open");
      menuOverlay.classList.add("open");
      root.classList.add("nav-open");
      document.body.classList.add("nav-open");
      menuToggle.setAttribute("aria-expanded", "true");
      menuToggle.setAttribute("aria-label", "關閉導覽選單");
      if (menuClose) {
        menuClose.focus({ preventScroll: true });
      }
    };

    function closeMenu({ restoreFocus = true, restoreScroll = true } = {}) {
      if (!primaryNav || !menuOverlay || !menuToggle || !isMenuOpen) return;
      isMenuOpen = false;
      primaryNav.classList.remove("open");
      menuOverlay.classList.remove("open");
      root.classList.remove("nav-open");
      document.body.classList.remove("nav-open");
      root.style.removeProperty("--scroll-lock-y");
      if (restoreScroll) {
        window.scrollTo({ top: lockedScrollY, behavior: "auto" });
      }
      menuToggle.setAttribute("aria-expanded", "false");
      menuToggle.setAttribute("aria-label", "開啟導覽選單");
      if (restoreFocus) {
        menuToggle.focus({ preventScroll: true });
      }
    }

    if (menuToggle && primaryNav && menuOverlay) {
      menuToggle.addEventListener("click", () => {
        if (isMenuOpen) {
          closeMenu();
        } else {
          openMenu();
        }
      });

      if (menuClose) {
        menuClose.addEventListener("click", () => closeMenu());
      }

      menuOverlay.addEventListener("click", () => closeMenu());

      document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && isMenuOpen) {
          event.preventDefault();
          closeMenu();
        }
      });

      // Automatically close drawer when crossing into desktop breakpoint
      const desktopMq = window.matchMedia("(min-width: 1024px)");
      const handleBreakpointChange = (e) => {
        if (e.matches && isMenuOpen) {
          closeMenu({ restoreFocus: false });
        }
      };
      if (desktopMq.addEventListener) {
        desktopMq.addEventListener("change", handleBreakpointChange);
      }
    }

    /* ----------------------------------------------------------------------
       3. Centralized Anchor Navigation
       ---------------------------------------------------------------------- */
    const scrollToTarget = (targetId) => {
      const target = document.getElementById(targetId);
      if (!target) return;

      const navHeight = navbar ? navbar.offsetHeight : 0;
      const top =
        targetId === "cover"
          ? 0
          : Math.max(0, target.getBoundingClientRect().top + window.scrollY - navHeight);

      if (targetId === "cover") {
        setActiveNav("");
      }

      window.scrollTo({
        top,
        behavior: prefersReducedMotion() ? "auto" : "smooth",
      });

      // Ensure Scroll Spy & GoTop settle cleanly after programmatic scroll completes
      window.setTimeout(syncScrollUI, 150);
      window.setTimeout(syncScrollUI, 650);
    };

    document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
      anchor.addEventListener("click", (event) => {
        const href = anchor.getAttribute("href");
        if (!href || href.length <= 1) return;
        const targetId = href.slice(1);
        const target = document.getElementById(targetId);
        if (!target) return;

        event.preventDefault();
        const wasMenuOpen = isMenuOpen;
        if (wasMenuOpen) {
          closeMenu({ restoreFocus: false, restoreScroll: true });
        }
        // Clear pointer-click focus so hover/active frame never sticks after scrolling
        if (event.detail > 0) {
          anchor.blur();
        }
        if (wasMenuOpen) {
          window.requestAnimationFrame(() => scrollToTarget(targetId));
        } else {
          scrollToTarget(targetId);
        }
      });
    });

    /* ----------------------------------------------------------------------
       4. Scroll State (Navbar elevation, Go-Top, Scroll Spy)
       ---------------------------------------------------------------------- */
    const trackedSections = ["service", "about", "footer"]
      .map((id) => document.getElementById(id))
      .filter(Boolean);

    const setActiveNav = (sectionId) => {
      navLinks.forEach((link) => {
        const section = link.dataset.section;
        const isMatch = Boolean(section && section !== "cover" && section === sectionId);
        link.classList.toggle("is-active", isMatch);
        if (isMatch) {
          link.setAttribute("aria-current", "location");
        } else {
          link.removeAttribute("aria-current");
        }
      });
    };

    const updateScrollSpy = () => {
      if (isMenuOpen) return;
      const scrollY = window.scrollY;
      const viewportHeight = window.innerHeight;
      const docHeight = document.documentElement.scrollHeight;
      const navHeight = navbar ? navbar.offsetHeight : 0;

      // Near bottom of document -> highlight footer/contact
      if (scrollY + viewportHeight >= docHeight - 40) {
        setActiveNav("footer");
        return;
      }

      const probeY = scrollY + navHeight + viewportHeight * 0.28;
      let currentId = "";

      for (const section of trackedSections) {
        if (section.offsetTop <= probeY) {
          currentId = section.id;
        }
      }

      setActiveNav(currentId);
    };

    function syncScrollUI() {
      if (isMenuOpen) return;
      const y = window.scrollY;
      if (navbar) {
        navbar.classList.toggle("is-scrolled", y > 24);
      }
      if (goTopButton) {
        goTopButton.classList.toggle("show", y > 320);
      }
      updateScrollSpy();
    }

    let scrollTicking = false;
    const onScroll = () => {
      if (scrollTicking || isMenuOpen) return;
      scrollTicking = true;
      window.requestAnimationFrame(() => {
        syncScrollUI();
        scrollTicking = false;
      });
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("scrollend", syncScrollUI, { passive: true });
    syncScrollUI();

    if (goTopButton) {
      goTopButton.addEventListener("click", () => {
        window.scrollTo({
          top: 0,
          behavior: prefersReducedMotion() ? "auto" : "smooth",
        });
      });
    }

    /* ----------------------------------------------------------------------
       5. Scroll Reveal (IntersectionObserver + reduced-motion fallback)
       ---------------------------------------------------------------------- */
    const revealTargets = document.querySelectorAll(".reveal");

    if (
      revealTargets.length > 0 &&
      "IntersectionObserver" in window &&
      !prefersReducedMotion()
    ) {
      const revealObserver = new IntersectionObserver(
        (entries, observer) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-visible");
              observer.unobserve(entry.target);
            }
          });
        },
        {
          threshold: 0.12,
          rootMargin: "0px 0px -40px 0px",
        }
      );

      revealTargets.forEach((el) => revealObserver.observe(el));
    } else {
      revealTargets.forEach((el) => el.classList.add("is-visible"));
    }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
