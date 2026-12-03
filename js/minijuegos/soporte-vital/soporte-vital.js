/**
 * EMS SIMULATOR v0.4 — Módulo independiente: SOPORTE VITAL
 */
document.addEventListener("DOMContentLoaded", () => {
  const handler = {
    renderProcedure({ shell, tool, zone, zoneLabel, targetInjury }) {
      shell.renderDefaultProcedure(tool, zone, zoneLabel, targetInjury);
    }
  };

  window.activeGameShell = new window.EMSGameShell("soporte-vital", handler);
});
