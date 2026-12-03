/**
 * EMS SIMULATOR v0.6 — Minijuego interactivo de lavado con Suero Fisiológico 0.9%
 * Mecánica:
 *  - Ventana ampliada con representación de herida abierta cuya forma depende del tipo de lesión
 *    (corte inciso lineal fino, abrasión extensa, herida punzante, desgarro irregular o quemadura).
 *  - Dentro y alrededor de la herida hay distintos residuos/suciedad (coágulos de sangre, tierra,
 *    gravilla, restos orgánicos).
 *  - Cursor personalizado con frasco lavador de suero (inspirado en frasco con pitorro lateral).
 *  - Al mantener pulsado clic izquierdo sale un chorro de suero desde la punta del pitorro que
 *    empuja y arrastra la suciedad hacia abajo hasta sacarla por el borde inferior del campo,
 *    desapareciendo por completo.
 */
class SalineMinigame {
  constructor(options) {
    this.zone = options.zone;
    this.zoneLabel = options.zoneLabel;
    this.woundType = options.woundType || "Laceración / Corte inciso";
    this.contamination = options.contamination || "Con suciedad / tierra superficial";
    this.onComplete = options.onComplete;
    this.onCancel = options.onCancel;

    this.width = 760;
    this.height = 370;

    this.isSpraying = false;
    this.mouseX = 240;
    this.mouseY = 95;

    this.debris = [];
    this.streamDrops = [];
    this.waterRipples = [];
    this.woundGeometry = null;

    this.totalDebris = 0;
    this.cleanedCount = 0;
    this.completed = false;
    this.rafId = null;

    this.buildModal();
    this.initWoundAndDebris();
    this.bindEvents();
    this.startLoop();
  }

