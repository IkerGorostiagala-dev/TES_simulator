/**
 * EMS SIMULATOR v0.5 — Minijuego interactivo de corte con tijeras de trauma
 * Mecánica:
 *  - Se abre en una ventana ampliada al usar las tijeras sobre una zona con ropa.
 *  - El cursor del ratón se transforma en unas tijeras de trauma animadas (abren/cierran).
 *  - Se genera una línea guía de corte con curvas aleatorias sobre la prenda.
 *  - Para cortar hay que mantener pulsado el clic izquierdo sobre la línea, avanzar un
 *    tramo corto (como el recorrido real de las hojas de una tijera) y soltar el botón
 *    para volver a abrir las hojas y dar el siguiente tijeretazo, en bucle hasta completar el 100%.
 */
class ScissorsMinigame {
  constructor(options) {
    this.zone = options.zone;
    this.zoneLabel = options.zoneLabel;
    this.onComplete = options.onComplete;
    this.onCancel = options.onCancel;

    // Estado de la mecánica de corte por tramos ("snip-by-snip")
    this.isPressing = false;
    this.strokeDistance = 0;
    this.maxStrokeDistance = 95; // Distancia máxima por cada tijeretazo antes de tener que soltar y reabrir
    this.needsRelease = false;
    this.snipCount = 0;

    // Progreso a lo largo de la curva (0 -> totalLength)
    this.points = [];
    this.cumLengths = [];
    this.totalLength = 0;
    this.cutLength = 0;
    this.completed = false;

    this.mouseX = 90;
    this.mouseY = 175;
    this.scissorAngle = 0;

    this.rafId = null;
    this.buildModal();
    this.generateRandomPath();
    this.bindEvents();
    this.startLoop();
  }

