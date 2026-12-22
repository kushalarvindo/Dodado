(() => {
  const gis = document.getElementById('gis-client-script');
  if (!gis) return;
  const invoke = () => {
    if (typeof window.onGoogleLibraryLoad === 'function') {
      window.onGoogleLibraryLoad();
    }
  };
  if (window.google?.accounts?.id) {
    invoke();
  } else {
    gis.addEventListener('load', invoke, { once: true });
  }
})();