  buildModal() {
    document.getElementById("salineMinigameOverlay")?.remove();

    const overlay = document.createElement("div");
    overlay.id = "salineMinigameOverlay";
    overlay.className = "minigame-modal-overlay";
    overlay.innerHTML = `
      <div class="minigame-modal-card solution-modal">
        <div class="mg-modal-header">
          <div>
            <span class="minigame-badge">MINIJUEGO · SOLUCIONES Y MEDICACIÓN</span>
            <h2>Irrigación con Suero Fisiológico 0.9% — ${this.zoneLabel}</h2>
          </div>
          <button type="button" class="dock-close-btn" id="mgSalineCloseBtn" title="Cancelar">×</button>
        </div>

        <div class="mg-instructions-strip">
          <div class="mg-instruction-step" id="mgSalineInstruction">
            <b>Mantén pulsado clic izquierdo</b> para proyectar el chorro desde el pitorro del frasco y <b>arrastra toda la suciedad hacia abajo</b> hasta sacarla de la herida.
          </div>
          <div class="mg-scissors-metrics">
            <span class="mg-pill" id="mgSalineWoundTag">${this.woundType}</span>
            <span class="mg-pill accent" id="mgSalinePercent">0% limpio</span>
          </div>
        </div>

        <div class="scissors-canvas-wrapper">
          <canvas id="salineGameCanvas" width="${this.width}" height="${this.height}"></canvas>
          <div class="scissors-stroke-meter">
            <span>Residuos arrastrados:</span>
            <div class="stroke-meter-track">
              <div class="stroke-meter-fill" id="salineCleanFill"></div>
            </div>
            <span class="stroke-meter-status" id="salineStatusText">Pulsa para irrigar suero</span>
          </div>
        </div>

        <div class="mg-modal-footer">
          <button type="button" class="secondary-btn" id="mgSalineCancelBtn">Cancelar</button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);
    this.overlay = overlay;
    this.canvas = document.getElementById("salineGameCanvas");
    this.ctx = this.canvas.getContext("2d");
    this.percentEl = document.getElementById("mgSalinePercent");
    this.cleanFillEl = document.getElementById("salineCleanFill");
    this.statusTextEl = document.getElementById("salineStatusText");
  }

  getWoundShapeProfile() {
    const wt = (this.woundType || "").toLowerCase();
    if (wt.includes("punzante")) return "puncture";
    if (wt.includes("abrasi") || wt.includes("erosi") || wt.includes("quemadura") || wt.includes("grado")) return "abrasion";
    if (wt.includes("desgarro") || wt.includes("contusa") || wt.includes("avulsi")) return "tear";
    return "incision";
  }

  initWoundAndDebris() {
    const cx = this.width * 0.5;
    const cy = this.height * 0.43;
    const profile = this.getWoundShapeProfile();
    this.woundGeometry = { cx, cy, profile };

    const isDirty = (this.contamination || "").toLowerCase().includes("suciedad") ||
                    (this.contamination || "").toLowerCase().includes("tierra");
    const count = profile === "incision" ? (isDirty ? 16 : 12) :
                  profile === "puncture" ? (isDirty ? 15 : 11) :
                  (isDirty ? 24 : 18);

    this.debris = [];
    for (let i = 0; i < count; i++) {
      let x, y;
      if (profile === "incision") {
        // Corte fino alargado
        const t = (Math.random() - 0.5) * 230;
        x = cx + t;
        y = cy + Math.sin(t * 0.025) * 8 + (Math.random() - 0.5) * 18;
      } else if (profile === "puncture") {
        const angle = Math.random() * Math.PI * 2;
        const rad = Math.random() * 38;
        x = cx + Math.cos(angle) * rad;
        y = cy + Math.sin(angle) * rad;
      } else if (profile === "abrasion") {
        x = cx + (Math.random() - 0.5) * 210;
        y = cy + (Math.random() - 0.5) * 115;
      } else {
        // Desgarro grande irregular
        x = cx + (Math.random() - 0.5) * 245;
        y = cy + (Math.random() - 0.5) * 95;
      }

      const roll = Math.random();
      let kind = "blood";
      if (roll < 0.44) kind = "blood";
      else if (roll < 0.78) kind = "dirt";
      else kind = "gravel";

      this.debris.push({
        id: i,
        x,
        y,
        vx: 0,
        vy: 0,
        radius: kind === "gravel" ? 5 + Math.random() * 3.5 : 6 + Math.random() * 5,
        kind,
        alpha: 1,
        rotation: Math.random() * Math.PI * 2,
        points: this.createIrregularBlob(kind === "gravel" ? 5 : 7)
      });
    }

    this.totalDebris = this.debris.length;
    this.cleanedCount = 0;
  }

  createIrregularBlob(vertices) {
    const pts = [];
    for (let i = 0; i < vertices; i++) {
      const a = (i / vertices) * Math.PI * 2;
      const r = 0.68 + Math.random() * 0.45;
      pts.push({ cos: Math.cos(a) * r, sin: Math.sin(a) * r });
    }
    return pts;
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
      this.isSpraying = true;
      if (this.statusTextEl) this.statusTextEl.textContent = "Irrigando suero...";
    };

    this._onMouseUp = () => {
      this.isSpraying = false;
      if (!this.completed && this.statusTextEl) {
        this.statusTextEl.textContent = "Mantén clic para continuar lavado";
      }
    };

    this.canvas.addEventListener("mousemove", this._onMouseMove);
    this.canvas.addEventListener("mousedown", this._onMouseDown);
    window.addEventListener("mouseup", this._onMouseUp);

    const cancelHandler = () => {
      this.destroy();
      if (typeof this.onCancel === "function") this.onCancel();
    };
    document.getElementById("mgSalineCloseBtn")?.addEventListener("click", cancelHandler);
    document.getElementById("mgSalineCancelBtn")?.addEventListener("click", cancelHandler);
  }

  getNozzleTip() {
    // El pitorro apunta hacia abajo-izquierda como en la botella de referencia
    return {
      x: this.mouseX - 38,
      y: this.mouseY + 26
    };
  }

  updatePhysics() {
    const tip = this.getNozzleTip();

    // Generar partículas de líquido saliendo del pitorro
    if (this.isSpraying && !this.completed) {
      for (let i = 0; i < 5; i++) {
        this.streamDrops.push({
          x: tip.x + (Math.random() - 0.5) * 4,
          y: tip.y + (Math.random() - 0.5) * 4,
          vx: -1.6 + (Math.random() - 0.5) * 1.4,
          vy: 5.2 + Math.random() * 3.2,
          r: 2.2 + Math.random() * 2.2,
          life: 1
        });
      }
    }

    // Actualizar chorro de suero
    for (let i = this.streamDrops.length - 1; i >= 0; i--) {
      const p = this.streamDrops[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.25;
      p.life -= 0.032;

      // Comprobar impacto del chorro sobre cada partícula de suciedad
      for (let j = 0; j < this.debris.length; j++) {
        const d = this.debris[j];
        if (d.alpha <= 0) continue;
        const dx = d.x - p.x;
        const dy = d.y - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist < d.radius + 16) {
          // El suero arrastra la suciedad hacia abajo y ligeramente en dirección del chorro
          d.vy += 0.42;
          d.vx += (dx * 0.015) + (Math.random() - 0.5) * 0.25;
          if (Math.random() < 0.14) {
            this.waterRipples.push({ x: d.x, y: d.y, r: 3, alpha: 0.55 });
          }
        }
      }

      if (p.life <= 0 || p.y > this.height + 10) {
        this.streamDrops.splice(i, 1);
      }
    }

    // Actualizar ondas de agua
    for (let i = this.waterRipples.length - 1; i >= 0; i--) {
      const w = this.waterRipples[i];
      w.r += 0.9;
      w.alpha -= 0.035;
      if (w.alpha <= 0) this.waterRipples.splice(i, 1);
    }

    // Actualizar desplazamiento hacia abajo de la suciedad
    let remaining = 0;
    for (let i = 0; i < this.debris.length; i++) {
      const d = this.debris[i];
      if (d.alpha <= 0) continue;

      d.x += d.vx;
      d.y += d.vy;
      d.vx *= 0.88;
      d.vy *= 0.92;

      // Mantener dentro de los márgenes laterales
      if (d.x < 35) { d.x = 35; d.vx *= -0.4; }
      if (d.x > this.width - 35) { d.x = this.width - 35; d.vx *= -0.4; }

      // Al bajar hacia el borde inferior del campo, se diluye y desaparece
      if (d.y > this.height - 55) {
        d.vy = Math.max(d.vy, 1.8);
        d.alpha -= 0.045;
      }

      if (d.y >= this.height - 6 || d.alpha <= 0.03) {
        d.alpha = 0;
      } else {
        remaining++;
      }
    }

    this.cleanedCount = this.totalDebris - remaining;
    const pct = this.totalDebris > 0 ? Math.round((this.cleanedCount / this.totalDebris) * 100) : 100;

    if (this.percentEl) this.percentEl.textContent = `${pct}% limpio`;
    if (this.cleanFillEl) this.cleanFillEl.style.width = `${pct}%`;

    if (remaining === 0 && !this.completed) {
      this.completed = true;
      this.isSpraying = false;
      if (this.statusTextEl) this.statusTextEl.textContent = "¡Herida completamente irrigada!";
      setTimeout(() => {
        this.destroy();
        if (typeof this.onComplete === "function") this.onComplete();
      }, 480);
    }
  }

  drawSkinAndWound() {
    const ctx = this.ctx;
    const { cx, cy, profile } = this.woundGeometry;

    // Fondo de piel ampliada
    const skinGrad = ctx.createLinearGradient(0, 0, 0, this.height);
    skinGrad.addColorStop(0, "#e5b695");
    skinGrad.addColorStop(0.5, "#dfa984");
    skinGrad.addColorStop(1, "#d49973");
    ctx.fillStyle = skinGrad;
    ctx.fillRect(0, 0, this.width, this.height);

    // Textura sutil de poros de piel
    ctx.fillStyle = "rgba(165, 108, 72, 0.14)";
    for (let x = 24; x < this.width; x += 36) {
      for (let y = 22; y < this.height; y += 34) {
        ctx.beginPath();
        ctx.arc(x + ((y % 68) * 0.2), y, 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Zona inferior de drenaje (hacia donde debe arrastrarse la suciedad)
    const drainGrad = ctx.createLinearGradient(0, this.height - 64, 0, this.height);
    drainGrad.addColorStop(0, "rgba(14, 165, 233, 0)");
    drainGrad.addColorStop(1, "rgba(14, 165, 233, 0.25)");
    ctx.fillStyle = drainGrad;
    ctx.fillRect(0, this.height - 64, this.width, 64);

    ctx.strokeStyle = "rgba(2, 132, 199, 0.55)";
    ctx.setLineDash([8, 6]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(25, this.height - 46);
    ctx.lineTo(this.width - 25, this.height - 46);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = "rgba(12, 74, 110, 0.72)";
    ctx.font = "bold 11px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("▼ ARRASTRAR SUCIEDAD HASTA EL BORDE INFERIOR ▼", cx, this.height - 18);

    // Dibujo anatómico de la herida según su tipo
    ctx.save();
    if (profile === "incision") {
      // Corte inciso: línea fina alargada con bordes eritematosos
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
      // Herida punzante: orificio profundo focalizado con halo inflamatorio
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
      // Abrasión / erosión extensa: superficie amplia enrojecida con micro-surcos
      ctx.fillStyle = "rgba(190, 18, 60, 0.34)";
      ctx.strokeStyle = "rgba(159, 18, 57, 0.55)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 128, 66, 0.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = "rgba(136, 19, 55, 0.42)";
      ctx.lineWidth = 2;
      for (let k = -42; k <= 42; k += 14) {
        ctx.beginPath();
        ctx.moveTo(cx - 95 + Math.abs(k) * 0.4, cy + k);
        ctx.lineTo(cx + 95 - Math.abs(k) * 0.4, cy + k + 5);
        ctx.stroke();
      }
    } else {
      // Desgarro / avulsión: cavidad amplia de bordes irregulares dentados
      ctx.fillStyle = "rgba(153, 27, 27, 0.3)";
      ctx.beginPath();
      ctx.ellipse(cx, cy, 148, 68, 0, 0, Math.PI * 2);
      ctx.fill();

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

      // Tejido subcutáneo interno del desgarro
      ctx.fillStyle = "#b91c1c";
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, 74, 20, -0.06, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawDebrisAndLiquid() {
    const ctx = this.ctx;

    // Ondas de irrigación
    this.waterRipples.forEach((w) => {
      ctx.strokeStyle = `rgba(224, 242, 254, ${w.alpha})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Suciedad / coágulos / tierra
    this.debris.forEach((d) => {
      if (d.alpha <= 0) return;
      ctx.save();
      ctx.globalAlpha = d.alpha;
      ctx.translate(d.x, d.y);
      ctx.rotate(d.rotation);

      if (d.kind === "blood") {
        ctx.fillStyle = "#450a0a";
        ctx.strokeStyle = "#7f1d1d";
      } else if (d.kind === "dirt") {
        ctx.fillStyle = "#5c4033";
        ctx.strokeStyle = "#3e2723";
      } else {
        ctx.fillStyle = "#475569";
        ctx.strokeStyle = "#1e293b";
      }
      ctx.lineWidth = 1.2;

      ctx.beginPath();
      d.points.forEach((pt, idx) => {
        const px = pt.cos * d.radius;
        const py = pt.sin * d.radius;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });

    // Chorro de suero fisiológico
    this.streamDrops.forEach((p) => {
      ctx.fillStyle = `rgba(186, 230, 253, ${Math.min(0.9, p.life)})`;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.r * 0.85, p.r * 1.45, 0.25, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  drawSalineBottleCursor() {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(this.mouseX, this.mouseY);

    // Sombra suave
    ctx.fillStyle = "rgba(15, 23, 42, 0.16)";
    ctx.beginPath();
    ctx.ellipse(6, 8, 22, 42, -0.25, 0, Math.PI * 2);
    ctx.fill();

    // Pitorro lavador curvo hacia abajo-izquierda (como en el frasco lavador)
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-14, -14);
    ctx.quadraticCurveTo(-26, -8, -38, 26);
    ctx.stroke();

    ctx.strokeStyle = "#f8fafc";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-14, -14);
    ctx.quadraticCurveTo(-26, -8, -38, 26);
    ctx.stroke();

    // Cuerpo del frasco translúcido ligeramente inclinado
    ctx.rotate(-0.22);
    const squeeze = this.isSpraying ? 0.91 : 1;
    ctx.scale(squeeze, 1);

    // Líquido interior
    ctx.fillStyle = "rgba(125, 211, 252, 0.52)";
    ctx.beginPath();
    ctx.roundRect(-18, -4, 36, 44, [4, 4, 10, 10]);
    ctx.fill();

    // Contorno botella polietileno
    ctx.fillStyle = "rgba(241, 245, 249, 0.72)";
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(-19, -26, 38, 68, [12, 12, 10, 10]);
    ctx.fill();
    ctx.stroke();

    // Tapón roscado superior
    ctx.fillStyle = "#e2e8f0";
    ctx.strokeStyle = "#64748b";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-11, -38, 22, 13, 3);
    ctx.fill();
    ctx.stroke();

    // Etiqueta blanca NaCl 0.9%
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(-17, 2, 34, 22);
    ctx.fillStyle = "#0284c7";
    ctx.font = "bold 8.5px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("NaCl 0.9%", 0, 12);
    ctx.fillStyle = "#334155";
    ctx.font = "bold 7px Segoe UI, sans-serif";
    ctx.fillText("SUERO", 0, 21);

    ctx.restore();
  }

  render() {
    this.updatePhysics();
    this.drawSkinAndWound();
    this.drawDebrisAndLiquid();
    this.drawSalineBottleCursor();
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

window.SalineMinigame = SalineMinigame;
