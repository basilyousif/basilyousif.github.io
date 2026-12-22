(() => {
  const root = document.documentElement;
  const preference = window.matchMedia('(prefers-color-scheme: dark)');
  const storageKey = 'basil-portfolio-theme';
  let chosenTheme;

  try {
    const savedTheme = localStorage.getItem(storageKey);
    if (savedTheme === 'dark' || savedTheme === 'light') chosenTheme = savedTheme;
  } catch {
    // Follow the system theme when storage is unavailable.
  }

  function applyTheme() {
    root.dataset.theme = chosenTheme ?? (preference.matches ? 'dark' : 'light');
  }

  applyTheme();

  document.addEventListener('DOMContentLoaded', () => {
    const toggle = document.querySelector('.theme-toggle');
    let animationTimer;

    function updateToggle() {
      toggle.setAttribute('aria-pressed', String(root.dataset.theme === 'dark'));
    }

    updateToggle();
    toggle.hidden = false;
    preference.addEventListener('change', () => {
      applyTheme();
      updateToggle();
    });

    toggle.addEventListener('click', () => {
      chosenTheme = root.dataset.theme === 'dark' ? 'light' : 'dark';
      applyTheme();
      updateToggle();
      try {
        localStorage.setItem(storageKey, chosenTheme);
      } catch {
        // The selected theme remains active for the current visit.
      }
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        root.classList.add('theme-changing');
        clearTimeout(animationTimer);
        animationTimer = setTimeout(() => root.classList.remove('theme-changing'), 190);
      }
    });
  });
})();
