/**
 * EMS SIMULATOR v0.6 — Minijuego interactivo de desinfección con Clorhexidina (Spray)
 * Mecánica:
 *  - Ventana ampliada con la herida abierta (forma adaptada al tipo de herida) y colonias
 *    bacterianas / microorganismos distribuidos sobre la lesión y sus bordes.
 *  - Cursor de pulverizador (spray) de clorhexidina.
 *  - El spray proyecta una nube circundante con bordes irregulares orgánicos (no un círculo
 *    perfecto, con variaciones radiales y microgotas dispersas) que va neutralizando las
 *    bacterias al acumular dosis suficiente encima o alrededor.
 *  - Igual que las tijeras, cada pulsación tiene un recorrido de carga de pulverización:
 *    mantén pulsado clic izquierdo para pulverizar hasta agotar la pulsación, suelta para
 *    recargar la válvula y vuelve a pulsar en bucle hasta eliminar el 100 % de bacterias.
 */
class ChlorhexidineMinigame {
  constructor(options) {
    this.zone = options.zone;
    this.zoneLabel = options.zoneLabel;
    this.woundType = options.woundType || "Laceración / Corte inciso";
    this.onComplete = options.onComplete;
    this.onCancel = options.onCancel;

    this.width = 760;
    this.height = 370;

    this.isSpraying = false;
    this.sprayCharge = 0;
    this.maxSprayCharge = 100; // Recorrido máximo por cada pulsación
    this.needsRelease = false;
    this.burstCount = 0;

    this.mouseX = 240;
    this.mouseY = 120;

    this.bacteria = [];
    this.mistParticles = [];
    this.stainPatches = [];
    this.nozzleAngleOffset = 0;

    this.totalBacteria = 0;
    this.cleanedCount = 0;
    this.completed = false;
    this.rafId = null;

    this.buildModal();
    this.initWoundAndBacteria();
    this.bindEvents();
    this.startLoop();
  }

