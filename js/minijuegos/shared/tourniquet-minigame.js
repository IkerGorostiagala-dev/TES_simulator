
/**
 * EMS SIMULATOR v1.0 — MINIJUEGO DE TORNIQUETE
 *
 * CAMBIOS:
 * - Giro exclusivamente horario.
 * - Trayectoria circular irregular aleatoria para cada vuelta.
 * - Precisión según la distancia a la trayectoria roja.
 * - Compresión progresiva de la extremidad.
 * - Brazo rectangular.
 * - Herida dinámica según woundType.
 * - Sangrado animado: muchas gotas al principio y menos por vuelta.
 * - Si la inestabilidad supera el 95%, el molinete se escapa.
 * - No se puede volver a agarrar hasta recuperar el control.
 */

class TourniquetMinigame {
  constructor(options = {}) {
    this.zone = options.zone || "Brazo";
    this.zoneLabel = options.zoneLabel || this.zone;
    this.woundType = options.woundType || "Laceración / Corte inciso";

    this.onComplete = options.onComplete;
    this.onCancel = options.onCancel;

    this.width = 900;
    this.height = 520;

    // PROGRESO
    this.turns = 0;
    this.targetTurns = 4;
    this.turnProgress = 0;
    this.totalProgress = 0;

    this.completed = false;
    this.destroyed = false;

    // MOLINETE
    this.pivotX = 570;
    this.pivotY = 190;

    this.rodLength = 180;
    this.rodRadius = this.rodLength / 2;

    this.rodAngle = -Math.PI / 2;
    this.lastMouseAngle = null;

    this.isDragging = false;
    this.dragPointerId = null;

    // TRAYECTORIA
    this.pathPoints = [];
    this.pathSegments = 180;

    this.pathTolerance = 13;
    this.pathMaxDeviation = 34;
    this.pathDifficulty = 1;

    this.pathAccuracy = 100;
    this.lastPathError = 0;

    // DIFICULTAD
    this.wobble = 0;
    this.wobbleVelocity = 0;
    this.instability = 0;

    this.maxInstability = 100;
    this.escapeThreshold = 95;

    this.difficulty = 1;
    this.elapsed = 0;

    // SANGRADO
    this.bloodDrops = [];
    this.bloodSpawnTimer = 0;

    // BRAZO
    this.arm = {
      x: 310,
      y: 12,
      w: 230,
      h: 495
    };

    this.bandY = 158;
    this.bandHeight = 52;

    this.woundGeometry = null;

    this.rafId = null;

    this.buildModal();
    this.initWound();
    this.generateRandomPath();
    this.bindEvents();
    this.startLoop();
  }

  // =====================================================
  // MODAL
  // =====================================================

