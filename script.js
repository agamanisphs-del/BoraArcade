document.addEventListener("DOMContentLoaded", function () {

    const LOCAL_CACHE_KEY = "bonu_bora_world_local_v4";
    const statusBadge = document.getElementById("supabaseStatusBadge");
    const syncNowBtn = document.getElementById("syncNowBtn");
    const toggleEditModeBtn = document.getElementById("toggleEditModeBtn");

    function setSyncStatus(text) {
        if (statusBadge) statusBadge.textContent = text;
    }

    let editModeEnabled = true;
    function setEditMode(enabled) {
        editModeEnabled = Boolean(enabled);
        document.body.classList.toggle("editing-locked", !editModeEnabled);
        document.querySelectorAll("[contenteditable]").forEach(function (el) {
            el.setAttribute("contenteditable", editModeEnabled ? "true" : "false");
        });
        if (toggleEditModeBtn) {
            toggleEditModeBtn.textContent = editModeEnabled ? "✏️ Edit Mode: ON" : "🔒 Edit Mode: OFF";
        }
    }

    if (toggleEditModeBtn) {
        toggleEditModeBtn.addEventListener("click", function () {
            setEditMode(!editModeEnabled);
        });
    }

    let cachedSketchDataUrl = "";
    let sketchDirty = false;
    let isApplyingState = false;
    let saveTimer = null;

    // =========================================================================
    // 1. SINGLE REUSABLE AUDIO CONTEXT (PREVENTS SONG GLITCHING)
    // =========================================================================
    let soundEnabled = true;
    let sharedAudioCtx = null;
    const soundToggleBtn = document.getElementById("soundToggleBtn");

    function playSoftChime(freq) {
        if (!soundEnabled) return;
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        try {
            if (!sharedAudioCtx) sharedAudioCtx = new AudioCtx();
            if (sharedAudioCtx.state === "suspended") {
                sharedAudioCtx.resume().catch(function () {});
            }
            const now = sharedAudioCtx.currentTime;
            const osc = sharedAudioCtx.createOscillator();
            const gain = sharedAudioCtx.createGain();
            osc.type = "sine";
            osc.frequency.setValueAtTime(freq || 740, now);
            gain.gain.setValueAtTime(0.028, now);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
            osc.connect(gain);
            gain.connect(sharedAudioCtx.destination);
            osc.start(now);
            osc.stop(now + 0.15);
        } catch (_) {}
    }

    if (soundToggleBtn) {
        soundToggleBtn.addEventListener("click", function () {
            soundEnabled = !soundEnabled;
            soundToggleBtn.textContent = soundEnabled ? "🔊 Cute Chimes: ON" : "🔇 Cute Chimes: OFF";
            if (soundEnabled) playSoftChime(880);
        });
    }

    // =========================================================================
    // 2. COMPOSITOR-ONLY SCROLL PROGRESS & SHOWERS
    // =========================================================================
    document.querySelectorAll(".game-shortcut").forEach(function (cardBtn) {
        cardBtn.addEventListener("click", function (e) {
            if (editModeEnabled && e.target.closest("[contenteditable='true']")) return;
            const targetId = cardBtn.dataset.target;
            const el = targetId ? document.getElementById(targetId) : null;
            if (el) {
                playSoftChime(860);
                el.scrollIntoView({ behavior: "smooth", block: "center" });
            }
        });
    });

    const scrollBoraFill = document.getElementById("scrollBoraFill");
    const scrollBunnyRunner = document.getElementById("scrollBunnyRunner");
    let scrollRafId = null;

    function updateScrollBar() {
        scrollRafId = null;
        const doc = document.documentElement;
        const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
        const pct = Math.min(100, Math.max(0, (window.scrollY / maxScroll) * 100));
        if (scrollBoraFill) {
            scrollBoraFill.style.transform = "scaleX(" + (pct / 100).toFixed(3) + ")";
        }
        if (scrollBunnyRunner) {
            const trackW = Math.max(0, window.innerWidth - 24);
            scrollBunnyRunner.style.transform = "translate3d(" + ((pct / 100) * trackW).toFixed(1) + "px, 0, 0)";
        }
    }

    window.addEventListener("scroll", function () {
        if (!scrollRafId) {
            scrollRafId = window.requestAnimationFrame(updateScrollBar);
        }
    }, { passive: true });
    updateScrollBar();

    const popLayer = document.getElementById("pop-layer");
    document.addEventListener("click", function (e) {
        if (!popLayer) return;
        if (e.target.closest("button, input, label, canvas, svg, .polaroid-card, .bts-frame, .sticker-wrap, .envelope-container, .lightbox, [contenteditable='true']")) {
            return;
        }
        const badge = document.createElement("span");
        badge.className = "pop-badge";
        badge.textContent = ["💜 Borahae!", "🐰 Bonu!", "✨ BTS!"][Math.floor(Math.random() * 3)];
        badge.style.left = e.clientX + "px";
        badge.style.top = e.clientY + "px";
        popLayer.appendChild(badge);
        playSoftChime(784);
        setTimeout(function () { badge.remove(); }, 760);
    });

    function spawnBoraShower(count) {
        const layer = document.getElementById("hearts-layer");
        if (!layer) return;
        const icons = ["💜", "🐰", "🐨", "🦙", "🍪", "✨", "🎤", "🍰"];
        for (let i = 0; i < count; i++) {
            const el = document.createElement("span");
            el.className = "floating-heart";
            el.textContent = icons[Math.floor(Math.random() * icons.length)];
            el.style.left = (Math.random() * 94) + "vw";
            el.style.animationDuration = (2.3 + Math.random() * 1.3) + "s";
            layer.appendChild(el);
            setTimeout(function () { el.remove(); }, 3600);
        }
    }

    const showerBtn = document.getElementById("showerBtn");
    if (showerBtn) {
        showerBtn.addEventListener("click", function () {
            playSoftChime(920);
            spawnBoraShower(16);
        });
    }

    // =========================================================================
    // 3. BTS JUKEBOX
    // =========================================================================
    const defaultSongSrc = "btsmusic/BTS_-_Young_Forever_(mp3.pm).mp3";
    const bgMusic = document.getElementById("bgMusic");
    const musicToggleBtn = document.getElementById("musicToggleBtn");
    const musicVolumeSlider = document.getElementById("musicVolumeSlider");
    const volumePercent = document.getElementById("volumePercent");
    const currentTrackLabel = document.getElementById("currentTrackLabel");
    const audioStatusMsg = document.getElementById("audioStatusMsg");
    const pickLocalAudioBtn = document.getElementById("pickLocalAudioBtn");
    const localAudioInput = document.getElementById("localAudioInput");
    let localAudioUrl = "";

    if (bgMusic) {
        bgMusic.volume = 0.6;
        if (!bgMusic.getAttribute("src")) bgMusic.src = defaultSongSrc;
    }

    if (musicVolumeSlider) {
        musicVolumeSlider.addEventListener("input", function () {
            const v = Number(musicVolumeSlider.value) || 0;
            if (bgMusic) bgMusic.volume = v / 100;
            if (volumePercent) volumePercent.textContent = String(v);
        });
    }

    if (pickLocalAudioBtn && localAudioInput) {
        pickLocalAudioBtn.addEventListener("click", function () { localAudioInput.click(); });
        localAudioInput.addEventListener("change", function () {
            const file = localAudioInput.files && localAudioInput.files[0];
            if (!file || !bgMusic) return;
            if (localAudioUrl) URL.revokeObjectURL(localAudioUrl);
            localAudioUrl = URL.createObjectURL(file);
            bgMusic.src = localAudioUrl;
            bgMusic.load();
            if (currentTrackLabel) currentTrackLabel.textContent = "🎧 " + file.name;
            bgMusic.play().catch(function (err) {
                if (audioStatusMsg) audioStatusMsg.textContent = "Loaded " + file.name + " (" + err.message + ") — click Play Song.";
            });
        });
    }

    document.querySelectorAll("#trackSelectorRow .track-chip").forEach(function (chip) {
        chip.addEventListener("click", function () {
            const src = chip.dataset.src || defaultSongSrc;
            const title = chip.dataset.title || "Young Forever • BTS";
            if (currentTrackLabel) currentTrackLabel.textContent = "🎧 " + title;
            if (bgMusic) {
                bgMusic.src = src;
                bgMusic.load();
                bgMusic.play().catch(function (err) {
                    if (audioStatusMsg) audioStatusMsg.textContent = "Could not play track: " + err.message;
                });
            }
        });
    });

    if (bgMusic && musicToggleBtn) {
        bgMusic.addEventListener("error", function () {
            musicToggleBtn.textContent = "⚠️ Audio Issue";
            if (audioStatusMsg) {
                audioStatusMsg.textContent = "Could not open btsmusic/BTS_-_Young_Forever_(mp3.pm).mp3. Click Pick Local MP3.";
            }
        });
        bgMusic.addEventListener("playing", function () {
            musicToggleBtn.textContent = "⏸️ Pause Song";
            if (audioStatusMsg) audioStatusMsg.textContent = "Now playing Young Forever for Bonu 💜";
        });
        bgMusic.addEventListener("pause", function () {
            if (!bgMusic.error) musicToggleBtn.textContent = "🎵 Play Song";
        });
        musicToggleBtn.addEventListener("click", function () {
            if (!bgMusic.src) bgMusic.src = defaultSongSrc;
            if (bgMusic.paused) {
                bgMusic.play().catch(function (err) {
                    if (audioStatusMsg) {
                        audioStatusMsg.textContent = "Could not play audio (" + (err && err.message ? err.message : "check file") + ").";
                    }
                });
            } else {
                bgMusic.pause();
            }
        });
    }

    // =========================================================================
    // 4. QUIZZES
    // =========================================================================
    function wireQuizForm(formId, resetBtnId, summaryId, prefix, config, winMessage) {
        const form = document.getElementById(formId);
        const resetBtn = document.getElementById(resetBtnId);
        const summaryBox = document.getElementById(summaryId);
        if (!form) return;

        function clearHighlights() {
            form.querySelectorAll(".quiz-radio-option").forEach(function (opt) {
                opt.classList.remove("option-right", "option-wrong");
            });
            form.querySelectorAll(".quiz-item-feedback").forEach(function (fb) {
                fb.textContent = "";
            });
        }

        form.addEventListener("submit", function (e) {
            e.preventDefault();
            clearHighlights();

            let score = 0;
            config.forEach(function (cfg, idx) {
                const selected = form.querySelector('input[name="' + prefix + idx + '"]:checked');
                const fbEl = document.getElementById("fb-" + prefix + idx);
                if (!selected) {
                    if (fbEl) fbEl.textContent = "Pick an option for Q" + (idx + 1) + ", Bonu!";
                    return;
                }
                const chosen = Number(selected.value);
                const chosenLbl = selected.closest(".quiz-radio-option");
                const rightInp = form.querySelector('input[name="' + prefix + idx + '"][value="' + cfg.answer + '"]');
                const rightLbl = rightInp ? rightInp.closest(".quiz-radio-option") : null;

                if (chosen === cfg.answer) {
                    score++;
                    if (chosenLbl) chosenLbl.classList.add("option-right");
                    if (fbEl) fbEl.textContent = cfg.rightNote;
                } else {
                    if (chosenLbl) chosenLbl.classList.add("option-wrong");
                    if (rightLbl) rightLbl.classList.add("option-right");
                    if (fbEl) fbEl.textContent = cfg.wrongNote;
                }
            });

            if (summaryBox) {
                summaryBox.classList.remove("hidden");
                summaryBox.innerHTML =
                    "<strong>Score: " + score + " / " + config.length + "</strong><br>" +
                    (score === config.length ? winMessage : "Purple power! Try again to hit " + config.length + "/" + config.length + " 💜");
            }
            playSoftChime(score >= 3 ? 920 : 620);
            if (score >= 3) spawnBoraShower(12);
        });

        if (resetBtn) {
            resetBtn.addEventListener("click", function () {
                form.reset();
                clearHighlights();
                if (summaryBox) summaryBox.classList.add("hidden");
            });
        }
    }

    wireQuizForm(
        "bondTestForm",
        "resetBondQuizBtn",
        "bondQuizSummary",
        "b",
        [
            { answer: 1, rightNote: "Yes!! Garpanchkot trip memories forever! ⛰️💜", wrongNote: "Think back to our first trip — Garpanchkot!" },
            { answer: 0, rightNote: "Always my favourite Bonu! 🐰💜", wrongNote: "Come on Bonu, it's Bonu!" },
            { answer: 1, rightNote: "100% accurate sibling chaos 😂📸", wrongNote: "We never sit quietly!" },
            { answer: 0, rightNote: "True story, Bonu! ✨", wrongNote: "We both know it's Bonu!" },
            { answer: 1, rightNote: "Always in your corner, Bonu. 💜", wrongNote: "Always your sibling, 100%!" }
        ],
        "PERFECT SCORE! Best Sibling Bond Ever 💜🐰"
    );

    wireQuizForm(
        "btsTestForm",
        "resetBtsQuizBtn",
        "btsQuizSummary",
        "k",
        [
            { answer: 1, rightNote: "Borahae! I purple you forever 💜", wrongNote: "Borahae means I purple you!" },
            { answer: 2, rightNote: "7 members in BTS! 🎤", wrongNote: "BTS has 7 members!" },
            { answer: 0, rightNote: "Yes! Cooky is the pink bunny! 🐰", wrongNote: "That's Cooky!" },
            { answer: 2, rightNote: "Tata with the heart head! ❤️", wrongNote: "That's Tata!" }
        ],
        "TRUE PURPLE ARMY LEGEND! 4/4 💜🎤"
    );

    // =========================================================================
    // 5. BT21 BORA RUNNER, LIGHTSTICK RHYTHM, MEMORY FLIP & FORTUNE WHEEL
    // =========================================================================
    const runnerTrack = document.getElementById("runnerTrack");
    const runnerPlayer = document.getElementById("runnerPlayer");
    const runnerTrackOverlay = document.getElementById("runnerTrackOverlay");
    const startRunnerBtn = document.getElementById("startRunnerBtn");
    const jumpRunnerBtn = document.getElementById("jumpRunnerBtn");
    const runnerScoreEl = document.getElementById("runnerScore");
    const runnerBestEl = document.getElementById("runnerBest");
    const runnerStatusMsg = document.getElementById("runnerStatusMsg");

    let selectedRunnerIcon = "🐰";
    let runnerActive = false;
    let runnerRafId = null;
    let runnerLastTs = 0;
    let runnerScore = 0;
    let runnerBest = Number(localStorage.getItem("bonuRunnerBest") || "0") || 0;
    let playerY = 0;
    let playerVy = 0;
    let spawnCooldown = 0;
    let runnerEntities = [];

    if (runnerBestEl) runnerBestEl.textContent = String(runnerBest);

    document.querySelectorAll("#runnerPickerRow .runner-char-btn").forEach(function (btn) {
        btn.addEventListener("click", function () {
            document.querySelectorAll("#runnerPickerRow .runner-char-btn").forEach(function (b) {
                b.classList.remove("active");
            });
            btn.classList.add("active");
            selectedRunnerIcon = btn.dataset.runner || "🐰";
            if (runnerPlayer) runnerPlayer.textContent = selectedRunnerIcon;
            playSoftChime(820);
        });
    });

    function clearRunnerEntities() {
        runnerEntities.forEach(function (ent) {
            if (ent.el && ent.el.parentNode) ent.el.remove();
        });
        runnerEntities = [];
    }

    function triggerRunnerJump() {
        if (!runnerActive) return;
        if (playerY <= 1) {
            playerVy = 470;
            playSoftChime(860);
        }
    }

    function spawnRunnerEntity() {
        if (!runnerTrack) return;
        const isCollectible = Math.random() < 0.42;
        const el = document.createElement("div");
        el.className = "runner-entity";
        const kind = isCollectible
            ? (Math.random() < 0.6 ? "💜" : "✨")
            : (Math.random() < 0.5 ? "🧋" : "🎙️");
        el.textContent = kind;
        const startX = Math.max(260, runnerTrack.clientWidth + 16);
        const yOffset = isCollectible ? (Math.random() < 0.5 ? 0 : 44) : 0;
        el.style.transform = "translate3d(" + startX + "px, " + (-yOffset) + "px, 0)";
        runnerTrack.appendChild(el);
        runnerEntities.push({
            el: el,
            x: startX,
            y: yOffset,
            isCollectible: isCollectible
        });
    }

    function stepRunner(ts) {
        if (!runnerActive) return;
        if (!runnerLastTs) runnerLastTs = ts;
        const dt = Math.min(0.05, (ts - runnerLastTs) / 1000);
        runnerLastTs = ts;

        if (playerY > 0 || playerVy > 0) {
            playerY += playerVy * dt;
            playerVy -= 1320 * dt;
            if (playerY <= 0) {
                playerY = 0;
                playerVy = 0;
            }
        }
        if (runnerPlayer) {
            runnerPlayer.style.transform = "translate3d(0, " + (-playerY).toFixed(1) + "px, 0)";
        }

        spawnCooldown -= dt;
        if (spawnCooldown <= 0) {
            spawnRunnerEntity();
            spawnCooldown = 0.95 + Math.random() * 0.65;
        }

        const speed = 225 + Math.min(140, runnerScore * 4);
        const playerX = 28;
        const remaining = [];

        for (let i = 0; i < runnerEntities.length; i++) {
            const ent = runnerEntities[i];
            ent.x -= speed * dt;
            ent.el.style.transform = "translate3d(" + ent.x.toFixed(1) + "px, " + (-ent.y) + "px, 0)";

            const dx = Math.abs(ent.x - playerX);
            const dy = Math.abs(ent.y - playerY);

            if (dx < 26 && dy < 28) {
                if (ent.isCollectible) {
                    runnerScore += 5;
                    if (runnerScoreEl) runnerScoreEl.textContent = String(runnerScore);
                    if (runnerScore > runnerBest) {
                        runnerBest = runnerScore;
                        try { localStorage.setItem("bonuRunnerBest", String(runnerBest)); } catch (_) {}
                        if (runnerBestEl) runnerBestEl.textContent = String(runnerBest);
                    }
                    playSoftChime(950);
                    ent.el.remove();
                    continue;
                } else {
                    runnerActive = false;
                    if (runnerRafId) cancelAnimationFrame(runnerRafId);
                    runnerRafId = null;
                    if (runnerTrackOverlay) {
                        runnerTrackOverlay.textContent = "Bonked! Score: " + runnerScore + " • Tap Start Run";
                        runnerTrackOverlay.classList.remove("hidden");
                    }
                    if (runnerStatusMsg) {
                        runnerStatusMsg.textContent = "Great run, Bonu! Final score: " + runnerScore + " 💜";
                    }
                    playSoftChime(500);
                    pushStateToCloud({ includeSketch: false });
                    return;
                }
            }

            if (ent.x > -40) {
                remaining.push(ent);
            } else {
                ent.el.remove();
            }
        }
        runnerEntities = remaining;
        runnerRafId = requestAnimationFrame(stepRunner);
    }

    if (startRunnerBtn) {
        startRunnerBtn.addEventListener("click", function () {
            if (runnerRafId) cancelAnimationFrame(runnerRafId);
            clearRunnerEntities();
            runnerScore = 0;
            playerY = 0;
            playerVy = 0;
            spawnCooldown = 0.25;
            runnerLastTs = 0;
            runnerActive = true;
            if (runnerScoreEl) runnerScoreEl.textContent = "0";
            if (runnerTrackOverlay) runnerTrackOverlay.classList.add("hidden");
            if (runnerStatusMsg) runnerStatusMsg.textContent = "Jump over 🧋 & 🎙️, grab 💜 & ✨!";
            playSoftChime(820);
            runnerRafId = requestAnimationFrame(stepRunner);
        });
    }

    if (jumpRunnerBtn) {
        jumpRunnerBtn.addEventListener("click", triggerRunnerJump);
    }

    if (runnerTrack) {
        runnerTrack.addEventListener("pointerdown", triggerRunnerJump);
    }

    document.addEventListener("keydown", function (e) {
        if (!runnerActive) return;
        if (e.code === "Space" || e.code === "ArrowUp") {
            const activeTag = document.activeElement ? document.activeElement.tagName : "";
            if (activeTag !== "INPUT" && activeTag !== "TEXTAREA") {
                e.preventDefault();
                triggerRunnerJump();
            }
        }
    });

    const rhythmStage = document.getElementById("rhythmStage");
    const startRhythmBtn = document.getElementById("startRhythmBtn");
    const stopRhythmBtn = document.getElementById("stopRhythmBtn");
    const rhythmStreakEl = document.getElementById("rhythmStreak");
    const rhythmBestEl = document.getElementById("rhythmBest");
    const rhythmStatusMsg = document.getElementById("rhythmStatusMsg");

    const laneIcons = ["💜", "🐰", "🎤", "✨"];
    let rhythmActive = false;
    let rhythmRafId = null;
    let rhythmLastTs = 0;
    let rhythmSpawnTimer = 0;
    let rhythmStreak = 0;
    let rhythmBest = Number(localStorage.getItem("bonuRhythmBest") || "0") || 0;
    let rhythmNotes = [];

    if (rhythmBestEl) rhythmBestEl.textContent = String(rhythmBest);

    function clearRhythmNotes() {
        rhythmNotes.forEach(function (n) {
            if (n.el && n.el.parentNode) n.el.remove();
        });
        rhythmNotes = [];
    }

    function stopRhythmGame(msg) {
        rhythmActive = false;
        if (rhythmRafId) cancelAnimationFrame(rhythmRafId);
        rhythmRafId = null;
        clearRhythmNotes();
        if (msg && rhythmStatusMsg) rhythmStatusMsg.textContent = msg;
    }

    function spawnRhythmNote() {
        if (!rhythmStage) return;
        const lane = Math.floor(Math.random() * 4);
        const el = document.createElement("div");
        el.className = "rhythm-note";
        el.textContent = laneIcons[lane];
        el.style.left = (lane * 25) + "%";
        el.style.transform = "translate3d(0, 0, 0)";
        rhythmStage.appendChild(el);
        rhythmNotes.push({
            lane: lane,
            y: 0,
            el: el
        });
    }

    function stepRhythm(ts) {
        if (!rhythmActive) return;
        if (!rhythmLastTs) rhythmLastTs = ts;
        const dt = Math.min(0.05, (ts - rhythmLastTs) / 1000);
        rhythmLastTs = ts;

        rhythmSpawnTimer -= dt;
        if (rhythmSpawnTimer <= 0) {
            spawnRhythmNote();
            rhythmSpawnTimer = 0.72;
        }

        const stageH = rhythmStage ? rhythmStage.clientHeight : 165;
        const missY = stageH - 12;
        const nextNotes = [];

        for (let i = 0; i < rhythmNotes.length; i++) {
            const n = rhythmNotes[i];
            n.y += 125 * dt;
            n.el.style.transform = "translate3d(0, " + n.y.toFixed(1) + "px, 0)";

            if (n.y > missY) {
                rhythmStreak = 0;
                if (rhythmStreakEl) rhythmStreakEl.textContent = "0";
                n.el.remove();
            } else {
                nextNotes.push(n);
            }
        }
        rhythmNotes = nextNotes;
        rhythmRafId = requestAnimationFrame(stepRhythm);
    }

    function hitRhythmLane(laneIdx) {
        if (!rhythmActive || !rhythmStage) return;
        const targetY = rhythmStage.clientHeight - 36;
        let hitIndex = -1;
        let bestDiff = 34;

        for (let i = 0; i < rhythmNotes.length; i++) {
            const n = rhythmNotes[i];
            if (n.lane === laneIdx) {
                const diff = Math.abs(n.y - targetY);
                if (diff <= bestDiff) {
                    bestDiff = diff;
                    hitIndex = i;
                }
            }
        }

        if (hitIndex >= 0) {
            const hitNote = rhythmNotes[hitIndex];
            hitNote.el.remove();
            rhythmNotes.splice(hitIndex, 1);
            rhythmStreak++;
            if (rhythmStreakEl) rhythmStreakEl.textContent = String(rhythmStreak);
            if (rhythmStreak > rhythmBest) {
                rhythmBest = rhythmStreak;
                try { localStorage.setItem("bonuRhythmBest", String(rhythmBest)); } catch (_) {}
                if (rhythmBestEl) rhythmBestEl.textContent = String(rhythmBest);
                pushStateToCloud({ includeSketch: false });
            }
            if (rhythmStatusMsg) rhythmStatusMsg.textContent = "Nice beat! Streak: " + rhythmStreak + " 💜";
            playSoftChime(910);
        } else {
            rhythmStreak = 0;
            if (rhythmStreakEl) rhythmStreakEl.textContent = "0";
            if (rhythmStatusMsg) rhythmStatusMsg.textContent = "Off-beat! Wait until the icon reaches the line.";
            playSoftChime(540);
        }
    }

    if (startRhythmBtn) {
        startRhythmBtn.addEventListener("click", function () {
            stopRhythmGame("Tap lane buttons or keys 1–4 on the purple line!");
            rhythmStreak = 0;
            rhythmSpawnTimer = 0.2;
            rhythmLastTs = 0;
            rhythmActive = true;
            if (rhythmStreakEl) rhythmStreakEl.textContent = "0";
            playSoftChime(820);
            rhythmRafId = requestAnimationFrame(stepRhythm);
        });
    }

    if (stopRhythmBtn) {
        stopRhythmBtn.addEventListener("click", function () {
            stopRhythmGame("Beat paused. Tap Start Beat anytime!");
        });
    }

    document.querySelectorAll(".rhythm-pad-btn").forEach(function (btn) {
        btn.addEventListener("click", function () {
            hitRhythmLane(Number(btn.dataset.lane || "0"));
        });
    });

    document.addEventListener("keydown", function (e) {
        if (!rhythmActive) return;
        const keyMap = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3 };
        if (Object.prototype.hasOwnProperty.call(keyMap, e.code)) {
            hitRhythmLane(keyMap[e.code]);
        }
    });

    const memoryGrid = document.getElementById("memoryGrid");
    const resetMemoryBtn = document.getElementById("resetMemoryBtn");
    const memoryMovesEl = document.getElementById("memoryMoves");
    const memoryBestEl = document.getElementById("memoryBest");
    const memoryStatusMsg = document.getElementById("memoryStatusMsg");

    const memoryIcons = ["💜", "🐰", "🎤", "⛰️", "🧋", "🍰"];
    let memoryCards = [];
    let flippedIndices = [];
    let matchedCount = 0;
    let memoryMoves = 0;
    let memoryBest = Number(localStorage.getItem("bonuMemoryBest") || "0") || 0;
    let memoryLocked = false;
    if (memoryBest > 0 && memoryBestEl) memoryBestEl.textContent = String(memoryBest);

    function buildMemoryDeck() {
        const deck = memoryIcons.concat(memoryIcons);
        for (let i = deck.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            const tmp = deck[i];
            deck[i] = deck[j];
            deck[j] = tmp;
        }
        memoryCards = deck;
        flippedIndices = [];
        matchedCount = 0;
        memoryMoves = 0;
        memoryLocked = false;
        if (memoryMovesEl) memoryMovesEl.textContent = "0";
        if (!memoryGrid) return;
        memoryGrid.innerHTML = "";

        deck.forEach(function (icon, idx) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "memory-card-btn";
            btn.dataset.idx = String(idx);
            btn.textContent = "💜";
            btn.addEventListener("click", function () {
                if (memoryLocked) return;
                if (btn.classList.contains("revealed") || btn.classList.contains("matched")) return;
                btn.classList.add("revealed");
                btn.textContent = icon;
                flippedIndices.push({ idx: idx, icon: icon, el: btn });
                playSoftChime(780);

                if (flippedIndices.length === 2) {
                    memoryMoves++;
                    if (memoryMovesEl) memoryMovesEl.textContent = String(memoryMoves);
                    const first = flippedIndices[0];
                    const second = flippedIndices[1];
                    flippedIndices = [];

                    if (first.icon === second.icon) {
                        first.el.classList.add("matched");
                        second.el.classList.add("matched");
                        matchedCount += 2;
                        playSoftChime(920);
                        if (matchedCount === deck.length) {
                            if (memoryBest === 0 || memoryMoves < memoryBest) {
                                memoryBest = memoryMoves;
                                try { localStorage.setItem("bonuMemoryBest", String(memoryBest)); } catch (_) {}
                                if (memoryBestEl) memoryBestEl.textContent = String(memoryBest);
                            }
                            if (memoryStatusMsg) {
                                memoryStatusMsg.textContent = "All pairs matched in " + memoryMoves + " moves! 💜";
                            }
                            spawnBoraShower(10);
                            pushStateToCloud({ includeSketch: false });
                        }
                    } else {
                        memoryLocked = true;
                        setTimeout(function () {
                            first.el.classList.remove("revealed");
                            second.el.classList.remove("revealed");
                            first.el.textContent = "💜";
                            second.el.textContent = "💜";
                            memoryLocked = false;
                        }, 600);
                    }
                }
            });
            memoryGrid.appendChild(btn);
        });
    }

    buildMemoryDeck();

    if (resetMemoryBtn) {
        resetMemoryBtn.addEventListener("click", function () {
            buildMemoryDeck();
            if (memoryStatusMsg) memoryStatusMsg.textContent = "Fresh cards shuffled for Bonu!";
            playSoftChime(820);
        });
    }

    const wheelResultBox = document.getElementById("wheelResultBox");
    const spinWheelBtn = document.getElementById("spinWheelBtn");
    const wheelSpinsCountEl = document.getElementById("wheelSpinsCount");
    const wheelStatusMsg = document.getElementById("wheelStatusMsg");

    const boraWheelFortunes = [
        "💜 Borahae Boost: Main-character purple energy all day!",
        "🧋 Cafe Treat: Order a Taro Boba or Strawberry Milk!",
        "⛰️ Garpanchkot Throwback: Plan our next mini-trip together!",
        "🐰 Cooky Challenge: Draw a bunny or pink heart on the doodle board!",
        "🎤 Young Forever Vibe: Put on BTS and take a 5-minute break!",
        "🍰 Sweet Bonus: Bake a Bora Taro cake with extra berries!"
    ];
    let wheelSpinsTotal = 0;

    if (spinWheelBtn) {
        spinWheelBtn.addEventListener("click", function () {
            const pick = boraWheelFortunes[Math.floor(Math.random() * boraWheelFortunes.length)];
            wheelSpinsTotal++;
            if (wheelSpinsCountEl) wheelSpinsCountEl.textContent = String(wheelSpinsTotal);
            if (wheelResultBox) wheelResultBox.textContent = pick;
            if (wheelStatusMsg) wheelStatusMsg.textContent = "Spin #" + wheelSpinsTotal + " complete! 💜";
            playSoftChime(900);
            pushStateToCloud({ includeSketch: false });
        });
    }

    // =========================================================================
    // 6. EXISTING SIX MINI-GAMES
    // =========================================================================
    const cakeSpongeLayer = document.getElementById("cakeSpongeLayer");
    const cakeCreamLayer = document.getElementById("cakeCreamLayer");
    const cakeToppingsDisplay = document.getElementById("cakeToppingsDisplay");
    const serveCakeBtn = document.getElementById("serveCakeBtn");
    const resetCakeBtn = document.getElementById("resetCakeBtn");
    const cakeResultMsg = document.getElementById("cakeResultMsg");
    const cakesBakedCount = document.getElementById("cakesBakedCount");

    let selectedSpongeName = "Bora Taro";
    let selectedCreamName = "Lavender";
    let selectedToppings = [];
    let bakedCount = 0;

    function updateToppingsView() {
        if (cakeToppingsDisplay) {
            cakeToppingsDisplay.textContent = selectedToppings.length ? selectedToppings.join(" ") : "✨";
        }
    }

    document.querySelectorAll(".cake-opt").forEach(function (btn) {
        btn.addEventListener("click", function () {
            const type = btn.dataset.type;
            document.querySelectorAll('.cake-opt[data-type="' + type + '"]').forEach(function (b) { b.classList.remove("active"); });
            btn.classList.add("active");
            if (type === "sponge" && cakeSpongeLayer) {
                cakeSpongeLayer.style.background = btn.dataset.val || "#c084fc";
                selectedSpongeName = btn.dataset.name || "Bora Taro";
            } else if (type === "cream" && cakeCreamLayer) {
                cakeCreamLayer.style.background = btn.dataset.val || "#f3e8ff";
                selectedCreamName = btn.dataset.name || "Lavender";
            }
            playSoftChime(780);
            scheduleSaveState({ includeSketch: false });
        });
    });

    document.querySelectorAll(".topping-opt").forEach(function (btn) {
        btn.addEventListener("click", function () {
            const emoji = btn.dataset.emoji || "💜";
            btn.classList.toggle("active");
            if (selectedToppings.includes(emoji)) {
                selectedToppings = selectedToppings.filter(function (i) { return i !== emoji; });
            } else {
                selectedToppings.push(emoji);
            }
            updateToppingsView();
            playSoftChime(860);
            scheduleSaveState({ includeSketch: false });
        });
    });

    if (serveCakeBtn) {
        serveCakeBtn.addEventListener("click", function () {
            bakedCount++;
            if (cakesBakedCount) cakesBakedCount.textContent = String(bakedCount);
            const tops = selectedToppings.length ? " with " + selectedToppings.join("") : "";
            if (cakeResultMsg) {
                cakeResultMsg.textContent = "Bonu baked a " + selectedSpongeName + " & " + selectedCreamName + " cake" + tops + "! 💜";
            }
            playSoftChime(960);
            spawnBoraShower(10);
            pushStateToCloud({ includeSketch: false });
        });
    }

    if (resetCakeBtn) {
        resetCakeBtn.addEventListener("click", function () {
            selectedToppings = [];
            document.querySelectorAll(".topping-opt").forEach(function (b) { b.classList.remove("active"); });
            updateToppingsView();
            if (cakeResultMsg) cakeResultMsg.textContent = "Fresh cake ready to decorate!";
            pushStateToCloud({ includeSketch: false });
        });
    }

    let activePaintColor = "#ef4444";
    const colourCharLabel = document.getElementById("colourCharLabel");
    const colourStatusMsg = document.getElementById("colourStatusMsg");
    const finishColourBtn = document.getElementById("finishColourBtn");
    const resetColourBtn = document.getElementById("resetColourBtn");

    document.querySelectorAll("#colourPaletteRow .paint-dot").forEach(function (dot) {
        dot.addEventListener("click", function () {
            document.querySelectorAll("#colourPaletteRow .paint-dot").forEach(function (d) { d.classList.remove("active"); });
            dot.classList.add("active");
            activePaintColor = dot.dataset.paint || "#ef4444";
            playSoftChime(820);
        });
    });

    document.querySelectorAll("#colourCharTabs .char-tab").forEach(function (tab) {
        tab.addEventListener("click", function () {
            document.querySelectorAll("#colourCharTabs .char-tab").forEach(function (t) { t.classList.remove("active"); });
            tab.classList.add("active");
            const target = tab.dataset.char || "tata";
            document.querySelectorAll(".bt21-colour-svg").forEach(function (svg) { svg.classList.add("hidden"); });
            const activeSvg = document.getElementById("svg-" + target);
            if (activeSvg) activeSvg.classList.remove("hidden");
            if (colourCharLabel) colourCharLabel.textContent = tab.textContent;
        });
    });

    document.querySelectorAll(".bt21-colour-svg .paintable").forEach(function (shape, index) {
        if (!shape.dataset.paintId) {
            const parentSvg = shape.closest("svg");
            shape.dataset.paintId = (parentSvg ? parentSvg.id : "svg") + "-p" + index;
        }
        shape.addEventListener("click", function (e) {
            e.stopPropagation();
            shape.setAttribute("fill", activePaintColor);
            playSoftChime(880);
            scheduleSaveState({ includeSketch: false });
        });
    });

    if (finishColourBtn) {
        finishColourBtn.addEventListener("click", function () {
            if (colourStatusMsg) colourStatusMsg.textContent = "So cute, Bonu! BT21 colouring complete! 💜";
            playSoftChime(960);
            spawnBoraShower(10);
            pushStateToCloud({ includeSketch: false });
        });
    }

    if (resetColourBtn) {
        resetColourBtn.addEventListener("click", function () {
            document.querySelectorAll(".bt21-colour-svg .paintable").forEach(function (shape) {
                shape.setAttribute("fill", "#ffffff");
            });
            if (colourStatusMsg) colourStatusMsg.textContent = "Reset! Pick a colour and tap to paint.";
            pushStateToCloud({ includeSketch: false });
        });
    }

    const snackNeedle = document.getElementById("snackNeedle");
    const snackHeat = document.getElementById("snackHeat");
    const snackActionBtn = document.getElementById("snackActionBtn");
    const snackResetBtn = document.getElementById("snackResetBtn");
    const snackComboEl = document.getElementById("snackCombo");
    const snackBestEl = document.getElementById("snackBest");
    const snackStatusMsg = document.getElementById("snackStatusMsg");

    let snackRunning = false;
    let snackPos = 0;
    let snackDir = 1;
    let snackTimer = null;
    let snackCombo = 0;
    let snackBest = Number(localStorage.getItem("bonuSnackBest") || "0") || 0;
    if (snackBestEl) snackBestEl.textContent = String(snackBest);

    function renderSnackNeedle() {
        if (snackNeedle) snackNeedle.style.left = "calc(" + snackPos + "% - 4px)";
        if (snackHeat) snackHeat.textContent = Math.round(snackPos) + "%";
    }

    if (snackActionBtn) {
        snackActionBtn.addEventListener("click", function () {
            if (!snackRunning) {
                snackRunning = true;
                snackActionBtn.textContent = "Flip Snack!";
                if (snackStatusMsg) snackStatusMsg.textContent = "Tap Flip Snack inside 38%–62%!";
                snackTimer = setInterval(function () {
                    snackPos += snackDir * 2.5;
                    if (snackPos >= 98) { snackPos = 98; snackDir = -1; }
                    if (snackPos <= 0) { snackPos = 0; snackDir = 1; }
                    renderSnackNeedle();
                }, 20);
            } else {
                snackRunning = false;
                clearInterval(snackTimer);
                snackActionBtn.textContent = "Grill Again";
                if (snackPos >= 38 && snackPos <= 62) {
                    snackCombo++;
                    if (snackCombo > snackBest) {
                        snackBest = snackCombo;
                        try { localStorage.setItem("bonuSnackBest", String(snackBest)); } catch (_) {}
                        if (snackBestEl) snackBestEl.textContent = String(snackBest);
                    }
                    if (snackComboEl) snackComboEl.textContent = String(snackCombo);
                    if (snackStatusMsg) snackStatusMsg.textContent = "Yum! Golden Bungeoppang flipped cleanly! 🥟💜";
                    playSoftChime(940);
                    pushStateToCloud({ includeSketch: false });
                } else {
                    snackCombo = 0;
                    if (snackComboEl) snackComboEl.textContent = "0";
                    if (snackStatusMsg) snackStatusMsg.textContent = "Stopped at " + Math.round(snackPos) + "% — aim for 38%–62%!";
                    playSoftChime(520);
                }
            }
        });
    }

    if (snackResetBtn) {
        snackResetBtn.addEventListener("click", function () {
            snackRunning = false;
            clearInterval(snackTimer);
            snackPos = 0;
            snackDir = 1;
            snackCombo = 0;
            if (snackComboEl) snackComboEl.textContent = "0";
            if (snackActionBtn) snackActionBtn.textContent = "Start Grill";
            renderSnackNeedle();
            if (snackStatusMsg) snackStatusMsg.textContent = "Grill sweet red-bean & custard fish cakes!";
        });
    }

    const tapArena = document.getElementById("tapArena");
    const startTapGameBtn = document.getElementById("startTapGameBtn");
    const tapScoreEl = document.getElementById("tapScore");
    const tapBestEl = document.getElementById("tapBest");
    const tapTimerEl = document.getElementById("tapTimer");
    const tapStatusMsg = document.getElementById("tapStatusMsg");

    let tapScore = 0;
    let tapBest = Number(localStorage.getItem("bonuBt21Best") || "0") || 0;
    let tapTimerId = null;
    let tapSpawnId = null;
    if (tapBestEl) tapBestEl.textContent = String(tapBest);

    function stopTapGame() {
        if (tapTimerId) clearInterval(tapTimerId);
        if (tapSpawnId) clearInterval(tapSpawnId);
        tapTimerId = null;
        tapSpawnId = null;
    }

    if (startTapGameBtn && tapArena) {
        startTapGameBtn.addEventListener("click", function () {
            stopTapGame();
            tapScore = 0;
            let timeLeft = 15;
            if (tapScoreEl) tapScoreEl.textContent = "0";
            if (tapTimerEl) tapTimerEl.textContent = "15";
            if (tapStatusMsg) tapStatusMsg.textContent = "Tap every BT21 character!";
            tapArena.innerHTML = "";
            playSoftChime(800);

            function spawnCutie() {
                const btn = document.createElement("button");
                btn.type = "button";
                btn.className = "bt21-target-btn";
                btn.textContent = ["🐰", "🐨", "🦙", "🍪", "🐶", "❤️", "💜"][Math.floor(Math.random() * 7)];
                btn.style.left = (12 + Math.random() * 76) + "%";
                btn.style.top = (18 + Math.random() * 64) + "%";

                btn.addEventListener("click", function () {
                    tapScore++;
                    if (tapScoreEl) tapScoreEl.textContent = String(tapScore);
                    if (tapScore > tapBest) {
                        tapBest = tapScore;
                        try { localStorage.setItem("bonuBt21Best", String(tapBest)); } catch (_) {}
                        if (tapBestEl) tapBestEl.textContent = String(tapBest);
                    }
                    btn.remove();
                    playSoftChime(920);
                });

                tapArena.appendChild(btn);
                setTimeout(function () { if (btn.parentNode) btn.remove(); }, 1250);
            }

            spawnCutie();
            tapSpawnId = setInterval(spawnCutie, 600);

            tapTimerId = setInterval(function () {
                timeLeft--;
                if (tapTimerEl) tapTimerEl.textContent = String(Math.max(0, timeLeft));
                if (timeLeft <= 0) {
                    stopTapGame();
                    tapArena.innerHTML = '<span class="arena-hint">Round over! Tap Start to play again!</span>';
                    if (tapStatusMsg) tapStatusMsg.textContent = "Bonu caught " + tapScore + " BT21 cuties! 💜";
                    spawnBoraShower(10);
                    pushStateToCloud({ includeSketch: false });
                }
            }, 1000);
        });
    }

    const heartPopArena = document.getElementById("heartPopArena");
    const spawnHeartsBtn = document.getElementById("spawnHeartsBtn");
    const clearHeartsBtn = document.getElementById("clearHeartsBtn");
    const heartPopCountEl = document.getElementById("heartPopCount");
    const heartPopMsg = document.getElementById("heartPopMsg");
    let heartPopTotal = 0;

    function addBoraHearts(num) {
        if (!heartPopArena) return;
        if (heartPopArena.querySelector(".arena-hint")) heartPopArena.innerHTML = "";
        const hearts = ["💜", "🩷", "💖", "✨", "🐰"];
        for (let i = 0; i < num; i++) {
            const b = document.createElement("button");
            b.type = "button";
            b.className = "bt21-target-btn";
            b.textContent = hearts[Math.floor(Math.random() * hearts.length)];
            b.style.left = (12 + Math.random() * 76) + "%";
            b.style.top = (18 + Math.random() * 64) + "%";
            b.addEventListener("click", function () {
                heartPopTotal++;
                if (heartPopCountEl) heartPopCountEl.textContent = String(heartPopTotal);
                if (heartPopMsg) heartPopMsg.textContent = "Popped! Borahae energy: " + heartPopTotal + " 💜";
                b.remove();
                playSoftChime(900);
                scheduleSaveState({ includeSketch: false });
            });
            heartPopArena.appendChild(b);
        }
    }

    if (spawnHeartsBtn) {
        spawnHeartsBtn.addEventListener("click", function () {
            addBoraHearts(6);
            playSoftChime(780);
        });
    }

    if (clearHeartsBtn && heartPopArena) {
        clearHeartsBtn.addEventListener("click", function () {
            heartPopArena.innerHTML = '<span class="arena-hint">Tap "Spawn Hearts" to pop floating Bora hearts!</span>';
        });
    }

    const cafeTreats = ["🍓 Strawberry Milk", "💜 Taro Boba", "🍡 Sweet Dango", "🍵 Matcha Latte"];
    const cafeOrderTicket = document.getElementById("cafeOrderTicket");
    const newCafeOrderBtn = document.getElementById("newCafeOrderBtn");
    const cafeServedCountEl = document.getElementById("cafeServedCount");
    const cafeOrderMsg = document.getElementById("cafeOrderMsg");

    let currentCafeOrder = "";
    let cafeServedTotal = 0;

    function pickNextCafeOrder() {
        currentCafeOrder = cafeTreats[Math.floor(Math.random() * cafeTreats.length)];
        if (cafeOrderTicket) cafeOrderTicket.textContent = "Order Ticket: " + currentCafeOrder;
    }

    pickNextCafeOrder();

    if (newCafeOrderBtn) {
        newCafeOrderBtn.addEventListener("click", function () {
            pickNextCafeOrder();
            if (cafeOrderMsg) cafeOrderMsg.textContent = "New order up! Tap the matching treat.";
            playSoftChime(820);
        });
    }

    document.querySelectorAll(".cafe-item-btn").forEach(function (btn) {
        btn.addEventListener("click", function () {
            const chosen = btn.dataset.treat || "";
            if (!currentCafeOrder) pickNextCafeOrder();
            if (chosen === currentCafeOrder) {
                cafeServedTotal++;
                if (cafeServedCountEl) cafeServedCountEl.textContent = String(cafeServedTotal);
                if (cafeOrderMsg) cafeOrderMsg.textContent = "Served " + chosen + "! Bonu's Korean cafe is a hit 💜";
                playSoftChime(950);
                pickNextCafeOrder();
                pushStateToCloud({ includeSketch: false });
            } else {
                if (cafeOrderMsg) cafeOrderMsg.textContent = "Order wants " + currentCafeOrder + ", not " + chosen + "!";
                playSoftChime(540);
            }
        });
    });

    // =========================================================================
    // 7. DOODLING CANVAS
    // =========================================================================
    const btsDrawPrompts = [
        "🎯 Prompt: Draw Tata's Heart Head ❤️",
        "🎯 Prompt: Draw Cooky the Pink Bunny 🐰",
        "🎯 Prompt: Draw Chimmy in a Yellow Hoodie 🐶",
        "🎯 Prompt: Draw a Purple BTS Microphone 🎤",
        "🎯 Prompt: Draw Koya Sleeping with Ears 🐨",
        "🎯 Prompt: Draw a Borahae Cake for Bonu 🎂"
    ];
    let promptIdx = 0;
    const drawPromptText = document.getElementById("drawPromptText");
    const nextDrawPromptBtn = document.getElementById("nextDrawPromptBtn");

    if (nextDrawPromptBtn && drawPromptText) {
        nextDrawPromptBtn.addEventListener("click", function () {
            promptIdx = (promptIdx + 1) % btsDrawPrompts.length;
            drawPromptText.textContent = btsDrawPrompts[promptIdx];
            playSoftChime(840);
            scheduleSaveState({ includeSketch: false });
        });
    }

    const cuteCanvas = document.getElementById("cuteCanvas");
    const syncCanvasBtn = document.getElementById("syncCanvasBtn");
    let canvasCtx = null;

    function snapshotCanvasNow() {
        if (!cuteCanvas || !canvasCtx) return cachedSketchDataUrl;
        cachedSketchDataUrl = cuteCanvas.toDataURL("image/png");
        sketchDirty = false;
        return cachedSketchDataUrl;
    }

    function applyCanvasDataUrl(dataUrl) {
        if (!cuteCanvas || !canvasCtx || !dataUrl || dataUrl === cachedSketchDataUrl) return;
        cachedSketchDataUrl = dataUrl;
        sketchDirty = false;
        const img = new Image();
        img.onload = function () {
            canvasCtx.clearRect(0, 0, cuteCanvas.width, cuteCanvas.height);
            canvasCtx.drawImage(img, 0, 0, cuteCanvas.width, cuteCanvas.height);
        };
        img.src = dataUrl;
    }

    if (cuteCanvas && cuteCanvas.getContext) {
        canvasCtx = cuteCanvas.getContext("2d");
        let isDrawing = false;
        let currentColor = "#9333ea";
        let currentTool = "pen";
        let currentStamp = "💜";
        let brushSize = 5;
        let lastX = 0;
        let lastY = 0;

        function resetCuteBoard() {
            canvasCtx.fillStyle = "#ffffff";
            canvasCtx.fillRect(0, 0, cuteCanvas.width, cuteCanvas.height);
            canvasCtx.fillStyle = "rgba(192, 132, 252, 0.16)";
            for (let x = 22; x < cuteCanvas.width; x += 28) {
                for (let y = 22; y < cuteCanvas.height; y += 28) {
                    canvasCtx.beginPath();
                    canvasCtx.arc(x, y, 1.6, 0, Math.PI * 2);
                    canvasCtx.fill();
                }
            }
            sketchDirty = true;
        }

        function getPt(evt) {
            const rect = cuteCanvas.getBoundingClientRect();
            const sx = cuteCanvas.width / rect.width;
            const sy = cuteCanvas.height / rect.height;
            const cx = evt.touches && evt.touches[0] ? evt.touches[0].clientX : evt.clientX;
            const cy = evt.touches && evt.touches[0] ? evt.touches[0].clientY : evt.clientY;
            return { x: (cx - rect.left) * sx, y: (cy - rect.top) * sy };
        }

        cuteCanvas.addEventListener("mousedown", function (e) {
            const pt = getPt(e);
            isDrawing = true;
            lastX = pt.x;
            lastY = pt.y;
            if (currentTool === "stamp") {
                canvasCtx.save();
                canvasCtx.font = Math.max(24, brushSize * 5) + "px sans-serif";
                canvasCtx.textAlign = "center";
                canvasCtx.textBaseline = "middle";
                canvasCtx.fillText(currentStamp, pt.x, pt.y);
                canvasCtx.restore();
                sketchDirty = true;
                playSoftChime(840);
                scheduleSaveState({ includeSketch: false });
            }
        });

        window.addEventListener("mousemove", function (e) {
            if (!isDrawing || currentTool !== "pen") return;
            const pt = getPt(e);
            canvasCtx.save();
            canvasCtx.beginPath();
            canvasCtx.moveTo(lastX, lastY);
            canvasCtx.lineTo(pt.x, pt.y);
            canvasCtx.strokeStyle = currentColor;
            canvasCtx.lineWidth = brushSize;
            canvasCtx.lineCap = "round";
            canvasCtx.stroke();
            canvasCtx.restore();
            lastX = pt.x;
            lastY = pt.y;
            sketchDirty = true;
        });

        window.addEventListener("mouseup", function () {
            if (isDrawing) {
                isDrawing = false;
                if (sketchDirty) scheduleSaveState({ includeSketch: false });
            }
        });

        cuteCanvas.addEventListener("touchstart", function (e) {
            e.preventDefault();
            const pt = getPt(e);
            isDrawing = true;
            lastX = pt.x;
            lastY = pt.y;
            if (currentTool === "stamp") {
                canvasCtx.save();
                canvasCtx.font = Math.max(24, brushSize * 5) + "px sans-serif";
                canvasCtx.textAlign = "center";
                canvasCtx.textBaseline = "middle";
                canvasCtx.fillText(currentStamp, pt.x, pt.y);
                canvasCtx.restore();
                sketchDirty = true;
                scheduleSaveState({ includeSketch: false });
            }
        }, { passive: false });

        window.addEventListener("touchmove", function (e) {
            if (!isDrawing || currentTool !== "pen") return;
            const pt = getPt(e);
            canvasCtx.save();
            canvasCtx.beginPath();
            canvasCtx.moveTo(lastX, lastY);
            canvasCtx.lineTo(pt.x, pt.y);
            canvasCtx.strokeStyle = currentColor;
            canvasCtx.lineWidth = brushSize;
            canvasCtx.lineCap = "round";
            canvasCtx.stroke();
            canvasCtx.restore();
            lastX = pt.x;
            lastY = pt.y;
            sketchDirty = true;
        }, { passive: false });

        window.addEventListener("touchend", function () {
            if (isDrawing) {
                isDrawing = false;
                if (sketchDirty) scheduleSaveState({ includeSketch: false });
            }
        });

        document.querySelectorAll(".color-swatch").forEach(function (sw) {
            sw.addEventListener("click", function () {
                document.querySelectorAll(".color-swatch").forEach(function (s) { s.classList.remove("active"); });
                sw.classList.add("active");
                currentColor = sw.dataset.color || "#9333ea";
            });
        });

        const brushSizeInput = document.getElementById("brushSizeInput");
        if (brushSizeInput) {
            brushSizeInput.addEventListener("input", function () {
                brushSize = Number(brushSizeInput.value) || 5;
            });
        }

        document.querySelectorAll(".tool-btn").forEach(function (btn) {
            btn.addEventListener("click", function () {
                document.querySelectorAll(".tool-btn").forEach(function (b) { b.classList.remove("active"); });
                btn.classList.add("active");
                currentTool = btn.dataset.tool || "pen";
                if (btn.dataset.stamp) currentStamp = btn.dataset.stamp;
            });
        });

        const clearCanvasBtn = document.getElementById("clearCanvasBtn");
        if (clearCanvasBtn) {
            clearCanvasBtn.addEventListener("click", function () {
                resetCuteBoard();
                pushStateToCloud({ includeSketch: true });
            });
        }

        if (syncCanvasBtn) {
            syncCanvasBtn.addEventListener("click", function () {
                pushStateToCloud({ includeSketch: true });
            });
        }

        const saveCanvasBtn = document.getElementById("saveCanvasBtn");
        if (saveCanvasBtn) {
            saveCanvasBtn.addEventListener("click", function () {
                const link = document.createElement("a");
                link.download = "bonu-bts-bt21-drawing.png";
                link.href = snapshotCanvasNow();
                link.click();
            });
        }

        resetCuteBoard();
        snapshotCanvasNow();
    }

    // =========================================================================
    // 8. LIGHTBOX & POLAROIDS
    // =========================================================================
    const lightbox = document.getElementById("lightbox");
    const lightboxImg = document.getElementById("lightboxImg");
    const lightboxCaption = document.getElementById("lightboxCaption");
    const lightboxClose = document.getElementById("lightboxClose");

    if (lightboxClose && lightbox) {
        lightboxClose.addEventListener("click", function () { lightbox.classList.add("hidden"); });
        lightbox.addEventListener("click", function (e) { if (e.target === lightbox) lightbox.classList.add("hidden"); });
    }

    function wireZoomAndHeart(card, isCustom) {
        const img = card.querySelector("img.zoomable");
        if (img) {
            img.addEventListener("click", function () {
                if (!lightbox || !lightboxImg) return;
                lightboxImg.src = img.src;
                const cap = card.querySelector("figcaption");
                if (lightboxCaption) lightboxCaption.textContent = cap ? cap.textContent : "";
                lightbox.classList.remove("hidden");
            });
        }
        card.addEventListener("dblclick", function () {
            const heart = document.createElement("span");
            heart.className = "photo-pop-heart";
            heart.textContent = "💜";
            card.appendChild(heart);
            playSoftChime(880);
            setTimeout(function () { heart.remove(); }, 760);
        });
        if (isCustom && !card.querySelector(".delete-photo-btn")) {
            const del = document.createElement("button");
            del.type = "button";
            del.className = "delete-photo-btn";
            del.textContent = "×";
            del.addEventListener("click", function (e) {
                e.stopPropagation();
                card.remove();
                pushStateToCloud({ includeSketch: false });
            });
            card.appendChild(del);
        }
    }

    document.querySelectorAll(".polaroid-card, .bts-frame").forEach(function (card) {
        wireZoomAndHeart(card, false);
    });

    const photoFileInput = document.getElementById("photoFileInput");
    const choosePhotoBtn = document.getElementById("choosePhotoBtn");
    const photoCaptionInput = document.getElementById("photoCaptionInput");
    const addPhotoBtn = document.getElementById("addPhotoBtn");
    const photoUploadStatus = document.getElementById("photoUploadStatus");
    const memoriesGallery = document.getElementById("memoriesGallery");
    let chosenDataUrl = "";

    function appendCustomPolaroidCard(imageUrl, captionText, customId) {
        if (!memoriesGallery) return;
        const id = customId || ("custom-" + Date.now() + "-" + Math.floor(Math.random() * 1000));
        if (memoriesGallery.querySelector('[data-custom-id="' + id + '"]')) return;

        const fig = document.createElement("figure");
        fig.className = "polaroid-card tilt-left";
        fig.dataset.customId = id;
        fig.innerHTML =
            '<div class="tape"></div>' +
            '<img src="' + imageUrl + '" alt="Uploaded memory" class="zoomable" loading="lazy" />' +
            '<figcaption contenteditable="' + (editModeEnabled ? "true" : "false") + '">' + captionText + "</figcaption>";
        memoriesGallery.appendChild(fig);
        wireZoomAndHeart(fig, true);
        attachEditableListener(fig.querySelector("figcaption"));
    }

    if (choosePhotoBtn && photoFileInput) {
        choosePhotoBtn.addEventListener("click", function () { photoFileInput.click(); });
        photoFileInput.addEventListener("change", function () {
            const file = photoFileInput.files && photoFileInput.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = function (ev) {
                chosenDataUrl = String((ev.target && ev.target.result) || "");
                if (photoUploadStatus) photoUploadStatus.textContent = "Ready to add: " + file.name;
            };
            reader.readAsDataURL(file);
        });
    }

    if (addPhotoBtn && memoriesGallery) {
        addPhotoBtn.addEventListener("click", function () {
            if (!chosenDataUrl) {
                if (photoUploadStatus) photoUploadStatus.textContent = "Choose a photo first, Bonu!";
                return;
            }
            const capText = (photoCaptionInput && photoCaptionInput.value.trim()) || "Bonu & me memory 💜";
            appendCustomPolaroidCard(chosenDataUrl, capText, "custom-" + Date.now());
            chosenDataUrl = "";
            if (photoFileInput) photoFileInput.value = "";
            if (photoCaptionInput) photoCaptionInput.value = "";
            if (photoUploadStatus) photoUploadStatus.textContent = "Polaroid added & syncing! 💜";
            spawnBoraShower(10);
            pushStateToCloud({ includeSketch: false });
        });
    }

    // =========================================================================
    // 9. ENVELOPE LETTER
    // =========================================================================
    const envelopeBox = document.getElementById("envelopeBox");
    const letterContent = document.getElementById("letterContent");
    const closeLetterBtn = document.getElementById("closeLetterBtn");
    const saveLetterBtn = document.getElementById("saveLetterBtn");

    if (envelopeBox && letterContent) {
        envelopeBox.addEventListener("click", function (e) {
            if (e.target.closest("#letterContent")) return;
            letterContent.style.display = "block";
            playSoftChime(880);
        });
    }

    if (closeLetterBtn && letterContent) {
        closeLetterBtn.addEventListener("click", function (e) {
            e.stopPropagation();
            letterContent.style.display = "none";
        });
    }

    if (saveLetterBtn) {
        saveLetterBtn.addEventListener("click", function (e) {
            e.stopPropagation();
            pushStateToCloud({ includeSketch: false });
            saveLetterBtn.textContent = "Saved 💜";
            setTimeout(function () { saveLetterBtn.textContent = "Save Note"; }, 1400);
        });
    }

    // =========================================================================
    // 10. LOCAL STORAGE CACHE + FIREBASE FIRESTORE SYNC
    // =========================================================================
    function collectPageState(options) {
        const includeSketch = Boolean(options && options.includeSketch && sketchDirty);
        const edits = {};
        document.querySelectorAll("[contenteditable]").forEach(function (el, idx) {
            const key = el.dataset.editKey || ("ce_" + idx);
            edits[key] = el.innerHTML;
        });

        const paintedParts = {};
        document.querySelectorAll(".bt21-colour-svg .paintable").forEach(function (shape) {
            if (shape.dataset.paintId) {
                paintedParts[shape.dataset.paintId] = shape.getAttribute("fill");
            }
        });

        const customPolaroids = [];
        document.querySelectorAll("#memoriesGallery .polaroid-card[data-custom-id]").forEach(function (card) {
            const img = card.querySelector("img");
            const cap = card.querySelector("figcaption");
            if (img && img.src) {
                customPolaroids.push({
                    id: card.dataset.customId,
                    src: img.src,
                    caption: cap ? cap.innerHTML : ""
                });
            }
        });

        const stateObj = {
            edits: edits,
            bakedCount: bakedCount,
            cafeServedTotal: cafeServedTotal,
            heartPopTotal: heartPopTotal,
            snackBest: snackBest,
            tapBest: tapBest,
            runnerBest: runnerBest,
            rhythmBest: rhythmBest,
            memoryBest: memoryBest,
            wheelSpinsTotal: wheelSpinsTotal,
            paintedParts: paintedParts,
            customPolaroids: customPolaroids
        };

        if (includeSketch) {
            stateObj.sketchDataUrl = snapshotCanvasNow();
        } else if (cachedSketchDataUrl) {
            stateObj.sketchDataUrl = cachedSketchDataUrl;
        }

        return stateObj;
    }

    function saveLocalCache(stateObj) {
        try {
            localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(stateObj));
        } catch (_) {}
    }

    function readLocalCache() {
        try {
            const raw = localStorage.getItem(LOCAL_CACHE_KEY);
            return raw ? JSON.parse(raw) : null;
        } catch (_) {
            return null;
        }
    }

    function applyPageState(payload) {
        if (!payload || typeof payload !== "object") return;
        isApplyingState = true;
        try {
            if (payload.edits && typeof payload.edits === "object") {
                document.querySelectorAll("[contenteditable]").forEach(function (el, idx) {
                    const key = el.dataset.editKey || ("ce_" + idx);
                    if (Object.prototype.hasOwnProperty.call(payload.edits, key) && document.activeElement !== el) {
                        if (el.innerHTML !== payload.edits[key]) {
                            el.innerHTML = payload.edits[key];
                        }
                    }
                });
            }

            if (typeof payload.bakedCount === "number") {
                bakedCount = payload.bakedCount;
                if (cakesBakedCount) cakesBakedCount.textContent = String(bakedCount);
            }
            if (typeof payload.cafeServedTotal === "number") {
                cafeServedTotal = payload.cafeServedTotal;
                if (cafeServedCountEl) cafeServedCountEl.textContent = String(cafeServedTotal);
            }
            if (typeof payload.heartPopTotal === "number") {
                heartPopTotal = payload.heartPopTotal;
                if (heartPopCountEl) heartPopCountEl.textContent = String(heartPopTotal);
            }
            if (typeof payload.snackBest === "number" && payload.snackBest > snackBest) {
                snackBest = payload.snackBest;
                if (snackBestEl) snackBestEl.textContent = String(snackBest);
            }
            if (typeof payload.tapBest === "number" && payload.tapBest > tapBest) {
                tapBest = payload.tapBest;
                if (tapBestEl) tapBestEl.textContent = String(tapBest);
            }
            if (typeof payload.runnerBest === "number" && payload.runnerBest > runnerBest) {
                runnerBest = payload.runnerBest;
                if (runnerBestEl) runnerBestEl.textContent = String(runnerBest);
            }
            if (typeof payload.rhythmBest === "number" && payload.rhythmBest > rhythmBest) {
                rhythmBest = payload.rhythmBest;
                if (rhythmBestEl) rhythmBestEl.textContent = String(rhythmBest);
            }
            if (typeof payload.memoryBest === "number" && (memoryBest === 0 || payload.memoryBest < memoryBest)) {
                memoryBest = payload.memoryBest;
                if (memoryBestEl && memoryBest > 0) memoryBestEl.textContent = String(memoryBest);
            }
            if (typeof payload.wheelSpinsTotal === "number") {
                wheelSpinsTotal = payload.wheelSpinsTotal;
                if (wheelSpinsCountEl) wheelSpinsCountEl.textContent = String(wheelSpinsTotal);
            }

            if (payload.paintedParts && typeof payload.paintedParts === "object") {
                document.querySelectorAll(".bt21-colour-svg .paintable").forEach(function (shape) {
                    const pid = shape.dataset.paintId;
                    if (pid && Object.prototype.hasOwnProperty.call(payload.paintedParts, pid)) {
                        shape.setAttribute("fill", payload.paintedParts[pid]);
                    }
                });
            }

            if (Array.isArray(payload.customPolaroids) && memoriesGallery) {
                const desiredIds = new Set(payload.customPolaroids.map(function (p) { return p.id; }));
                memoriesGallery.querySelectorAll(".polaroid-card[data-custom-id]").forEach(function (existing) {
                    if (!desiredIds.has(existing.dataset.customId)) existing.remove();
                });
                payload.customPolaroids.forEach(function (p) {
                    if (p && p.id && p.src) {
                        const existingCard = memoriesGallery.querySelector('[data-custom-id="' + p.id + '"]');
                        if (!existingCard) {
                            appendCustomPolaroidCard(p.src, p.caption || "", p.id);
                        } else {
                            const capEl = existingCard.querySelector("figcaption");
                            if (capEl && document.activeElement !== capEl && typeof p.caption === "string") {
                                capEl.innerHTML = p.caption;
                            }
                        }
                    }
                });
            }

            if (typeof payload.sketchDataUrl === "string" && payload.sketchDataUrl.startsWith("data:image/png")) {
                applyCanvasDataUrl(payload.sketchDataUrl);
            }
        } finally {
            isApplyingState = false;
        }
    }

    async function pushStateToCloud(options) {
        if (isApplyingState) return;
        const stateObj = collectPageState(options);
        saveLocalCache(stateObj);

        if (!window.boraCloud) {
            setSyncStatus("🟣 Saved Locally");
            return;
        }

        setSyncStatus("🟣 Firebase: Saving...");
        try {
            await window.boraCloud.save(stateObj);
            setSyncStatus("🟢 Firebase: Synced");
        } catch (_) {
            setSyncStatus("🟡 Saved Locally • Retry");
        }
    }

    function scheduleSaveState(options) {
        if (isApplyingState) return;
        const opts = options || { includeSketch: false };
        saveLocalCache(collectPageState(opts));
        if (saveTimer) clearTimeout(saveTimer);
        saveTimer = setTimeout(function () {
            pushStateToCloud(opts);
        }, 900);
    }

    function attachEditableListener(el) {
        if (!el || el.dataset.syncBound) return;
        el.dataset.syncBound = "1";
        el.addEventListener("input", function () {
            saveLocalCache(collectPageState({ includeSketch: false }));
        });
        el.addEventListener("blur", function () {
            pushStateToCloud({ includeSketch: false });
        });
    }

    document.querySelectorAll("[contenteditable]").forEach(attachEditableListener);

    if (syncNowBtn) {
        syncNowBtn.addEventListener("click", function () {
            pushStateToCloud({ includeSketch: sketchDirty });
        });
    }

    let cloudInitialized = false;
    async function initCloudSync() {
        if (cloudInitialized || !window.boraCloud) return;
        cloudInitialized = true;
        try {
            const remotePayload = await window.boraCloud.load();
            if (remotePayload) {
                applyPageState(remotePayload);
                saveLocalCache(remotePayload);
                setSyncStatus("🟢 Firebase: Synced");
            }
            window.boraCloud.subscribe(function (livePayload) {
                applyPageState(livePayload);
                saveLocalCache(livePayload);
                setSyncStatus("🟢 Firebase: Live Updated");
            });
        } catch (_) {
            setSyncStatus("🟡 Using Local Save");
        }
    }

    const cachedOnBoot = readLocalCache();
    if (cachedOnBoot && Object.keys(cachedOnBoot).length > 0) {
        applyPageState(cachedOnBoot);
        setSyncStatus("🟣 Loaded Local Save");
    }

    initCloudSync();
    window.addEventListener("bora-cloud-ready", initCloudSync);
});
