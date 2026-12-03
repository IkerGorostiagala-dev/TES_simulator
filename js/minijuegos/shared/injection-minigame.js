
/**
 * EMS SIMULATOR v0.9
 * Minijuego de inyección intramuscular.
 *
 * FASE 1: Inserción rápida (0-45%).
 * FASE 2: Inserción profunda (45-100%).
 * FASE 3: Administración del medicamento.
 *
 * Controles:
 * - Mantener click: avanzar.
 * - Movimiento horizontal: contrarrestar oscilación.
 * - Soltar click: pausar.
 */

class InjectionMinigame {

  constructor(options) {
    this.zone = options.zone || "Brazo";
    this.onComplete = options.onComplete;
    this.onCancel = options.onCancel;

    this.width = 760;
    this.height = 430;

    this.completed = false;
    this.broken = false;
    this.phase = "insertion";

    // PROGRESO
    this.progress = 0;
    this.liquidProgress = 0;

    // VELOCIDADES
    this.initialInsertionSpeed = 20;
    this.deepInsertionSpeed = 6;
    this.administrationSpeed = 35;

    // POSICIÓN
    this.centerX = this.width / 2;
    this.syringeX = this.centerX;
    this.mouseX = this.centerX;
    this.lastMouseX = this.centerX;

    // FÍSICA
    this.velocity = 0;
    this.deviation = 0;
    this.damage = 0;

    this.isInjecting = false;

    // DIFICULTAD
    this.maxDamage = 100;
    this.mouseSensitivity = 2.0;
    this.maxControlSpeed = 190;

    this.buildModal();
    this.bindEvents();
    this.startLoop();
  }