  buildModal() {
    document.getElementById("tourniquetMinigameOverlay")?.remove();

    const overlay = document.createElement("div");
    overlay.id = "tourniquetMinigameOverlay";

    overlay.style.cssText = `
      position:fixed;
      inset:0;
      z-index:9999;
      background:rgba(3,5,9,.96);
      display:flex;
      align-items:center;
      justify-content:center;
      backdrop-filter:blur(8px);
      font-family:Arial,sans-serif;
      padding:12px;
      box-sizing:border-box;
    `;

    const container = document.createElement("div");

    container.style.cssText = `
      width:min(1040px,98vw);
      background:#111820;
      border:1px solid #34404c;
      border-radius:13px;
      overflow:hidden;
      box-shadow:0 20px 90px rgba(0,0,0,.8);
      color:#f8fafc;
    `;

    const header = document.createElement("div");

    header.style.cssText = `
      padding:17px 22px;
      background:#1b2631;
      border-bottom:1px solid #34404c;
      display:flex;
      justify-content:space-between;
      align-items:center;
      gap:12px;
    `;

    header.innerHTML = `
      <div>
        <div style="font-size:10px;color:#7dd3fc;letter-spacing:2px;font-weight:bold;">
          EMS SIMULATOR / CONTROL HEMORRÁGICO
        </div>

        <div style="font-size:19px;font-weight:bold;margin-top:5px;">
          APLICACIÓN DE TORNIQUETE
        </div>

        <div style="font-size:12px;color:#94a3b8;margin-top:4px;">
          Zona: ${this.escapeHTML(this.zoneLabel)}
        </div>
      </div>

      <button id="mgTqCloseBtn" type="button" style="
        background:#293541;color:#cbd5e1;border:1px solid #475569;
        border-radius:6px;width:38px;height:38px;font-size:24px;cursor:pointer;
      ">×</button>
    `;

    const instructions = document.createElement("div");

    instructions.style.cssText = `
      padding:13px 22px;
      background:#111820;
      border-bottom:1px solid #293541;
      display:flex;
      justify-content:space-between;
      align-items:center;
      gap:12px;
      flex-wrap:wrap;
    `;

    instructions.innerHTML = `
      <div id="mgTqInstruction" style="
        font-size:12px;color:#cbd5e1;line-height:1.6;
      ">
        Agarra un extremo del molinete y gira en sentido horario.
        Mantén el cursor cerca de la trayectoria roja.
      </div>

      <div id="mgTqTurns" style="
        background:#243747;color:#7dd3fc;padding:9px 14px;
        border-radius:6px;font-size:13px;font-weight:bold;white-space:nowrap;
      ">
        VUELTAS: 0 / 4
      </div>
    `;

    this.canvas = document.createElement("canvas");
    this.canvas.width = this.width;
    this.canvas.height = this.height;

    this.canvas.style.cssText = `
      display:block;width:100%;height:auto;background:#171b20;
      cursor:crosshair;touch-action:none;
    `;

    this.ctx = this.canvas.getContext("2d");

    const panel = document.createElement("div");

    panel.style.cssText = `
      padding:17px 22px;background:#19232d;border-top:1px solid #34404c;
    `;

    panel.innerHTML = `
      <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:15px;">

        <div>
          <div style="color:#94a3b8;font-size:10px;letter-spacing:1px;margin-bottom:7px;">VUELTA ACTUAL</div>
          <div id="mgTqProgress" style="font-size:22px;font-weight:bold;">0%</div>
          <div style="height:6px;background:#334155;border-radius:5px;overflow:hidden;margin-top:7px;">
            <div id="mgTqProgressBar" style="width:0%;height:100%;background:#38bdf8;"></div>
          </div>
        </div>

        <div>
          <div style="color:#94a3b8;font-size:10px;letter-spacing:1px;margin-bottom:7px;">TENSIÓN</div>
          <div id="mgTqTension" style="font-size:22px;font-weight:bold;">0%</div>
          <div style="height:6px;background:#334155;border-radius:5px;overflow:hidden;margin-top:7px;">
            <div id="mgTqTensionBar" style="width:0%;height:100%;background:#4ade80;"></div>
          </div>
        </div>

        <div>
          <div style="color:#94a3b8;font-size:10px;letter-spacing:1px;margin-bottom:7px;">PRECISIÓN</div>
          <div id="mgTqAccuracy" style="font-size:22px;font-weight:bold;">100%</div>
          <div style="height:6px;background:#334155;border-radius:5px;overflow:hidden;margin-top:7px;">
            <div id="mgTqAccuracyBar" style="width:100%;height:100%;background:#4ade80;"></div>
          </div>
        </div>

        <div>
          <div style="color:#94a3b8;font-size:10px;letter-spacing:1px;margin-bottom:7px;">INESTABILIDAD</div>
          <div id="mgTqRisk" style="font-size:22px;font-weight:bold;">0%</div>
          <div style="height:6px;background:#334155;border-radius:5px;overflow:hidden;margin-top:7px;">
            <div id="mgTqRiskBar" style="width:0%;height:100%;background:#4ade80;"></div>
          </div>
        </div>

      </div>

      <div id="mgTqStatus" style="
        margin-top:16px;padding:12px;background:#24313e;border-radius:6px;
        color:#7dd3fc;text-align:center;font-size:12px;letter-spacing:.4px;
      ">
        PREPARADO — AGARRA UN EXTREMO DEL MOLINETE
      </div>

      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:14px;">
        <div style="font-size:11px;color:#94a3b8;">
          CONTROL: GIRO HORARIO · SIGUE LA TRAYECTORIA ROJA
        </div>

        <button id="mgTqCancelBtn" type="button" style="
          background:#3a2730;color:#fca5a5;border:1px solid #653944;
          padding:10px 16px;border-radius:5px;cursor:pointer;
          font-size:11px;font-weight:bold;
        ">CANCELAR</button>
      </div>
    `;

    container.appendChild(header);
    container.appendChild(instructions);
    container.appendChild(this.canvas);
    container.appendChild(panel);

    overlay.appendChild(container);
    document.body.appendChild(overlay);

    this.overlay = overlay;

    this.instructionEl = overlay.querySelector("#mgTqInstruction");
    this.turnsEl = overlay.querySelector("#mgTqTurns");

    this.progressEl = overlay.querySelector("#mgTqProgress");
    this.progressBar = overlay.querySelector("#mgTqProgressBar");

    this.tensionEl = overlay.querySelector("#mgTqTension");
    this.tensionBar = overlay.querySelector("#mgTqTensionBar");

    this.accuracyEl = overlay.querySelector("#mgTqAccuracy");
    this.accuracyBar = overlay.querySelector("#mgTqAccuracyBar");

    this.riskEl = overlay.querySelector("#mgTqRisk");
    this.riskBar = overlay.querySelector("#mgTqRiskBar");

    this.statusEl = overlay.querySelector("#mgTqStatus");

    overlay.querySelector("#mgTqCloseBtn").onclick = () => this.cancel();
    overlay.querySelector("#mgTqCancelBtn").onclick = () => this.cancel();
  }

  escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, (char) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);
  }

  // =====================================================
  // HERIDA DINÁMICA
  // =====================================================

  getWoundShapeProfile() {
    const wt = (this.woundType || "").toLowerCase();

    if (wt.includes("punzante")) return "puncture";

    if (
      wt.includes("abrasi") ||
      wt.includes("erosi") ||
      wt.includes("quemadura") ||
      wt.includes("grado")
    ) {
      return "abrasion";
    }

    if (
      wt.includes("desgarro") ||
      wt.includes("contusa") ||
      wt.includes("avulsi")
    ) {
      return "tear";
    }

    return "incision";
  }

  initWound() {
    this.woundGeometry = {
      cx: this.arm.x + this.arm.w / 2,
      cy: 365,
      profile: this.getWoundShapeProfile()
    };
  }

  // =====================================================
  // SANGRADO Y GOTAS
  // =====================================================

  updateBlood(dt) {
    if (!this.woundGeometry) return;

    // Cada vuelta reduce la frecuencia del sangrado.
    const bleedingLevel = Math.max(
      0,
      1 - this.turns / this.targetTurns
    );

    // Al completar el torniquete deja de generar gotas.
    if (this.turns < this.targetTurns) {
      const spawnInterval = 0.075 + this.turns * 0.17;

      this.bloodSpawnTimer += dt;

      while (this.bloodSpawnTimer >= spawnInterval) {
        this.bloodSpawnTimer -= spawnInterval;

        // Muchas gotas al principio y progresivamente menos.
        const dropsPerSpawn = this.turns === 0 ? 2 : 1;

        for (let i = 0; i < dropsPerSpawn; i++) {
          const spread = this.woundGeometry.profile === "puncture"
            ? 9
            : 37;

          this.bloodDrops.push({
            x: this.woundGeometry.cx + (Math.random() - 0.5) * spread,
            y: this.woundGeometry.cy + (Math.random() - 0.5) * 13,
            vx: (Math.random() - 0.5) * 23,
            vy: 25 + Math.random() * 45,
            radius: 2 + Math.random() * 3,
            life: 1.5 + Math.random() * 1.2,
            maxLife: 2.7
          });
        }
      }
    }

    // Movimiento y gravedad de las gotas.
    for (const drop of this.bloodDrops) {
      drop.life -= dt;

      drop.vy += 95 * dt;
      drop.x += drop.vx * dt;
      drop.y += drop.vy * dt;
    }

    this.bloodDrops = this.bloodDrops.filter((drop) => {
      return (
        drop.life > 0 &&
        drop.y < this.arm.y + this.arm.h + 15
      );
    });
  }

  drawBloodDrops() {
    const ctx = this.ctx;

    ctx.save();

    // Limita las gotas al área del brazo.
    ctx.beginPath();
    ctx.rect(
      this.arm.x,
      this.arm.y,
      this.arm.w,
      this.arm.h
    );
    ctx.clip();

    for (const drop of this.bloodDrops) {
      const alpha = Math.min(1, drop.life / 0.5);

      ctx.globalAlpha = alpha;
      ctx.fillStyle = "#b91c1c";

      // Forma de gota.
      ctx.beginPath();
      ctx.ellipse(
        drop.x,
        drop.y,
        drop.radius * 0.72,
        drop.radius * 1.45,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();

      // Pequeño brillo.
      ctx.globalAlpha = alpha * 0.45;
      ctx.fillStyle = "#fca5a5";

      ctx.beginPath();
      ctx.arc(
        drop.x - 1,
        drop.y - 2,
        Math.max(0.7, drop.radius * 0.25),
        0,
        Math.PI * 2
      );
      ctx.fill();
    }

    ctx.restore();
    ctx.globalAlpha = 1;
  }

  // =====================================================
  // COORDENADAS Y ÁNGULOS
  // =====================================================

  getCanvasCoords(e) {
    const rect = this.canvas.getBoundingClientRect();

    return {
      x: (e.clientX - rect.left) * (this.width / rect.width),
      y: (e.clientY - rect.top) * (this.height / rect.height)
    };
  }

  getMouseAngle(x, y) {
    return Math.atan2(
      y - this.pivotY,
      x - this.pivotX
    );
  }

  normalizeAngle(angle) {
    while (angle > Math.PI) angle -= Math.PI * 2;
    while (angle < -Math.PI) angle += Math.PI * 2;
    return angle;
  }

  getRodEndPositions() {
    const dx = Math.cos(this.rodAngle) * this.rodRadius;
    const dy = Math.sin(this.rodAngle) * this.rodRadius;

    return [
      { x: this.pivotX + dx, y: this.pivotY + dy },
      { x: this.pivotX - dx, y: this.pivotY - dy }
    ];
  }

  isNearRodEnd(x, y) {
    return this.getRodEndPositions().some((end) => {
      return Math.hypot(x - end.x, y - end.y) < 31;
    });
  }

  // =====================================================
  // GENERACIÓN DEL RECORRIDO ALEATORIO
  // =====================================================

  generateRandomPath() {
    this.pathPoints = [];

    const count = this.pathSegments;
    const startAngle = this.rodAngle;

    this.pathDifficulty = 1 + this.turns * 0.45;

    const amplitude = 8 + this.turns * 3.5;

    const wave1 = 1.5 + Math.random() * 2.5;
    const wave2 = 3 + Math.random() * 3;
    const wave3 = 5 + Math.random() * 4;

    const phase1 = Math.random() * Math.PI * 2;
    const phase2 = Math.random() * Math.PI * 2;
    const phase3 = Math.random() * Math.PI * 2;

    const raw = [];

    for (let i = 0; i <= count; i++) {
      const angle = startAngle + (i / count) * Math.PI * 2;

      const variation =
        Math.sin(angle * wave1 + phase1) * amplitude * 0.42 +
        Math.sin(angle * wave2 + phase2) * amplitude * 0.31 +
        Math.sin(angle * wave3 + phase3) * amplitude * 0.19;

      raw.push({ angle, variation });
    }

    const initialVariation = raw[0].variation;

    this.pathPoints = raw.map((point) => ({
      angle: point.angle,
      radius: this.rodRadius + point.variation - initialVariation
    }));

    this.pathTolerance = Math.max(9, 13 - this.turns * 1.2);
    this.pathMaxDeviation = 34;

    this.pathAccuracy = 100;
    this.lastPathError = 0;
  }

  getTargetRadius(angle) {
    if (!this.pathPoints.length) return this.rodRadius;

    const start = this.pathPoints[0].angle;

    let relative = angle - start;

    while (relative < 0) relative += Math.PI * 2;

    const progress = relative / (Math.PI * 2);
    const index = progress * this.pathSegments;

    const i = Math.floor(index);
    const fraction = index - i;

    const p1 = this.pathPoints[
      Math.min(i, this.pathPoints.length - 1)
    ];

    const p2 = this.pathPoints[
      Math.min(i + 1, this.pathPoints.length - 1)
    ];

    return p1.radius + (p2.radius - p1.radius) * fraction;
  }

  getPathError(mouseRadius, angle) {
    return Math.abs(mouseRadius - this.getTargetRadius(angle));
  }

  // =====================================================
  // EVENTOS
  // =====================================================

  bindEvents() {
    this._onPointerDown = (e) => {
      if (this.instability > this.escapeThreshold) {
        this.setStatus(
          "EL MOLINETE SE HA ESCAPADO — ESPERA A RECUPERAR EL CONTROL",
          "#ef4444"
        );
        return;
      }

      if (
        e.button !== 0 ||
        this.completed ||
        this.destroyed ||
        this.isDragging ||
        this.turns >= this.targetTurns
      ) {
        return;
      }

      const pos = this.getCanvasCoords(e);

      if (!this.isNearRodEnd(pos.x, pos.y)) {
        this.setStatus(
          "AGARRA UNO DE LOS EXTREMOS DEL MOLINETE",
          "#fbbf24"
        );
        return;
      }

      this.isDragging = true;
      this.dragPointerId = e.pointerId;

      this.lastMouseAngle = this.getMouseAngle(
        pos.x,
        pos.y
      );

      this.canvas.setPointerCapture?.(e.pointerId);

      this.setStatus(
        "GIRANDO — SIGUE LA LÍNEA ROJA Y MANTÉN EL SENTIDO HORARIO",
        "#7dd3fc"
      );
    };

    this._onPointerMove = (e) => {
      if (
        !this.isDragging ||
        e.pointerId !== this.dragPointerId
      ) {
        return;
      }

      const pos = this.getCanvasCoords(e);

      const currentAngle = this.getMouseAngle(
        pos.x,
        pos.y
      );

      const mouseRadius = Math.hypot(
        pos.x - this.pivotX,
        pos.y - this.pivotY
      );

      let diff = this.normalizeAngle(
        currentAngle - this.lastMouseAngle
      );

      this.lastMouseAngle = currentAngle;

      diff = Math.max(-0.65, Math.min(0.65, diff));

      // SOLO SENTIDO HORARIO.
      if (diff <= 0) {
        this.instability = Math.min(
          this.maxInstability,
          this.instability + Math.abs(diff) * 5
        );

        // Si supera el límite, se escapa.
        if (this.instability > this.escapeThreshold) {
          this.escapeRod();
          this.updateUI();
          return;
        }

        this.setStatus(
          "DIRECCIÓN INCORRECTA — SOLO SE PERMITE GIRAR EN SENTIDO HORARIO ↻",
          "#fbbf24"
        );

        this.updateUI();
        return;
      }

      if (diff < 0.001) return;

      // PRECISIÓN DE LA TRAYECTORIA.
      const error = this.getPathError(
        mouseRadius,
        currentAngle
      );

      this.lastPathError = error;

      let accuracy = 1 - (
        error / this.pathMaxDeviation
      );

      accuracy = Math.max(0, Math.min(1, accuracy));

      this.pathAccuracy = accuracy * 100;

      let movementFactor;

      if (error <= this.pathTolerance) {
        movementFactor = 1;
      } else {
        movementFactor = Math.max(
          0.08,
          1 - (
            (error - this.pathTolerance) /
            (this.pathMaxDeviation - this.pathTolerance)
          )
        );
      }

      // OSCILACIONES Y DIFICULTAD.
      const disturbance = Math.abs(
        this.wobbleVelocity
      ) * 0.018;

      const effectiveMovement = diff *
        movementFactor *
        Math.max(0.35, 1 - disturbance);

      this.rodAngle += diff;
      this.turnProgress += effectiveMovement;

      // INESTABILIDAD.
      if (error > this.pathTolerance) {
        this.instability += (
          error - this.pathTolerance
        ) * 0.045 * this.difficulty;
      } else {
        this.instability -= 0.35;
      }

      this.instability = Math.max(
        0,
        Math.min(this.maxInstability, this.instability)
      );

      this.turnProgress = Math.min(
        this.turnProgress,
        Math.PI * 2
      );

      // ESCAPE AL SUPERAR EL 95%.
      if (this.instability > this.escapeThreshold) {
        this.escapeRod();
        this.updateUI();
        return;
      }

      if (error > this.pathTolerance * 1.8) {
        this.setStatus(
          "TE HAS ALEJADO DE LA TRAYECTORIA — CORRIGE EL RECORRIDO",
          "#f87171"
        );
      } else if (error > this.pathTolerance) {
        this.setStatus(
          "PRECISIÓN BAJA — ACÉRCATE A LA LÍNEA ROJA",
          "#fbbf24"
        );
      } else {
        this.setStatus(
          "BUEN CONTROL — MANTÉN ESA TRAYECTORIA",
          "#4ade80"
        );
      }

      if (this.turnProgress >= Math.PI * 2) {
        this.finishTurn();
      }

      this.updateUI();
    };

    this._onPointerUp = (e) => {
      if (
        !this.isDragging ||
        e.pointerId !== this.dragPointerId
      ) {
        return;
      }

      this.releaseRod();
    };

    this._onPointerCancel = (e) => {
      if (
        this.isDragging &&
        (
          e.pointerId === undefined ||
          e.pointerId === this.dragPointerId
        )
      ) {
        this.releaseRod();
      }
    };

    this.canvas.addEventListener("pointerdown", this._onPointerDown);
    this.canvas.addEventListener("pointermove", this._onPointerMove);

    window.addEventListener("pointerup", this._onPointerUp);
    window.addEventListener("pointercancel", this._onPointerCancel);

    this._onKeyDown = (e) => {
      if (e.key === "Escape") this.cancel();
    };

    window.addEventListener("keydown", this._onKeyDown);
  }

  releaseRod() {
    this.isDragging = false;
    this.dragPointerId = null;
    this.lastMouseAngle = null;

    if (!this.completed) {
      this.setStatus(
        `VUELTA ${this.turns + 1}/${this.targetTurns} — VUELVE A AGARRAR EL MOLINETE`,
        "#7dd3fc"
      );
    }
  }

  escapeRod() {
    this.isDragging = false;
    this.dragPointerId = null;
    this.lastMouseAngle = null;

    this.setStatus(
      "¡SE TE HA ESCAPADO EL MOLINETE! — ESPERA A RECUPERAR EL CONTROL",
      "#ef4444"
    );

    if (this.instructionEl) {
      this.instructionEl.textContent =
        "Has perdido el control del molinete. Espera a que disminuya la inestabilidad para volver a agarrarlo.";
    }
  }

  // =====================================================
  // COMPLETAR UNA VUELTA
  // =====================================================

  finishTurn() {
    if (!this.isDragging || this.completed) return;

    this.turns++;

    this.turnProgress = 0;

    this.isDragging = false;
    this.dragPointerId = null;
    this.lastMouseAngle = null;

    this.totalProgress =
      (this.turns / this.targetTurns) * 100;

    this.difficulty = 1 + this.turns * 0.65;

    this.updateUI();

    if (this.turns >= this.targetTurns) {
      this.complete();
      return;
    }

    this.generateRandomPath();

    this.setStatus(
      `¡VUELTA ${this.turns} COMPLETADA! — EL RECORRIDO HA CAMBIADO`,
      "#4ade80"
    );

    this.instructionEl.textContent =
      `Vuelta ${this.turns} completada. El recorrido ha cambiado. Agarra de nuevo el molinete y sigue la nueva trayectoria roja.`;
  }

  // =====================================================
  // FÍSICA Y DIFICULTAD
  // =====================================================

  update(dt) {
    if (this.completed || this.destroyed) return;

    this.elapsed += dt;

    this.difficulty = 1 + this.turns * 0.65;

    if (this.isDragging) {
      const difficulty = this.difficulty;
      const time = this.elapsed;

      const waveForce =
        Math.sin(time * 3.2 * difficulty) *
        1.5 * difficulty;

      const secondaryWave =
        Math.sin(time * 7.1) *
        0.55 * difficulty;

      const randomForce =
        (Math.random() - 0.5) *
        1.2 * difficulty;

      this.wobbleVelocity +=
        (waveForce + secondaryWave + randomForce) * dt;

      this.wobbleVelocity *= Math.pow(
        0.91,
        dt * 60
      );

      this.wobbleVelocity = Math.max(
        -5 * difficulty,
        Math.min(5 * difficulty, this.wobbleVelocity)
      );

      this.wobble += this.wobbleVelocity * dt;

      if (Math.abs(this.wobbleVelocity) < 0.8) {
        this.instability -= 8 * dt;
      } else {
        this.instability +=
          Math.abs(this.wobbleVelocity) *
          0.35 *
          dt;
      }
    } else {
      this.wobbleVelocity *= Math.pow(
        0.86,
        dt * 60
      );

      // Recuperación progresiva al soltar el molinete.
      this.instability = Math.max(
        0,
        this.instability - 13 * dt
      );
    }

    this.instability = Math.max(
      0,
      Math.min(this.maxInstability, this.instability)
    );

    this.wobble = Math.max(
      -0.18,
      Math.min(0.18, this.wobble)
    );

    // Actualiza las gotas de sangre.
    this.updateBlood(dt);
  }

  // =====================================================
  // INTERFAZ
  // =====================================================

  updateUI() {
    if (!this.progressEl) return;

    const currentPct = Math.floor(
      (this.turnProgress / (Math.PI * 2)) * 100
    );

    const tensionPct = Math.floor(this.totalProgress);
    const riskPct = Math.floor(this.instability);
    const accuracyPct = Math.floor(this.pathAccuracy);

    this.progressEl.textContent = `${currentPct}%`;
    this.progressBar.style.width = `${currentPct}%`;

    this.turnsEl.textContent =
      `VUELTAS: ${this.turns} / ${this.targetTurns}`;

    this.tensionEl.textContent = `${tensionPct}%`;
    this.tensionBar.style.width = `${tensionPct}%`;

    this.accuracyEl.textContent = `${accuracyPct}%`;
    this.accuracyBar.style.width = `${accuracyPct}%`;

    this.accuracyBar.style.background =
      accuracyPct < 35 ? "#ef4444" :
      accuracyPct < 70 ? "#f59e0b" :
      "#4ade80";

    this.riskEl.textContent = `${riskPct}%`;
    this.riskBar.style.width = `${riskPct}%`;

    this.riskBar.style.background =
      riskPct > 65 ? "#ef4444" :
      riskPct > 30 ? "#f59e0b" :
      "#4ade80";
  }

  setStatus(text, color = "#7dd3fc") {
    if (!this.statusEl) return;

    this.statusEl.textContent = text;
    this.statusEl.style.color = color;
  }

  // =====================================================
  // DIBUJO DEL BRAZO
  // =====================================================

  drawArm() {
    const ctx = this.ctx;
    const a = this.arm;

    const compression = this.turns * 3.5;

    const centerX = a.x + a.w / 2;

    const topWidth = a.w;
    const middleWidth = a.w - compression * 2;

    const topLeft = a.x;
    const topRight = a.x + topWidth;

    const middleLeft = centerX - middleWidth / 2;
    const middleRight = centerX + middleWidth / 2;

    ctx.save();

    ctx.fillStyle = "rgba(0,0,0,.32)";
    ctx.fillRect(a.x + 8, a.y + 8, a.w, a.h);

    const skin = ctx.createLinearGradient(
      a.x,
      0,
      a.x + a.w,
      0
    );

    skin.addColorStop(0, "#a96f54");
    skin.addColorStop(0.17, "#d29a78");
    skin.addColorStop(0.48, "#e5b394");
    skin.addColorStop(0.8, "#d39a79");
    skin.addColorStop(1, "#a86e54");

    ctx.fillStyle = skin;

    ctx.beginPath();

    ctx.moveTo(topLeft, a.y);
    ctx.lineTo(topRight, a.y);

    ctx.lineTo(topRight, this.bandY - 5);
    ctx.lineTo(middleRight, this.bandY + 10);
    ctx.lineTo(middleRight, this.bandY + this.bandHeight - 10);
    ctx.lineTo(topRight, this.bandY + this.bandHeight + 5);

    ctx.lineTo(topRight, a.y + a.h);
    ctx.lineTo(topLeft, a.y + a.h);

    ctx.lineTo(topLeft, this.bandY + this.bandHeight + 5);
    ctx.lineTo(middleLeft, this.bandY + this.bandHeight - 10);
    ctx.lineTo(middleLeft, this.bandY + 10);
    ctx.lineTo(topLeft, this.bandY - 5);

    ctx.closePath();
    ctx.fill();

    const light = ctx.createLinearGradient(
      a.x + 50,
      0,
      a.x + 170,
      0
    );

    light.addColorStop(0, "rgba(255,255,255,0)");
    light.addColorStop(0.5, "rgba(255,255,255,.13)");
    light.addColorStop(1, "rgba(255,255,255,0)");

    ctx.fillStyle = light;
    ctx.fillRect(a.x + 35, a.y + 5, a.w - 70, a.h - 10);

    ctx.fillStyle = "rgba(120,70,50,.12)";

    for (let x = a.x + 15; x < a.x + a.w - 10; x += 17) {
      for (let y = a.y + 15; y < a.y + a.h - 10; y += 21) {
        if (
          y > this.bandY - 8 &&
          y < this.bandY + this.bandHeight + 8
        ) continue;

        ctx.beginPath();
        ctx.arc(
          x + ((y % 42) * 0.12),
          y,
          0.9,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
    }

    ctx.restore();
  }

  // =====================================================
  // DIBUJO DE LA HERIDA
  // =====================================================

  drawWound() {
    const ctx = this.ctx;
    const { cx, cy, profile } = this.woundGeometry;

    ctx.save();

    if (profile === "incision") {
      ctx.strokeStyle = "rgba(185,28,28,.38)";
      ctx.lineWidth = 19;
      ctx.lineCap = "round";

      ctx.beginPath();
      ctx.moveTo(cx - 65, cy + 3);
      ctx.quadraticCurveTo(cx, cy - 9, cx + 65, cy + 4);
      ctx.stroke();

      ctx.fillStyle = "#881337";
      ctx.strokeStyle = "#4c0519";
      ctx.lineWidth = 2;

      ctx.beginPath();
      ctx.moveTo(cx - 63, cy + 3);
      ctx.quadraticCurveTo(cx, cy - 10, cx + 63, cy + 4);
      ctx.quadraticCurveTo(cx, cy + 9, cx - 63, cy + 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

    } else if (profile === "puncture") {
      const halo = ctx.createRadialGradient(cx, cy, 5, cx, cy, 43);

      halo.addColorStop(0, "rgba(153,27,27,.6)");
      halo.addColorStop(1, "rgba(153,27,27,0)");

      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, 43, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#4c0519";
      ctx.strokeStyle = "#9f1239";
      ctx.lineWidth = 3;

      ctx.beginPath();
      ctx.ellipse(cx, cy, 19, 25, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

    } else if (profile === "abrasion") {
      ctx.fillStyle = "rgba(190,18,60,.34)";
      ctx.strokeStyle = "rgba(159,18,57,.55)";
      ctx.lineWidth = 2;

      ctx.beginPath();
      ctx.ellipse(cx, cy, 69, 37, 0.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = "rgba(136,19,55,.42)";
      ctx.lineWidth = 2;

      for (let k = -24; k <= 24; k += 10) {
        ctx.beginPath();
        ctx.moveTo(cx - 52 + Math.abs(k) * 0.3, cy + k);
        ctx.lineTo(cx + 52 - Math.abs(k) * 0.3, cy + k + 3);
        ctx.stroke();
      }

    } else {
      ctx.fillStyle = "rgba(153,27,27,.3)";

      ctx.beginPath();
      ctx.ellipse(cx, cy, 72, 39, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#7f1d1d";
      ctx.strokeStyle = "#450a0a";
      ctx.lineWidth = 2.5;

      ctx.beginPath();
      ctx.moveTo(cx - 63, cy - 5);
      ctx.lineTo(cx - 43, cy - 25);
      ctx.lineTo(cx - 16, cy - 17);
      ctx.lineTo(cx + 9, cy - 31);
      ctx.lineTo(cx + 39, cy - 17);
      ctx.lineTo(cx + 65, cy - 3);
      ctx.lineTo(cx + 48, cy + 19);
      ctx.lineTo(cx + 18, cy + 26);
      ctx.lineTo(cx - 13, cy + 18);
      ctx.lineTo(cx - 43, cy + 23);
      ctx.closePath();

      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#b91c1c";
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, 36, 11, -0.06, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  // =====================================================
  // DIBUJO DE LA BANDA
  // =====================================================

  drawTourniquetBand() {
    const ctx = this.ctx;

    const tightening = this.turns * 4;

    const x = this.arm.x - 45 + tightening;
    const y = this.bandY + tightening * 0.15;
    const w = this.arm.w + 90 - tightening * 2;
    const h = this.bandHeight - tightening * 0.3;

    ctx.save();

    ctx.fillStyle = "rgba(0,0,0,.45)";
    ctx.fillRect(x + 4, y + 5, w, h);

    const band = ctx.createLinearGradient(0, y, 0, y + h);

    band.addColorStop(0, "#252b32");
    band.addColorStop(0.45, "#444c55");
    band.addColorStop(1, "#171c22");

    ctx.fillStyle = band;
    ctx.fillRect(x, y, w, h);

    ctx.strokeStyle = "rgba(255,255,255,.2)";
    ctx.lineWidth = 1;

    ctx.beginPath();
    ctx.moveTo(x, y + 5);
    ctx.lineTo(x + w, y + 5);
    ctx.moveTo(x, y + h - 5);
    ctx.lineTo(x + w, y + h - 5);
    ctx.stroke();

    ctx.fillStyle = "#8b949e";
    ctx.fillRect(x + w - 29, y + 5, 18, h - 10);

    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 2;
    ctx.strokeRect(x + w - 29, y + 5, 18, h - 10);

    ctx.fillStyle = "rgba(255,255,255,.12)";
    ctx.fillRect(x + 12, y + h / 2 - 2, w - 55, 4);

    ctx.restore();
  }

  // =====================================================
  // DIBUJO DEL RECORRIDO ROJO
  // =====================================================

  drawTargetPath() {
    const ctx = this.ctx;

    if (!this.pathPoints.length) return;

    ctx.save();

    ctx.beginPath();

    this.pathPoints.forEach((point, index) => {
      const x = this.pivotX + Math.cos(point.angle) *
        (point.radius + this.pathTolerance);

      const y = this.pivotY + Math.sin(point.angle) *
        (point.radius + this.pathTolerance);

      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });

    for (let i = this.pathPoints.length - 1; i >= 0; i--) {
      const point = this.pathPoints[i];

      const x = this.pivotX + Math.cos(point.angle) *
        (point.radius - this.pathTolerance);

      const y = this.pivotY + Math.sin(point.angle) *
        (point.radius - this.pathTolerance);

      ctx.lineTo(x, y);
    }

    ctx.closePath();

    ctx.fillStyle = "rgba(239,68,68,.13)";
    ctx.fill();

    ctx.beginPath();

    this.pathPoints.forEach((point, index) => {
      const x = this.pivotX + Math.cos(point.angle) * point.radius;
      const y = this.pivotY + Math.sin(point.angle) * point.radius;

      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });

    ctx.closePath();

    ctx.strokeStyle = "rgba(248,70,70,.85)";
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 5]);
    ctx.stroke();

    ctx.setLineDash([]);

    ctx.beginPath();
    ctx.arc(this.pivotX, this.pivotY, this.rodRadius, 0, Math.PI * 2);

    ctx.strokeStyle = "rgba(248,70,70,.18)";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.restore();
  }

  // =====================================================
  // MOLINETE
  // =====================================================

  drawWindlassMount() {
    const ctx = this.ctx;

    ctx.save();

    ctx.fillStyle = "#161c22";
    ctx.strokeStyle = "#929da8";
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.arc(this.pivotX, this.pivotY, 23, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#d1d5db";
    ctx.beginPath();
    ctx.arc(this.pivotX, this.pivotY, 11, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#334155";
    ctx.beginPath();
    ctx.arc(this.pivotX, this.pivotY, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  drawWindlass() {
    const ctx = this.ctx;

    const wobbleAngle = this.isDragging
      ? Math.sin(this.elapsed * 8) * this.wobble * 0.12
      : 0;

    const angle = this.rodAngle + wobbleAngle;

    ctx.save();

    ctx.translate(this.pivotX, this.pivotY);
    ctx.rotate(angle);

    ctx.fillStyle = "rgba(0,0,0,.4)";
    ctx.beginPath();
    ctx.roundRect(
      -this.rodLength / 2 + 4,
      -9 + 5,
      this.rodLength,
      18,
      9
    );
    ctx.fill();

    const rod = ctx.createLinearGradient(0, -12, 0, 12);

    rod.addColorStop(0, "#f1f5f9");
    rod.addColorStop(0.35, "#9ca3af");
    rod.addColorStop(0.65, "#64748b");
    rod.addColorStop(1, "#cbd5e1");

    ctx.fillStyle = rod;
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1.5;

    ctx.beginPath();
    ctx.roundRect(
      -this.rodLength / 2,
      -9,
      this.rodLength,
      18,
      9
    );
    ctx.fill();
    ctx.stroke();

    for (const end of [-1, 1]) {
      ctx.fillStyle = "#d1d5db";

      ctx.beginPath();
      ctx.arc(
        end * this.rodLength / 2,
        0,
        11,
        0,
        Math.PI * 2
      );

      ctx.fill();

      ctx.strokeStyle = "#64748b";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    ctx.restore();

    this.drawWindlassMount();

    if (!this.isDragging && this.turns < this.targetTurns) {
      const ends = this.getRodEndPositions();
      const pulse = 1 + Math.sin(this.elapsed * 4) * 0.12;

      ctx.save();

      ctx.strokeStyle = "rgba(56,189,248,.8)";
      ctx.lineWidth = 2;

      for (const end of ends) {
        ctx.beginPath();
        ctx.arc(end.x, end.y, 17 * pulse, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  // =====================================================
  // ESCENA COMPLETA
  // =====================================================

  draw() {
    const ctx = this.ctx;

    ctx.clearRect(0, 0, this.width, this.height);

    const bg = ctx.createLinearGradient(0, 0, 0, this.height);

    bg.addColorStop(0, "#171a1e");
    bg.addColorStop(1, "#292d32");

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, this.width, this.height);

    ctx.fillStyle = "rgba(255,255,255,.035)";
    ctx.fillRect(20, 20, 2, this.height - 40);
    ctx.fillRect(this.width - 22, 20, 2, this.height - 40);

    this.drawArm();
    this.drawWound();

    // Las gotas se dibujan encima de la herida.
    this.drawBloodDrops();

    this.drawTourniquetBand();
    this.drawTargetPath();
    this.drawWindlass();

    ctx.save();

    ctx.fillStyle = "#7dd3fc";
    ctx.font = "bold 14px Arial";
    ctx.textAlign = "center";

    ctx.fillText(
      "SENTIDO HORARIO ↻",
      this.pivotX + 150,
      275
    );

    ctx.fillStyle = "#f87171";
    ctx.font = "bold 12px Arial";

    ctx.fillText(
      "SIGUE LA LÍNEA ROJA",
      this.pivotX + 150,
      297
    );

    ctx.fillStyle = "#94a3b8";
    ctx.font = "11px Arial";

    ctx.fillText(
      "MANTÉN EL CURSOR DENTRO DE LA FRANJA",
      this.pivotX + 150,
      316
    );

    ctx.textAlign = "left";

    ctx.fillStyle = "#cbd5e1";
    ctx.font = "bold 12px Arial";

    ctx.fillText(
      `LESIÓN: ${this.woundType.toUpperCase()}`,
      22,
      32
    );

    ctx.fillStyle = "#94a3b8";
    ctx.font = "11px Arial";

    ctx.fillText(
      `VUELTAS COMPLETADAS: ${this.turns}/${this.targetTurns}`,
      22,
      52
    );

    ctx.fillText(
      `COMPRESIÓN: ${Math.round(this.totalProgress)}%`,
      22,
      71
    );

    ctx.restore();

    if (!this.isDragging && !this.completed) {
      ctx.save();

      ctx.fillStyle = "rgba(255,255,255,.65)";
      ctx.font = "12px Arial";
      ctx.textAlign = "center";

      ctx.fillText(
        this.instability > this.escapeThreshold
          ? "ESPERA A RECUPERAR EL CONTROL"
          : "HAZ CLIC EN UN EXTREMO DEL PALO PARA COMENZAR LA VUELTA",
        this.width / 2,
        490
      );

      ctx.restore();
    }
  }

  // =====================================================
  // BUCLE
  // =====================================================

  startLoop() {
    let lastTime = performance.now();

    const tick = (now) => {
      if (this.destroyed) return;

      const dt = Math.min(
        0.05,
        (now - lastTime) / 1000
      );

      lastTime = now;

      if (!this.completed) {
        this.update(dt);
        this.updateUI();
      }

      this.draw();

      this.rafId = requestAnimationFrame(tick);
    };

    this.rafId = requestAnimationFrame(tick);
  }

  // =====================================================
  // COMPLETAR / CANCELAR
  // =====================================================

  complete() {
    if (this.completed) return;

    this.completed = true;
    this.isDragging = false;

    this.turnProgress = Math.PI * 2;
    this.totalProgress = 100;

    this.updateUI();

    this.instructionEl.textContent =
      "Torniquete aplicado. Todas las vueltas han sido completadas.";

    this.setStatus(
      "TORNIQUETE APLICADO CORRECTAMENTE",
      "#4ade80"
    );

    // Detiene la generación de nuevas gotas.
    this.bloodSpawnTimer = 0;

    setTimeout(() => {
      if (this.destroyed) return;

      this.destroy();

      if (typeof this.onComplete === "function") {
        this.onComplete();
      }
    }, 1000);
  }

  cancel() {
    if (this.completed || this.destroyed) return;

    this.destroy();

    if (typeof this.onCancel === "function") {
      this.onCancel();
    }
  }

  destroy() {
    if (this.destroyed) return;

    this.destroyed = true;

    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    this.canvas?.removeEventListener(
      "pointerdown",
      this._onPointerDown
    );

    this.canvas?.removeEventListener(
      "pointermove",
      this._onPointerMove
    );

    window.removeEventListener(
      "pointerup",
      this._onPointerUp
    );

    window.removeEventListener(
      "pointercancel",
      this._onPointerCancel
    );

    window.removeEventListener(
      "keydown",
      this._onKeyDown
    );

    this.overlay?.remove();
  }
}

window.TourniquetMinigame = TourniquetMinigame;