  buildModal() {
    // Eliminar instancia previa si existiera
    document.getElementById("scissorsMinigameOverlay")?.remove();

    const overlay = document.createElement("div");
    overlay.id = "scissorsMinigameOverlay";
    overlay.className = "minigame-modal-overlay";
    overlay.innerHTML = `
      <div class="minigame-modal-card scissors-modal">
        <div class="mg-modal-header">
          <div>
            <span class="minigame-badge">MINIJUEGO · EXPOSICIÓN DE ZONA</span>
            <h2>Cortar prenda con tijeras de trauma — ${this.zoneLabel}</h2>
          </div>
          <button type="button" class="dock-close-btn" id="mgScissorsCloseBtn" title="Cancelar">×</button>
        </div>

        <div class="mg-instructions-strip">
          <div class="mg-instruction-step" id="mgScissorsInstruction">
            <b>1.</b> Sitúa las tijeras en el inicio de la línea punteada, <b>mantén pulsado clic izquierdo</b> y desliza un tramo corto.
          </div>
          <div class="mg-scissors-metrics">
            <span class="mg-pill" id="mgSnipCounter">Tijeretazos: 0</span>
            <span class="mg-pill accent" id="mgCutPercent">0% cortado</span>
          </div>
        </div>

        <div class="scissors-canvas-wrapper" id="scissorsCanvasWrapper">
          <canvas id="scissorsGameCanvas" width="760" height="350"></canvas>
          <div class="scissors-stroke-meter">
            <span>Recorrido de hoja:</span>
            <div class="stroke-meter-track">
              <div class="stroke-meter-fill" id="strokeMeterFill"></div>
            </div>
            <span id="strokeMeterLabel" class="stroke-meter-status">Listo para cortar</span>
          </div>
        </div>

        <div class="mg-modal-footer">
          <button type="button" class="secondary-btn" id="mgScissorsCancelBtn">Cancelar</button>
          <button type="button" class="secondary-btn" id="mgScissorsResetBtn">↻ Nueva línea</button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);
    this.overlay = overlay;
    this.canvas = document.getElementById("scissorsGameCanvas");
    this.ctx = this.canvas.getContext("2d");
    this.instructionEl = document.getElementById("mgScissorsInstruction");
    this.snipCounterEl = document.getElementById("mgSnipCounter");
    this.cutPercentEl = document.getElementById("mgCutPercent");
    this.strokeFillEl = document.getElementById("strokeMeterFill");
    this.strokeLabelEl = document.getElementById("strokeMeterLabel");
  }

  /**
   * Genera una trayectoria de corte con curvas aleatorias suaves de izquierda a derecha
   */
  generateRandomPath() {
    const w = this.canvas.width;
    const h = this.canvas.height;
    const startX = 85;
    const endX = w - 85;
    const midY = h / 2;

    // 5 puntos de control con desplazamientos verticales aleatorios
    const controlPoints = [
      { x: startX, y: midY + (Math.random() * 50 - 25) },
      { x: startX + (endX - startX) * 0.25, y: midY + (Math.random() * 140 - 70) },
      { x: startX + (endX - startX) * 0.50, y: midY + (Math.random() * 150 - 75) },
      { x: startX + (endX - startX) * 0.75, y: midY + (Math.random() * 140 - 70) },
      { x: endX, y: midY + (Math.random() * 50 - 25) }
    ];

    // Muestrear la curva mediante interpolación Catmull-Rom / polilínea suavizada de alta densidad
    this.points = [];
    const segments = controlPoints.length - 1;
    const samplesPerSeg = 60;

    for (let s = 0; s < segments; s++) {
      const p0 = controlPoints[Math.max(0, s - 1)];
      const p1 = controlPoints[s];
      const p2 = controlPoints[s + 1];
      const p3 = controlPoints[Math.min(segments, s + 2)];

      for (let i = 0; i < samplesPerSeg; i++) {
        const t = i / samplesPerSeg;
        const pt = this.catmullRom(p0, p1, p2, p3, t);
        this.points.push(pt);
      }
    }
    this.points.push(controlPoints[segments]);

    // Calcular longitudes acumuladas
    this.cumLengths = [0];
    let acc = 0;
    for (let i = 1; i < this.points.length; i++) {
      const dx = this.points[i].x - this.points[i - 1].x;
      const dy = this.points[i].y - this.points[i - 1].y;
      acc += Math.hypot(dx, dy);
      this.cumLengths.push(acc);
    }
    this.totalLength = acc;
    this.cutLength = 0;
    this.strokeDistance = 0;
    this.needsRelease = false;
    this.snipCount = 0;
    this.completed = false;

    this.mouseX = this.points[0].x;
    this.mouseY = this.points[0].y;
    this.updateHUD();
  }

  catmullRom(p0, p1, p2, p3, t) {
    const t2 = t * t;
    const t3 = t2 * t;
    return {
      x:
        0.5 *
        (2 * p1.x +
          (-p0.x + p2.x) * t +
          (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
          (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
      y:
        0.5 *
        (2 * p1.y +
          (-p0.y + p2.y) * t +
          (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
          (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3)
    };
  }

  getPointAtLength(len) {
    if (len <= 0) return { ...this.points[0], angle: 0 };
    if (len >= this.totalLength) {
      const n = this.points.length;
      const angle = Math.atan2(
        this.points[n - 1].y - this.points[n - 2].y,
        this.points[n - 1].x - this.points[n - 2].x
      );
      return { ...this.points[n - 1], angle };
    }

    for (let i = 1; i < this.cumLengths.length; i++) {
      if (this.cumLengths[i] >= len) {
        const prevL = this.cumLengths[i - 1];
        const segL = this.cumLengths[i] - prevL || 1;
        const ratio = (len - prevL) / segL;
        const pA = this.points[i - 1];
        const pB = this.points[i];
        return {
          x: pA.x + (pB.x - pA.x) * ratio,
          y: pA.y + (pB.y - pA.y) * ratio,
          angle: Math.atan2(pB.y - pA.y, pB.x - pA.x)
        };
      }
    }
    return { ...this.points[0], angle: 0 };
  }

  bindEvents() {
    this._onMouseMove = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const scaleX = this.canvas.width / rect.width;
      const scaleY = this.canvas.height / rect.height;
      this.mouseX = (e.clientX - rect.left) * scaleX;
      this.mouseY = (e.clientY - rect.top) * scaleY;

      if (this.isPressing && !this.needsRelease && !this.completed) {
        this.processCuttingMove();
      }
    };

    this._onMouseDown = (e) => {
      if (e.button !== 0 || this.completed) return;
      this._onMouseMove(e);

      if (this.needsRelease) {
        this.setInstruction("⚠️ Suelta el clic primero para abrir las hojas de la tijera.", true);
        return;
      }

      const tip = this.getPointAtLength(this.cutLength);
      const distToTip = Math.hypot(this.mouseX - tip.x, this.mouseY - tip.y);

      if (distToTip <= 42) {
        this.isPressing = true;
        this.strokeDistance = 0;
        this.setInstruction("✂️ Mantén pulsado y avanza por la línea punteada...", false);
        this.updateHUD();
      } else {
        this.setInstruction("🎯 Acerca las tijeras al punto verde de corte antes de pulsar.", true);
      }
    };

    this._onMouseUp = () => {
      if (this.isPressing) {
        if (this.strokeDistance > 8) {
          this.snipCount++;
        }
        this.isPressing = false;
        this.needsRelease = false;
        this.strokeDistance = 0;
        if (!this.completed) {
          this.setInstruction("👆 Vuelve a mantener pulsado y desliza otro tramo corto hasta completar.", false);
        }
        this.updateHUD();
      } else if (this.needsRelease) {
        this.needsRelease = false;
        this.strokeDistance = 0;
        this.setInstruction("👆 Tijera reabierta: mantén pulsado y corta el siguiente tramo.", false);
        this.updateHUD();
      }
    };

    this.canvas.addEventListener("mousemove", this._onMouseMove);
    this.canvas.addEventListener("mousedown", this._onMouseDown);
    window.addEventListener("mouseup", this._onMouseUp);

    document.getElementById("mgScissorsCloseBtn")?.addEventListener("click", () => this.destroy(true));
    document.getElementById("mgScissorsCancelBtn")?.addEventListener("click", () => this.destroy(true));
    document.getElementById("mgScissorsResetBtn")?.addEventListener("click", () => {
      this.generateRandomPath();
      this.setInstruction("Nueva trayectoria generada. Mantén pulsado y corta por tramos.", false);
    });
  }

  processCuttingMove() {
    // Buscar el punto de la curva más cercano al cursor dentro de una ventana hacia adelante
    const lookAhead = 55;
    let bestLen = this.cutLength;
    let bestDist = Infinity;

    for (let l = this.cutLength; l <= Math.min(this.totalLength, this.cutLength + lookAhead); l += 3) {
      const pt = this.getPointAtLength(l);
      const d = Math.hypot(this.mouseX - pt.x, this.mouseY - pt.y);
      if (d < bestDist) {
        bestDist = d;
        bestLen = l;
      }
    }

    // Tolerancia lateral de la guía de corte (34px)
    if (bestDist <= 34 && bestLen > this.cutLength) {
      const delta = bestLen - this.cutLength;
      const allowedDelta = Math.min(delta, this.maxStrokeDistance - this.strokeDistance);

      this.cutLength += allowedDelta;
      this.strokeDistance += allowedDelta;

      // Comprobar si completó el 98% del recorrido
      if (this.cutLength >= this.totalLength - 6) {
        this.cutLength = this.totalLength;
        this.completed = true;
        this.isPressing = false;
        this.snipCount++;
        this.updateHUD();
        this.setInstruction("✅ ¡Prenda cortada por completo! Zona expuesta.", false);
        setTimeout(() => {
          this.destroy(false);
          if (typeof this.onComplete === "function") {
            this.onComplete();
          }
        }, 550);
        return;
      }

      // Si alcanzó el límite de recorrido de un tijeretazo, exigir soltar el botón
      if (this.strokeDistance >= this.maxStrokeDistance) {
        this.isPressing = false;
        this.needsRelease = true;
        this.snipCount++;
        this.setInstruction("🔄 Fin de recorrido de hoja: SUELTA el clic para reabrir la tijera.", true);
      }

      this.updateHUD();
    } else if (bestDist > 48) {
      this.setInstruction("⚠️ Te has salido de la línea guía. Vuelve sobre el trazo.", true);
    }
  }

  setInstruction(htmlText, isWarning) {
    if (!this.instructionEl) return;
    this.instructionEl.innerHTML = htmlText;
    this.instructionEl.classList.toggle("warning", Boolean(isWarning));
  }

  updateHUD() {
    const pct = Math.min(100, Math.round((this.cutLength / (this.totalLength || 1)) * 100));
    if (this.snipCounterEl) this.snipCounterEl.textContent = `Tijeretazos: ${this.snipCount}`;
    if (this.cutPercentEl) this.cutPercentEl.textContent = `${pct}% cortado`;

    const strokePct = Math.min(100, Math.round((this.strokeDistance / this.maxStrokeDistance) * 100));
    if (this.strokeFillEl) {
      this.strokeFillEl.style.width = `${strokePct}%`;
      this.strokeFillEl.classList.toggle("full", this.needsRelease);
    }
    if (this.strokeLabelEl) {
      if (this.completed) {
        this.strokeLabelEl.textContent = "¡Corte completado!";
      } else if (this.needsRelease) {
        this.strokeLabelEl.textContent = "Suelta el botón ↑";
      } else if (this.isPressing) {
        this.strokeLabelEl.textContent = "Cortando...";
      } else {
        this.strokeLabelEl.textContent = "Listo (mantén clic)";
      }
    }
  }

  startLoop() {
    const render = () => {
      this.draw();
      this.rafId = requestAnimationFrame(render);
    };
    this.rafId = requestAnimationFrame(render);
  }

  draw() {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    // 1. Fondo de tejido de prenda (azul sanitario / pantalón oscuro según zona)
    const isLeg = this.zone.includes("leg");
    ctx.fillStyle = isLeg ? "#334155" : "#2563eb";
    ctx.fillRect(0, 0, w, h);

    // Textura sutil de trama textil
    ctx.strokeStyle = "rgba(255, 255, 255, 0.06)";
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 14) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += 14) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Costuras laterales decorativas
    ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 2;
    ctx.strokeRect(24, 20, w - 48, h - 40);
    ctx.setLineDash([]);

    // 2. Línea guía completa (pendiente de cortar)
    if (this.points.length > 1) {
      ctx.beginPath();
      ctx.moveTo(this.points[0].x, this.points[0].y);
      for (let i = 1; i < this.points.length; i++) {
        ctx.lineTo(this.points[i].x, this.points[i].y);
      }
      ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
      ctx.lineWidth = 26;
      ctx.lineCap = "round";
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(this.points[0].x, this.points[0].y);
      for (let i = 1; i < this.points.length; i++) {
        ctx.lineTo(this.points[i].x, this.points[i].y);
      }
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 8]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 3. Tramo ya cortado (abertura dejando ver la piel debajo)
    if (this.cutLength > 0) {
      ctx.beginPath();
      ctx.moveTo(this.points[0].x, this.points[0].y);
      for (let i = 1; i < this.points.length; i++) {
        if (this.cumLengths[i] <= this.cutLength) {
          ctx.lineTo(this.points[i].x, this.points[i].y);
        } else {
          const tip = this.getPointAtLength(this.cutLength);
          ctx.lineTo(tip.x, tip.y);
          break;
        }
      }
      // Borde deshilachado blanco
      ctx.strokeStyle = "#f8fafc";
      ctx.lineWidth = 24;
      ctx.lineCap = "round";
      ctx.stroke();

      // Piel expuesta en el interior del corte
      ctx.strokeStyle = "#f1c29b";
      ctx.lineWidth = 17;
      ctx.lineCap = "round";
      ctx.stroke();
    }

    // 4. Punto objetivo actual donde iniciar/continuar el tijeretazo
    const tip = this.getPointAtLength(this.cutLength);
    if (!this.completed) {
      ctx.beginPath();
      ctx.arc(tip.x, tip.y, 16, 0, Math.PI * 2);
      ctx.fillStyle = this.needsRelease
        ? "rgba(245, 158, 11, 0.35)"
        : "rgba(34, 197, 94, 0.32)";
      ctx.fill();

      ctx.beginPath();
      ctx.arc(tip.x, tip.y, 7, 0, Math.PI * 2);
      ctx.fillStyle = this.needsRelease ? "#f59e0b" : "#22c55e";
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // 5. Dibujar el cursor personalizado de TIJERAS DE TRAUMA en la posición del ratón
    this.drawScissorsCursor(ctx, this.mouseX, this.mouseY, tip.angle);
  }

  drawScissorsCursor(ctx, x, y, pathAngle) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(pathAngle || 0);

    // Ángulo de apertura de las hojas: abiertas cuando no pulsas, cerrándose al avanzar el corte
    const closeRatio = this.isPressing
      ? Math.min(1, this.strokeDistance / this.maxStrokeDistance)
      : this.needsRelease
        ? 1
        : 0.15;
    const bladeSpread = 0.42 * (1 - closeRatio * 0.88);

    // Hoja superior
    ctx.save();
    ctx.rotate(-bladeSpread);
    ctx.fillStyle = "#e2e8f0";
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-6, -3);
    ctx.lineTo(34, -2);
    ctx.quadraticCurveTo(39, 0, 34, 3);
    ctx.lineTo(-6, 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Mango superior (negro trauma)
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.ellipse(-20, -9, 11, 7, -0.2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Hoja inferior
    ctx.save();
    ctx.rotate(bladeSpread);
    ctx.fillStyle = "#cbd5e1";
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-6, -3);
    ctx.lineTo(34, -3);
    ctx.quadraticCurveTo(39, 0, 34, 2);
    ctx.lineTo(-6, 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Mango inferior (rojo/naranja trauma)
    ctx.strokeStyle = "#dc2626";
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.ellipse(-20, 9, 11, 7, 0.2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Tornillo eje central
    ctx.beginPath();
    ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = "#334155";
    ctx.fill();

    ctx.restore();
  }

  destroy(cancelled) {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.canvas?.removeEventListener("mousemove", this._onMouseMove);
    this.canvas?.removeEventListener("mousedown", this._onMouseDown);
    window.removeEventListener("mouseup", this._onMouseUp);
    this.overlay?.remove();
    if (cancelled && typeof this.onCancel === "function") {
      this.onCancel();
    }
  }
}

window.ScissorsMinigame = ScissorsMinigame;