  buildModal() {
    this.overlay = document.createElement("div");

    this.overlay.style.cssText = `
      position:fixed;
      inset:0;
      z-index:9999;
      background:rgba(5,10,15,.94);
      display:flex;
      align-items:center;
      justify-content:center;
      backdrop-filter:blur(8px);
      font-family:Arial,sans-serif;
    `;

    const container = document.createElement("div");

    container.style.cssText = `
      width:min(760px,96vw);
      background:#111923;
      border:1px solid #293849;
      border-radius:12px;
      overflow:hidden;
      box-shadow:0 20px 80px rgba(0,0,0,.7);
      color:white;
    `;

    // CABECERA
    const header = document.createElement("div");

    header.style.cssText = `
      padding:18px 22px;
      background:#192532;
      border-bottom:1px solid #293849;
      display:flex;
      justify-content:space-between;
      align-items:center;
      gap:10px;
      flex-wrap:wrap;
    `;

    header.innerHTML = `
      <div>
        <div style="font-size:11px;color:#65b8d9;
          letter-spacing:2px;font-weight:bold;">
          EMS SIMULATOR / PROCEDIMIENTO
        </div>

        <div style="font-size:17px;font-weight:bold;margin-top:5px;">
          INYECCIÓN INTRAMUSCULAR
        </div>

        <div style="font-size:12px;color:#91a5b8;margin-top:4px;">
          Zona: ${this.zone.toUpperCase()}
        </div>
      </div>

      <div style="
        background:#243747;
        padding:9px 13px;
        border-radius:6px;
        font-size:11px;
        color:#8ddcff;
        letter-spacing:1px;
      ">
        PROCEDIMIENTO ACTIVO
      </div>
    `;

    // CANVAS
    this.canvas = document.createElement("canvas");
    this.canvas.width = this.width;
    this.canvas.height = this.height;

    this.canvas.style.cssText = `
      display:block;
      width:100%;
      height:auto;
      cursor:crosshair;
      touch-action:none;
    `;

    this.ctx = this.canvas.getContext("2d");

    // PANEL
    const panel = document.createElement("div");

    panel.style.cssText = `
      padding:18px 22px;
      background:#17222e;
      border-top:1px solid #293849;
    `;

    panel.innerHTML = `
      <div style="
        display:grid;
        grid-template-columns:repeat(3,minmax(0,1fr));
        gap:12px;
      ">

        <div>
          <div style="font-size:10px;color:#8296a8;
            letter-spacing:1px;margin-bottom:7px;">
            INSERCIÓN
          </div>

          <div id="inj-progress"
            style="font-size:21px;font-weight:bold;">0%</div>

          <div style="height:5px;background:#293849;
            border-radius:5px;margin-top:8px;overflow:hidden;">
            <div id="inj-bar" style="
              height:100%;width:0%;
              background:#38bdf8;
            "></div>
          </div>
        </div>

        <div>
          <div style="font-size:10px;color:#8296a8;
            letter-spacing:1px;margin-bottom:7px;">
            ADMINISTRACIÓN
          </div>

          <div id="liq-progress"
            style="font-size:21px;font-weight:bold;">0%</div>

          <div style="height:5px;background:#293849;
            border-radius:5px;margin-top:8px;overflow:hidden;">
            <div id="liq-bar" style="
              height:100%;width:0%;
              background:#60a5fa;
            "></div>
          </div>
        </div>

        <div>
          <div style="font-size:10px;color:#8296a8;
            letter-spacing:1px;margin-bottom:7px;">
            RIESGO DE ROTURA
          </div>

          <div id="damage-value"
            style="font-size:21px;font-weight:bold;">0%</div>

          <div style="height:5px;background:#293849;
            border-radius:5px;margin-top:8px;overflow:hidden;">
            <div id="damage-bar" style="
              height:100%;width:0%;
              background:#4ade80;
            "></div>
          </div>
        </div>

      </div>

      <div id="inj-status" style="
        margin-top:17px;
        padding:12px;
        background:#202f3d;
        border-radius:6px;
        text-align:center;
        font-size:12px;
        color:#8ddcff;
        letter-spacing:1px;
      ">
        PREPARADO — MANTÉN CLICK PARA COMENZAR
      </div>

      <div style="
        margin-top:12px;
        display:flex;
        justify-content:space-between;
        gap:10px;
        align-items:center;
      ">
        <div style="font-size:11px;color:#8296a8;">
          CONTROL: MOVIMIENTO HORIZONTAL CONTRARIO
        </div>

        <button id="inj-cancel" style="
          background:#3a2730;
          color:#fca5a5;
          border:1px solid #653944;
          padding:9px 14px;
          border-radius:5px;
          cursor:pointer;
          font-size:11px;
          font-weight:bold;
        ">ABORTAR (ESC)</button>
      </div>
    `;

    container.appendChild(header);
    container.appendChild(this.canvas);
    container.appendChild(panel);

    this.overlay.appendChild(container);
    document.body.appendChild(this.overlay);

    this.progressEl = panel.querySelector("#inj-progress");
    this.progressBar = panel.querySelector("#inj-bar");

    this.liquidEl = panel.querySelector("#liq-progress");
    this.liquidBar = panel.querySelector("#liq-bar");

    this.damageEl = panel.querySelector("#damage-value");
    this.damageBar = panel.querySelector("#damage-bar");

    this.statusEl = panel.querySelector("#inj-status");

    panel.querySelector("#inj-cancel").onclick = () => {
      this.cancel();
    };
  }

  bindEvents() {

    this._onMouseMove = (e) => {
      const rect = this.canvas.getBoundingClientRect();

      this.mouseX =
        (e.clientX - rect.left) *
        (this.width / rect.width);
    };

    this._onMouseDown = (e) => {
      if (e.button !== 0 || this.completed || this.broken) return;

      this.isInjecting = true;
      this.lastMouseX = this.mouseX;

      if (this.phase === "insertion") {
        this.setStatus(
          "INSERTANDO AGUJA — MANTÉN LA ESTABILIDAD"
        );
      } else {
        this.setStatus(
          "ADMINISTRANDO MEDICAMENTO — MANTÉN LA ESTABILIDAD"
        );
      }
    };

    this._onMouseUp = () => {
      this.isInjecting = false;

      if (!this.completed && !this.broken) {
        this.setStatus("PAUSADO — PUEDES CONTINUAR");
      }
    };

    this._onKeyDown = (e) => {
      if (e.key === "Escape") this.cancel();
    };

    this.canvas.addEventListener("pointermove", this._onMouseMove);
    this.canvas.addEventListener("pointerdown", this._onMouseDown);

    window.addEventListener("pointerup", this._onMouseUp);
    window.addEventListener("pointercancel", this._onMouseUp);
    window.addEventListener("keydown", this._onKeyDown);
  }