  buildModal() {
    document.getElementById("chlorhexidineMinigameOverlay")?.remove();

    const overlay = document.createElement("div");
    overlay.id = "chlorhexidineMinigameOverlay";
    overlay.className = "minigame-modal-overlay";
    overlay.innerHTML = `
      <div class="minigame-modal-card solution-modal">
        <div class="mg-modal-header">
          <div>
            <span class="minigame-badge">MINIJUEGO · ANTISEPSIA Y DESINFECCIÓN</span>
            <h2>Desinfección con Clorhexidina en Spray — ${this.zoneLabel}</h2>
          </div>
          <button type="button" class="dock-close-btn" id="mgChxCloseBtn" title="Cancelar">×</button>
        </div>

        <div class="mg-instructions-strip">
          <div class="mg-instruction-step" id="mgChxInstruction">
            <b>1.</b> Sitúa el spray sobre la herida, <b>mantén pulsado clic izquierdo</b> para pulverizar clorhexidina sobre las bacterias y <b>suelta para recargar</b> el dosificador.
          </div>
          <div class="mg-scissors-metrics">
            <span class="mg-pill" id="mgChxBurstCounter">Pulsaciones: 0</span>
            <span class="mg-pill accent" id="mgChxPercent">0% desinfectado</span>
          </div>
        </div>

        <div class="scissors-canvas-wrapper">
          <canvas id="chlorhexidineGameCanvas" width="${this.width}" height="${this.height}"></canvas>
          <div class="scissors-stroke-meter">
            <span>Dosis por pulsación:</span>
            <div class="stroke-meter-track">
              <div class="stroke-meter-fill" id="chxMeterFill"></div>
            </div>
            <span class="stroke-meter-status" id="chxStatusText">Listo para pulverizar</span>
          </div>
        </div>

        <div class="mg-modal-footer">
          <button type="button" class="secondary-btn" id="mgChxCancelBtn">Cancelar</button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);
    this.overlay = overlay;
    this.canvas = document.getElementById("chlorhexidineGameCanvas");
    this.ctx = this.canvas.getContext("2d");
    this.instructionEl = document.getElementById("mgChxInstruction");
    this.burstCounterEl = document.getElementById("mgChxBurstCounter");
    this.percentEl = document.getElementById("mgChxPercent");
    this.meterFillEl = document.getElementById("chxMeterFill");
    this.statusTextEl = document.getElementById("chxStatusText");
  }

  getWoundShapeProfile() {
    const wt = (this.woundType || "").toLowerCase();
    if (wt.includes("punzante")) return "puncture";
    if (wt.includes("abrasi") || wt.includes("erosi") || wt.includes("quemadura") || wt.includes("grado")) return "abrasion";
    if (wt.includes("desgarro") || wt.includes("contusa") || wt.includes("avulsi")) return "tear";
    return "incision";
  }

  initWoundAndBacteria() {
    const cx = this.width * 0.5;
    const cy = this.height * 0.48;
    const profile = this.getWoundShapeProfile();
    this.woundGeometry = { cx, cy, profile };

    const count = profile === "incision" ? 18 : profile === "puncture" ? 16 : 24;
    this.bacteria = [];

    for (let i = 0; i < count; i++) {
      let x, y;
      if (profile === "incision") {
        const t = (Math.random() - 0.5) * 240;
        x = cx + t;
        y = cy + Math.sin(t * 0.025) * 8 + (Math.random() - 0.5) * 42;
      } else if (profile === "puncture") {
        const ang = Math.random() * Math.PI * 2;
        const rad = Math.random() * 56;
        x = cx + Math.cos(ang) * rad;
        y = cy + Math.sin(ang) * rad;
      } else if (profile === "abrasion") {
        x = cx + (Math.random() - 0.5) * 230;
        y = cy + (Math.random() - 0.5) * 125;
      } else {
        x = cx + (Math.random() - 0.5) * 260;
        y = cy + (Math.random() - 0.5) * 110;
      }

      this.bacteria.push({
        id: i,
        x,
        y,
        baseX: x,
        baseY: y,
        phase: Math.random() * Math.PI * 2,
        rotation: Math.random() * Math.PI * 2,
        kind: Math.random() < 0.55 ? "bacillus" : "coccus",
        hp: 100, // Se reduce al recibir clorhexidina
        maxHp: 100
      });
    }

    this.totalBacteria = this.bacteria.length;
    this.cleanedCount = 0;
  }

  bindEvents() {
    this._onMouseMove = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const scaleX = this.canvas.width / rect.width;
      const scaleY = this.canvas.height / rect.height;
      this.mouseX = (e.clientX - rect.left) * scaleX;
      this.mouseY = (e.clientY - rect.top) * scaleY;
    };

    this._onMouseDown = (e) => {
      if (e.button !== 0 || this.completed) return;
      if (this.needsRelease) return;
      this.isSpraying = true;
      this.burstCount += 1;
      if (this.burstCounterEl) this.burstCounterEl.textContent = `Pulsaciones: ${this.burstCount}`;
      if (this.statusTextEl) this.statusTextEl.textContent = "Pulverizando clorhexidina...";
    };

    this._onMouseUp = () => {
      if (this.isSpraying || this.needsRelease) {
        this.isSpraying = false;
        this.needsRelease = false;
        this.sprayCharge = 0;
        this.updateMeterUI();
        if (!this.completed) {
          if (this.statusTextEl) this.statusTextEl.textContent = "Válvula recargada · Pulsa de nuevo";
          if (this.instructionEl) {
            this.instructionEl.innerHTML =
              `<b>Pulsa y mantén clic izquierdo</b> para rociar otra ráfaga de clorhexidina hasta eliminar todas las bacterias.`;
            this.instructionEl.classList.remove("warning");
          }
        }
      }
    };

    this.canvas.addEventListener("mousemove", this._onMouseMove);
    this.canvas.addEventListener("mousedown", this._onMouseDown);
    window.addEventListener("mouseup", this._onMouseUp);

    const cancelHandler = () => {
      this.destroy();
      if (typeof this.onCancel === "function") this.onCancel();
    };
    document.getElementById("mgChxCloseBtn")?.addEventListener("click", cancelHandler);
    document.getElementById("mgChxCancelBtn")?.addEventListener("click", cancelHandler);
  }

  updateMeterUI() {
    const pct = Math.min(100, Math.round((this.sprayCharge / this.maxSprayCharge) * 100));
    if (this.meterFillEl) {
      this.meterFillEl.style.width = `${pct}%`;
      this.meterFillEl.classList.toggle("full", this.needsRelease);
    }
  }

  getSprayTargetCenter() {
    // Boquilla del spray apunta hacia la izquierda-abajo del cursor
    return {
      x: this.mouseX - 44,
      y: this.mouseY + 12
    };
  }

  /**
   * Calcula un radio orgánico irregular según el ángulo (no círculo perfecto)
   */
  getOrganicSprayRadius(angle, timePhase) {
    const baseR = 54;
    const wave1 = Math.sin(angle * 3 + timePhase) * 11;
    const wave2 = Math.cos(angle * 5 - timePhase * 1.4) * 7;
    const wave3 = Math.sin(angle * 7 + 1.2) * 4;
    return baseR + wave1 + wave2 + wave3;
  }

  updateSimulation() {
    this.nozzleAngleOffset += 0.08;
    const target = this.getSprayTargetCenter();

    // Vibración orgánica de las bacterias vivas
    this.bacteria.forEach((b) => {
      if (b.hp <= 0) return;
      b.phase += 0.06;
      b.x = b.baseX + Math.cos(b.phase) * 2.2;
      b.y = b.baseY + Math.sin(b.phase * 1.3) * 2.2;
      b.rotation += 0.015;
    });

    if (this.isSpraying && !this.needsRelease && !this.completed) {
      this.sprayCharge += 1.45;
      this.updateMeterUI();

      // Emitir microgotas en cono irregular desde la boquilla hasta el área circundante
      for (let i = 0; i < 9; i++) {
        const ang = Math.random() * Math.PI * 2;
        const maxR = this.getOrganicSprayRadius(ang, this.nozzleAngleOffset);
        const dist = Math.pow(Math.random(), 0.65) * maxR;
        const px = target.x + Math.cos(ang) * dist;
        const py = target.y + Math.sin(ang) * dist;

        this.mistParticles.push({
          x: this.mouseX - 18,
          y: this.mouseY - 12,
          tx: px,
          ty: py,
          progress: 0,
          r: 2 + Math.random() * 2.5,
          alpha: 0.78
        });
      }

      // Dejar película húmeda antiséptica irregular sobre la piel
      if (Math.random() < 0.45) {
        this.stainPatches.push({
          x: target.x + (Math.random() - 0.5) * 26,
          y: target.y + (Math.random() - 0.5) * 26,
          phase: this.nozzleAngleOffset,
          alpha: 0.24
        });
        if (this.stainPatches.length > 45) {
          this.stainPatches.shift();
        }
      }

      // Aplicar efecto bactericida dentro del rango irregular del spray
      this.bacteria.forEach((b) => {
        if (b.hp <= 0) return;
        const dx = b.x - target.x;
        const dy = b.y - target.y;
        const dist = Math.hypot(dx, dy);
        const ang = Math.atan2(dy, dx);
        const localMaxR = this.getOrganicSprayRadius(ang, this.nozzleAngleOffset);

        if (dist <= localMaxR) {
          const intensity = 1 - (dist / localMaxR) * 0.55;
          b.hp = Math.max(0, b.hp - 3.1 * intensity);
        }
      });

      // Al completar el recorrido de pulsación, exigir soltar el clic para recargar spray
      if (this.sprayCharge >= this.maxSprayCharge) {
        this.sprayCharge = this.maxSprayCharge;
        this.isSpraying = false;
        this.needsRelease = true;
        this.updateMeterUI();
        if (this.statusTextEl) this.statusTextEl.textContent = "¡Suelta el clic para recargar!";
        if (this.instructionEl) {
          this.instructionEl.innerHTML =
            `<b>2. ¡Pulsación agotada!</b> Suelta el botón izquierdo del ratón para rearmar el pulverizador y seguir desinfectando.`;
          this.instructionEl.classList.add("warning");
        }
      }
    }

    // Actualizar partículas de niebla
    for (let i = this.mistParticles.length - 1; i >= 0; i--) {
      const m = this.mistParticles[i];
      m.progress += 0.22;
      m.alpha -= 0.035;
      if (m.alpha <= 0) {
        this.mistParticles.splice(i, 1);
      }
    }

    // Recuento de bacterias eliminadas
    const alive = this.bacteria.filter((b) => b.hp > 0).length;
    this.cleanedCount = this.totalBacteria - alive;
    const pct = this.totalBacteria > 0 ? Math.round((this.cleanedCount / this.totalBacteria) * 100) : 100;

    if (this.percentEl) this.percentEl.textContent = `${pct}% desinfectado`;

    if (alive === 0 && !this.completed) {
      this.completed = true;
      this.isSpraying = false;
      if (this.statusTextEl) this.statusTextEl.textContent = "¡Desinfección completada al 100%!";
      setTimeout(() => {
        this.destroy();
        if (typeof this.onComplete === "function") this.onComplete();
      }, 480);
    }
  }

  drawSkinAndWound() {
    const ctx = this.ctx;
    const { cx, cy, profile } = this.woundGeometry;

    // Piel base
    const skinGrad = ctx.createLinearGradient(0, 0, 0, this.height);
    skinGrad.addColorStop(0, "#e5b695");
    skinGrad.addColorStop(0.5, "#dfa984");
    skinGrad.addColorStop(1, "#d49973");
    ctx.fillStyle = skinGrad;
    ctx.fillRect(0, 0, this.width, this.height);

    // Herida abierta según perfil
    ctx.save();
    if (profile === "incision") {
      ctx.strokeStyle = "rgba(185, 28, 28, 0.35)";
      ctx.lineWidth = 24;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(cx - 125, cy + 4);
      ctx.quadraticCurveTo(cx, cy - 10, cx + 125, cy + 5);
      ctx.stroke();

      ctx.fillStyle = "#881337";
      ctx.strokeStyle = "#4c0519";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - 122, cy + 4);
      ctx.quadraticCurveTo(cx, cy - 15, cx + 122, cy + 5);
      ctx.quadraticCurveTo(cx, cy + 8, cx - 122, cy + 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (profile === "puncture") {
      const halo = ctx.createRadialGradient(cx, cy, 8, cx, cy, 58);
      halo.addColorStop(0, "rgba(153, 27, 27, 0.55)");
      halo.addColorStop(1, "rgba(153, 27, 27, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, 58, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#4c0519";
      ctx.strokeStyle = "#9f1239";
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 24, 19, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (profile === "abrasion") {
      ctx.fillStyle = "rgba(190, 18, 60, 0.34)";
      ctx.strokeStyle = "rgba(159, 18, 57, 0.55)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 128, 66, 0.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = "#7f1d1d";
      ctx.strokeStyle = "#450a0a";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx - 130, cy - 8);
      ctx.lineTo(cx - 85, cy - 36);
      ctx.lineTo(cx - 32, cy - 22);
      ctx.lineTo(cx + 18, cy - 44);
      ctx.lineTo(cx + 78, cy - 25);
      ctx.lineTo(cx + 132, cy - 4);
      ctx.lineTo(cx + 96, cy + 32);
      ctx.lineTo(cx + 36, cy + 44);
      ctx.lineTo(cx - 24, cy + 30);
      ctx.lineTo(cx - 88, cy + 40);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // Película húmeda de clorhexidina depositada
    this.stainPatches.forEach((patch) => {
      ctx.save();
      ctx.fillStyle = `rgba(236, 72, 153, ${patch.alpha})`;
      ctx.beginPath();
      const steps = 20;
      for (let i = 0; i <= steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const r = this.getOrganicSprayRadius(a, patch.phase) * 0.65;
        const px = patch.x + Math.cos(a) * r;
        const py = patch.y + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });
  }

  drawBacteriaAndSprayArea() {
    const ctx = this.ctx;
    const target = this.getSprayTargetCenter();

    // Dibujar bacterias / microorganismos
    this.bacteria.forEach((b) => {
      if (b.hp <= 0) return;
      const ratio = b.hp / b.maxHp;
      ctx.save();
      ctx.globalAlpha = 0.25 + ratio * 0.75;
      ctx.translate(b.x, b.y);
      ctx.rotate(b.rotation);
      ctx.scale(0.6 + ratio * 0.4, 0.6 + ratio * 0.4);

      if (b.kind === "bacillus") {
        // Bacilo alargado con cilios
        ctx.fillStyle = "#65a30d";
        ctx.strokeStyle = "#365314";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(-9, -3.5, 18, 7, 3.5);
        ctx.fill();
        ctx.stroke();

        // Pequeños flagelos
        ctx.beginPath();
        ctx.moveTo(-9, 0);
        ctx.quadraticCurveTo(-14, -4, -17, 1);
        ctx.moveTo(9, 0);
        ctx.quadraticCurveTo(14, 4, 17, -1);
        ctx.stroke();
      } else {
        // Coco / colonia esférica con halo
        ctx.fillStyle = "#84cc16";
        ctx.strokeStyle = "#3f6212";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(-3, -2, 4.5, 0, Math.PI * 2);
        ctx.arc(3.5, 2, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    });

    // Rango circundante irregular de pulverización (guía visual orgánica)
    ctx.save();
    ctx.beginPath();
    const steps = 36;
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const r = this.getOrganicSprayRadius(a, this.nozzleAngleOffset);
      const px = target.x + Math.cos(a) * r;
      const py = target.y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();

    if (this.isSpraying) {
      ctx.fillStyle = "rgba(244, 114, 182, 0.24)";
      ctx.fill();
      ctx.strokeStyle = "rgba(219, 39, 119, 0.75)";
      ctx.lineWidth = 2;
    } else {
      ctx.strokeStyle = "rgba(219, 39, 119, 0.42)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 5]);
    }
    ctx.stroke();
    ctx.restore();

    // Microgotas de pulverización en el aire
    this.mistParticles.forEach((m) => {
      const t = Math.min(1, m.progress);
      const cx = m.x + (m.tx - m.x) * t;
      const cy = m.y + (m.ty - m.y) * t;
      ctx.fillStyle = `rgba(244, 114, 182, ${m.alpha})`;
      ctx.beginPath();
      ctx.arc(cx, cy, m.r, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  drawSprayBottleCursor() {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(this.mouseX, this.mouseY);

    // Cono de nebulización activo desde la boquilla hasta el área de alcance
    if (this.isSpraying) {
      const grad = ctx.createLinearGradient(-16, -12, -55, 16);
      grad.addColorStop(0, "rgba(244, 114, 182, 0.55)");
      grad.addColorStop(1, "rgba(244, 114, 182, 0.04)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-16, -12);
      ctx.lineTo(-75, -24);
      ctx.lineTo(-75, 48);
      ctx.closePath();
      ctx.fill();
    }

    // Gatillo del spray (se retrae al pulsar)
    ctx.strokeStyle = "#be185d";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.beginPath();
    const triggerPull = this.isSpraying ? 5 : 0;
    ctx.moveTo(-8, -8);
    ctx.lineTo(-14 + triggerPull, 4);
    ctx.stroke();

    // Cabezal pulverizador
    ctx.fillStyle = "#f8fafc";
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-16, -18, 28, 12, 4);
    ctx.fill();
    ctx.stroke();

    // Boquilla roja/rosa
    ctx.fillStyle = "#db2777";
    ctx.fillRect(-19, -15, 4, 6);

    // Cuerpo del bote de clorhexidina
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(-14, -4, 30, 56, 8);
    ctx.fill();
    ctx.stroke();

    // Franja rosa característica de clorhexidina
    ctx.fillStyle = "#ec4899";
    ctx.fillRect(-13, 10, 28, 22);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 7.5px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("CLORHEX.", 1, 20);
    ctx.font = "bold 6.5px Segoe UI, sans-serif";
    ctx.fillText("SPRAY 2%", 1, 28);

    ctx.restore();
  }

  render() {
    this.updateSimulation();
    this.drawSkinAndWound();
    this.drawBacteriaAndSprayArea();
    this.drawSprayBottleCursor();
  }

  startLoop() {
    const tick = () => {
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  destroy() {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.canvas?.removeEventListener("mousemove", this._onMouseMove);
    this.canvas?.removeEventListener("mousedown", this._onMouseDown);
    window.removeEventListener("mouseup", this._onMouseUp);
    this.overlay?.remove();
  }
}

window.ChlorhexidineMinigame = ChlorhexidineMinigame;
