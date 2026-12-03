
/**
 * EMS SIMULATOR v0.8 — Minijuego de Vendajes
 *
 * CAMBIOS:
 * - Giro exclusivamente horario (derecha).
 * - Girar a la izquierda no suma progreso.
 * - Sangrado central con forma de gota.
 * - La gota disminuye progresivamente al vendar.
 * - Se mantienen las mecánicas y callbacks originales.
 */

class BandageMinigame {

  constructor(options) {
    this.zone = options.zone;
    this.zoneLabel = options.zoneLabel || "Extremidad";
    this.onComplete = options.onComplete;
    this.onCancel = options.onCancel;

    this.width = 760;
    this.height = 370;

    this.centerX = this.width / 2;
    this.centerY = this.height / 2 - 8;

    this.limbRadius = 74;
    this.rollRadius = 18;
    this.minDragRadius = 56;
    this.maxDragRadius = 110;

    // Ángulo del rollo
    this.rollAngle = -Math.PI / 2;
    this.isDragging = false;
    this.lastMouseAngle = null;

    // Progreso
    this.wraps = 0;
    this.requiredWraps = 5;
    this.totalAngle = 0;
    this.bleeding = 130;

    this.completed = false;
    this.rafId = null;

    this.buildModal();
    this.bindEvents();
    this.startLoop();
  }

  buildModal() {
    document.getElementById("bandageMinigameOverlay")?.remove();

    const overlay = document.createElement("div");
    overlay.id = "bandageMinigameOverlay";
    overlay.className = "minigame-modal-overlay";

    overlay.style.cssText = `
      position:fixed;
      inset:0;
      background:rgba(2,6,23,0.84);
      z-index:9999;
      display:flex;
      align-items:center;
      justify-content:center;
      backdrop-filter:blur(4px);
    `;

    overlay.innerHTML = `
      <div class="minigame-modal-card solution-modal"
        style="
          background:#0f172a;
          border:1px solid #334155;
          border-radius:12px;
          max-width:800px;
          width:95%;
          overflow:hidden;
          color:#f8fafc;
        ">

        <div class="mg-modal-header"
          style="
            padding:14px 20px;
            background:#1e293b;
            border-bottom:1px solid #334155;
            display:flex;
            justify-content:space-between;
            align-items:center;
          ">

          <div>
            <span class="minigame-badge">
              MINIJUEGO · VENDAJE COMPRESIVO
            </span>

            <h2 id="mgBandageTitle"
              style="margin:4px 0 0;font-size:16px;">
              Vendaje Circular — ${this.zoneLabel}
            </h2>
          </div>

          <button type="button"
            class="dock-close-btn"
            id="mgBandageCloseBtn"
            title="Cancelar">×</button>
        </div>

        <div class="mg-instructions-strip"
          style="
            padding:10px 20px;
            background:#0f172a;
            border-bottom:1px solid #1e293b;
            display:flex;
            justify-content:space-between;
            align-items:center;
            gap:12px;
            flex-wrap:wrap;
          ">

          <div style="font-size:13px;color:#cbd5e1;">
            <b>Haz clic y mantén pulsado</b> sobre el rollo
            blanco y gíralo exclusivamente hacia la
            <b style="color:#4ade80;">derecha ↻</b>.
            Si te sales de la franja, vuelve a hacer clic.
          </div>

          <div style="display:flex;gap:8px;align-items:center;">
            <span class="mg-pill" id="mgBandageWrapsPill">
              Vueltas: 0.0 / ${this.requiredWraps}
            </span>

            <span class="mg-pill accent" id="mgBandageBleedPill">
              Sangrado: 100%
            </span>
          </div>
        </div>

        <div style="padding:12px 20px;background:#020617;">

          <canvas id="bandageGameCanvas"
            width="${this.width}"
            height="${this.height}"
            style="
              display:block;
              width:100%;
              border-radius:8px;
              border:1px solid #334155;
              touch-action:none;
            ">
          </canvas>

          <div style="
            margin-top:8px;
            display:flex;
            align-items:center;
            gap:10px;
            font-size:12px;
            color:#94a3b8;
          ">

            <span>Compresión hemostática:</span>

            <div style="
              flex:1;
              height:8px;
              background:#1e293b;
              border-radius:999px;
              overflow:hidden;
            ">
              <div id="bandageProgressFill"
                style="
                  width:0%;
                  height:100%;
                  background:#22c55e;
                  transition:width 0.1s;
                ">
              </div>
            </div>

            <span id="bandageStatusText">
              Haz clic en el rollo blanco para empezar
            </span>

          </div>
        </div>

        <div style="
          padding:12px 20px;
          background:#1e293b;
          border-top:1px solid #334155;
          display:flex;
          justify-content:flex-end;
        ">
          <button type="button"
            class="secondary-btn"
            id="mgBandageCancelBtn">
            Cancelar
          </button>
        </div>

      </div>
    `;

    document.body.appendChild(overlay);

    this.overlay = overlay;
    this.canvas = overlay.querySelector("#bandageGameCanvas");
    this.ctx = this.canvas.getContext("2d");

    this.titleEl = overlay.querySelector("#mgBandageTitle");
    this.wrapsPillEl = overlay.querySelector("#mgBandageWrapsPill");
    this.bleedPillEl = overlay.querySelector("#mgBandageBleedPill");
    this.progressFillEl = overlay.querySelector("#bandageProgressFill");
    this.statusTextEl = overlay.querySelector("#bandageStatusText");
  }