  setStatus(text, color = "#8ddcff") {
    this.statusEl.textContent = text;
    this.statusEl.style.color = color;
  }

  startLoop() {
    let lastTime = performance.now();

    const tick = (now) => {
      if (!this.completed && !this.broken) {

        const dt = Math.min(
          (now - lastTime) / 1000,
          0.05
        );

        lastTime = now;

        this.update(dt);
        this.draw();
        this.updateUI();

        this.rafId = requestAnimationFrame(tick);
      }
    };

    this.rafId = requestAnimationFrame(tick);
  }

  update(dt) {

    if (this.completed || this.broken) return;

    // PAUSA Y RECUPERACIÓN
    if (!this.isInjecting) {

      this.velocity *= Math.pow(0.90, dt * 60);

      this.damage = Math.max(
        0,
        this.damage - 12 * dt
      );

      this.lastMouseX = this.mouseX;

      return;
    }

    // ==================================
    // FASE 1: INSERCIÓN
    // ==================================

    if (this.phase === "insertion") {

      // ZONA SEGURA: 0-45%
      if (this.progress < 45) {

        this.progress +=
          this.initialInsertionSpeed * dt;

        // No hay riesgo de rotura.
        this.damage = 0;
        this.deviation = 0;

        this.velocity *= Math.pow(0.85, dt * 60);

        this.syringeX +=
          (this.centerX - this.syringeX) *
          Math.min(dt * 5, 1);

        this.lastMouseX = this.mouseX;

      } else {

        // ZONA PROFUNDA: 45-100%
        const difficulty =
          1 + ((this.progress - 45) / 55) * 2.5;

        const oscillation = 35 * difficulty;

        const time = performance.now() * 0.001;

        const randomForce =
          (Math.random() - 0.5) *
          oscillation * dt * 5;

        const waveForce =
          Math.sin(time * 2.2 * difficulty) *
          oscillation * dt;

        this.velocity += randomForce + waveForce;

        // CONTRAMOVIMIENTO
        const mouseMovement =
          this.mouseX - this.lastMouseX;

        this.lastMouseX = this.mouseX;

        this.velocity -=
          mouseMovement * this.mouseSensitivity;

        // INERCIA
        this.velocity *= Math.pow(0.94, dt * 60);

        this.velocity = Math.max(
          -this.maxControlSpeed,
          Math.min(this.maxControlSpeed, this.velocity)
        );

        this.syringeX += this.velocity * dt;

        this.syringeX = Math.max(
          this.centerX - 100,
          Math.min(this.centerX + 100, this.syringeX)
        );

        this.deviation = Math.abs(
          this.syringeX - this.centerX
        );

        // DAÑO PROGRESIVO
        const safeZone =
          15 - ((this.progress - 45) / 55) * 7;

        if (this.deviation > safeZone) {

          const excess =
            this.deviation - safeZone;

          this.damage +=
            excess * difficulty * 0.045 * dt * 60;

        } else {

          this.damage -= 18 * dt;
        }

        this.damage = Math.max(
          0,
          Math.min(100, this.damage)
        );

        if (this.damage >= this.maxDamage) {
          this.fail();
          return;
        }

        // AVANCE LENTO
        this.progress +=
          this.deepInsertionSpeed * dt;
      }

      // FIN DE INSERCIÓN
      if (this.progress >= 100) {

        this.progress = 100;
        this.phase = "administration";

        this.setStatus(
          "AGUJA INSERTADA — INICIANDO ADMINISTRACIÓN",
          "#4ade80"
        );
      }
    }

    // ==================================
    // FASE 2: ADMINISTRACIÓN
    // ==================================

    else if (this.phase === "administration") {

      const p = 1;

      const difficulty = 3.5;
      const oscillation = 35 * difficulty;

      const time = performance.now() * 0.001;

      const randomForce =
        (Math.random() - 0.5) *
        oscillation * dt * 5;

      const waveForce =
        Math.sin(time * 2.2 * difficulty) *
        oscillation * dt;

      this.velocity += randomForce + waveForce;

      const mouseMovement =
        this.mouseX - this.lastMouseX;

      this.lastMouseX = this.mouseX;

      this.velocity -=
        mouseMovement * this.mouseSensitivity;

      this.velocity *= Math.pow(0.94, dt * 60);

      this.velocity = Math.max(
        -this.maxControlSpeed,
        Math.min(this.maxControlSpeed, this.velocity)
      );

      this.syringeX += this.velocity * dt;

      this.syringeX = Math.max(
        this.centerX - 100,
        Math.min(this.centerX + 100, this.syringeX)
      );

      this.deviation = Math.abs(
        this.syringeX - this.centerX
      );

      const safeZone = 8;

      if (this.deviation > safeZone) {

        this.damage +=
          (this.deviation - safeZone) *
          difficulty * 0.045 * dt * 60;

      } else {

        this.damage -= 18 * dt;
      }

      this.damage = Math.max(
        0,
        Math.min(100, this.damage)
      );

      if (this.damage >= this.maxDamage) {
        this.fail();
        return;
      }

      // EL LÍQUIDO SOLO SE VACÍA AQUÍ
      this.liquidProgress +=
        this.administrationSpeed * dt;

      if (this.liquidProgress >= 100) {

        this.liquidProgress = 100;
        this.complete();
      }
    }
  }

