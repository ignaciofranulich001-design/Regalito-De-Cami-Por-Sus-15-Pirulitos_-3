/* ============================================================
   main.js — Consolidado y limpio
   Contiene:
    - AudioManager (simple y seguro)
    - SpritePlayer (control de latido y apertura)
    - Lógica Página1 (botones, flash)
    - window.showPage2 (página 2)
    - Bloques dinámicos (startBlocks)
    - ARG (activar efectos si no hay música)
   ============================================================ */

(function () {
    "use strict";

    /* -------------------------
       Helpers DOM
    ------------------------- */
    const $ = id => document.getElementById(id);
    const q = sel => document.querySelector(sel);
    const qAll = sel => Array.from(document.querySelectorAll(sel));

    /* -------------------------
       AudioManager
       - play(name, opts)
       - flags para controlar si el usuario activó música
    ------------------------- */
    const AudioManager = (function () {
        const audios = {
            sndCute: $("sndCute"),
            transition1: $("transition1"),
            popcora: $("popcora"),
            transition2: $("transition2"),
            sndClick: $("sndClick")
        };

        function safePlay(a, time = 0, vol = 1) {
            if (!a) return;
            try {
                a.currentTime = time;
            } catch (e) { /* ignore */ }
            try {
                a.volume = vol;
            } catch (e) { /* ignore */ }
            const p = a.play();
            if (p && p.then) p.catch(() => {});
        }

        return {
            play(name, opts = {}) {
                const a = audios[name];
                if (!a) return;
                safePlay(a, opts.time || 0, typeof opts.vol === "number" ? opts.vol : 1);
            },
            getAudio(name) { return audios[name]; }
        };
    })();

    /* -------------------------
       SpritePlayer
       - Encapsula animación "latido" y secuencia de apertura
       - Recibe spriteSheet (img src) y canvas element
       - Emite callbacks en milestones (frame7, end)
    ------------------------- */
    function SpritePlayer(opts) {
        // opts: { canvas, spriteSrc, frameW, frameH, totalFrames, loopFrames }
        this.canvas = opts.canvas;
        this.ctx = this.canvas.getContext("2d");
        this.sprite = new Image();
        this.sprite.src = opts.spriteSrc;
        this.FRAME_W = opts.frameW;
        this.FRAME_H = opts.frameH;
        this.TOTAL_FRAMES = opts.totalFrames;
        this.LOOP_FRAMES = opts.loopFrames;

        this._beatRunning = false;
        this._beatRaf = null;
        this._currentFrame = 0;
        this._lastBeat = 0;

        // callbacks
        this.onFrame7 = opts.onFrame7 || function () {};
        this.onEnd = opts.onEnd || function () {};
    }

    SpritePlayer.prototype.startBeat = function () {
        this._beatRunning = true;
        this._currentFrame = 0;
        this._lastBeat = 0;
        const loop = (ts) => {
            if (!this._beatRunning) return;
            if (!this._lastBeat) this._lastBeat = ts;
            const elapsed = ts - this._lastBeat;
            if (elapsed >= 333) {
                const f = this._currentFrame % this.LOOP_FRAMES;
                this.ctx.clearRect(0,0,this.canvas.width,this.canvas.height);
                this.ctx.drawImage(this.sprite, f * this.FRAME_W, 0, this.FRAME_W, this.FRAME_H, 0, 0, this.canvas.width, this.canvas.height);
                this._currentFrame++;
                this._lastBeat = ts;
            }
            this._beatRaf = requestAnimationFrame(loop);
        };
        this._beatRaf = requestAnimationFrame(loop);
    };

    SpritePlayer.prototype.stopBeat = function () {
        this._beatRunning = false;
        if (this._beatRaf) cancelAnimationFrame(this._beatRaf);
    };

    SpritePlayer.prototype.playOpeningSequence = function () {
        // Returns a promise that resolves when sequence finishes.
        return new Promise((resolve) => {
            let frame = 0;
            let loops = 0;
            let openingPhase = false;
            let last = 0;
            const ctx = this.ctx;
            const canvas = this.canvas;
            const FRAME_W = this.FRAME_W;
            const FRAME_H = this.FRAME_H;
            const sprite = this.sprite;
            const self = this;

            function step(ts) {
                if (!last) last = ts;
                const elapsed = ts - last;
                let needed;
                if (!openingPhase) needed = 400;
                else if (frame >= 7) needed = 500;
                else needed = 300;

                if (elapsed >= needed) {
                    ctx.clearRect(0,0,canvas.width,canvas.height);
                    ctx.drawImage(sprite, FRAME_W * frame, 0, FRAME_W, FRAME_H, 0, 0, canvas.width, canvas.height);
                    last = ts;

                    // milestone: frame 7 first time
                    if (openingPhase && frame === 7) {
                        // small guard to avoid double-calls (the caller may also track)
                        try { self.onFrame7(); } catch (e) {}
                    }

                    if (!openingPhase) {
                        frame++;
                        if (frame > 3) {
                            frame = 0;
                            loops++;
                        }
                        if (loops === 1) {
                            openingPhase = true;
                            frame = 4;
                        }
                    } else {
                        frame++;
                        if (frame > (self.TOTAL_FRAMES - 1)) {
                            try { self.onEnd(); } catch (e) {}
                            resolve();
                            return;
                        }
                    }
                }
                requestAnimationFrame(step);
            }
            requestAnimationFrame(step);
        });
    };

    /* -------------------------
       Página 1 — main flow
    ------------------------- */
    (function initPage1() {
        const btnCami = $("btnCami");
        const spriteContainer = $("sprite-container");
        const spriteCanvas = $("spriteCanvas");
        const flash = $("flash");
        const btnHeart = $("btnHeart");
        const popWrapper = $("popWrapper");
        const megaFlash = $("megaFlash");
        const stage = document.getElementById("stage");
        const stars = $("stars");

        let triggeredFlash7 = false;

        // Prepare sprite player instance (but load on demand)
        const spritePlayer = new SpritePlayer({
            canvas: spriteCanvas,
            spriteSrc: "img/spritesheet.png",
            frameW: 720,
            frameH: 720,
            totalFrames: 10,
            loopFrames: 4,
            onFrame7: function () {
                if (triggeredFlash7) return;
                triggeredFlash7 = true;
                megaFlash.style.transition = "opacity 0.8s ease-out";
                megaFlash.style.opacity = "1";
                setTimeout(() => megaFlash.style.opacity = "0", 3300);
                // showPage2 será invocado más tarde cuando la secuencia termine, o aquí si prefieres.
            },
            onEnd: function () {
                // seguridad: cuando todo termine aseguramos que se muestre page2
                if (typeof window.showPage2 === "function") {
                    window.showPage2();
                }
            }
        });

        // When "Soy Cami" clicked
        btnCami?.addEventListener("click", () => {
            document.body.classList.add("zooming");

            // flash rápido
            setTimeout(() => flash.style.opacity = "1", 300);

            // show sprite container and play transition sound
            setTimeout(() => {
                spriteContainer.style.display = "block";
                AudioManager.play("transition1", { vol: 0.8 });
            }, 1);

            setTimeout(() => {
                spriteContainer.style.display = "block";
                AudioManager.play("sndCute");
            }, 430);

            // ensure sprite image is ready
            const img = spritePlayer.sprite;
            function onSpriteReady() {
                spritePlayer.startBeat();
            }
            if (img.complete) onSpriteReady();
            else {
                // try using decode() where available
                img.decode?.().then(onSpriteReady).catch(onSpriteReady);
                img.onload = onSpriteReady;
            }
        });

        // Heart inside sprite (click to open)
        btnHeart?.addEventListener("click", () => {
            // prevent double clicks
            btnHeart.disabled = true;

            spritePlayer.stopBeat();
            popWrapper.classList.add("card-pop");
            setTimeout(() => popWrapper.classList.remove("card-pop"), 350);

            // sonido pop y flash
            setTimeout(() => AudioManager.play("popcora", { vol: 0.4 }), 1);
            flash.style.opacity = "1";
            setTimeout(() => flash.style.opacity = "0", 2000);

            // sound transition to page2 (after a bit)
            setTimeout(() => AudioManager.play("transition2", { vol: 0.8 }), 2000);

            // play opening sequence and rely on callbacks to showPage2
            spritePlayer.playOpeningSequence().then(() => {
                // fallback: if onEnd didn't trigger showPage2, ensure it
                if (typeof window.showPage2 === "function") {
                    window.showPage2();
                }
            });
        });

    })();

    /* -------------------------
       Página 2 (showPage2, welcome, blocks, ARG)
       Exponemos window.showPage2 y window.startBlocks y window.page2MusicOn
    ------------------------- */
    (function initPage2() {
        let page2Started = false;

        // Blocks data (exposed to window to be trivially editable)
        window.page2Blocks = [
{
    capa: 1,
    id: 1,
    html: `
        <div style="
            width: 100%;
            overflow-x: auto;
            text-align: center;
            padding-bottom: 20px;
        ">
            <img src="img/felizcumpleaños.png"
                 alt="Feliz cumpleaños"
                 style="
                     width:15cm;
                     height:9cm;
                     display:block;
                     margin: 0 auto;
                 ">
        </div>

        <p>
            Hola mi vida entera, te dedico esta carta como un pequeño recordatorio de cuanto te amo..,
            Son demasiadas cosas inexplicables las que siento por tí, pero intentaré expresar
            lo mejor posible una pequeña parte de mi amor hacía tí en esta cartita.
        </p>
    `
},


{ 
    capa: 1, 
    id: 2, 
    html: `
        <div style="position: relative; text-align: justify;">

            <!-- TEXTO ARRIBA -->
            <p style="margin-bottom: 25px;">
                Wow.. ya tienes 15 años mi amor, el tiempo ha pasado realmente rapido..<br><br>

                A veces.. da pena mirar atrás y darnos cuenta de todo lo que se ha vivido siendo pequeños..
                las risas que nos generaba cualquier cosa, los miedos y aquellas malas experiencias que nos hicieron crecer,
                esos momentos en los que se era feliz sin saber.<br><br>

                Es memorable el tiempo que teníamos al ser niños, la libertad que teníamos,
                el salir a jugar, ya sea solo o con amigos, inventar cada tipo de juego con tal de pasarla bien..<br><br>

            </p>
            </div>

        </div>
            `
},
{
    capa: 1,
    id: 3,
    html: `
        <div style="position: relative; text-align: justify;">

            <!-- Texto del bloque 3 -->
            <p style="margin-bottom: 25px;">

                Al final de cuentas, todas esas experiencias quedaron en el pasado, viven en nuestra memoria..
                Pero que con tan solo recordarlo siguen siendo muy valiosas.<br><br>

                Esa etapa de nuestra vida fue la que finalmente nos terminó en gran parte
                formando como personas, y sé que en tu caso fue una etapa de mucho aprendizaje,
                de muchas risas, que de igual manera muchos momentos tristes.. <br><br>
                pero amor, todo eso al final de cuentas terminó siendo la base
                para la persona de la que te has convertido y en la que te seguirás convirtiendo..
            </p>
        </div>
    `
},
{
    capa: 1,
    id: 4,
    html: `
        <div style="position: relative; text-align: justify;">

            <!-- Texto del bloque 4 -->
            <p>
                Y ahora, al mirarte cariño, no solo veo a la pequeña niña que en algun 
                momento fuiste, si no que tambien veo a la maravillosa persona que estas 
                llegando a ser.<br><br>

                Yo, al ser uno de los individuos que te han visto crecer (en parte), no sabes 
                lo bonito que ha sido estar presente desde tu niñez, la cual se emocionaba con apenas
                decir "Te amo" y hasta ahora, cuando ya hemos decidido un futuro juntos.
            </p>

            <!-- Imagen al medio-derecha, flotando -->
            <img src="img/grandepopo.png"
                 alt="imagen"
                 style="
                    float: left;
                    width: 15cm;         /* AJUSTA AQUÍ EL TAMAÑO COMO QUIERAS */
                    height: auto;        /* mantiene proporción 674x456 */
                    object-fit: contain; /* no recorta la imagen */
                    margin: 10px 0 10px 25px;
                    border-radius: 12px;
                 ">

            <!-- Limpiar float -->
            <div style="clear: both;"></div>

        </div>
    `
},

{
    capa: 1,
    id: 5,
    html: `
        <div style="position: relative; text-align: center;">

            <!-- Imagen arriba, centrada -->
            <img src="img/comoo.png"
                 alt="imagen"
                 style="
                    width: 15cm;        /* AJUSTA EL TAMAÑO COMO QUIERAS */
                    height: auto;       /* mantiene proporción 1280x720 */
                    object-fit: contain;
                    margin-bottom: 25px;
                    border-radius: 12px;
                 ">

            <!-- Texto del bloque 5 -->
            <p style="text-align: justify;">
                Mi amor, en estos ultimos 2 meses y medio, no sabes cuanto has cambiado la manera
                en la que son mis días.., desde el primer minuto en la mañana hasta el ultimo segundo
                antes de dormir, todo se siente tan bien sabiendo de que estás tu..
            </p>

        </div>
        `
},
{
    capa: 1,
    id: 6,
    html: `
        <div style="position: relative; text-align: justify;">

            <p>
                Me despierto pensando en ti, en el dia me pongo a pensar en lo afortunado y lo inmensamente
                agradecido de tenerte a ti, y cada cosa que hago siempre se vuelve un poco mas especial,
                como que se le añade un brillo.., porque de alguna manera siempre estas presente en mí y en mis pensamientos.
                <br><br>
                Has convertido mis rutinas simples en momentos que espero con muchas ganas, y noches anteriormente
                normales en instantes en los que agradezco el tenerte a mi lado.
            </p>

        </div>
    `
},
{
    capa: 1,
    id: 7,
    html: `
        <div style="position: relative; text-align: justify;">

            <p>
                Eres lo que siempre soñé pero en su momento nunca me había atrevido a pensar, no por temor,
                si no que por que realmente dudaba si era posible un amor como el que tenemos ahora,
                un amor tan leal, tan confiable, tan sincero..
                <br><br>
                Eres mi niña, mi princesita, realmente adoro conectar con tu niña interna, adoro saber que te hago bien,
                adoro que tengas tanta confianza conmigo, adoro todo lo que sea relacionado contigo..
                <br><br>
                Me siento completamente conectado contigo, siento que genuinamente somos iguales,
                y que de diferencia tan solo tenemos la nacionalidad y el genero.
            </p>

        </div>
    `
},
{
    capa: 1,
    id: 8,
    html: `
        <div style="position: relative; text-align: justify;">

            <p>
                Enserio que me haces sentir feliz, me haces sentir espectacular cuando hablamos,
                y no es solo tu manera en la que te comunicas conmigo, si no que también es tu hermosa voz..,
                amor, me encanta tu voz, me encanta cuando me hablas cariñosa, cuando me hablas bajito,
                cuando me hablas somnolienta, cuando me hablas recién despierta, ADORO tu voz.
                <br><br>
                Tu voz me tranquiliza, tu voz me hace sentir especial, tu voz me calma en los malos momentos.
                No te miento cuando te digo que me hables bonito cuando estoy triste, porque aparte de lo bonito
                que me hablas, es tu voz la que en gran medida me logra satisfacer.
                <br><br>
                Tu voz es mi inspiración, <b>TÚ</b> eres mi inspiración a seguir en lo que sea,
                <b>TÚ</b> me encantas amor..
            </p>

        </div>
    `
},
{
    capa: 1,
    id: 9,
    html: `
        <div style="position: relative; text-align: justify;">

            <p>
                Princesa, no sabes realmente la magnitud en la que te amo..<br><br>

                Nunca he amado a otra persona de la misma forma en la que te he amado a ti, 
                y te aseguro que así será por siempre.<br>
                Nadie está a tu nivel.<br>
                Eres lo más importante para mí y siempre lo serás.<br><br>

                Pero desde que estuviste en mi vida en 2024, genuinamente no te he podido soltar..<br><br>

                No solo terminé dependiendo emocionalmente de ti, sino que realmente terminé obsesionado 
                desde esa vez.<br>
                Y esa grave obsesión.., junto con esa fuerte dependencia, a día de hoy siguen más fuertes que nunca.<br><br>

                Lo eres todo para mí.
            </p>

        </div>
    `
},
{
    capa: 1,
    id: 10,
    html: `
        <div style="position: relative; text-align: justify;">

            <p>
                Sabes?, me siento seguro al expresar mis sentimientos cuando es contigo.
                <br><br>
                Tu eres con quien puedo soltar todo lo que siento (aunque hayan sido poquitas las veces lol)
                Pero aunque hayan sido pocas las veces, tú siempre has estado para mí, para estar conmigo en
                esas situaciones, por lo que quiero expresar nuevamente las gracias.
                <br><br><br>
                Siempre estaré para ti en todo lo que necesites, ya sea en un favor o que directamente te sientas mal,
                no importa cuán mal te sientas, si es algo horrible, no importa.
            </p>

        </div>
    `
},
{
    capa: 2,
    id: 11,
    html: `
        <div style="position: relative; text-align: justify;">

            <p>
                Porque mi amor, yo SIEMPRE estaré en todo lo que necesites, ¿sí?,
                siempre estaré para ti, en las buenas y en las malas, siempre estaré contigo,
                siempre te acompañaré en todo, soy tu mejor amigo, soy tu novio,
                soy tu futuro esposo, preciosa..
                <br><br>
                Cuando se sienta mal, tenga ganas de llorar, no se limite a llorar sola,
                no quiero que sienta que usted es un estorbo, una carga o algo similar, ¿sí amor?
                <br><br>
                Yo quiero tu bienestar, tu felicidad a toda costa, siempre daré lo mejor de mí
                para que te sientas agusto, siempre estaré para ti mi amor, y te lo vuelvo a decir..
                <br><br>
                Eres mi amada, mi futura esposa, la madre de mis hijos, eres el rayo de sol cuando siento frío,
                eres la calidez de mi manta cuando me siento resfriado, eres la hermosa estrella fugaz que veo pasar
                en el cielo después de un día malo, eres la luz de la luna durante un día oscuro, eres mi salvación emocional,
                eres con la que quiero estar durante el resto de mi existencia en este mundo, eres única.
                <strong>eres TODO PARA MÍ.</strong>
                <br><br>
                Cuando te sientes apenada, triste.. no es un problema para mí el estar contigo, no es una carga el estar ahí,
                apoyándote en todo.
                <br><br>
                Mi amor, tú eres mi prioridad, eres la que más importa, te puedo PROMETER,
                <strong>CON TODO MI CORAZÓN</strong>,
                que no hay NADIE, ABSOLUTAMENTE NADIE como tú.
            </p>

        </div>

        <button class="next-block-btn">Desplegar</button>
    `
},

{
    capa: 3,
    id: 12,
    html: `
        <p>La luz cálida muere...</p>

        <!-- Sprite Ojo -->
        <div class="ojo-wrapper" style="text-align:center; margin-top:40px;">
            <canvas id="ojo-canvas" width="720" height="720" style="width:320px; height:320px;"></canvas>
        </div>
    `
}
        ];

        // expose startBlocks
        let currentBlock = 0;
        const container = $("page2-blocks-container");

        function loadNextBlock() {
            const blockData = window.page2Blocks[currentBlock];
            if (!blockData) return;

            const block = document.createElement("div");
            block.classList.add("page2-block", `capa${blockData.capa}`);
            block.innerHTML = `
                ${blockData.html}
                <button class="next-block-btn">Desplegar</button>
            `;
            container.appendChild(block);

            // reveal animation
            setTimeout(() => block.classList.add("visible"), 50);

            const btn = block.querySelector(".next-block-btn");
            btn.addEventListener("click", () => {
                AudioManager.play("sndClick", { vol: 0.8 });

                btn.remove(); // ⬅️ ESTA ES LA LÍNEA NUEVA

                currentBlock++;
                loadNextBlock  ();
                setTimeout(() => {
                    const next = block.nextElementSibling;
                    if (next) next.scrollIntoView({ behavior: "smooth" });
                }, 200);
            });
        }

        window.startBlocks = function () {
            currentBlock = 0;
            if (container) container.innerHTML = "";
            loadNextBlock();
        };

        // showPage2: expone la bienvenida y el proceso de revelar la carta
        window.showPage2 = function () {
            if (page2Started) return;
            page2Started = true;

            // hide page1 obvious elements
            const cont = document.querySelector(".container");
            if (cont) cont.style.display = "none";
            qAll(".heart").forEach(h => h.style.display = "none");
            const spriteCont = $("sprite-container");
            if (spriteCont) spriteCont.style.display = "none";
            const stars = $("stars");
            if (stars) stars.style.display = "none";

            // add body marker if needed
            document.body.classList.add("page2-active");

            const pg2 = $("page2");
            if (!pg2) return;
            pg2.style.display = "block";
            // force paint then add class for transitions
            requestAnimationFrame(() => {
                pg2.classList.add("show");
                startSnowEffect();
                pg2.setAttribute("aria-hidden", "false");
            });

            // hide real content until welcome finishes
            const content = document.querySelector(".page2-content");
            if (content) content.style.display = "none";

            const welcome = $("page2-welcome");
            const textBox = $("welcome-text");
            if (welcome) welcome.classList.add("active");

            // apply temporary blur to page2 content area (kept via class toggles)
            const pg2Content = document.querySelector(".page2-content");
            if (pg2Content) pg2Content.classList.add("blur");

            const mensajes = [
                "Hola mi amor ♥",
                "Te he diseñado esta carta con mucho esfuerzo y con todo mi amor…",
                "Te deseo un hermoso día, y que disfrutes esta cartita como un regalo<br>y como un recordatorio de cuánto te amo ♡"
            ];

/* ============================================================
   SNOW EFFECT — Copos de nieve en Página 2
   ============================================================ */
function startSnowEffect() {
    const snowLayer = document.getElementById("snow-layer");

    const SNOW_COUNT = 55; // rendimiento perfecto + efecto suave

    for (let i = 0; i < SNOW_COUNT; i++) {
        const flake = document.createElement("div");
        flake.classList.add("snowflake");

        // posición inicial
        flake.style.left = Math.random() * 100 + "vw";
        flake.style.top = Math.random() * -100 + "vh";

// tamaño variable para mayor presencia
const size = 12 + Math.random() * 28;
flake.style.width = size + "px";
flake.style.height = size + "px";

// color más visible
flake.style.background = "rgba(255, 255, 255, 0.9)";

// blur más fuerte y brillante
const blurAmount = 2 + Math.random() * 6;
flake.style.filter = `blur(${blurAmount}px) brightness(160%)`;


        // duración distinta -> caída orgánica
        const duration = 6 + Math.random() * 7;
        flake.style.animationDuration = duration + "s";

        // demora distinta -> flujo continuo
        flake.style.animationDelay = (Math.random() * -duration) + "s";

        snowLayer.appendChild(flake);
    }
}


let i = 0;
function mostrarTexto() {
    if (i >= mensajes.length) {
        setTimeout(() => {
            if (welcome) welcome.classList.remove("active");

            // NO mostrar la sección de page2-content
            if (content) content.style.display = "none";

            // Limpiar contenedor de bloques
            const blocksContainer = $("page2-blocks-container");
            if (blocksContainer) blocksContainer.innerHTML = "";

            // Mostrar directamente Bloque 1
            setTimeout(() => {
if (typeof window.startBlocks === "function") {
    window.startBlocks();

    // Mostrar disco cuando inicia Bloque 1
const disco = $("disco-sprite-container");
if (disco) {
    disco.style.display = "block";
    // Espera un frame para activar la animación
    requestAnimationFrame(() => {
        disco.classList.add("show");
    });
}



    // Animar el primer bloque
    const firstBlock = blocksContainer.querySelector(".page2-block");
    if (firstBlock) {
        firstBlock.classList.add("blur-block");
        // Forzar reflow para que la transición funcione
        void firstBlock.offsetWidth;
        // Activar animación
        firstBlock.classList.add("visible");
        // Optional: hacer scroll al primer bloque
        firstBlock.scrollIntoView({ behavior: "smooth" });
    }
}

            }, 200);

        }, 1200);
        return;
    }

    if (textBox) {
        textBox.innerHTML = mensajes[i];
        textBox.style.animation = "none";
        void textBox.offsetWidth;
        textBox.style.animation = "welcomeBlur 0.7s ease-out forwards";
    }
    i++;
    setTimeout(mostrarTexto, 3200);
}

            setTimeout(mostrarTexto, 2700);
        };
    })();

/* -------------------------
   Spritesheet Disco (Page2 Bloque1)
------------------------- */
(function initDiscoSprite() {
    // Espera a que Page2 se muestre
    function setup() {
        const container = document.getElementById("disco-sprite-container");
        const canvas = document.getElementById("disco-sprite-canvas");
        const audio = document.getElementById("disco-audio");

        if (!container || !canvas || !audio) return;

        const ctx = canvas.getContext("2d");
        const sprite = new Image();
        sprite.src = "img/spritesheet-disco.png";

        const FRAME_W = 720;
        const FRAME_H = 720;
        const TOTAL_FRAMES = 5;

        let isPlaying = false;
        let rafId = null;

        function drawFrame(frame) {
            ctx.clearRect(0,0,canvas.width,canvas.height);
            ctx.drawImage(sprite, frame * FRAME_W, 0, FRAME_W, FRAME_H, 0, 0, canvas.width, canvas.height);
        }

function startLoop() {
    let frameSequence = [1,2,3,4]; 
    let i = 0;
    let lastTime = 0;

    const desiredFPS = 6;        // ← AJUSTA AQUÍ LOS FPS
    const frameDuration = 1000 / desiredFPS;

    function loop(timestamp) {
        if (!lastTime) lastTime = timestamp;

        const elapsed = timestamp - lastTime;

        // si pasó suficiente tiempo, cambiamos al siguiente frame
        if (elapsed >= frameDuration) {
            drawFrame(frameSequence[i]);
            i = (i + 1) % frameSequence.length;
            lastTime = timestamp;
        }

        rafId = requestAnimationFrame(loop);
    }

    rafId = requestAnimationFrame(loop);
}


        function stopLoop() {
            if (rafId) cancelAnimationFrame(rafId);
            rafId = null;
            drawFrame(0); // frame 1
        }

        sprite.onload = () => drawFrame(0);

        container.addEventListener("click", () => {
            if (!isPlaying) {
                audio.currentTime = 0;
                audio.play().catch(()=>{});
                isPlaying = true;
                startLoop();
            } else {
                audio.pause();
                isPlaying = false;
                stopLoop();
            }
        });
    }

    // Configura después de mostrar Page2
    const observer = new MutationObserver(() => {
        const pg2 = document.getElementById("page2");
        if (pg2 && pg2.classList.contains("show")) {
            setup();
            observer.disconnect();
        }
    });
    observer.observe(document.body, { attributes: true, subtree: true, attributeFilter: ["class"] });

})();

/* -------------------------
   Spritesheet del Ojo (Bloque Final)
------------------------- */
(function initOjoBlock() {

    const TARGET_BLOCK = 12;
    const discoAudio = document.getElementById("disco-audio");

    // Controla visibilidad y arranque/parada de la animación
    function updateEyeVisibility() {
        const canvas = document.getElementById("ojo-canvas");
        if (!canvas) return;

        // si está pausado, mostrar y arrancar animación; si no, ocultar y parar
        if (discoAudio && discoAudio.paused) {
            canvas.style.display = "block";
            if (canvas._ojoControl && typeof canvas._ojoControl.start === "function") {
                canvas._ojoControl.start();
            }
        } else {
            canvas.style.display = "none";
            if (canvas._ojoControl && typeof canvas._ojoControl.stop === "function") {
                canvas._ojoControl.stop();
            }
        }
    }

    // preparar sprite sobre un canvas dado; devuelve control { start, stop }
    function setupOjoSprite(canvas) {
        if (!canvas) return null;
        // si ya inicializamos, sólo devolvemos el control
        if (canvas._ojoInitialized) return canvas._ojoControl;

        canvas._ojoInitialized = true;
        const ctx = canvas.getContext("2d");
        const sprite = new Image();
        sprite.src = "/img/spritesheetojo.png"; // ruta que indicaste

        const FRAME_W = 720;
        const FRAME_H = 720;
        const TOTAL_FRAMES = 4; // ajusta si tu spritesheet tiene otro número
        const FPS = 5;
        const FRAME_TIME = 1000 / FPS;

        let frame = 0;
        let last = 0;
        let rafId = null;
        let playing = false;

        function animate(t) {
            if (!playing) {
                rafId = null;
                return;
            }
            if (!last) last = t;
            if (t - last >= FRAME_TIME) {
                ctx.clearRect(0, 0, canvas.width, canvas.height);
                ctx.drawImage(
                    sprite,
                    (frame % TOTAL_FRAMES) * FRAME_W,
                    0,
                    FRAME_W,
                    FRAME_H,
                    0,
                    0,
                    canvas.width,
                    canvas.height
                );
                frame = (frame + 1) % TOTAL_FRAMES;
                last = t;
            }
            rafId = requestAnimationFrame(animate);
        }

        // start/stop control
        function start() {
            if (playing) return;
            playing = true;
            frame = 0;
            last = 0;
            if (!rafId) rafId = requestAnimationFrame(animate);
        }
        function stop() {
            playing = false;
            if (rafId) {
                cancelAnimationFrame(rafId);
                rafId = null;
            }
        }

        // una vez cargada la imagen, dibujar primer frame (pero no arrancar)
        sprite.onload = () => {
            // dimension del sprite puede ser mayor/menor; dibujamos primer frame de referencia
            ctx.clearRect(0,0,canvas.width,canvas.height);
            ctx.drawImage(sprite, 0, 0, FRAME_W, FRAME_H, 0, 0, canvas.width, canvas.height);
        };

        canvas._ojoControl = { start, stop };
        return canvas._ojoControl;
    }

    // Observer que detecta cuando aparece el bloque 12
    const observer = new MutationObserver(() => {
        const blocks = document.querySelectorAll(".page2-block");
        if (blocks.length < TARGET_BLOCK) return;

        const block12 = blocks[TARGET_BLOCK - 1];
        if (!block12) return;

        // botón desplegar existente (si lo hay)
        const oldBtn = block12.querySelector(".next-block-btn");

        // busca canvas existente en el HTML del bloque (tu HTML ya lo incluye)
        let canvas = block12.querySelector("#ojo-canvas");
        let eyeBtn = block12.querySelector("#ojo-btn");

        // Si no existe canvas: crearlo (caso excepcional)
        if (!canvas) {
            canvas = document.createElement("canvas");
            canvas.id = "ojo-canvas";
            canvas.width = 720;
            canvas.height = 720;
            // si hay wrapper, insertarlo allí para mantener el centrado
            const wrapper = block12.querySelector(".ojo-wrapper");
            if (wrapper) wrapper.appendChild(canvas);
            else block12.appendChild(canvas);
        }

        // Si no existe el botón ojo, crear solo el botón (no crear duplicado de canvas)
        if (!eyeBtn) {
            // eliminar botón desplegar si existe
            if (oldBtn) oldBtn.remove();

            eyeBtn = document.createElement("button");
            eyeBtn.id = "ojo-btn";
            eyeBtn.setAttribute("aria-label", "Abrir ojo");
            // insertarlo dentro de wrapper para que su CSS relativo funcione
            const wrapper = block12.querySelector(".ojo-wrapper");
            if (wrapper) wrapper.appendChild(eyeBtn);
            else block12.appendChild(eyeBtn);
        }

        // Asegurarnos de que el canvas tenga el tamaño visual esperado (si había inline style en HTML)
        // Si tú quieres conservar el estilo width:320px del HTML original, no lo tocaremos;
        // sino, puedes forzarlo aquí con canvas.style.width = "320px";
        // En general reusamos lo que ya exista.

        // Inicializar el sprite (si no está ya inicializado) y obtener control
        const control = setupOjoSprite(canvas);

        // Acción del botón del ojo (abrir enlace)
        // quitar listeners previos por seguridad
        eyeBtn.replaceWith(eyeBtn.cloneNode(true));
        eyeBtn = block12.querySelector("#ojo-btn");
        eyeBtn.addEventListener("click", () => {
            window.open("https://www.instagram.com/", "_blank");
        });

        // Inicializar visibilidad y ligar eventos del audio
        updateEyeVisibility();
        if (discoAudio) {
            discoAudio.addEventListener("play", updateEyeVisibility);
            discoAudio.addEventListener("pause", updateEyeVisibility);
            discoAudio.addEventListener("ended", updateEyeVisibility);
        }

        observer.disconnect();
    });

    observer.observe(document.getElementById("page2-blocks-container"), {
        childList: true,
        subtree: true
    });

})();


document.addEventListener("DOMContentLoaded", () => {
    const btnNope = document.getElementById("btnNope");

    if (!btnNope) return;

    btnNope.addEventListener("click", () => {

        const t1 = document.getElementById("dark-text-overlay");
        const t2 = document.getElementById("darktextoverlay2");
        const darkLayer = document.getElementById("dark-transition");

        // Activar blur + oscurecimiento
        document.body.classList.add("dark-mode");

        // Aparece el fondo negro
        setTimeout(() => {
            darkLayer.style.opacity = "1";
        }, 300);

        // --- APARECER texto 1 ---
        setTimeout(() => {
            t1.style.opacity = "1";
            t1.style.animation = "darkTextAppear 1.7s ease-out forwards";
        }, 2400);

// --- DESAPARECER texto 1 ---
setTimeout(() => {
    t1.style.transition = "opacity 0.8s ease-out";
    t1.style.animation = "none";
    void t1.offsetWidth;
    t1.style.opacity = "0";
}, 5400);


// --- APARECER texto 2 ---
setTimeout(() => {
    if (t2) {
        t2.style.transition = "opacity 0.8s ease-out";
        t2.style.animation = "none";
        void t2.offsetWidth;
        t2.style.opacity = "1";
        t2.style.animation = "darkTextAppear 1.7s ease-out forwards";
    }
}, 6200);

// --- DESAPARECER texto 2 ---
setTimeout(() => {
    t2.style.transition = "opacity 0.8s ease-out";
    t2.style.animation = "none";
    void t2.offsetWidth;
    t2.style.opacity = "0";
}, 9900);


const t3 = document.getElementById("darktextoverlay3");

// --- APARECER texto 3 ---
setTimeout(() => {
    t3.style.transition = "opacity 0.8s ease-out";
    t3.style.animation = "none";
    void t3.offsetWidth;
    t3.style.opacity = "1";
    t3.style.animation = "darkTextAppear 1.7s ease-out forwards";
}, 14000);

// --- DESAPARECER texto 3 ---
setTimeout(() => {
    t3.style.transition = "opacity 0.8s ease-out";
    t3.style.animation = "none";
    void t3.offsetWidth;
    t3.style.opacity = "0";
}, 20000);

// === NUEVO SPRITE DEL OJO (PÁGINA 1) ===

const ojoContainer = document.getElementById("ojo-sprite-container");
const ojoCanvas = document.getElementById("ojo-sprite-canvas");
const ojoCtx = ojoCanvas.getContext("2d");

const ojoSprite = new Image();
ojoSprite.src = "img/spriteojopopoo.png";

let ojoFrame = 0;
const ojoTotalFrames = 12; // <- ajusta si tu spritesheet tiene más o menos frames
const ojoFrameWidth = 720;
const ojoFrameHeight = 720;

function animarOjo() {
    ojoCtx.clearRect(0, 0, ojoCanvas.width, ojoCanvas.height);

    ojoCtx.drawImage(
        ojoSprite,
        ojoFrame * ojoFrameWidth, 0,
        ojoFrameWidth, ojoFrameHeight,
        0, 0,
        ojoCanvas.width, ojoCanvas.height
    );

    ojoFrame = (ojoFrame + 1) % ojoTotalFrames;

    requestAnimationFrame(animarOjo);
}

ojoSprite.onload = () => {
    ojoContainer.classList.add("show");
    animarOjo();
};



    });
});



})(); // EOF main.js