  getCurrentWrapRadius() {
    return this.limbRadius + Math.min(this.wraps * 2.8, 14);
  }

  getRollPosition() {
    const orbitR =
      this.getCurrentWrapRadius() + this.rollRadius - 2;

    return {
      x: this.centerX + Math.cos(this.rollAngle) * orbitR,
      y: this.centerY + Math.sin(this.rollAngle) * orbitR,
      orbitR
    };
  }

  getCanvasCoords(e) {
    const rect = this.canvas.getBoundingClientRect();

    const scaleX = this.canvas.width / rect.width;
    const scaleY = this.canvas.height / rect.height;

    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY
    };
  }

  bindEvents() {

    this._onMouseDown = (e) => {

      if (e.button !== 0 || this.completed) return;

      const pos = this.getCanvasCoords(e);
      const roll = this.getRollPosition();

      const distToRoll = Math.hypot(
        pos.x - roll.x,
        pos.y - roll.y
      );

      if (distToRoll <= this.rollRadius + 24) {

        this.isDragging = true;

        this.lastMouseAngle = Math.atan2(
          pos.y - this.centerY,
          pos.x - this.centerX
        );

        this.statusTextEl.textContent =
          "Gira el rollo hacia la derecha ↻";

        this.statusTextEl.style.color = "#4ade80";

      } else {

        this.statusTextEl.textContent =
          "Haz clic directamente sobre el rollo blanco";

        this.statusTextEl.style.color = "#fbbf24";
      }
    };

    this._onMouseMove = (e) => {

      const pos = this.getCanvasCoords(e);
      const roll = this.getRollPosition();

      const distToRoll = Math.hypot(
        pos.x - roll.x,
        pos.y - roll.y
      );

      this.canvas.style.cursor = this.isDragging
        ? "grabbing"
        : distToRoll <= this.rollRadius + 24
          ? "grab"
          : "default";

      if (!this.isDragging || this.completed) return;

      const dx = pos.x - this.centerX;
      const dy = pos.y - this.centerY;

      const distFromCenter = Math.hypot(dx, dy);

      // COMPROBAR ZONA PERMITIDA
      if (
        distFromCenter < this.minDragRadius ||
        distFromCenter > this.maxDragRadius
      ) {

        this.isDragging = false;
        this.lastMouseAngle = null;

        this.canvas.style.cursor = "default";

        this.statusTextEl.textContent =
          "¡Te has salido! Haz clic de nuevo en el rollo para continuar";

        this.statusTextEl.style.color = "#f87171";

        return;
      }

      const currentMouseAngle = Math.atan2(dy, dx);

      if (this.lastMouseAngle !== null) {

        let diff = currentMouseAngle - this.lastMouseAngle;

        // Normalizar el ángulo para evitar saltos de 360 grados.
        if (diff > Math.PI) diff -= Math.PI * 2;
        if (diff < -Math.PI) diff += Math.PI * 2;

        // ==========================================
        // CORRECCIÓN: SOLO GIRO HACIA LA DERECHA
        // ==========================================
        //
        // En coordenadas Canvas:
        // El ángulo positivo corresponde al giro horario.
        //
        // diff > 0 = derecha
        // diff < 0 = izquierda
        //
        // Los movimientos hacia la izquierda no suman
        // progreso ni mueven el rollo.
        //

        const MIN_MOVEMENT = 0.008;
        const MAX_MOVEMENT = 0.85;

        if (
          diff > MIN_MOVEMENT &&
          diff < MAX_MOVEMENT
        ) {

          // SOLO SUMAR MOVIMIENTO HORARIO
          this.rollAngle += diff;

          this.totalAngle += diff;

          this.wraps =
            this.totalAngle / (Math.PI * 2);

          // REDUCIR SANGRADO
          this.bleeding = Math.max(
            0,
            Math.round(
              100 -
              (this.wraps / this.requiredWraps) * 100
            )
          );

          const pct = Math.min(
            100,
            Math.round(
              (this.wraps / this.requiredWraps) * 100
            )
          );

          this.wrapsPillEl.textContent =
            `Vueltas: ${Math.min(
              this.wraps,
              this.requiredWraps
            ).toFixed(1)} / ${this.requiredWraps}`;

          this.bleedPillEl.textContent =
            `Sangrado: ${this.bleeding}%`;

          this.progressFillEl.style.width =
            `${pct}%`;

          // COMPLETADO
          if (this.wraps >= this.requiredWraps) {

            this.completed = true;
            this.isDragging = false;

            this.titleEl.textContent =
              "VENDAJE COMPRESIVO COMPLETADO";

            this.titleEl.style.color = "#4ade80";

            this.statusTextEl.textContent =
              "¡Hemorragia controlada mediante vendaje!";

            this.statusTextEl.style.color = "#4ade80";

            setTimeout(() => {

              this.destroy();

              if (typeof this.onComplete === "function") {
                this.onComplete();
              }

            }, 650);
          }

        } else if (diff < -MIN_MOVEMENT) {

          // FEEDBACK AL GIRAR EN DIRECCIÓN INCORRECTA
          this.statusTextEl.textContent =
            "Dirección incorrecta — gira hacia la derecha ↻";

          this.statusTextEl.style.color = "#f87171";
        }
      }

      // Actualizar siempre el ángulo del ratón.
      // Así el movimiento inverso no genera progreso
      // cuando el jugador vuelve a girar hacia la derecha.
      this.lastMouseAngle = currentMouseAngle;
    };

    this._onMouseUp = () => {

      if (this.isDragging && !this.completed) {

        this.isDragging = false;
        this.lastMouseAngle = null;

        this.statusTextEl.textContent =
          "Venda suelta — Haz clic en el rollo para continuar";

        this.statusTextEl.style.color = "#94a3b8";
      }
    };

    this.canvas.addEventListener(
      "mousedown",
      this._onMouseDown
    );

    this.canvas.addEventListener(
      "mousemove",
      this._onMouseMove
    );

    window.addEventListener(
      "mouseup",
      this._onMouseUp
    );

    const cancelHandler = () => {

      this.destroy();

      if (typeof this.onCancel === "function") {
        this.onCancel();
      }
    };

    this._cancelHandler = cancelHandler;

    this.overlay.querySelector("#mgBandageCloseBtn")
      ?.addEventListener("click", cancelHandler);

    this.overlay.querySelector("#mgBandageCancelBtn")
      ?.addEventListener("click", cancelHandler);
  }

  startLoop() {

    const tick = () => {

      if (!this.overlay?.isConnected) return;

      this.draw();

      this.rafId = requestAnimationFrame(tick);
    };

    this.rafId = requestAnimationFrame(tick);
  }

  draw() {

    const ctx = this.ctx;

    ctx.clearRect(
      0,
      0,
      this.width,
      this.height
    );

    // FONDO
    ctx.fillStyle = "#0b1120";
    ctx.fillRect(0, 0, this.width, this.height);

    // ZONA PERMITIDA DE ARRASTRE
    ctx.save();

    ctx.beginPath();

    ctx.arc(
      this.centerX,
      this.centerY,
      this.maxDragRadius,
      0,
      Math.PI * 2
    );

    ctx.arc(
      this.centerX,
      this.centerY,
      this.minDragRadius,
      0,
      Math.PI * 2,
      true
    );

    ctx.fillStyle = this.isDragging
      ? "rgba(34,197,94,0.08)"
      : "rgba(56,189,248,0.06)";

    ctx.fill("evenodd");

    // LÍMITES
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 1.5;

    ctx.strokeStyle = this.isDragging
      ? "rgba(74,222,128,0.45)"
      : "rgba(148,163,184,0.28)";

    ctx.beginPath();

    ctx.arc(
      this.centerX,
      this.centerY,
      this.maxDragRadius,
      0,
      Math.PI * 2
    );

    ctx.stroke();

    ctx.beginPath();

    ctx.arc(
      this.centerX,
      this.centerY,
      this.minDragRadius,
      0,
      Math.PI * 2
    );

    ctx.stroke();

    ctx.setLineDash([]);
    ctx.restore();

    // ==========================================
    // EXTREMIDAD
    // ==========================================

    ctx.save();

    const skinGrad = ctx.createRadialGradient(
      this.centerX - 18,
      this.centerY - 18,
      10,
      this.centerX,
      this.centerY,
      this.limbRadius
    );

    skinGrad.addColorStop(0, "#ecc4a6");
    skinGrad.addColorStop(1, "#cfa07e");

    ctx.fillStyle = skinGrad;

    ctx.beginPath();

    ctx.arc(
      this.centerX,
      this.centerY,
      this.limbRadius,
      0,
      Math.PI * 2
    );

    ctx.fill();

    ctx.strokeStyle = "#b0805e";
    ctx.lineWidth = 3;
    ctx.stroke();

    // ==========================================
    // NUEVA GOTA DE SANGRE CENTRAL
    // ==========================================

    if (this.bleeding > 0) {

      const intensity = this.bleeding / 100;

      const dropSize = 34 * intensity + 8;

      const dropHeight = dropSize * 1.55;
      const dropWidth = dropSize * 0.85;

      ctx.save();

      ctx.translate(
        this.centerX,
        this.centerY
      );

      // La gota mantiene su forma mientras disminuye.
      ctx.scale(
        intensity > 0 ? 1 : 0,
        intensity > 0 ? 1 : 0
      );

      const bloodGrad = ctx.createRadialGradient(
        -dropWidth * 0.25,
        -dropHeight * 0.25,
        2,
        0,
        0,
        dropHeight
      );

      bloodGrad.addColorStop(0, "#ef4444");
      bloodGrad.addColorStop(0.55, "#b91c1c");
      bloodGrad.addColorStop(1, "#7f1d1d");

      ctx.fillStyle = bloodGrad;

      ctx.beginPath();

      // Punta superior
      ctx.moveTo(0, -dropHeight);

      // Lado derecho
      ctx.bezierCurveTo(
        dropWidth * 0.18,
        -dropHeight * 0.65,
        dropWidth,
        -dropHeight * 0.05,
        dropWidth,
        dropHeight * 0.35
      );

      // Base redondeada
      ctx.bezierCurveTo(
        dropWidth,
        dropHeight * 0.95,
        dropWidth * 0.5,
        dropHeight,
        0,
        dropHeight
      );

      // Lado izquierdo
      ctx.bezierCurveTo(
        -dropWidth * 0.5,
        dropHeight,
        -dropWidth,
        dropHeight * 0.95,
        -dropWidth,
        dropHeight * 0.35
      );

      ctx.bezierCurveTo(
        -dropWidth,
        -dropHeight * 0.05,
        -dropWidth * 0.18,
        -dropHeight * 0.65,
        0,
        -dropHeight
      );

      ctx.closePath();
      ctx.fill();

      // Brillo de la gota
      ctx.fillStyle = "rgba(255,255,255,0.22)";

      ctx.beginPath();

      ctx.ellipse(
        -dropWidth * 0.32,
        dropHeight * 0.15,
        dropWidth * 0.16,
        dropHeight * 0.24,
        -0.3,
        0,
        Math.PI * 2
      );

      ctx.fill();

      ctx.restore();
    }

    ctx.restore();

    // ==========================================
    // CAPAS DE VENDA
    // ==========================================

    const wrapR = this.getCurrentWrapRadius();

    if (this.wraps > 0.02) {

      ctx.save();

      const fullTurns = Math.floor(this.wraps);

      const partialAngle =
        (this.wraps - fullTurns) * Math.PI * 2;

      if (fullTurns >= 1) {

        ctx.strokeStyle = "#f8fafc";

        ctx.lineWidth = Math.min(
          6 + fullTurns * 2.5,
          16
        );

        ctx.beginPath();

        ctx.arc(
          this.centerX,
          this.centerY,
          (this.limbRadius + wrapR) * 0.5,
          0,
          Math.PI * 2
        );

        ctx.stroke();
      }

      // TRAMO ACTIVO
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 7;
      ctx.lineCap = "round";

      ctx.beginPath();

      ctx.arc(
        this.centerX,
        this.centerY,
        wrapR - 1,
        this.rollAngle - Math.max(0.35, partialAngle),
        this.rollAngle
      );

      ctx.stroke();

      // TEXTURA
      ctx.strokeStyle = "rgba(148,163,184,0.45)";
      ctx.lineWidth = 1;

      ctx.beginPath();

      ctx.arc(
        this.centerX,
        this.centerY,
        wrapR + 1,
        0,
        Math.PI * 2
      );

      ctx.stroke();

      ctx.restore();
    }

    // ==========================================
    // ROLLO BLANCO DE VENDA
    // ==========================================

    const roll = this.getRollPosition();

    ctx.save();

    // HALO
    if (!this.isDragging && !this.completed) {

      ctx.strokeStyle = "rgba(56,189,248,0.85)";
      ctx.lineWidth = 2.5;

      ctx.beginPath();

      ctx.arc(
        roll.x,
        roll.y,
        this.rollRadius + 6,
        0,
        Math.PI * 2
      );

      ctx.stroke();
    }

    // SOMBRA
    ctx.fillStyle = "rgba(0,0,0,0.35)";

    ctx.beginPath();

    ctx.arc(
      roll.x + 2,
      roll.y + 3,
      this.rollRadius,
      0,
      Math.PI * 2
    );

    ctx.fill();

    // CUERPO DEL ROLLO
    ctx.fillStyle = "#ffffff";

    ctx.beginPath();

    ctx.arc(
      roll.x,
      roll.y,
      this.rollRadius,
      0,
      Math.PI * 2
    );

    ctx.fill();

    ctx.strokeStyle = this.isDragging
      ? "#22c55e"
      : "#94a3b8";

    ctx.lineWidth = 2.5;
    ctx.stroke();

    // ESPIRAL INTERIOR
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 1.5;

    ctx.beginPath();

    ctx.arc(
      roll.x,
      roll.y,
      this.rollRadius * 0.55,
      0,
      Math.PI * 1.65
    );

    ctx.stroke();

    ctx.fillStyle = "#475569";

    ctx.beginPath();

    ctx.arc(
      roll.x,
      roll.y,
      3.2,
      0,
      Math.PI * 2
    );

    ctx.fill();

    ctx.restore();
  }

  destroy() {

    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
    }

    this.canvas?.removeEventListener(
      "mousedown",
      this._onMouseDown
    );

    this.canvas?.removeEventListener(
      "mousemove",
      this._onMouseMove
    );

    window.removeEventListener(
      "mouseup",
      this._onMouseUp
    );

    this.overlay?.remove();
  }
}

window.BandageMinigame = BandageMinigame;