  updateUI() {

    this.progressEl.textContent =
      `${Math.floor(this.progress)}%`;

    this.progressBar.style.width =
      `${this.progress}%`;

    this.liquidEl.textContent =
      `${Math.floor(this.liquidProgress)}%`;

    this.liquidBar.style.width =
      `${this.liquidProgress}%`;

    this.damageEl.textContent =
      `${Math.floor(this.damage)}%`;

    this.damageBar.style.width =
      `${this.damage}%`;

    this.damageBar.style.background =
      this.damage > 65 ? "#ef4444" :
      this.damage > 30 ? "#f59e0b" :
      "#4ade80";
  }

  draw() {

    const ctx = this.ctx;

    ctx.clearRect(0, 0, this.width, this.height);

    // FONDO
    const bg = ctx.createLinearGradient(
      0, 0, 0, this.height
    );

    bg.addColorStop(0, "#111e2a");
    bg.addColorStop(1, "#1c2b37");

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, this.width, this.height);

    // PIEL
    ctx.fillStyle = "#d6a989";
    ctx.fillRect(0, 275, this.width, 155);

    ctx.fillStyle = "#c18e70";
    ctx.fillRect(0, 275, this.width, 4);

    // CENTRO
    ctx.strokeStyle = "rgba(255,255,255,.25)";
    ctx.setLineDash([6, 6]);

    ctx.beginPath();
    ctx.moveTo(this.centerX, 0);
    ctx.lineTo(this.centerX, 275);
    ctx.stroke();

    ctx.setLineDash([]);

    // ZONA SEGURA O ZONA DE PRECISIÓN
    if (this.progress < 45) {

      ctx.fillStyle = "rgba(74,222,128,.12)";
      ctx.fillRect(0, 0, this.width, 275);

      ctx.fillStyle = "#4ade80";
      ctx.font = "bold 13px Arial";

      ctx.fillText(
        "ZONA SEGURA — INSERCIÓN INICIAL",
        20,
        90
      );

    } else {

      const safeZone =
        15 - ((this.progress - 45) / 55) * 7;

      ctx.fillStyle = "rgba(74,222,128,.08)";

      ctx.fillRect(
        this.centerX - safeZone,
        0,
        safeZone * 2,
        275
      );
    }

    // INDICADOR DE DIRECCIÓN
    if (this.isInjecting && this.progress >= 45) {

      const direction = Math.sign(this.velocity);

      if (direction !== 0) {

        ctx.fillStyle = "#fbbf24";
        ctx.font = "bold 18px Arial";

        ctx.fillText(
          direction > 0
            ? "← CONTRARRESTA"
            : "CONTRARRESTA →",
          20,
          35
        );
      }
    }

    // JERINGA
    const syrY = 50 + this.progress * 1.65;

    ctx.save();

    ctx.translate(this.syringeX, syrY);

    const angle = Math.max(
      -0.15,
      Math.min(
        0.15,
        (this.syringeX - this.centerX) * 0.0015
      )
    );

    ctx.rotate(angle);

