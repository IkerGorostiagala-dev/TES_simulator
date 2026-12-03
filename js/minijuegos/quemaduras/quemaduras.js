/**
 * EMS SIMULATOR v0.4 — Módulo independiente: QUEMADURAS
 */
document.addEventListener("DOMContentLoaded", () => {
  const handler = {
    renderProcedure({ shell, tool, zone, zoneLabel, targetInjury }) {
      shell.renderDefaultProcedure(tool, zone, zoneLabel, targetInjury);
    }
  };

  window.activeGameShell = new window.EMSGameShell("quemaduras", handler);
});
