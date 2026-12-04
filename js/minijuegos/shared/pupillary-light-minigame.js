
class PupillaryLightMinigame {
    constructor(options = {}) {
        this.onComplete = options.onComplete || (() => {});
        this.onCancel = options.onCancel || (() => {});

        this.canvasWidth = 900;
        this.canvasHeight = 420;

        this.selectedEye = null;
        this.completed = false;
        this.destroyed = false;

        this.eye = {
            x: 245,
            y: 210,
            radius: 145
        };

        this.aperture = {
            x: this.eye.x + this.eye.radius,
            y: this.eye.y
        };

        this.flashlight = {
            x: 720,
            y: 210,
            minX: 470,
            maxX: 865,
            minY: 175,
            maxY: 245
        };

        this.maxBounces = 1;
        this.raySegments = [];
        this.target = null;

        this.requiredTime = 2;
        this.aimTime = 0;
        this.lastFrameTime = 0;
        this.rafId = null;

        this.results = {
            left: null,
            right: null
        };

        this.explored = {
            left: false,
            right: false
        };

        this.patientProfile = this.generatePatientProfile();

        this.buildModal();
        this.bindEvents();
    }

    // ==================================================
    // PERFILES PUPILARES
    // ==================================================

    generatePatientProfile() {
        const profiles = [
            {
                id: "normal",
                name: "Respuesta pupilar normal",
                left: {
                    size: "Normal",
                    diameter: 3,
                    reaction: "Reactiva",
                    reactionSpeed: "normal"
                },
                right: {
                    size: "Normal",
                    diameter: 3,
                    reaction: "Reactiva",
                    reactionSpeed: "normal"
                },
                explanation:
                    "Ambas pupilas tienen un tamaño similar y reaccionan a la luz."
            },
            {
                id: "anisocoria",
                name: "Anisocoria",
                left: {
                    size: "Dilatada",
                    diameter: 5,
                    reaction: "Reactiva",
                    reactionSpeed: "normal"
                },
                right: {
                    size: "Normal",
                    diameter: 3,
                    reaction: "Reactiva",
                    reactionSpeed: "normal"
                },
                explanation:
                    "Las pupilas tienen distinto tamaño. Esta diferencia se denomina anisocoria y puede tener causas fisiológicas o patológicas."
            },
            {
                id: "mydriasis",
                name: "Midriasis bilateral",
                left: {
                    size: "Dilatada",
                    diameter: 5,
                    reaction: "Reactiva",
                    reactionSpeed: "normal"
                },
                right: {
                    size: "Dilatada",
                    diameter: 5,
                    reaction: "Reactiva",
                    reactionSpeed: "normal"
                },
                explanation:
                    "Ambas pupilas están dilatadas. Puede aparecer en distintas situaciones, como hipoxia, intoxicaciones o alteraciones neurológicas."
            },
            {
                id: "miosis",
                name: "Miosis bilateral",
                left: {
                    size: "Contraída",
                    diameter: 1.5,
                    reaction: "Reactiva",
                    reactionSpeed: "normal"
                },
                right: {
                    size: "Contraída",
                    diameter: 1.5,
                    reaction: "Reactiva",
                    reactionSpeed: "normal"
                },
                explanation:
                    "Ambas pupilas están contraídas. Puede relacionarse con opioides, lesiones pontinas u otras causas."
            },
            {
                id: "unilateral-miosis",
                name: "Miosis unilateral",
                left: {
                    size: "Contraída",
                    diameter: 1.5,
                    reaction: "Reactiva",
                    reactionSpeed: "normal"
                },
                right: {
                    size: "Normal",
                    diameter: 3,
                    reaction: "Reactiva",
                    reactionSpeed: "normal"
                },
                explanation:
                    "Una pupila es más pequeña que la otra. Puede observarse en el síndrome de Horner, entre otras alteraciones."
            },
            {
                id: "unilateral-arreactive",
                name: "Midriasis unilateral arreactiva",
                left: {
                    size: "Dilatada",
                    diameter: 5,
                    reaction: "Arreactiva",
                    reactionSpeed: "none"
                },
                right: {
                    size: "Normal",
                    diameter: 3,
                    reaction: "Reactiva",
                    reactionSpeed: "normal"
                },
                explanation:
                    "Una pupila está dilatada y no responde a la luz, mientras la otra conserva su reacción. Es un signo de alarma que requiere valoración urgente."
            },
            {
                id: "hyporeactive",
                name: "Hiporreactividad bilateral",
                left: {
                    size: "Pequeña",
                    diameter: 2,
                    reaction: "Hiporreactiva",
                    reactionSpeed: "slow"
                },
                right: {
                    size: "Pequeña",
                    diameter: 2,
                    reaction: "Hiporreactiva",
                    reactionSpeed: "slow"
                },
                explanation:
                    "Ambas pupilas presentan una respuesta lenta o reducida a la luz."
            },
            {
                id: "bilateral-arreactive",
                name: "Midriasis bilateral arreactiva",
                left: {
                    size: "Dilatada",
                    diameter: 5,
                    reaction: "Arreactiva",
                    reactionSpeed: "none"
                },
                right: {
                    size: "Dilatada",
                    diameter: 5,
                    reaction: "Arreactiva",
                    reactionSpeed: "none"
                },
                explanation:
                    "Ambas pupilas están dilatadas y no responden a la luz. Es un hallazgo de extrema gravedad que requiere valoración urgente."
            }
        ];

        return profiles[
            Math.floor(Math.random() * profiles.length)
        ];
    }