    if (this.broken) {

      ctx.fillStyle = "#aaa";
      ctx.fillRect(-15, -60, 30, 120);

      ctx.strokeStyle = "#ef4444";
      ctx.lineWidth = 3;

      ctx.beginPath();
      ctx.moveTo(0, 60);
      ctx.lineTo(-25, 90);
      ctx.stroke();

    } else {

      // CUERPO TRANSPARENTE
      ctx.fillStyle = "rgba(255,255,255,.12)";
      ctx.fillRect(-15, -60, 30, 120);

      // LÍQUIDO: LLENO DURANTE LA INSERCIÓN
      const liquidRemaining =
        this.phase === "insertion"
          ? 1
          : 1 - this.liquidProgress / 100;

      const liquidHeight = 110 * liquidRemaining;

      ctx.fillStyle = "#2699f5";

      ctx.fillRect(
        -12,
        57 - liquidHeight,
        24,
        liquidHeight
      );

      // REFLEJO
      ctx.fillStyle = "rgba(255,255,255,.25)";

      if (liquidHeight > 0) {
        ctx.fillRect(
          -10,
          57 - liquidHeight,
          4,
          liquidHeight
        );
      }

      // CUERPO
      ctx.strokeStyle = "#dce8f0";
      ctx.lineWidth = 2;

      ctx.strokeRect(-15, -60, 30, 120);

      // ÉMBOLO
      ctx.fillStyle = "#b9c9d5";
      ctx.fillRect(-19, -67, 38, 7);

      ctx.fillRect(-3, -82, 6, 15);

      // AGUJA
      ctx.strokeStyle = "#dce8f0";
      ctx.lineWidth = 2;

      ctx.beginPath();
      ctx.moveTo(0, 60);
      ctx.lineTo(0, 150);
      ctx.stroke();
    }

    ctx.restore();

    // INFORMACIÓN
    ctx.fillStyle = "#fff";
    ctx.font = "bold 14px monospace";

    ctx.fillText(
      `DESVIACIÓN: ${this.deviation.toFixed(1)} PX`,
      20,
      390
    );

    ctx.fillStyle = "#9bb0c2";
    ctx.font = "12px Arial";

    ctx.fillText(
      this.phase === "insertion"
        ? "FASE 01 — INSERCIÓN"
        : "FASE 02 — ADMINISTRACIÓN",
      20,
      410
    );

    // DIFICULTAD
    const difficulty =
      this.progress < 45
        ? 0
        : 1 + ((this.progress - 45) / 55) * 2.5;

    ctx.textAlign = "right";
    ctx.fillStyle = "#9bb0c2";

    ctx.fillText(
      `DIFICULTAD: ${difficulty.toFixed(1)}x`,
      this.width - 20,
      390
    );

    ctx.textAlign = "left";
  }

  complete() {

    this.completed = true;
    this.isInjecting = false;

    this.setStatus(
      "PROCEDIMIENTO COMPLETADO CORRECTAMENTE",
      "#4ade80"
    );

    setTimeout(() => {
      this.destroy();

      if (this.onComplete) {
        this.onComplete();
      }
    }, 1600);
  }

  fail() {

    this.broken = true;
    this.isInjecting = false;

    this.setStatus(
      "¡AGUJA PARTIDA! — PROCEDIMIENTO FALLIDO",
      "#f87171"
    );

    setTimeout(() => {
      this.destroy();

      if (this.onCancel) {
        this.onCancel();
      }
    }, 2000);
  }

  cancel() {

    if (this.completed || this.broken) return;

    this.destroy();

    if (this.onCancel) {
      this.onCancel();
    }
  }

  destroy() {

    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
    }

    this.canvas.removeEventListener(
      "pointermove",
      this._onMouseMove
    );

    this.canvas.removeEventListener(
      "pointerdown",
      this._onMouseDown
    );

    window.removeEventListener(
      "pointerup",
      this._onMouseUp
    );

    window.removeEventListener(
      "pointercancel",
      this._onMouseUp
    );

    window.removeEventListener(
      "keydown",
      this._onKeyDown
    );

    if (this.overlay?.parentNode) {
      this.overlay.parentNode.removeChild(this.overlay);
    }
  }
}

window.InjectionMinigame = InjectionMinigame;
