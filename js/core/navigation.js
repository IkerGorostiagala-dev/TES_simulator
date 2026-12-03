/**
 * EMS SIMULATOR — Utilidades de navegación
 */
window.EMS_NAV = {
  goToCategory(categoryKey) {
    const cat = window.EMS_DATA?.categories?.[categoryKey];
    if (cat && cat.path) {
      window.location.href = cat.path;
    }
  },
  goToMainMenu(relativeRoot = "../../index.html") {
    window.location.href = relativeRoot;
  }
};