    // ==================================================
    // MODAL
    // ==================================================

    buildModal() {
        this.overlay = document.createElement("div");

        this.overlay.style.cssText = `
            position:fixed;
            inset:0;
            z-index:99999;
            background:rgba(3,8,15,.95);
            display:flex;
            justify-content:center;
            align-items:center;
            padding:20px;
            font-family:Arial,sans-serif;
            backdrop-filter:blur(8px);
        `;

        this.overlay.innerHTML = `
            <div style="
                width:100%;
                max-width:1050px;
                max-height:95vh;
                overflow-y:auto;
                background:linear-gradient(145deg,#1b2532,#111821);
                color:white;
                border:1px solid #354354;
                border-radius:18px;
                padding:25px;
                box-sizing:border-box;
                box-shadow:0 25px 80px rgba(0,0,0,.65);
            ">

                <div style="
                    display:flex;
                    justify-content:space-between;
                    align-items:center;
                    margin-bottom:20px;
                ">
                    <div>
                        <div style="
                            color:#72baff;
                            font-size:11px;
                            font-weight:bold;
                            letter-spacing:2px;
                            margin-bottom:5px;
                        ">VALORACIÓN NEUROLÓGICA</div>

                        <h2 style="margin:0;font-size:25px;">
                            Exploración pupilar
                        </h2>
                    </div>

                    <button id="pupil-close" style="
                        background:#303d4d;
                        color:white;
                        border:1px solid #506176;
                        border-radius:8px;
                        padding:10px 15px;
                        cursor:pointer;
                    ">Cerrar ✕</button>
                </div>

                <div id="pupil-start-screen">

                    <p style="
                        text-align:center;
                        color:#bdcad8;
                        margin-bottom:25px;
                    ">
                        Selecciona cada ojo y realiza la exploración con la linterna.
                    </p>

                    <div style="
                        display:grid;
                        grid-template-columns:repeat(2,minmax(0,1fr));
                        gap:20px;
                        max-width:650px;
                        margin:0 auto 25px;
                    ">

                        ${["left", "right"].map((eye, index) => `
                            <button class="pupil-eye-button"
                                    data-eye="${eye}"
                                    style="
                                        background:linear-gradient(145deg,#28394a,#19232f);
                                        color:white;
                                        border:2px solid #50677d;
                                        border-radius:15px;
                                        padding:20px;
                                        cursor:pointer;
                                        min-height:180px;
                                    ">

                                <div style="font-size:58px;">👁️</div>

                                <div style="
                                    font-size:17px;
                                    font-weight:bold;
                                    margin:8px 0;
                                ">
                                    Ojo ${index === 0 ? "izquierdo" : "derecho"}
                                </div>

                                <div class="pupil-eye-status"
                                     data-status="${eye}"
                                     style="color:#f3c76c;font-size:13px;">
                                    Pendiente de explorar
                                </div>

                                <div class="pupil-eye-result"
                                     data-result="${eye}"
                                     style="
                                        color:#b9c9d8;
                                        font-size:12px;
                                        margin-top:8px;
                                     "></div>
                            </button>
                        `).join("")}

                    </div>

                    <div style="
                        max-width:750px;
                        margin:0 auto 18px;
                        padding:17px;
                        border-radius:12px;
                        background:#17232f;
                        border:1px solid #35495b;
                        color:#c6d5e2;
                        font-size:13px;
                        line-height:1.6;
                    ">
                        <strong style="color:#91caff;">Guía pupilar</strong>
                        <p style="margin:8px 0;">
                            <strong>Midriasis:</strong> pupila dilatada.
                            <strong>Miosis:</strong> pupila contraída.
                            <strong>Isocoria:</strong> pupilas de tamaño similar.
                            <strong>Anisocoria:</strong> pupilas de distinto tamaño.
                        </p>
                        <p style="margin:8px 0;">
                            <strong>Reactiva:</strong> se contrae ante la luz.
                            <strong>Hiporreactiva:</strong> responde lentamente o poco.
                            <strong>Arreactiva:</strong> no muestra respuesta observable.
                        </p>
                        <p style="margin:8px 0 0;">
                            El reflejo directo es la respuesta del ojo iluminado;
                            el consensual es la del ojo contrario. El defecto
                            pupilar aferente se valora alternando la luz entre
                            ambos ojos y comparando las respuestas.
                        </p>
                    </div>

                    <div id="pupil-final-result" style="
                        display:none;
                        background:linear-gradient(145deg,#1d3040,#17232f);
                        border:1px solid #476078;
                        border-radius:13px;
                        padding:20px;
                        margin-top:20px;
                    "></div>

                    <div id="pupil-instructions" style="
                        text-align:center;
                        color:#8295a9;
                        font-size:12px;
                        margin-top:15px;
                    ">
                        Completa ambos ojos para obtener la valoración conjunta.
                    </div>
                </div>

                <div id="pupil-game-screen" style="display:none;">

                    <div id="pupil-current-eye" style="
                        text-align:center;
                        color:#82c4ff;
                        font-weight:bold;
                        font-size:17px;
                        margin-bottom:10px;
                    "></div>

                    <p style="
                        text-align:center;
                        color:#c5ceda;
                        font-size:14px;
                    ">
                        Mueve la linterna y dirige el haz hacia el punto rojo.
                        Mantén la luz sobre él durante 2 segundos.
                    </p>

                    <div style="
                        background:#080d13;
                        border:1px solid #354354;
                        border-radius:13px;
                        overflow:hidden;
                        width:100%;
                        box-shadow:0 10px 35px rgba(0,0,0,.35);
                    ">
                        <canvas id="pupil-canvas"
                                width="900"
                                height="420"
                                style="
                                    display:block;
                                    width:100%;
                                    height:auto;
                                    cursor:none;
                                    touch-action:none;
                                "></canvas>
                    </div>

                    <div id="pupil-status" style="
                        text-align:center;
                        margin-top:15px;
                        font-size:15px;
                        color:#dce5f1;
                    ">Dirige la linterna hacia el ojo.</div>

                    <div style="
                        width:100%;
                        height:12px;
                        background:#303846;
                        border-radius:10px;
                        overflow:hidden;
                        margin-top:12px;
                    ">
                        <div id="pupil-progress" style="
                            width:0%;
                            height:100%;
                            background:linear-gradient(90deg,#23a96b,#63f0a3);
                            transition:width .05s linear;
                        "></div>
                    </div>

                    <div style="text-align:center;margin-top:15px;">
                        <button id="pupil-cancel" style="
                            background:#923b43;
                            color:white;
                            border:1px solid #c15c65;
                            border-radius:8px;
                            padding:10px 18px;
                            cursor:pointer;
                        ">Volver a selección</button>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(this.overlay);

        this.startScreen = this.overlay.querySelector("#pupil-start-screen");
        this.gameScreen = this.overlay.querySelector("#pupil-game-screen");
        this.canvas = this.overlay.querySelector("#pupil-canvas");
        this.ctx = this.canvas.getContext("2d");
        this.statusElement = this.overlay.querySelector("#pupil-status");
        this.progressElement = this.overlay.querySelector("#pupil-progress");
        this.currentEyeElement = this.overlay.querySelector("#pupil-current-eye");
        this.finalResultElement = this.overlay.querySelector("#pupil-final-result");
        this.eyeButtons = this.overlay.querySelectorAll(".pupil-eye-button");
    }

    // ==================================================
    // EVENTOS
    // ==================================================

    bindEvents() {
        this.eyeButtons.forEach(button => {
            button.addEventListener("click", () => {
                const eye = button.dataset.eye;
                if (!this.explored[eye]) this.selectEye(eye);
            });
        });

        this.overlay.querySelector("#pupil-close").addEventListener(
            "click",
            () => this.destroy(!this.completed)
        );

        this.overlay.querySelector("#pupil-cancel").addEventListener(
            "click",
            () => this.returnToStartScreen()
        );

        this.canvas.addEventListener("pointermove", event => {
            const rect = this.canvas.getBoundingClientRect();
            const scaleX = this.canvas.width / rect.width;
            const scaleY = this.canvas.height / rect.height;

            const mouseX = (event.clientX - rect.left) * scaleX;
            const mouseY = (event.clientY - rect.top) * scaleY;

            this.flashlight.x = Math.max(
                this.flashlight.minX,
                Math.min(this.flashlight.maxX, mouseX)
            );

            // Ángulo vertical más cerrado.
            this.flashlight.y = Math.max(
                this.eye.y - 35,
                Math.min(this.eye.y + 35, mouseY)
            );
        });
    }

    // ==================================================
    // SELECCIONAR OJO
    // ==================================================

    selectEye(eye) {
        if (this.destroyed || this.explored[eye]) return;

        this.selectedEye = eye;

        this.startScreen.style.display = "none";
        this.gameScreen.style.display = "block";

        this.currentEyeElement.textContent =
            eye === "left"
                ? "EXPLORANDO OJO IZQUIERDO"
                : "EXPLORANDO OJO DERECHO";

        this.generateTarget();

        this.aimTime = 0;
        this.lastFrameTime = performance.now();

        this.flashlight.x = 720;
        this.flashlight.y = this.eye.y;

        this.progressElement.style.width = "0%";
        this.statusElement.textContent = "Dirige el haz de luz hacia el punto rojo.";

        this.startLoop();
    }

    // ==================================================
    // GENERAR PUNTO
    // ==================================================

    generateTarget() {
        const angle = (Math.random() - 0.5) * 1.8;
        const minRadius = this.eye.radius * 0.48;
        const maxRadius = this.eye.radius * 0.72;

        const distance =
            minRadius + Math.random() * (maxRadius - minRadius);

        this.target = {
            x: this.eye.x + Math.cos(angle) * distance,
            y: this.eye.y + Math.sin(angle) * distance,
            radius: 7
        };
    }

    // ==================================================
    // BUCLE
    // ==================================================

    startLoop() {
        if (this.destroyed || this.completed) return;

        const loop = timestamp => {
            if (this.destroyed || this.completed) return;

            const deltaTime = Math.min(
                (timestamp - this.lastFrameTime) / 1000,
                0.05
            );

            this.lastFrameTime = timestamp;

            this.update(deltaTime);
            this.draw();

            if (
                !this.destroyed &&
                !this.completed &&
                this.gameScreen.style.display !== "none"
            ) {
                this.rafId = requestAnimationFrame(loop);
            }
        };

        this.rafId = requestAnimationFrame(loop);
    }

    stopLoop() {
        if (this.rafId !== null) {
            cancelAnimationFrame(this.rafId);
            this.rafId = null;
        }
    }

    // ==================================================
    // ACTUALIZACIÓN
    // ==================================================

    update(deltaTime) {
        this.raySegments = this.calculateRay();

        const targetReached = this.raySegments.some(segment =>
            this.segmentTouchesTarget(
                segment.start,
                segment.end,
                this.target
            )
        );

        if (targetReached) {
            this.aimTime += deltaTime;
            this.statusElement.textContent =
                "¡Bien! Mantén la luz sobre el punto rojo.";
            this.statusElement.style.color = "#62e5a0";
        } else {
            this.aimTime = 0;
            this.statusElement.textContent =
                "Dirige el haz de luz hacia el punto rojo.";
            this.statusElement.style.color = "#dce5f1";
        }

        const progress = Math.min(
            this.aimTime / this.requiredTime,
            1
        );

        this.progressElement.style.width = `${progress * 100}%`;

        if (this.aimTime >= this.requiredTime) {
            this.completeEye();
        }
    }

    // ==================================================
    // RAYO: ENTRADA REAL POR LA ABERTURA
    // ==================================================

    calculateRay() {
        const segments = [];

        const cx = this.eye.x;
        const cy = this.eye.y;
        const radius = this.eye.radius;

        // Dirección de la linterna hacia la abertura.
        const dx = this.aperture.x - this.flashlight.x;
        const dy = this.aperture.y - this.flashlight.y;

        const length = Math.hypot(dx, dy);

        if (length === 0) return segments;

        const direction = {
            x: dx / length,
            y: dy / length
        };

        // Vector desde la linterna al centro del ojo.
        const ox = this.flashlight.x - cx;
        const oy = this.flashlight.y - cy;

        // Intersección del rayo con la circunferencia.
        const b = 2 * (
            ox * direction.x +
            oy * direction.y
        );

        const c = ox * ox + oy * oy - radius * radius;
        const discriminant = b * b - 4 * c;

        if (discriminant < 0) return segments;

        const sqrtD = Math.sqrt(discriminant);

        const t1 = (-b - sqrtD) / 2;
        const t2 = (-b + sqrtD) / 2;

        // La primera intersección es la entrada al círculo.
        const entryDistance = Math.min(t1, t2);

        if (entryDistance <= 0) return segments;

        const entry = {
            x: this.flashlight.x + direction.x * entryDistance,
            y: this.flashlight.y + direction.y * entryDistance
        };

        // Comprobar que el rayo entra por la abertura derecha.
        const entryAngle = Math.atan2(
            entry.y - cy,
            entry.x - cx
        );

        const normalizedAngle = Math.abs(entryAngle);

        const apertureHalfAngle = 0.13;

        if (normalizedAngle > apertureHalfAngle) {
            return segments;
        }

        // El haz empieza justo dentro del ojo.
        let position = {
            x: entry.x + direction.x * 0.8,
            y: entry.y + direction.y * 0.8
        };

        let rayDirection = { ...direction };

        // Un máximo de un rebote.
        for (let bounce = 0; bounce <= this.maxBounces; bounce++) {
            const hit = this.findWallIntersection(
                position,
                rayDirection
            );

            if (!hit) break;

            segments.push({
                start: { ...position },
                end: { ...hit }
            });

            if (bounce >= this.maxBounces) break;

            // Normal de la pared en el punto de impacto.
            const nx = (hit.x - cx) / radius;
            const ny = (hit.y - cy) / radius;

            const dot =
                rayDirection.x * nx +
                rayDirection.y * ny;

            // Reflexión del haz.
            rayDirection = {
                x: rayDirection.x - 2 * dot * nx,
                y: rayDirection.y - 2 * dot * ny
            };

            const reflectedLength = Math.hypot(
                rayDirection.x,
                rayDirection.y
            ) || 1;

            rayDirection.x /= reflectedLength;
            rayDirection.y /= reflectedLength;

            // Desplazar el origen hacia el interior para evitar
            // detectar de nuevo el mismo punto de impacto.
            position = {
                x: hit.x - nx * 0.8,
                y: hit.y - ny * 0.8
            };
        }

        return segments;
    }

    findWallIntersection(position, direction) {
        const cx = this.eye.x;
        const cy = this.eye.y;
        const radius = this.eye.radius;

        const px = position.x - cx;
        const py = position.y - cy;

        const b = 2 * (
            px * direction.x +
            py * direction.y
        );

        const c = px * px + py * py - radius * radius;

        const discriminant = b * b - 4 * c;

        if (discriminant < 0) return null;

        const sqrtD = Math.sqrt(discriminant);

        const t1 = (-b - sqrtD) / 2;
        const t2 = (-b + sqrtD) / 2;

        // Queremos el siguiente impacto positivo.
        const validDistances = [t1, t2].filter(t => t > 1);

        if (validDistances.length === 0) return null;

        const distance = Math.min(...validDistances);

        return {
            x: position.x + direction.x * distance,
            y: position.y + direction.y * distance
        };
    }

    // ==================================================
    // DETECCIÓN DEL PUNTO
    // ==================================================

    segmentTouchesTarget(start, end, target) {
        const dx = end.x - start.x;
        const dy = end.y - start.y;

        const lengthSquared = dx * dx + dy * dy;
        if (!lengthSquared) return false;

        let t = (
            (target.x - start.x) * dx +
            (target.y - start.y) * dy
        ) / lengthSquared;

        t = Math.max(0, Math.min(1, t));

        const closestX = start.x + t * dx;
        const closestY = start.y + t * dy;

        return Math.hypot(
            target.x - closestX,
            target.y - closestY
        ) <= target.radius + 3;
    }

    // ==================================================
    // DIBUJO GENERAL
    // ==================================================

    draw() {
        const ctx = this.ctx;

        ctx.clearRect(0, 0, this.canvasWidth, this.canvasHeight);

        this.drawBackground();
        this.drawHead();
        this.drawEye();
        this.drawTarget();
        this.drawExternalBeam();
        this.drawInternalRay();
        this.drawFlashlight();
        this.drawInformation();
    }

    drawBackground() {
        const ctx = this.ctx;

        const gradient = ctx.createLinearGradient(0, 0, 0, 420);
        gradient.addColorStop(0, "#111b27");
        gradient.addColorStop(1, "#080d13");

        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 900, 420);

        ctx.strokeStyle = "rgba(130,170,210,.035)";
        ctx.lineWidth = 1;

        for (let x = 0; x < 900; x += 35) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, 420);
            ctx.stroke();
        }

        for (let y = 0; y < 420; y += 35) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(900, y);
            ctx.stroke();
        }

        ctx.fillStyle = "#83a4c2";
        ctx.font = "bold 13px Arial";
        ctx.fillText("EXPLORACIÓN OCULAR", 25, 30);
        ctx.fillText("LINTERNA CLÍNICA", 700, 30);
    }

    // ==================================================
    // CABEZA: PERFIL FACIAL REDISEÑADO
    // ==================================================

    drawHead() {
        const ctx = this.ctx;

        ctx.save();

        // Cuello.
        const neckGradient = ctx.createLinearGradient(230, 300, 360, 410);
        neckGradient.addColorStop(0, "#30485c");
        neckGradient.addColorStop(1, "#182735");

        ctx.fillStyle = neckGradient;
        ctx.beginPath();
        ctx.moveTo(190, 330);
        ctx.lineTo(340, 330);
        ctx.lineTo(375, 420);
        ctx.lineTo(160, 420);
        ctx.closePath();
        ctx.fill();

        // Contorno principal de cabeza.
        ctx.beginPath();
        ctx.moveTo(102, 390);
        ctx.bezierCurveTo(68, 340, 60, 170, 105, 95);
        ctx.bezierCurveTo(140, 35, 220, 22, 300, 42);
        ctx.bezierCurveTo(370, 58, 407, 105, 410, 155);

        // Frente, nariz y barbilla.
        ctx.bezierCurveTo(414, 180, 400, 193, 415, 211);
        ctx.bezierCurveTo(432, 229, 448, 235, 441, 247);
        ctx.bezierCurveTo(435, 256, 418, 256, 411, 259);
        ctx.bezierCurveTo(421, 273, 421, 284, 407, 292);
        ctx.bezierCurveTo(409, 326, 390, 350, 358, 363);
        ctx.lineTo(348, 405);
        ctx.lineTo(120, 405);
        ctx.closePath();

        const headGradient = ctx.createLinearGradient(100, 30, 430, 400);
        headGradient.addColorStop(0, "#526b80");
        headGradient.addColorStop(0.42, "#344c61");
        headGradient.addColorStop(1, "#1a2a39");

        ctx.fillStyle = headGradient;
        ctx.fill();

        ctx.strokeStyle = "#718ba1";
        ctx.lineWidth = 3;
        ctx.stroke();

        // Sombra lateral.
        ctx.beginPath();
        ctx.ellipse(175, 220, 90, 160, -0.08, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(7,15,24,.23)";
        ctx.fill();

        // Pelo / parte superior.
        ctx.beginPath();
        ctx.moveTo(102, 150);
        ctx.bezierCurveTo(90, 60, 165, 20, 245, 28);
        ctx.bezierCurveTo(330, 23, 392, 73, 408, 133);
        ctx.bezierCurveTo(350, 92, 286, 77, 220, 81);
        ctx.bezierCurveTo(160, 83, 123, 112, 102, 150);
        ctx.closePath();

        ctx.fillStyle = "#172431";
        ctx.fill();

        ctx.strokeStyle = "#4a6175";
        ctx.lineWidth = 2;
        ctx.stroke();

        // Oreja.
        ctx.beginPath();
        ctx.ellipse(105, 230, 23, 37, -0.08, 0, Math.PI * 2);
        ctx.fillStyle = "#2c4255";
        ctx.fill();
        ctx.strokeStyle = "#819bb0";
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(108, 230, 12, -1.2, 1.3);
        ctx.strokeStyle = "#8da6ba";
        ctx.lineWidth = 2;
        ctx.stroke();

        // Ceja por encima del ojo.
        ctx.beginPath();
        ctx.moveTo(132, 87);
        ctx.quadraticCurveTo(205, 55, 295, 88);
        ctx.strokeStyle = "#192937";
        ctx.lineWidth = 10;
        ctx.lineCap = "round";
        ctx.stroke();

        // Puente de la nariz.
        ctx.beginPath();
        ctx.moveTo(389, 166);
        ctx.quadraticCurveTo(399, 205, 431, 239);
        ctx.strokeStyle = "#8ba3b7";
        ctx.lineWidth = 3;
        ctx.stroke();

        // Boca.
        ctx.beginPath();
        ctx.moveTo(383, 291);
        ctx.quadraticCurveTo(402, 299, 421, 289);
        ctx.strokeStyle = "#9aabb9";
        ctx.lineWidth = 2;
        ctx.stroke();

        // Mentón.
        ctx.beginPath();
        ctx.moveTo(357, 344);
        ctx.quadraticCurveTo(390, 349, 407, 327);
        ctx.strokeStyle = "rgba(150,180,205,.35)";
        ctx.lineWidth = 2;
        ctx.stroke();

        // Luz de contorno.
        ctx.beginPath();
        ctx.moveTo(125, 120);
        ctx.quadraticCurveTo(160, 55, 240, 45);
        ctx.strokeStyle = "rgba(180,210,235,.22)";
        ctx.lineWidth = 4;
        ctx.stroke();

        ctx.restore();
    }

    // ==================================================
    // OJO
    // ==================================================

    drawEye() {
        const ctx = this.ctx;
        const { x, y, radius } = this.eye;

        // Cavidad ocular.
        ctx.save();

        ctx.beginPath();
        ctx.ellipse(x, y, radius + 16, radius + 12, 0, 0, Math.PI * 2);
        ctx.fillStyle = "#142332";
        ctx.fill();

        ctx.strokeStyle = "rgba(130,165,190,.35)";
        ctx.lineWidth = 5;
        ctx.stroke();

        // Interior.
        const gradient = ctx.createRadialGradient(
            x - 35, y - 40, 10,
            x, y, radius
        );

        gradient.addColorStop(0, "#506d80");
        gradient.addColorStop(.65, "#2c485c");
        gradient.addColorStop(1, "#142838");

        ctx.beginPath();
        ctx.arc(x, y, radius - 2, 0, Math.PI * 2);
        ctx.fillStyle = gradient;
        ctx.fill();

        // Textura fija para evitar parpadeos aleatorios.
        ctx.save();
        ctx.beginPath();
        ctx.arc(x, y, radius - 4, 0, Math.PI * 2);
        ctx.clip();

        for (let i = 0; i < 75; i++) {
            const angle = i * 2.399;
            const distance = (i / 75) * radius * .9;
            const px = x + Math.cos(angle) * distance;
            const py = y + Math.sin(angle) * distance;

            ctx.fillStyle = "rgba(160,200,225,.09)";
            ctx.fillRect(px, py, 2, 2);
        }

        ctx.restore();

        // Iris decorativo.
        ctx.beginPath();
        ctx.arc(x, y, 65, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(140,190,215,.3)";
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(x, y, 43, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(150,205,225,.2)";
        ctx.lineWidth = 2;
        ctx.stroke();

        // Abertura derecha.
        ctx.beginPath();
        ctx.arc(x, y, radius, 0.09, Math.PI * 2 - 0.09);
        ctx.strokeStyle = "#c5d9e7";
        ctx.lineWidth = 7;
        ctx.shadowColor = "rgba(130,190,230,.4)";
        ctx.shadowBlur = 12;
        ctx.stroke();
        ctx.shadowBlur = 0;

        ctx.beginPath();
        ctx.moveTo(this.aperture.x - 2, y - 13);
        ctx.lineTo(this.aperture.x - 2, y + 13);
        ctx.strokeStyle = "#ffe08a";
        ctx.lineWidth = 5;
        ctx.shadowColor = "#ffe08a";
        ctx.shadowBlur = 15;
        ctx.stroke();
        ctx.shadowBlur = 0;

        ctx.restore();
    }

    // ==================================================
    // PUNTO ROJO
    // ==================================================

    drawTarget() {
        if (!this.target) return;

        const ctx = this.ctx;
        const pulse = 1 + Math.sin(performance.now() / 160) * .12;

        ctx.save();

        ctx.beginPath();
        ctx.arc(
            this.target.x,
            this.target.y,
            this.target.radius * pulse,
            0,
            Math.PI * 2
        );

        ctx.fillStyle = "#ff3030";
        ctx.shadowColor = "#ff3030";
        ctx.shadowBlur = 20;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(this.target.x, this.target.y, 2, 0, Math.PI * 2);
        ctx.fillStyle = "#fff";
        ctx.fill();

        ctx.restore();
    }

    // ==================================================
    // HAZ EXTERIOR
    // ==================================================

    drawExternalBeam() {
        const ctx = this.ctx;
        const dx = this.aperture.x - this.flashlight.x;
        const dy = this.aperture.y - this.flashlight.y;
        const angle = Math.atan2(dy, dx);
        const length = Math.hypot(dx, dy);

        ctx.save();

        const gradient = ctx.createLinearGradient(
            this.flashlight.x,
            this.flashlight.y,
            this.aperture.x,
            this.aperture.y
        );

        gradient.addColorStop(0, "rgba(255,235,150,0)");
        gradient.addColorStop(.65, "rgba(255,235,150,.08)");
        gradient.addColorStop(1, "rgba(255,240,170,.55)");

        ctx.beginPath();
        ctx.moveTo(this.flashlight.x, this.flashlight.y);
        ctx.lineTo(
            this.flashlight.x + Math.cos(angle - .075) * length,
            this.flashlight.y + Math.sin(angle - .075) * length
        );
        ctx.lineTo(
            this.flashlight.x + Math.cos(angle + .075) * length,
            this.flashlight.y + Math.sin(angle + .075) * length
        );
        ctx.closePath();
        ctx.fillStyle = gradient;
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(this.flashlight.x, this.flashlight.y);
        ctx.lineTo(this.aperture.x, this.aperture.y);
        ctx.strokeStyle = "rgba(255,239,170,.75)";
        ctx.lineWidth = 2;
        ctx.shadowColor = "#ffe88a";
        ctx.shadowBlur = 9;
        ctx.stroke();

        ctx.restore();
    }

    // ==================================================
    // HAZ INTERIOR
    // ==================================================

    drawInternalRay() {
        const ctx = this.ctx;
        if (!this.raySegments.length) return;

        ctx.save();

        ctx.lineWidth = 3;
        ctx.strokeStyle = "#ffe88a";
        ctx.shadowColor = "#ffe88a";
        ctx.shadowBlur = 13;
        ctx.lineCap = "round";

        this.raySegments.forEach(segment => {
            ctx.beginPath();
            ctx.moveTo(segment.start.x, segment.start.y);
            ctx.lineTo(segment.end.x, segment.end.y);
            ctx.stroke();
        });

        // Entrada luminosa.
        const glow = ctx.createRadialGradient(
            this.aperture.x,
            this.aperture.y,
            1,
            this.aperture.x,
            this.aperture.y,
            24
        );

        glow.addColorStop(0, "rgba(255,245,190,.75)");
        glow.addColorStop(1, "rgba(255,245,190,0)");

        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(
            this.aperture.x,
            this.aperture.y,
            24,
            0,
            Math.PI * 2
        );
        ctx.fill();

        // Punto de rebote.
        if (this.raySegments.length > 1) {
            const hit = this.raySegments[0].end;

            ctx.beginPath();
            ctx.arc(hit.x, hit.y, 4, 0, Math.PI * 2);
            ctx.fillStyle = "#fff4b8";
            ctx.fill();
        }

        ctx.restore();
    }

    // ==================================================
    // LINTERNA
    // ==================================================

    drawFlashlight() {
        const ctx = this.ctx;

        const dx = this.aperture.x - this.flashlight.x;
        const dy = this.aperture.y - this.flashlight.y;
        const angle = Math.atan2(dy, dx);

        ctx.save();
        ctx.translate(this.flashlight.x, this.flashlight.y);
        ctx.rotate(angle);

        // Sombra.
        ctx.fillStyle = "rgba(0,0,0,.4)";
        ctx.fillRect(-15, -14, 105, 30);

        // Mango.
        const body = ctx.createLinearGradient(0, -13, 0, 13);
        body.addColorStop(0, "#e5ebf0");
        body.addColorStop(.25, "#8c9cab");
        body.addColorStop(.6, "#536578");
        body.addColorStop(1, "#263748");

        ctx.fillStyle = body;
        ctx.beginPath();
        ctx.roundRect(-5, -12, 72, 24, 5);
        ctx.fill();

        // Estrías.
        ctx.strokeStyle = "rgba(20,30,40,.65)";
        ctx.lineWidth = 2;

        for (let x = 5; x < 48; x += 9) {
            ctx.beginPath();
            ctx.moveTo(x, -10);
            ctx.lineTo(x, 10);
            ctx.stroke();
        }

        // Tapa trasera.
        ctx.fillStyle = "#35485a";
        ctx.beginPath();
        ctx.roundRect(-13, -14, 10, 28, 3);
        ctx.fill();

        // Cabezal.
        ctx.fillStyle = "#c8d3dd";
        ctx.beginPath();
        ctx.moveTo(63, -17);
        ctx.lineTo(78, -13);
        ctx.lineTo(78, 13);
        ctx.lineTo(63, 17);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = "#f3f6f8";
        ctx.lineWidth = 2;
        ctx.stroke();

        // Cristal.
        const glass = ctx.createLinearGradient(76, -10, 82, 10);
        glass.addColorStop(0, "#fffde2");
        glass.addColorStop(.5, "#ffe88a");
        glass.addColorStop(1, "#e0a83b");

        ctx.fillStyle = glass;
        ctx.fillRect(77, -10, 5, 20);

        ctx.fillStyle = "rgba(255,255,255,.9)";
        ctx.fillRect(78, -8, 2, 5);

        ctx.restore();
    }

    // ==================================================
    // INFORMACIÓN
    // ==================================================

    drawInformation() {
        const ctx = this.ctx;

        ctx.fillStyle = "#b8c9d9";
        ctx.font = "13px Arial";

        ctx.fillText(
            `Rebotes máximos: ${this.maxBounces}`,
            22,
            395
        );

        ctx.textAlign = "right";
        ctx.fillText(
            `Tiempo: ${this.aimTime.toFixed(1)} / ${this.requiredTime}s`,
            875,
            395
        );

        ctx.textAlign = "left";
    }

    // ==================================================
    // COMPLETAR OJO
    // ==================================================

    completeEye() {
        if (!this.selectedEye || this.explored[this.selectedEye]) return;

        this.stopLoop();

        const eye = this.selectedEye;

        this.results[eye] = {
            ...this.patientProfile[eye]
        };

        this.explored[eye] = true;

        this.updateEyeCards();

        this.gameScreen.style.display = "none";
        this.startScreen.style.display = "block";

        this.selectedEye = null;

        if (this.explored.left && this.explored.right) {
            this.completed = true;
            this.showFinalResult();
        }
    }

    // ==================================================
    // TARJETAS
    // ==================================================

    updateEyeCards() {
        ["left", "right"].forEach(eye => {
            const status = this.overlay.querySelector(
                `[data-status="${eye}"]`
            );

            const result = this.overlay.querySelector(
                `[data-result="${eye}"]`
            );

            const button = this.overlay.querySelector(
                `.pupil-eye-button[data-eye="${eye}"]`
            );

            if (!this.explored[eye]) {
                status.textContent = "Pendiente de explorar";
                status.style.color = "#f3c76c";
                return;
            }

            const pupil = this.results[eye];

            status.textContent = "✓ Exploración completada";
            status.style.color = "#65e4a0";

            result.textContent = `${pupil.size} · ${pupil.reaction}`;

            button.style.borderColor = "#42c987";
            button.style.background =
                "linear-gradient(145deg,#1e4038,#172e2b)";
            button.style.cursor = "default";
            button.style.opacity = ".95";
        });

        const bothCompleted =
            this.explored.left && this.explored.right;

        this.overlay.querySelector("#pupil-instructions").textContent =
            bothCompleted
                ? "Exploración bilateral completada."
                : "Selecciona el otro ojo para terminar la exploración.";
    }

    // ==================================================
    // RESULTADO FINAL
    // ==================================================

    showFinalResult() {
        const left = this.results.left;
        const right = this.results.right;

        const sameSize = left.diameter === right.diameter;

        const sizeClassification = sameSize
            ? "Isocoria"
            : "Anisocoria";

        const leftReactive = left.reaction === "Reactiva";
        const rightReactive = right.reaction === "Reactiva";

        let reactionClassification;

        if (leftReactive && rightReactive) {
            reactionClassification = "Ambas reactivas";
        } else if (
            left.reaction === "Arreactiva" &&
            right.reaction === "Arreactiva"
        ) {
            reactionClassification = "Ambas arreactivas";
        } else if (
            left.reaction === "Hiporreactiva" &&
            right.reaction === "Hiporreactiva"
        ) {
            reactionClassification = "Ambas hiporreactivas";
        } else {
            reactionClassification = "Respuesta pupilar asimétrica";
        }

        const reactionExplanation =
            leftReactive && rightReactive
                ? "Las dos pupilas presentan respuesta a la luz."
                : left.reaction === "Arreactiva" ||
                  right.reaction === "Arreactiva"
                    ? "Al menos una pupila no presenta respuesta observable."
                    : "La respuesta a la luz es lenta o reducida.";

        this.finalResultElement.innerHTML = `
            <div style="
                color:#72c5ff;
                font-size:11px;
                font-weight:bold;
                letter-spacing:2px;
                margin-bottom:8px;
            ">RESULTADO DE LA EXPLORACIÓN</div>

            <h3 style="
                margin:0 0 15px;
                font-size:22px;
                color:#fff;
            ">${this.patientProfile.name}</h3>

            <div style="
                display:grid;
                grid-template-columns:repeat(2,minmax(0,1fr));
                gap:12px;
                margin-bottom:15px;
            ">
                <div style="
                    background:#26394b;
                    padding:13px;
                    border-radius:9px;
                ">
                    <div style="font-size:11px;color:#a8bed2;">TAMAÑO</div>
                    <strong style="font-size:17px;">${sizeClassification}</strong>
                    <div style="font-size:12px;color:#c3d0dc;margin-top:5px;">
                        ${sameSize
                            ? "Las pupilas tienen un diámetro similar."
                            : "Las pupilas presentan distinto diámetro."}
                    </div>
                </div>

                <div style="
                    background:#26394b;
                    padding:13px;
                    border-radius:9px;
                ">
                    <div style="font-size:11px;color:#a8bed2;">REACCIÓN A LA LUZ</div>
                    <strong style="font-size:17px;">${reactionClassification}</strong>
                    <div style="font-size:12px;color:#c3d0dc;margin-top:5px;">
                        ${reactionExplanation}
                    </div>
                </div>
            </div>

            <div style="
                background:#17232f;
                border-left:3px solid #69baff;
                border-radius:7px;
                padding:13px;
                margin-bottom:15px;
            ">
                <strong style="color:#9ed2ff;">Interpretación clínica</strong>
                <p style="
                    margin:7px 0 0;
                    line-height:1.55;
                    color:#d0dbe6;
                    font-size:13px;
                ">${this.patientProfile.explanation}</p>
            </div>

            <div style="
                background:#253344;
                border-radius:8px;
                padding:12px;
                color:#cbd8e4;
                font-size:12px;
                line-height:1.5;
            ">
                <strong>Recuerda:</strong>
                el reflejo directo es la contracción de la pupila iluminada;
                el consensual es la contracción de la pupila contraria.
                El defecto pupilar aferente se estudia alternando la luz
                entre ambos ojos y comparando sus respuestas.
            </div>

            <p style="
                color:#8298ac;
                font-size:11px;
                margin:12px 0 0;
                line-height:1.5;
            ">
                Resultado educativo simulado. No constituye un diagnóstico
                médico y debe interpretarse junto con el contexto clínico.
            </p>
        `;

        this.finalResultElement.style.display = "block";

        this.onComplete({
            left: this.results.left,
            right: this.results.right,
            profile: this.patientProfile.id,
            success: true
        });
    }

    // ==================================================
    // VOLVER A SELECCIÓN
    // ==================================================

    returnToStartScreen() {
        this.stopLoop();

        this.gameScreen.style.display = "none";
        this.startScreen.style.display = "block";

        this.selectedEye = null;
        this.aimTime = 0;
        this.raySegments = [];

        this.progressElement.style.width = "0%";
        this.statusElement.textContent = "Dirige la linterna hacia el ojo.";

        if (!this.completed) this.updateEyeCards();
    }

    // ==================================================
    // CERRAR
    // ==================================================

    destroy(cancelled = false) {
        if (this.destroyed) return;

        this.destroyed = true;
        this.stopLoop();

        if (this.overlay) this.overlay.remove();

        if (cancelled && !this.completed) {
            this.onCancel();
        }
    }
}

window.PupillaryLightMinigame = PupillaryLightMinigame;
