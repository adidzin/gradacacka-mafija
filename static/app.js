const ROLES = {
    mafija: {
        name: "Mafija",
        icon: "🕶️",
        team: "mafia",
        teamLabel: "MAFIJA",
        desc: "Noću zajedno s ostalim mafijašima biraš žrtvu. Danju se pretvaraj da si običan građanin."
    },
    kum: {
        name: "Kum (Don)",
        icon: "👑",
        team: "mafia",
        teamLabel: "MAFIJA",
        desc: "Vođa grada iz sjene. Učestvuješ u noćnom napadu, a ako te Policajac provjeri – izgledaš nevino!"
    },
    doktor: {
        name: "Doktor",
        icon: "🩺",
        team: "gradjani",
        teamLabel: "GRAĐANI",
        desc: "Svake noći biraš jednog igrača (možeš i sebe) kojeg ćeš spasiti ako ga Mafija napadne."
    },
    policajac: {
        name: "Policajac",
        icon: "🕵️",
        team: "gradjani",
        teamLabel: "GRAĐANI",
        desc: "Svake noći istražuješ jednog igrača i saznaješ da li pripada Mafiji."
    },
    dama: {
        name: "Dama",
        icon: "💃",
        team: "gradjani",
        teamLabel: "GRAĐANI",
        desc: "Svake noći ušutkaš jednog igrača – ne smije pričati tokom dana. Ako Mafija bude izglasana, postaješ nova Mafija!"
    },
    luda: {
        name: "Luda",
        icon: "🃏",
        team: "neutral",
        teamLabel: "NEUTRALNA",
        desc: "Tvoj jedini cilj je da te građani izglasaju tokom dana! Ako ispadneš glasanjem – pobjeđuješ."
    },
    gradjanin: {
        name: "Građanin",
        icon: "🏘️",
        team: "gradjani",
        teamLabel: "GRAĐANI",
        desc: "Nemaš noćnu moć. Pažljivo slušaj, prati reakcije i danju glasaj za izbacivanje Mafije."
    }
};

const RING_CIRCUMFERENCE = 326.72;

let state = {
    mode: "pass",
    playerNames: JSON.parse(localStorage.getItem("gm_players") || '["Adnan", "Emina", "Tarik", "Lejla", "Mirza"]'),
    mafiaCount: 1,
    players: [],
    round: 1,
    revealIndex: 0,
    cardFlipped: false,
    nightQueue: [],
    nightIndex: 0,
    nightMafiaVotes: [],
    nightDoctorSave: null,
    nightDamaBlock: null,
    selectedTargetId: null,
    voteQueue: [],
    voteIndex: 0,
    votes: {},
    narratorPrivacy: false
};

const timers = {
    day: { seconds: 120, total: 120, interval: null },
    narrator: { seconds: 120, total: 120, interval: null },
    imp: { seconds: 120, total: 120, interval: null }
};

// --- INICIJALIZACIJA ---
document.addEventListener("DOMContentLoaded", () => {
    renderPlayerChips();
    document.getElementById("player-input").addEventListener("keydown", (e) => {
        if (e.key === "Enter") addPlayer();
    });

    ["gesturestart", "gesturechange", "gestureend"].forEach(evt => {
        document.addEventListener(evt, (e) => e.preventDefault(), { passive: false });
    });
    document.addEventListener("touchstart", (e) => {
        if (e.touches.length > 1) e.preventDefault();
    }, { passive: false });
    let lastTouchEnd = 0;
    document.addEventListener("touchend", (e) => {
        const now = Date.now();
        if (now - lastTouchEnd <= 300) e.preventDefault();
        lastTouchEnd = now;
    }, { passive: false });
});

function showScreen(id) {
    document.querySelectorAll(".screen").forEach(s => s.classList.remove("active"));
    document.getElementById(id).classList.add("active");
    const shell = document.querySelector(".app-shell");
    if (shell) shell.scrollTop = 0;
}

// --- IN-APP MODAL ---
function openModal({ title, message, confirmText = "U redu", cancelText = null, onConfirm = null }) {
    const backdrop = document.getElementById("app-modal");
    document.getElementById("modal-title").textContent = title;
    document.getElementById("modal-msg").textContent = message;

    const actions = document.getElementById("modal-actions");
    actions.innerHTML = "";

    if (cancelText) {
        const cancelBtn = document.createElement("button");
        cancelBtn.type = "button";
        cancelBtn.className = "btn-secondary";
        cancelBtn.textContent = cancelText;
        cancelBtn.onclick = () => backdrop.classList.add("hidden");
        actions.appendChild(cancelBtn);
    }

    const okBtn = document.createElement("button");
    okBtn.type = "button";
    okBtn.className = "btn-primary";
    okBtn.textContent = confirmText;
    okBtn.onclick = () => {
        backdrop.classList.add("hidden");
        if (onConfirm) onConfirm();
    };
    actions.appendChild(okBtn);

    backdrop.classList.remove("hidden");
}

// --- POČETNI EKRAN ---
function selectMode(mode) {
    state.mode = mode;
    document.querySelectorAll(".mode-btn").forEach(b => {
        b.classList.toggle("active", b.dataset.mode === mode);
    });
    const hint = document.getElementById("mode-hint");
    hint.textContent = mode === "pass"
        ? "Dodaj najmanje 4 igrača. Mobitel ide od ruke do ruke."
        : "Dodaj igrače (bez Naratora). Nakon podjele uloga, Narator preuzima mobitel.";
}

function savePlayers() {
    localStorage.setItem("gm_players", JSON.stringify(state.playerNames));
}

function addPlayer() {
    const input = document.getElementById("player-input");
    const name = input.value.trim();
    if (!name) return;
    if (state.playerNames.some(p => p.toLowerCase() === name.toLowerCase())) {
        showHomeError("Igrač s tim imenom već postoji.");
        return;
    }
    state.playerNames.push(name);
    input.value = "";
    hideHomeError();
    savePlayers();
    renderPlayerChips();
    clampMafiaCount();
}

function removePlayer(idx) {
    state.playerNames.splice(idx, 1);
    savePlayers();
    renderPlayerChips();
    clampMafiaCount();
}

function clearPlayers() {
    state.playerNames = [];
    savePlayers();
    renderPlayerChips();
    clampMafiaCount();
}

function renderPlayerChips() {
    const list = document.getElementById("player-list");
    document.getElementById("player-count").textContent = state.playerNames.length;
    list.innerHTML = state.playerNames.map((name, i) => `
        <li class="player-chip">
            <span class="chip-avatar">${escapeHtml(name.charAt(0))}</span>
            <span>${escapeHtml(name)}</span>
            <button type="button" onclick="removePlayer(${i})" aria-label="Ukloni">×</button>
        </li>
    `).join("");
}

function clampMafiaCount() {
    const maxMafia = Math.max(1, Math.floor((state.playerNames.length - 1) / 2));
    state.mafiaCount = Math.min(Math.max(1, state.mafiaCount), maxMafia);
    document.getElementById("mafia-count-val").textContent = state.mafiaCount;
}

function changeMafiaCount(delta) {
    const maxMafia = Math.max(1, Math.floor((state.playerNames.length - 1) / 2));
    state.mafiaCount = Math.min(Math.max(1, state.mafiaCount + delta), maxMafia);
    document.getElementById("mafia-count-val").textContent = state.mafiaCount;
}

function showHomeError(msg) {
    const el = document.getElementById("home-error");
    el.textContent = msg;
    el.classList.remove("hidden");
}

function hideHomeError() {
    document.getElementById("home-error").classList.add("hidden");
}

function toggleGuide() {
    const list = document.getElementById("guide-list");
    const plus = document.getElementById("guide-plus");
    const isHidden = list.classList.toggle("hidden");
    plus.textContent = isHidden ? "+" : "−";
}

// --- POKRETANJE IGRE I PODJELA ULOGA ---
function startGame() {
    hideHomeError();
    const n = state.playerNames.length;
    if (n < 4) {
        showHomeError("Potrebna su najmanje 4 igrača za početak igre.");
        return;
    }

    const useDoktor = document.getElementById("role-doktor").checked;
    const usePolicajac = document.getElementById("role-policajac").checked;
    const useKum = document.getElementById("role-kum").checked;
    const useDama = document.getElementById("role-dama").checked;
    const useLuda = document.getElementById("role-luda").checked;

    const mafiaSlots = Math.min(state.mafiaCount, Math.floor((n - 1) / 2));
    const roleDeck = [];

    if (useKum && mafiaSlots >= 1) {
        roleDeck.push("kum");
        for (let i = 1; i < mafiaSlots; i++) roleDeck.push("mafija");
    } else {
        for (let i = 0; i < mafiaSlots; i++) roleDeck.push("mafija");
    }

    if (useDoktor && roleDeck.length < n) roleDeck.push("doktor");
    if (usePolicajac && roleDeck.length < n) roleDeck.push("policajac");
    if (useDama && roleDeck.length < n) roleDeck.push("dama");
    if (useLuda && roleDeck.length < n) roleDeck.push("luda");

    while (roleDeck.length < n) roleDeck.push("gradjanin");

    shuffleArray(roleDeck);

    state.players = state.playerNames.map((name, idx) => ({
        id: idx,
        name,
        role: roleDeck[idx],
        originalRole: roleDeck[idx],
        alive: true,
        justBecameMafia: false
    }));

    state.round = 1;
    state.revealIndex = 0;
    state.nightMafiaVotes = [];
    state.nightDoctorSave = null;
    state.nightDamaBlock = null;
    state.selectedTargetId = null;
    stopAllTimers();

    loadRevealCard();
    showScreen("screen-reveal");
}

function loadRevealCard() {
    const player = state.players[state.revealIndex];
    const info = ROLES[player.role];
    state.cardFlipped = false;
    state.selectedTargetId = null;

    document.getElementById("reveal-progress").textContent = `Igrač ${state.revealIndex + 1} / ${state.players.length}`;
    document.getElementById("reveal-player-name").textContent = player.name;
    document.getElementById("role-card").classList.remove("flipped");
    document.getElementById("btn-next-reveal").classList.add("hidden");
    document.getElementById("reveal-action-box").classList.add("hidden");
    document.getElementById("reveal-police-result").classList.add("hidden");

    document.getElementById("role-icon").textContent = info.icon;
    document.getElementById("role-title").textContent = info.name;
    document.getElementById("role-desc").textContent = info.desc;

    const badge = document.getElementById("role-team-badge");
    badge.textContent = info.teamLabel;
    badge.className = `team-badge team-${info.team}`;

    const matesBox = document.getElementById("role-teammates");
    if (info.team === "mafia") {
        const mates = state.players.filter(p => ROLES[p.role].team === "mafia" && p.id !== player.id);
        matesBox.textContent = mates.length > 0
            ? "Saučesnici: " + mates.map(m => m.name).join(", ")
            : "Ti si jedini član Mafije u gradu.";
        matesBox.classList.remove("hidden");
    } else {
        matesBox.classList.add("hidden");
    }
}

function toggleRevealCard() {
    if (state.cardFlipped) return;
    state.cardFlipped = true;
    document.getElementById("role-card").classList.add("flipped");

    const btn = document.getElementById("btn-next-reveal");
    const isLast = state.revealIndex === state.players.length - 1;
    btn.textContent = isLast
        ? (state.mode === "pass" ? "OBJAVI PRVO JUTRO" : "PREDAJ TELEFON NARATORU")
        : "SAKRIJ I PREDAJ DALJE";

    if (state.mode === "narrator") {
        btn.classList.remove("hidden");
        return;
    }

    const player = state.players[state.revealIndex];
    const info = ROLES[player.role];
    const titleEl = document.getElementById("reveal-action-title");
    const descEl = document.getElementById("reveal-action-desc");
    const targetsEl = document.getElementById("reveal-targets");

    document.getElementById("reveal-action-box").classList.remove("hidden");

    if (info.team === "mafia" || player.role === "doktor" || player.role === "policajac" || player.role === "dama") {
        let selectable = state.players;
        if (info.team === "mafia") {
            titleEl.textContent = "Noć 1: Odaberi žrtvu";
            descEl.textContent = "Koga Mafija napada prve noći?";
            selectable = state.players.filter(p => ROLES[p.role].team !== "mafia");
        } else if (player.role === "doktor") {
            titleEl.textContent = "Noć 1: Koga spašavaš?";
            descEl.textContent = "Možeš zaštititi bilo koga, uključujući i sebe.";
        } else if (player.role === "dama") {
            titleEl.textContent = "Noć 1: Koga ušutkavaš?";
            descEl.textContent = "Odabrani igrač neće smjeti pričati tokom prvog dana.";
            selectable = state.players.filter(p => p.id !== player.id);
        } else {
            titleEl.textContent = "Noć 1: Koga provjeravaš?";
            descEl.textContent = "Odmah saznaješ da li je osoba Mafija.";
            selectable = state.players.filter(p => p.id !== player.id);
        }

        targetsEl.innerHTML = selectable.map(t => `
            <button type="button" class="target-btn" data-id="${t.id}" onclick="selectRevealTarget(${t.id})">
                ${escapeHtml(t.name)}
            </button>
        `).join("");
    } else {
        renderMathChallenge("reveal-targets", titleEl, descEl, () => {
            btn.classList.remove("hidden");
        });
    }
}

function selectRevealTarget(targetId) {
    const player = state.players[state.revealIndex];
    const buttons = document.querySelectorAll("#reveal-targets .target-btn");

    if (player.role === "policajac") {
        if (state.selectedTargetId !== null) return;
        state.selectedTargetId = targetId;
        buttons.forEach(b => {
            b.disabled = true;
            if (Number(b.dataset.id) === targetId) b.classList.add("selected");
        });

        const target = state.players.find(p => p.id === targetId);
        const isDetectedMafia = target.role === "mafija";
        const resBox = document.getElementById("reveal-police-result");
        resBox.className = `result-box ${isDetectedMafia ? "result-mafia" : "result-safe"}`;
        resBox.textContent = isDetectedMafia
            ? `🚨 ${target.name} JE MAFIJA!`
            : `✅ ${target.name} NIJE MAFIJA.`;
        resBox.classList.remove("hidden");
        document.getElementById("btn-next-reveal").classList.remove("hidden");
        return;
    }

    state.selectedTargetId = targetId;
    buttons.forEach(b => b.classList.toggle("selected", Number(b.dataset.id) === targetId));
    document.getElementById("btn-next-reveal").classList.remove("hidden");
}

function nextReveal() {
    if (state.mode === "pass") {
        const player = state.players[state.revealIndex];
        const info = ROLES[player.role];
        if (info.team === "mafia" && state.selectedTargetId !== null) {
            state.nightMafiaVotes.push({ voterId: player.id, targetId: state.selectedTargetId });
        } else if (player.role === "doktor") {
            state.nightDoctorSave = state.selectedTargetId;
        } else if (player.role === "dama") {
            state.nightDamaBlock = state.selectedTargetId;
        }
    }

    state.revealIndex++;
    if (state.revealIndex < state.players.length) {
        loadRevealCard();
    } else {
        if (state.mode === "pass") {
            resolvePassNight();
        } else {
            openNarratorDashboard();
        }
    }
}

function renderMathChallenge(containerId, titleEl, descEl, onSolved) {
    const ops = ["+", "-", "×"];
    const op = ops[Math.floor(Math.random() * ops.length)];
    let a, b, ans;
    if (op === "+") {
        a = Math.floor(Math.random() * 14) + 3;
        b = Math.floor(Math.random() * 14) + 2;
        ans = a + b;
    } else if (op === "-") {
        a = Math.floor(Math.random() * 14) + 10;
        b = Math.floor(Math.random() * 9) + 1;
        ans = a - b;
    } else {
        a = Math.floor(Math.random() * 7) + 2;
        b = Math.floor(Math.random() * 7) + 2;
        ans = a * b;
    }

    const choices = new Set([ans]);
    while (choices.size < 4) {
        const offset = Math.floor(Math.random() * 7) - 3;
        const fake = ans + offset;
        if (fake >= 0 && fake !== ans) choices.add(fake);
    }
    const shuffled = Array.from(choices);
    shuffleArray(shuffled);

    titleEl.textContent = `Zadatak: ${a} ${op} ${b} = ?`;
    descEl.textContent = "Riješi zadatak kako niko ne bi znao ko ima posebnu ulogu.";

    const container = document.getElementById(containerId);
    container.innerHTML = shuffled.map(val => `
        <button type="button" class="target-btn" data-val="${val}">${val}</button>
    `).join("");

    container.querySelectorAll(".target-btn").forEach(btn => {
        btn.addEventListener("click", () => {
            const val = Number(btn.dataset.val);
            if (val === ans) {
                btn.classList.add("correct");
                container.querySelectorAll(".target-btn").forEach(x => x.disabled = true);
                onSolved();
            } else {
                btn.classList.add("wrong");
                btn.disabled = true;
            }
        });
    });
}

// --- NAČIN 1: NOĆNA FAZA ---
function startPassNight() {
    stopAllTimers();
    state.nightQueue = state.players.filter(p => p.alive);
    state.nightIndex = 0;
    state.nightMafiaVotes = [];
    state.nightDoctorSave = null;
    state.nightDamaBlock = null;
    state.selectedTargetId = null;

    document.getElementById("night-round-badge").textContent = `🌙 NOĆ ${state.round}`;
    showScreen("screen-pass-night");
    loadNightCover();
}

function loadNightCover() {
    const player = state.nightQueue[state.nightIndex];
    document.getElementById("night-player-name").textContent = player.name;
    document.getElementById("night-cover").classList.remove("hidden");
    document.getElementById("night-action").classList.add("hidden");
}

function openNightAction() {
    const player = state.nightQueue[state.nightIndex];
    const info = ROLES[player.role];
    state.selectedTargetId = null;

    document.getElementById("night-cover").classList.add("hidden");
    document.getElementById("night-action").classList.remove("hidden");
    document.getElementById("police-result").classList.add("hidden");
    document.getElementById("btn-night-confirm").classList.add("hidden");

    const tag = document.getElementById("night-role-tag");
    tag.textContent = `${info.icon} ${info.name}`;
    tag.className = `team-badge team-${info.team}`;

    const title = document.getElementById("night-action-title");
    const desc = document.getElementById("night-action-desc");
    const targetsEl = document.getElementById("night-targets");

    const alive = state.players.filter(p => p.alive);
    let selectable = alive;

    if (info.team === "mafia") {
        title.textContent = "Odaberi žrtvu za večeras";
        desc.textContent = player.justBecameMafia
            ? "⚡ Mafija je izglasana – sada si ti nova Mafija! Odaberi žrtvu."
            : "Ako ima više mafijaša, glasovi se sabiraju.";
        player.justBecameMafia = false;
        selectable = alive.filter(p => ROLES[p.role].team !== "mafia");
    } else if (player.role === "doktor") {
        title.textContent = "Koga želiš spasiti večeras?";
        desc.textContent = "Možeš zaštititi i sebe.";
    } else if (player.role === "policajac") {
        title.textContent = "Koga želiš provjeriti?";
        desc.textContent = "Odmah ćeš vidjeti da li je osoba član Mafije.";
        selectable = alive.filter(p => p.id !== player.id);
    } else if (player.role === "dama") {
        title.textContent = "Koga ušutkavaš večeras?";
        desc.textContent = "Odabrani igrač neće smjeti pričati tokom dana.";
        selectable = alive.filter(p => p.id !== player.id);
    } else {
        renderMathChallenge("night-targets", title, desc, () => {
            document.getElementById("btn-night-confirm").classList.remove("hidden");
        });
        return;
    }

    targetsEl.innerHTML = selectable.map(t => `
        <button type="button" class="target-btn" data-id="${t.id}" onclick="selectNightTarget(${t.id})">
            ${escapeHtml(t.name)}
        </button>
    `).join("");
}

function selectNightTarget(targetId) {
    const player = state.nightQueue[state.nightIndex];
    const buttons = document.querySelectorAll("#night-targets .target-btn");

    if (player.role === "policajac") {
        if (state.selectedTargetId !== null) return;
        state.selectedTargetId = targetId;
        buttons.forEach(b => {
            b.disabled = true;
            if (Number(b.dataset.id) === targetId) b.classList.add("selected");
        });

        const target = state.players.find(p => p.id === targetId);
        const isDetectedMafia = target.role === "mafija";
        const resBox = document.getElementById("police-result");
        resBox.className = `result-box ${isDetectedMafia ? "result-mafia" : "result-safe"}`;
        resBox.textContent = isDetectedMafia
            ? `🚨 ${target.name} JE MAFIJA!`
            : `✅ ${target.name} NIJE MAFIJA.`;
        resBox.classList.remove("hidden");
        document.getElementById("btn-night-confirm").classList.remove("hidden");
        return;
    }

    state.selectedTargetId = targetId;
    buttons.forEach(b => b.classList.toggle("selected", Number(b.dataset.id) === targetId));
    document.getElementById("btn-night-confirm").classList.remove("hidden");
}

function finishNightTurn() {
    const player = state.nightQueue[state.nightIndex];
    const info = ROLES[player.role];

    if (info.team === "mafia" && state.selectedTargetId !== null) {
        state.nightMafiaVotes.push({ voterId: player.id, targetId: state.selectedTargetId });
    } else if (player.role === "doktor") {
        state.nightDoctorSave = state.selectedTargetId;
    } else if (player.role === "dama") {
        state.nightDamaBlock = state.selectedTargetId;
    }

    state.nightIndex++;
    if (state.nightIndex < state.nightQueue.length) {
        loadNightCover();
    } else {
        resolvePassNight();
    }
}

function resolvePassNight() {
    const mafiaTargets = state.nightMafiaVotes.map(v => v.targetId);
    const victimId = pickTopVoted(mafiaTargets);
    let killedPlayer = null;
    let saved = false;

    if (victimId !== null) {
        if (victimId === state.nightDoctorSave) {
            saved = true;
        } else {
            killedPlayer = state.players.find(p => p.id === victimId);
            if (killedPlayer) killedPlayer.alive = false;
        }
    }

    if (checkWinner()) return;

    const silenced = state.nightDamaBlock !== null
        ? state.players.find(p => p.id === state.nightDamaBlock && p.alive)
        : null;
    const silenceMsg = silenced ? ` 🤫 ${silenced.name} je ušutkan i ne smije pričati ovog dana!` : "";

    document.getElementById("morning-round-badge").textContent = `☀️ DAN ${state.round}`;
    if (killedPlayer) {
        document.getElementById("morning-icon").textContent = "💀";
        document.getElementById("morning-title").textContent = `${killedPlayer.name} je eliminisan!`;
        document.getElementById("morning-text").textContent =
            `Grad se probudio u šoku. ${killedPlayer.name} nije preživio noć. Uloga ostaje tajna do kraja igre.${silenceMsg}`;
    } else if (saved) {
        document.getElementById("morning-icon").textContent = "🩺";
        document.getElementById("morning-title").textContent = "Doktor je spasio grad!";
        document.getElementById("morning-text").textContent =
            `Mafija je napala tokom noći, ali je Doktor reagovao na vrijeme. Svi su živi!${silenceMsg}`;
    } else {
        document.getElementById("morning-icon").textContent = "🌅";
        document.getElementById("morning-title").textContent = "Mirna noć u Gradačcu";
        document.getElementById("morning-text").textContent = `Niko nije stradao tokom noći.${silenceMsg}`;
    }

    const alive = state.players.filter(p => p.alive);
    document.getElementById("alive-count").textContent = alive.length;
    document.getElementById("morning-alive-list").innerHTML = alive.map(p => {
        const isMuted = silenced && p.id === silenced.id;
        return `<span class="alive-pill ${isMuted ? "silenced" : ""}">${isMuted ? "🤫 " : ""}${escapeHtml(p.name)}</span>`;
    }).join("");

    resetTimer("day", 120);
    showScreen("screen-morning");
}

// --- NAČIN 1: GLASANJE ---
function startVoting() {
    stopAllTimers();
    state.voteQueue = state.players.filter(p => p.alive);
    state.voteIndex = 0;
    state.votes = {};
    showScreen("screen-vote");
    loadVoteCover();
}

function loadVoteCover() {
    const voter = state.voteQueue[state.voteIndex];
    document.getElementById("vote-player-name").textContent = voter.name;
    document.getElementById("vote-cover").classList.remove("hidden");
    document.getElementById("vote-action").classList.add("hidden");
}

function openVoteChoices() {
    const voter = state.voteQueue[state.voteIndex];
    document.getElementById("vote-cover").classList.add("hidden");
    document.getElementById("vote-action").classList.remove("hidden");

    const targets = state.players.filter(p => p.alive && p.id !== voter.id);
    document.getElementById("vote-targets").innerHTML = targets.map(t => `
        <button type="button" class="target-btn" onclick="castVote(${t.id})">
            ${escapeHtml(t.name)}
        </button>
    `).join("");
}

function castVote(targetId) {
    if (targetId !== null) {
        state.votes[targetId] = (state.votes[targetId] || 0) + 1;
    }
    state.voteIndex++;
    if (state.voteIndex < state.voteQueue.length) {
        loadVoteCover();
    } else {
        resolveVoting();
    }
}

function resolveVoting() {
    const entries = Object.entries(state.votes).sort((a, b) => b[1] - a[1]);
    let eliminated = null;

    if (entries.length > 0) {
        const topCount = entries[0][1];
        const tied = entries.filter(e => e[1] === topCount);
        if (tied.length === 1) {
            eliminated = state.players.find(p => p.id === Number(entries[0][0]));
            eliminated.alive = false;
        }
    }

    if (eliminated && eliminated.role === "luda") {
        showGameOver("🃏", "LUDA JE POBIJEDILA!", `${eliminated.name} (Luda) je uspio prevariti cijeli grad da ga izglasa!`);
        return;
    }

    if (eliminated && ROLES[eliminated.role].team === "mafia") {
        const dama = state.players.find(p => p.alive && p.role === "dama");
        if (dama) {
            dama.role = "mafija";
            dama.justBecameMafia = true;
        }
    }

    if (checkWinner()) return;

    if (eliminated) {
        document.getElementById("vote-res-icon").textContent = "⚖️";
        document.getElementById("vote-res-title").textContent = `${eliminated.name} je izbačen!`;
        document.getElementById("vote-res-text").textContent =
            `Građani su donijeli presudu i izbacili igrača ${eliminated.name}. Uloga ostaje tajna do kraja igre.`;
    } else {
        document.getElementById("vote-res-icon").textContent = "🤝";
        document.getElementById("vote-res-title").textContent = "Neriješeno glasanje";
        document.getElementById("vote-res-text").textContent = "Niko nije dobio većinu glasova. Svi ostaju u igri.";
    }

    const tallyEl = document.getElementById("vote-tally-list");
    if (entries.length === 0) {
        tallyEl.innerHTML = `<div class="tally-row"><span>Svi su preskočili glasanje</span><strong>0</strong></div>`;
    } else {
        tallyEl.innerHTML = entries.map(([id, count]) => {
            const p = state.players.find(x => x.id === Number(id));
            return `<div class="tally-row"><span>${escapeHtml(p.name)}</span><strong>${count} glas(a)</strong></div>`;
        }).join("");
    }

    state.round++;
    showScreen("screen-vote-result");
}

// --- NAČIN 2: NARATOROVA KONTROLNA TABLA ---
function openNarratorDashboard() {
    resetTimer("narrator", 120);
    showScreen("screen-narrator");
    switchNarratorTab("night");
    refreshNarratorUI();
}

function switchNarratorTab(tab) {
    ["night", "day", "players"].forEach(t => {
        document.getElementById(`narrator-panel-${t}`).classList.toggle("hidden", t !== tab);
        document.getElementById(`tab-n-${t}`).classList.toggle("active", t === tab);
    });
    refreshNarratorUI();
}

function toggleNarratorPrivacy() {
    state.narratorPrivacy = !state.narratorPrivacy;
    document.getElementById("btn-privacy").textContent = state.narratorPrivacy ? "👁️ Prikaži" : "👁️ Sakrij";
    refreshNarratorUI();
}

function refreshNarratorUI() {
    document.getElementById("narrator-round-badge").textContent = `🎙️ RUNDA ${state.round}`;
    const alive = state.players.filter(p => p.alive);
    const hasDoktor = alive.some(p => p.role === "doktor");
    const hasPolicajac = alive.some(p => p.role === "policajac");
    const hasDama = alive.some(p => p.role === "dama");

    document.getElementById("n-step-doktor").classList.toggle("hidden", !hasDoktor);
    document.getElementById("n-step-policajac").classList.toggle("hidden", !hasPolicajac);
    document.getElementById("n-step-dama").classList.toggle("hidden", !hasDama);

    const optionsHtml = `<option value="">-- Odaberi igrača --</option>` +
        alive.map(p => `<option value="${p.id}">${escapeHtml(p.name)}</option>`).join("");

    document.getElementById("n-mafia-target").innerHTML = optionsHtml;
    document.getElementById("n-doktor-target").innerHTML = optionsHtml;
    document.getElementById("n-policajac-target").innerHTML = optionsHtml;
    document.getElementById("n-dama-target").innerHTML = optionsHtml;
    document.getElementById("n-police-hint").classList.add("hidden");

    document.getElementById("n-day-vote-list").innerHTML = alive.map(p => `
        <button type="button" class="target-btn" onclick="narratorEliminateDay(${p.id})">
            ${escapeHtml(p.name)}
        </button>
    `).join("");

    document.getElementById("narrator-players-list").innerHTML = state.players.map(p => {
        const r = ROLES[p.role];
        const label = p.originalRole === "dama" && p.role === "mafija"
            ? "💃→🕶️ Dama (Mafija)"
            : `${r.icon} ${r.name}`;
        return `
            <div class="narrator-row ${p.alive ? "" : "dead"}">
                <div>
                    <strong>${escapeHtml(p.name)}</strong><br>
                    <small class="${state.narratorPrivacy ? "blur-role" : ""}">${label}</small>
                </div>
                <button type="button" class="btn-small" onclick="togglePlayerAlive(${p.id})">
                    ${p.alive ? "Živ ✅" : "Ispao 💀"}
                </button>
            </div>
        `;
    }).join("");
}

function updateNarratorPoliceHint() {
    const val = document.getElementById("n-policajac-target").value;
    const hint = document.getElementById("n-police-hint");
    if (!val) {
        hint.classList.add("hidden");
        return;
    }
    const target = state.players.find(p => p.id === Number(val));
    const isMafia = target.role === "mafija";
    hint.className = `police-hint ${isMafia ? "result-mafia" : "result-safe"}`;
    hint.textContent = isMafia
        ? `Pokaži Policajcu: DA (Mafija)`
        : `Pokaži Policajcu: NE (Nije Mafija${target.role === "kum" ? " – jer je Kum!" : ""})`;
    hint.classList.remove("hidden");
}

function resolveNarratorNight() {
    const mafiaId = document.getElementById("n-mafia-target").value;
    const doktorId = document.getElementById("n-doktor-target").value;
    const damaId = document.getElementById("n-dama-target").value;
    const banner = document.getElementById("narrator-morning-banner");

    if (mafiaId !== "" && mafiaId === doktorId) {
        document.getElementById("n-morning-title").textContent = "🩺 Doktor je spasio žrtvu!";
        document.getElementById("n-morning-text").textContent = "Proglasi jutro: Niko nije stradao tokom noći.";
    } else if (mafiaId !== "") {
        const victim = state.players.find(p => p.id === Number(mafiaId));
        victim.alive = false;
        if (checkWinner()) return;
        document.getElementById("n-morning-title").textContent = `💀 ${victim.name} je eliminisan`;
        document.getElementById("n-morning-text").textContent = "Proglasi jutro i pređi na tab Dan za raspravu.";
    } else {
        document.getElementById("n-morning-title").textContent = "🌅 Mirna noć";
        document.getElementById("n-morning-text").textContent = "Niko nije odabran za eliminaciju.";
    }

    if (damaId !== "") {
        const silenced = state.players.find(p => p.id === Number(damaId) && p.alive);
        if (silenced) {
            document.getElementById("n-morning-text").textContent += ` 🤫 ${silenced.name} je ušutkan i ne smije pričati ovog dana!`;
        }
    }

    banner.classList.remove("hidden");
    refreshNarratorUI();
}

function narratorEliminateDay(playerId) {
    const p = state.players.find(x => x.id === playerId);
    openModal({
        title: "Potvrda izbacivanja",
        message: `Izbaciti igrača ${p.name} dnevnim glasanjem?`,
        confirmText: "Izbaci",
        cancelText: "Otkaži",
        onConfirm: () => {
            p.alive = false;

            if (p.role === "luda") {
                showGameOver("🃏", "LUDA JE POBIJEDILA!", `${p.name} (Luda) je izglasan tokom dana!`);
                return;
            }

            let damaPromoted = null;
            if (ROLES[p.role].team === "mafia") {
                const dama = state.players.find(x => x.alive && x.role === "dama");
                if (dama) {
                    dama.role = "mafija";
                    damaPromoted = dama;
                }
            }

            if (checkWinner()) return;

            state.round++;
            document.getElementById("narrator-morning-banner").classList.add("hidden");
            switchNarratorTab("night");

            if (damaPromoted) {
                openModal({
                    title: "Nova Mafija!",
                    message: `Mafija je izglasana! ${damaPromoted.name} (Dama) sada preuzima ulogu Mafije i više ne može ušutkivati.`
                });
            }
        }
    });
}

function narratorSkipDay() {
    state.round++;
    document.getElementById("narrator-morning-banner").classList.add("hidden");
    switchNarratorTab("night");
}

function togglePlayerAlive(playerId) {
    const p = state.players.find(x => x.id === playerId);
    p.alive = !p.alive;
    if (!checkWinner()) refreshNarratorUI();
}

// --- PROVJERA POBJEDNIKA ---
function checkWinner() {
    const alive = state.players.filter(p => p.alive);
    const aliveMafia = alive.filter(p => ROLES[p.role].team === "mafia").length;
    const aliveOthers = alive.length - aliveMafia;

    if (aliveMafia === 0) {
        showGameOver("🏆", "POBJEDA GRAĐANA!", "Svi članovi Mafije su otkriveni. Gradačac ponovo mirno spava!");
        return true;
    }
    if (aliveMafia >= aliveOthers) {
        showGameOver("🕶️", "POBJEDA MAFIJE!", "Mafija je preuzela kontrolu nad Gradačcem.");
        return true;
    }
    return false;
}

function showGameOver(icon, title, desc) {
    stopAllTimers();
    document.getElementById("gameover-icon").textContent = icon;
    document.getElementById("gameover-title").textContent = title;
    document.getElementById("gameover-desc").textContent = desc;

    document.getElementById("gameover-roles").innerHTML = state.players.map(p => {
        const r = ROLES[p.role];
        const roleLabel = p.originalRole === "dama" && p.role === "mafija"
            ? "💃→🕶️ Dama (postala Mafija)"
            : `${r.icon} ${r.name}`;
        return `
            <div class="narrator-row ${p.alive ? "" : "dead"}">
                <strong>${escapeHtml(p.name)}</strong>
                <span>${roleLabel}</span>
            </div>
        `;
    }).join("");

    showScreen("screen-gameover");
}

function restartSamePlayers() {
    startGame();
}

function goHome() {
    stopAllTimers();
    showScreen("screen-home");
}

function confirmExit() {
    openModal({
        title: "Prekinuti igru?",
        message: "Trenutna partija će biti prekinuta i vratit ćeš se na početni meni.",
        confirmText: "Prekini",
        cancelText: "Nastavi",
        onConfirm: () => goHome()
    });
}

// --- TAJMER SA KRUŽNIM PRSTENOM ---
function renderTimer(key) {
    const t = timers[key];
    const m = String(Math.floor(t.seconds / 60)).padStart(2, "0");
    const s = String(t.seconds % 60).padStart(2, "0");
    document.getElementById(`${key}-timer`).textContent = `${m}:${s}`;

    const ring = document.getElementById(`${key}-timer-ring`);
    if (ring) {
        const ratio = t.total > 0 ? Math.max(0, t.seconds / t.total) : 0;
        ring.style.strokeDashoffset = RING_CIRCUMFERENCE * (1 - ratio);
        ring.classList.toggle("urgent", t.seconds <= 15 && t.seconds > 0);
    }
}

function toggleTimer(key) {
    const t = timers[key];
    const btn = document.getElementById(`${key}-timer-btn`);
    if (t.interval) {
        clearInterval(t.interval);
        t.interval = null;
        btn.textContent = "Pokreni";
    } else {
        btn.textContent = "Pauza";
        t.interval = setInterval(() => {
            if (t.seconds > 0) {
                t.seconds--;
                renderTimer(key);
            } else {
                clearInterval(t.interval);
                t.interval = null;
                btn.textContent = "Isteklo!";
            }
        }, 1000);
    }
}

function addTimerSeconds(key, delta) {
    timers[key].seconds += delta;
    timers[key].total = Math.max(timers[key].total, timers[key].seconds);
    renderTimer(key);
}

function resetTimer(key, sec) {
    if (timers[key].interval) {
        clearInterval(timers[key].interval);
        timers[key].interval = null;
    }
    timers[key].seconds = sec;
    timers[key].total = sec;
    document.getElementById(`${key}-timer-btn`).textContent = "Pokreni";
    renderTimer(key);
}

function stopAllTimers() {
    Object.keys(timers).forEach(k => {
        if (timers[k].interval) {
            clearInterval(timers[k].interval);
            timers[k].interval = null;
        }
    });
}

// --- POMOĆNE FUNKCIJE ---
function shuffleArray(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
}

function pickTopVoted(ids) {
    if (!ids.length) return null;
    const counts = {};
    ids.forEach(id => counts[id] = (counts[id] || 0) + 1);
    const max = Math.max(...Object.values(counts));
    const top = Object.keys(counts).filter(k => counts[k] === max).map(Number);
    return top[Math.floor(Math.random() * top.length)];
}

function escapeHtml(str) {
    return str.replace(/[&<>"']/g, m => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[m]));
}   

// ==========================================
// IMPOSTOR / VARALICA (ODVOJENI MOD)
// ==========================================
const IMPOSTOR_WORDS = [
    // Hrana i piće
    { w: "Burek", h: "Pekara / Jelo" }, { w: "Ćevapi", h: "Roštilj / Tradicija" }, { w: "Baklava", h: "Slatkiš / Praznik" },
    { w: "Bosanska kafa", h: "Topli napitak" }, { w: "Pizza", h: "Italijansko jelo" }, { w: "Sarma", h: "Zimsko jelo" },
    { w: "Lubenica", h: "Ljetno voće" }, { w: "Čokolada", h: "Slatkiš" }, { w: "Sladoled", h: "Hladna poslastica" },
    { w: "Limunada", h: "Osvježavajuće piće" }, { w: "Palačinke", h: "Tijesto i namaz" }, { w: "Pomfrit", h: "Brza hrana" },
    { w: "Kokice", h: "Kino grickalica" }, { w: "Med", h: "Prirodni proizvod" }, { w: "Jogurt", h: "Mliječni proizvod" },
    { w: "Sirnica", h: "Pita" }, { w: "Zeljanica", h: "Pita" }, { w: "Krompiruša", h: "Pita" },
    { w: "Begova čorba", h: "Tradicionalno jelo" }, { w: "Grah", h: "Jelo na kašiku" }, { w: "Punjene paprike", h: "Ručak" },
    { w: "Pita od jabuka", h: "Kolač" }, { w: "Tulumba", h: "Slatkiš sa agdom" }, { w: "Hurmašica", h: "Tradicionalni kolač" },
    { w: "Kajmak", h: "Mliječni namaz" }, { w: "Ajvar", h: "Zimnica" }, { w: "Sudžuk", h: "Suho meso" },
    { w: "Suho meso", h: "Sušena hrana" }, { w: "Pršut", h: "Delikates" }, { w: "Šopska salata", h: "Prilog uz roštilj" },
    { w: "Rižoto", h: "Jelo s rižom" }, { w: "Špagete", h: "Tjestenina" }, { w: "Lazanje", h: "Pečeno jelo" },
    { w: "Hamburger", h: "Brza hrana" }, { w: "Sendvič", h: "Brzi obrok" }, { w: "Kroasan", h: "Pecivo" },
    { w: "Kifla", h: "Pekarski proizvod" }, { w: "Perec", h: "Slano pecivo" }, { w: "Keks", h: "Grickalica" },
    { w: "Torta", h: "Slavlje" }, { w: "Krofna", h: "Slatko tijesto" }, { w: "Muffin", h: "Mali kolač" },
    { w: "Jagoda", h: "Crveno voće" }, { w: "Trešnja", h: "Proljetno voće" }, { w: "Banana", h: "Tropsko voće" },
    { w: "Jabuka", h: "Voće" }, { w: "Narandža", h: "Citrus" }, { w: "Limun", h: "Kiselo voće" },
    { w: "Grožđe", h: "Vinograd" }, { w: "Kivi", h: "Egzotično voće" }, { w: "Ananas", h: "Tropsko voće" },
    { w: "Čaj", h: "Topli napitak" },

    // Mjesta i objekti
    { w: "Kula u Gradačcu", h: "Znamenitost" }, { w: "Plaža", h: "Ljeto i odmor" }, { w: "Aerodrom", h: "Putovanje" },
    { w: "Kino", h: "Zabava" }, { w: "Bolnica", h: "Zdravlje" }, { w: "Teretana", h: "Trening" },
    { w: "Biblioteka", h: "Knjige i tišina" }, { w: "Stadion", h: "Sportski objekat" }, { w: "Benzinska pumpa", h: "Saobraćaj" },
    { w: "Supermarket", h: "Kupovina" }, { w: "Planina", h: "Priroda" }, { w: "Most", h: "Građevina" },
    { w: "Restoran", h: "Ugostiteljstvo" }, { w: "Frizerski salon", h: "Uređivanje" }, { w: "Apoteka", h: "Lijekovi" },
    { w: "Kafić", h: "Druženje" }, { w: "Pijaca", h: "Trgovina na otvorenom" }, { w: "Škola", h: "Obrazovanje" },
    { w: "Fakultet", h: "Studiranje" }, { w: "Vrtić", h: "Djeca" }, { w: "Banka", h: "Novac" },
    { w: "Pošta", h: "Paketi i pisma" }, { w: "Policijska stanica", h: "Zakon i red" }, { w: "Vatrogasni dom", h: "Hitna služba" },
    { w: "Muzej", h: "Historija i umjetnost" }, { w: "Pozorište", h: "Predstave" }, { w: "Zoološki vrt", h: "Životinje" },
    { w: "Akvapark", h: "Vodena zabava" }, { w: "Bazen", h: "Plivanje" }, { w: "Hotel", h: "Smještaj" },
    { w: "Motel", h: "Prenoćište" }, { w: "Kamp", h: "Šatori i priroda" }, { w: "Park", h: "Šetnja" },
    { w: "Šuma", h: "Drveće" }, { w: "Jezero", h: "Slatka voda" }, { w: "Rijeka", h: "Tekuća voda" },
    { w: "More", h: "Slana voda" }, { w: "Ostrvo", h: "Okruženo vodom" }, { w: "Pustinja", h: "Pijesak i vrućina" },
    { w: "Pećina", h: "Podzemlje" }, { w: "Vodopad", h: "Prirodna ljepota" }, { w: "Luka", h: "Brodovi" },
    { w: "Željeznička stanica", h: "Vozovi" }, { w: "Autobuska stanica", h: "Putnici" }, { w: "Parking", h: "Automobili" },
    { w: "Garaža", h: "Prostor za auto" }, { w: "Podrum", h: "Ispod kuće" }, { w: "Tavan", h: "Vrh kuće" },
    { w: "Krov", h: "Dio zgrade" }, { w: "Crkva", h: "Vjerski objekat" }, { w: "Džamija", h: "Vjerski objekat" },
    { w: "Groblje", h: "Tiho mjesto" },

    // Zanimanja
    { w: "Stomatolog", h: "Zanimanje / Zdravlje" }, { w: "Vatrogasac", h: "Hitna služba" }, { w: "Pilot", h: "Avijacija" },
    { w: "Kuhar", h: "Kuhinja" }, { w: "Policajac", h: "Zakon i red" }, { w: "Fudbaler", h: "Sportista" },
    { w: "Fotograf", h: "Kamera i slike" }, { w: "Advokat", h: "Sud i pravo" }, { w: "Mehaničar", h: "Automobili" },
    { w: "Konobar", h: "Uslužna djelatnost" }, { w: "Glumac", h: "Film i pozorište" }, { w: "Pjevač", h: "Muzika" },
    { w: "Doktor", h: "Medicina" }, { w: "Medicinska sestra", h: "Bolnica" }, { w: "Hirurg", h: "Operaciona sala" },
    { w: "Farmaceut", h: "Apoteka" }, { w: "Učitelj", h: "Škola" }, { w: "Profesor", h: "Nastava" },
    { w: "Programer", h: "Kod i softver" }, { w: "Dizajner", h: "Kreativni rad" }, { w: "Arhitekta", h: "Projektovanje" },
    { w: "Inženjer", h: "Tehnika" }, { w: "Građevinar", h: "Gradilište" }, { w: "Električar", h: "Struja" },
    { w: "Vodoinstalater", h: "Cijevi i voda" }, { w: "Stolar", h: "Drvo i namještaj" }, { w: "Krojač", h: "Odjeća i šivenje" },
    { w: "Frizer", h: "Kosa" }, { w: "Šminker", h: "Ljepota" }, { w: "Novinar", h: "Vijesti" },
    { w: "Voditelj", h: "Televizija / Radio" }, { w: "Sudija", h: "Pravda ili sport" }, { w: "Detektiv", h: "Istraga" },
    { w: "Vojnik", h: "Vojska" }, { w: "Kapetan", h: "Vođa posade" }, { w: "Astronaut", h: "Svemir" },
    { w: "Naučnik", h: "Laboratorija" }, { w: "Veterinar", h: "Liječenje životinja" }, { w: "Farmer", h: "Poljoprivreda" },
    { w: "Pekar", h: "Hljeb i peciva" }, { w: "Mesar", h: "Mesnica" }, { w: "Ribar", h: "Mreža i udica" },
    { w: "Poštar", h: "Dostava" }, { w: "Vozač", h: "Prevoz" }, { w: "Bibliotekar", h: "Knjige" },

    // Predmeti iz kuće i svakodnevice
    { w: "Pametni telefon", h: "Tehnologija" }, { w: "Kišobran", h: "Vrijeme / Kiša" }, { w: "Ključ", h: "Otključavanje" },
    { w: "Pasoš", h: "Dokument" }, { w: "Naočale", h: "Vid ili sunce" }, { w: "Ručni sat", h: "Vrijeme" },
    { w: "Slušalice", h: "Zvuk i muzika" }, { w: "Punjač", h: "Baterija i struja" }, { w: "Jastuk", h: "Spavanje" },
    { w: "Ogledalo", h: "Odraz" }, { w: "Novčanik", h: "Novac i kartice" }, { w: "Bicikl", h: "Prevoz na dva točka" },
    { w: "Gitara", h: "Muzički instrument" }, { w: "Klima uređaj", h: "Hlađenje i grijanje" }, { w: "Aparat za kafu", h: "Kuhinjski aparat" },
    { w: "Kofer", h: "Pakovanje" }, { w: "Krevet", h: "Spavaća soba" }, { w: "Ormar", h: "Garderoba" },
    { w: "Sto", h: "Namještaj" }, { w: "Stolica", h: "Sjedenje" }, { w: "Kauč", h: "Dnevni boravak" },
    { w: "Tepih", h: "Podna obloga" }, { w: "Zavjesa", h: "Prozor" }, { w: "Lampa", h: "Svjetlo" },
    { w: "Svijeća", h: "Plamen i vosak" }, { w: "Baterija", h: "Izvor energije" }, { w: "Makaze", h: "Rezanje" },
    { w: "Nož", h: "Pribor / Kuhinja" }, { w: "Viljuška", h: "Pribor za jelo" }, { w: "Kašika", h: "Pribor za jelo" },
    { w: "Tanjir", h: "Posuđe" }, { w: "Čaša", h: "Posuđe za piće" }, { w: "Šolja", h: "Topli napici" },
    { w: "Džezva", h: "Kuhanje kafe" }, { w: "Tava", h: "Prženje" }, { w: "Lonac", h: "Kuhanje" },
    { w: "Frižider", h: "Hlađenje hrane" }, { w: "Zamrzivač", h: "Led i duboko hlađenje" }, { w: "Rerna", h: "Pečenje" },
    { w: "Mikrovalna", h: "Brzo podgrijavanje" }, { w: "Mašina za veš", h: "Pranje odjeće" }, { w: "Usisivač", h: "Čišćenje" },
    { w: "Pegla", h: "Ravnanje odjeće" }, { w: "Fen za kosu", h: "Sušenje" }, { w: "Četkica za zube", h: "Higijena" },
    { w: "Pasta za zube", h: "Higijena" }, { w: "Sapun", h: "Pranje ruku" }, { w: "Šampon", h: "Pranje kose" },
    { w: "Peškir", h: "Kupatilo" }, { w: "Češalj", h: "Uređivanje kose" }, { w: "Ranac", h: "Nošenje stvari" },
    { w: "Torba", h: "Dodatak" }, { w: "Olovka", h: "Pisanje" }, { w: "Bilježnica", h: "Papir i bilješke" },
    { w: "Knjiga", h: "Čitanje" },

    // Tehnologija i internet
    { w: "Laptop", h: "Prenosni računar" }, { w: "Tablet", h: "Ekran na dodir" }, { w: "Televizor", h: "Ekran u kući" },
    { w: "Daljinski upravljač", h: "Mijenjanje kanala" }, { w: "Miš", h: "Dio računara" }, { w: "Tastatura", h: "Kucanje" },
    { w: "Monitor", h: "Ekran" }, { w: "Štampač", h: "Papir i tinta" }, { w: "Kamera", h: "Snimanje" },
    { w: "Dron", h: "Letjelica na daljinski" }, { w: "Pametni sat", h: "Nosiva tehnologija" }, { w: "Zvučnik", h: "Audio uređaj" },
    { w: "Mikrofon", h: "Snimanje glasa" }, { w: "Wi-Fi", h: "Bežična mreža" }, { w: "Internet", h: "Globalna mreža" },
    { w: "Lozinka", h: "Sigurnost" }, { w: "E-mail", h: "Elektronska pošta" }, { w: "Društvena mreža", h: "Online komunikacija" },
    { w: "Video poziv", h: "Komunikacija na daljinu" }, { w: "Selfi", h: "Fotografija" }, { w: "Screenshot", h: "Slika ekrana" },
    { w: "Emotikon", h: "Simbol u poruci" }, { w: "Podcast", h: "Audio emisija" }, { w: "Video igra", h: "Digitalna zabava" },
    { w: "PlayStation", h: "Konzola" }, { w: "VR naočale", h: "Virtuelna stvarnost" }, { w: "USB stik", h: "Memorija" },
    { w: "Powerbank", h: "Prenosna baterija" }, { w: "Navigacija", h: "Pronalaženje puta" }, { w: "Aplikacija", h: "Softver na telefonu" },
    { w: "Antivirus", h: "Zaštita računara" }, { w: "Bluetooth", h: "Bežično povezivanje" }, { w: "Satelit", h: "Orbita / Signal" },
    { w: "Robot", h: "Automatizacija" }, { w: "Vještačka inteligencija", h: "Moderna tehnologija" },

    // Životinje i priroda
    { w: "Lav", h: "Divlja životinja" }, { w: "Delfin", h: "Morska životinja" }, { w: "Orao", h: "Ptica" },
    { w: "Pas", h: "Kućni ljubimac" }, { w: "Mačka", h: "Kućni ljubimac" }, { w: "Pingvin", h: "Hladni krajevi" },
    { w: "Slon", h: "Velika životinja" }, { w: "Pčela", h: "Insekt" }, { w: "Konj", h: "Domaća životinja" },
    { w: "Vuk", h: "Šumska životinja" }, { w: "Medvjed", h: "Šumska životinja" }, { w: "Lisica", h: "Lukava životinja" },
    { w: "Zec", h: "Brza životinja" }, { w: "Jež", h: "Bodljikava životinja" }, { w: "Vjeverica", h: "Živi na drveću" },
    { w: "Srna", h: "Šumska životinja" }, { w: "Divlja svinja", h: "Šuma" }, { w: "Tigar", h: "Velika mačka" },
    { w: "Gepard", h: "Najbrža životinja" }, { w: "Žirafa", h: "Visoka životinja" }, { w: "Zebra", h: "Pruge" },
    { w: "Majmun", h: "Džungla" }, { w: "Kengur", h: "Australija" }, { w: "Koala", h: "Eukaliptus" },
    { w: "Panda", h: "Bambus" }, { w: "Kamila", h: "Pustinja" }, { w: "Krokodil", h: "Gmizavac" },
    { w: "Zmija", h: "Gmizavac" }, { w: "Kornjača", h: "Oklop" }, { w: "Žaba", h: "Bare i rijeke" },
    { w: "Ajkula", h: "Okean" }, { w: "Kit", h: "Najveći sisar" }, { w: "Hobotnica", h: "Osam krakova" },
    { w: "Rak", h: "Kliješta" }, { w: "Leptir", h: "Šarena krila" }, { w: "Mrav", h: "Vrijedni insekt" },
    { w: "Pauk", h: "Mreža" }, { w: "Komarac", h: "Ljetna napast" }, { w: "Muha", h: "Insekt" },
    { w: "Sova", h: "Noćna ptica" }, { w: "Golub", h: "Gradska ptica" }, { w: "Labud", h: "Vodena ptica" },
    { w: "Patka", h: "Vodena ptica" }, { w: "Pijetao", h: "Jutarnje buđenje" }, { w: "Krava", h: "Farma" },
    { w: "Ovca", h: "Vuna" }, { w: "Koza", h: "Domaća životinja" }, { w: "Magarac", h: "Tvrdoglava životinja" },
    { w: "Riba", h: "Voda" }, { w: "Flamingo", h: "Ružičasta ptica" },

    // Sport i hobiji
    { w: "Fudbal", h: "Timski sport" }, { w: "Košarka", h: "Sport s loptom" }, { w: "Plivanje", h: "Vodeni sport" },
    { w: "Skijanje", h: "Zimski sport" }, { w: "Šah", h: "Misaona igra" }, { w: "Kampovanje", h: "Boravak u prirodi" },
    { w: "Ribolov", h: "Hobi uz vodu" }, { w: "Trčanje", h: "Rekreacija" }, { w: "Tenis", h: "Reket i loptica" },
    { w: "Odbojka", h: "Mreža i lopta" }, { w: "Rukomet", h: "Dvoranski sport" }, { w: "Vaterpolo", h: "Sport u bazenu" },
    { w: "Boks", h: "Borilački sport" }, { w: "Karate", h: "Borilačka vještina" }, { w: "Džudo", h: "Borilačka vještina" },
    { w: "Biciklizam", h: "Sport na točkovima" }, { w: "Planinarenje", h: "Vrhovi i staze" }, { w: "Joga", h: "Fleksibilnost i mir" },
    { w: "Fitnes", h: "Vježbanje" }, { w: "Kuglanje", h: "Čunjevi i kugla" }, { w: "Bilijar", h: "Štap i kugle" },
    { w: "Pikado", h: "Gađanje mete" }, { w: "Stoni tenis", h: "Ping-pong" }, { w: "Badminton", h: "Reket i loptica s perjem" },
    { w: "Golf", h: "Palica i rupice" }, { w: "Surfanje", h: "Talasi" }, { w: "Ronjenje", h: "Ispod vode" },
    { w: "Klizanje", h: "Led" }, { w: "Sankanje", h: "Snijeg i padina" }, { w: "Gimnastika", h: "Akrobatika" },
    { w: "Atletika", h: "Kraljica sportova" }, { w: "Maraton", h: "Duga trka" }, { w: "Penjanje", h: "Stijene" },
    { w: "Slikanje", h: "Kist i boje" }, { w: "Crtanje", h: "Umjetnost" }, { w: "Čitanje", h: "Knjige" },
    { w: "Kuhanje", h: "Priprema hrane" }, { w: "Vrtlarstvo", h: "Biljke" }, { w: "Fotografisanje", h: "Hobi s kamerom" },
    { w: "Origami", h: "Savijanje papira" },

    // Vozila i saobraćaj
    { w: "Taxi", h: "Gradski prevoz" }, { w: "Automobil", h: "Vozilo" }, { w: "Autobus", h: "Javni prevoz" },
    { w: "Voz", h: "Šine" }, { w: "Tramvaj", h: "Gradski šinski prevoz" }, { w: "Metro", h: "Podzemni prevoz" },
    { w: "Avion", h: "Letenje" }, { w: "Helikopter", h: "Elisa i let" }, { w: "Brod", h: "Plovidba" },
    { w: "Jahta", h: "Luksuzno plovilo" }, { w: "Čamac", h: "Vesla ili motor" }, { w: "Podmornica", h: "Ispod mora" },
    { w: "Trajekt", h: "Prevoz vozila vodom" }, { w: "Motor", h: "Dva točka" }, { w: "Skuter", h: "Gradsko vozilo" },
    { w: "Trotinet", h: "Električni prevoz" }, { w: "Kamion", h: "Teretno vozilo" }, { w: "Kombi", h: "Dostava ili putnici" },
    { w: "Traktor", h: "Poljoprivredno vozilo" }, { w: "Bager", h: "Građevinska mašina" }, { w: "Hitna pomoć", h: "Sirena / Zdravlje" },
    { w: "Policijski auto", h: "Rotacija" }, { w: "Vatrogasno vozilo", h: "Ljestve i voda" }, { w: "Semafor", h: "Crveno, žuto, zeleno" },
    { w: "Pješački prelaz", h: "Zebra" }, { w: "Kružni tok", h: "Raskrsnica" }, { w: "Autoput", h: "Brza cesta" },
    { w: "Tunel", h: "Put kroz brdo" }, { w: "Naplatna rampa", h: "Putarina" }, { w: "Volan", h: "Upravljanje" },
    { w: "Guma", h: "Točak" }, { w: "Kočnica", h: "Zaustavljanje" }, { w: "Pojas", h: "Sigurnost u autu" },
    { w: "Kaciga", h: "Zaštita glave" }, { w: "Radar", h: "Mjerenje brzine" },

    // Odjeća, obuća i dodaci
    { w: "Jakna", h: "Gornja odjeća" }, { w: "Kaput", h: "Zimska elegancija" }, { w: "Džemper", h: "Topla odjeća" },
    { w: "Dukserica", h: "Ležerna odjeća" }, { w: "Majica", h: "Osnovni komad odjeće" }, { w: "Košulja", h: "Dugmad i kragna" },
    { w: "Farmerke", h: "Teksas" }, { w: "Pantalone", h: "Donji dio odjeće" }, { w: "Šorc", h: "Ljetna odjeća" },
    { w: "Suknja", h: "Odjevni predmet" }, { w: "Haljina", h: "Svečana ili ljetna odjeća" }, { w: "Odijelo", h: "Poslovni stil" },
    { w: "Kravata", h: "Svečani dodatak" }, { w: "Leptir mašna", h: "Elegancija" }, { w: "Čarape", h: "Obuva se na stopala" },
    { w: "Patike", h: "Sportska obuća" }, { w: "Cipele", h: "Obuća" }, { w: "Čizme", h: "Zimska obuća" },
    { w: "Papuče", h: "Kućna obuća" }, { w: "Sandale", h: "Ljetna obuća" }, { w: "Štikle", h: "Svečana obuća" },
    { w: "Kapa", h: "Na glavi" }, { w: "Šešir", h: "Modni detalj" }, { w: "Šal", h: "Oko vrata" },
    { w: "Rukavice", h: "Za ruke" }, { w: "Kaiš", h: "Struk" }, { w: "Sunčane naočale", h: "Ljeto i stil" },
    { w: "Nakit", h: "Ukras" }, { w: "Prsten", h: "Na prstu" }, { w: "Ogrlica", h: "Oko vrata" },
    { w: "Narukvica", h: "Na ruci" }, { w: "Naušnice", h: "Na ušima" }, { w: "Kravata od svile", h: "Detalj odijela" },
    { w: "Ruksak", h: "Na leđima" }, { w: "Pojas za odijelo", h: "Modni dodatak" },

    // Zdravlje i tijelo
    { w: "Srce", h: "Organ" }, { w: "Mozak", h: "Organ" }, { w: "Pluća", h: "Disanje" },
    { w: "Želudac", h: "Varenje" }, { w: "Oko", h: "Čulo vida" }, { w: "Uho", h: "Čulo sluha" },
    { w: "Nos", h: "Čulo mirisa" }, { w: "Zubi", h: "Osmijeh" }, { w: "Ruka", h: "Dio tijela" },
    { w: "Noga", h: "Dio tijela" }, { w: "Prst", h: "Šaka" }, { w: "Kosa", h: "Na glavi" },
    { w: "Brada", h: "Lice" }, { w: "Koža", h: "Najveći organ" }, { w: "Krv", h: "Kroz vene" },
    { w: "Temperatura", h: "Simptom" }, { w: "Kašalj", h: "Simptom" }, { w: "Prehlada", h: "Zimska bolest" },
    { w: "Glavobolja", h: "Bol" }, { w: "Alergija", h: "Reakcija tijela" }, { w: "Injekcija", h: "Igla" },
    { w: "Flaster", h: "Mala rana" }, { w: "Zavoj", h: "Povreda" }, { w: "Tableta", h: "Lijek" },
    { w: "Sirup", h: "Tečni lijek" }, { w: "Vitamin", h: "Imunitet" }, { w: "Rendgen", h: "Snimanje kostiju" },
    { w: "Gips", h: "Prelom" }, { w: "Stetoskop", h: "Doktorski alat" }, { w: "Termometar", h: "Mjerenje" },

    // Muzika, film i kultura
    { w: "Koncert", h: "Muzički događaj" }, { w: "Klavir", h: "Dirke" }, { w: "Violina", h: "Gudački instrument" },
    { w: "Bubnjevi", h: "Ritam" }, { w: "Harmonika", h: "Narodni instrument" }, { w: "Saksofon", h: "Jazz instrument" },
    { w: "Truba", h: "Duvački instrument" }, { w: "Hor", h: "Grupno pjevanje" }, { w: "Opera", h: "Klasična muzika" },
    { w: "Balet", h: "Ples" }, { w: "Bioskop", h: "Platno i film" }, { w: "Horor film", h: "Strah i napetost" },
    { w: "Komedija", h: "Smijeh" }, { w: "Crtani film", h: "Animacija" }, { w: "Serija", h: "Epizode" },
    { w: "Dokumentarac", h: "Stvarne priče" }, { w: "Oskar", h: "Filmska nagrada" }, { w: "Scena", h: "Pozorište / Film" },
    { w: "Pozornica", h: "Mjesto za nastup" }, { w: "Reflektor", h: "Svjetlo na sceni" }, { w: "Strip", h: "Crtane priče" },
    { w: "Roman", h: "Debela knjiga" }, { w: "Poezija", h: "Stihovi" }, { w: "Bajka", h: "Priča za djecu" },
    { w: "Basna", h: "Priča sa životinjama" }, { w: "Slika", h: "Platno i okvir" }, { w: "Skulptura", h: "Kiparstvo" },
    { w: "Grafiti", h: "Ulična umjetnost" }, { w: "Festival", h: "Višednevni događaj" }, { w: "Karneval", h: "Maske i povorka" },
    { w: "Cirkus", h: "Šator i akrobate" }, { w: "Mađioničar", h: "Trikovi" }, { w: "Klovn", h: "Crveni nos" },
    { w: "Sevdalinka", h: "Tradicionalna pjesma" }, { w: "DJ", h: "Miksovanje muzike" },

    // Događaji, vrijeme, pojmovi i ostalo
    { w: "Svadba", h: "Svečanost" }, { w: "Rođendan", h: "Slavlje" }, { w: "Godišnji odmor", h: "Putovanje i opuštanje" },
    { w: "Saobraćajna gužva", h: "Vožnja" }, { w: "Vatromet", h: "Noćni spektakl" }, { w: "Snijeg", h: "Zima" },
    { w: "Munja", h: "Nevrijeme" }, { w: "Duga", h: "Pojava na nebu" }, { w: "Zemljotres", h: "Prirodna pojava" },
    { w: "Ponedjeljak", h: "Dan u sedmici" }, { w: "Vikend", h: "Slobodni dani" }, { w: "Matura", h: "Školski događaj" },
    { w: "Kredit", h: "Banka i finansije" }, { w: "San", h: "Noć i spavanje" }, { w: "Tajna", h: "Nešto skriveno" },
    { w: "Ljubav", h: "Osjećanje" }, { w: "Sreća", h: "Emocija" }, { w: "Granica", h: "Između država" },
    { w: "Lift", h: "Zgrada" }, { w: "Balkon", h: "Dio stana" }, { w: "Nova godina", h: "Ponoć 31. decembra" },
    { w: "Bajram", h: "Praznik" }, { w: "Božić", h: "Praznik" }, { w: "Prvi maj", h: "Roštilj u prirodi" },
    { w: "Ljeto", h: "Godišnje doba" }, { w: "Zima", h: "Godišnje doba" }, { w: "Proljeće", h: "Godišnje doba" },
    { w: "Jesen", h: "Godišnje doba" }, { w: "Jutro", h: "Početak dana" }, { w: "Ponoć", h: "00:00" },
    { w: "Zora", h: "Svitanje" }, { w: "Sumrak", h: "Kraj dana" }, { w: "Kiša", h: "Padavine" },
    { w: "Vjetar", h: "Vrijeme" }, { w: "Magla", h: "Slaba vidljivost" }, { w: "Led", h: "Klizavo" },
    { w: "Poplava", h: "Voda" }, { w: "Požar", h: "Vatra" }, { w: "Sunce", h: "Zvijezda" },
    { w: "Mjesec", h: "Noćno nebo" }, { w: "Zvijezda", h: "Svemir" }, { w: "Oblak", h: "Nebo" },
    { w: "Kosmos", h: "Prostor iznad nas" }, { w: "Planeta", h: "Svemirsko tijelo" }, { w: "Avionska karta", h: "Putovanje" },
    { w: "Poklon", h: "Mašna i kutija" }, { w: "Iznenađenje", h: "Neočekivano" }, { w: "Obećanje", h: "Riječ" },
    { w: "Izvinjenje", h: "Poslije greške" }, { w: "Prijateljstvo", h: "Odnos među ljudima" }, { w: "Povjerenje", h: "Osnova odnosa" },
    { w: "Sumnja", h: "Osjećaj u igri" }, { w: "Alibi", h: "Dokaz nevinosti" }, { w: "Trag", h: "Detektivski pojam" },
    { w: "Zagonetka", h: "Pitanje za razmišljanje" }
];

let impState = {
    playerNames: JSON.parse(localStorage.getItem("gm_imp_players") || '["Adnan", "Emina", "Tarik", "Lejla"]'),
    impostorCount: 1,
    useHint: true,
    usedWords: [],
    currentWord: null,
    players: [],
    revealIndex: 0,
    flipped: false,
    voteIndex: 0,
    votes: {}
};

document.addEventListener("DOMContentLoaded", () => {
    const impInput = document.getElementById("imp-player-input");
    if (impInput) {
        impInput.addEventListener("keydown", (e) => {
            if (e.key === "Enter") impAddPlayer();
        });
    }
});

function openImpostorSetup() {
    stopAllTimers();
    impRenderPlayers();
    impClampCount();
    document.getElementById("imp-error").classList.add("hidden");
    showScreen("screen-impostor-setup");
}

function impSavePlayers() {
    localStorage.setItem("gm_imp_players", JSON.stringify(impState.playerNames));
}

function impAddPlayer() {
    const input = document.getElementById("imp-player-input");
    const name = input.value.trim();
    if (!name) return;
    if (impState.playerNames.some(p => p.toLowerCase() === name.toLowerCase())) {
        impShowError("Igrač s tim imenom već postoji.");
        return;
    }
    impState.playerNames.push(name);
    input.value = "";
    document.getElementById("imp-error").classList.add("hidden");
    impSavePlayers();
    impRenderPlayers();
    impClampCount();
}

function impRemovePlayer(idx) {
    impState.playerNames.splice(idx, 1);
    impSavePlayers();
    impRenderPlayers();
    impClampCount();
}

function impClearPlayers() {
    impState.playerNames = [];
    impSavePlayers();
    impRenderPlayers();
    impClampCount();
}

function impRenderPlayers() {
    document.getElementById("imp-player-count").textContent = impState.playerNames.length;
    document.getElementById("imp-player-list").innerHTML = impState.playerNames.map((name, i) => `
        <li class="player-chip">
            <span class="chip-avatar">${escapeHtml(name.charAt(0))}</span>
            <span>${escapeHtml(name)}</span>
            <button type="button" onclick="impRemovePlayer(${i})" aria-label="Ukloni">×</button>
        </li>
    `).join("");
}

function impClampCount() {
    const maxImp = impState.playerNames.length;
    impState.impostorCount = Math.min(Math.max(0, impState.impostorCount), maxImp);
    document.getElementById("imp-count-val").textContent = impState.impostorCount;
}

function impChangeCount(delta) {
    const maxImp = impState.playerNames.length;
    impState.impostorCount = Math.min(Math.max(0, impState.impostorCount + delta), maxImp);
    document.getElementById("imp-count-val").textContent = impState.impostorCount;
}

function impShowError(msg) {
    const el = document.getElementById("imp-error");
    el.textContent = msg;
    el.classList.remove("hidden");
}

function pickUnusedWord() {
    let available = IMPOSTOR_WORDS.filter(item => !impState.usedWords.includes(item.w));
    if (available.length === 0) {
        impState.usedWords = [];
        available = [...IMPOSTOR_WORDS];
    }
    const chosen = available[Math.floor(Math.random() * available.length)];
    impState.usedWords.push(chosen.w);
    return chosen;
}

function startImpostorGame() {
    const n = impState.playerNames.length;
    if (n < 3) {
        impShowError("Potrebna su najmanje 3 igrača za Impostora.");
        return;
    }

    impState.useHint = document.getElementById("imp-use-hint").checked;
    impState.currentWord = pickUnusedWord();

    const impCount = Math.min(Math.max(0, impState.impostorCount), n);
    const indices = Array.from({ length: n }, (_, i) => i);
    shuffleArray(indices);
    const impostorIndices = new Set(indices.slice(0, impCount));

    impState.players = impState.playerNames.map((name, idx) => ({
        id: idx,
        name,
        isImpostor: impostorIndices.has(idx)
    }));

    impState.revealIndex = 0;
    stopAllTimers();
    impLoadRevealCard();
    showScreen("screen-impostor-reveal");
}

function impLoadRevealCard() {
    const p = impState.players[impState.revealIndex];
    impState.flipped = false;

    document.getElementById("imp-reveal-progress").textContent = `Igrač ${impState.revealIndex + 1} / ${impState.players.length}`;
    document.getElementById("imp-reveal-name").textContent = p.name;
    document.getElementById("imp-card").classList.remove("flipped");
    document.getElementById("imp-btn-next").classList.add("hidden");

    const badge = document.getElementById("imp-card-badge");
    const wordEl = document.getElementById("imp-card-word");
    const hintEl = document.getElementById("imp-card-hint");
    const descEl = document.getElementById("imp-card-desc");

    if (p.isImpostor) {
        badge.textContent = "IMPOSTOR / VARALICA";
        badge.className = "team-badge team-mafia";
        wordEl.textContent = "🎭 TI SI VARALICA!";
        wordEl.className = "imp-word-display is-impostor";
        if (impState.useHint) {
            hintEl.textContent = `💡 Hint: ${impState.currentWord.h}`;
            hintEl.classList.remove("hidden");
            descEl.textContent = "Ne znaš tačnu riječ. Iskoristi hint i slušaj asocijacije drugih da te ne otkriju!";
        } else {
            hintEl.classList.add("hidden");
            descEl.textContent = "Nemaš ni riječ ni hint! Pažljivo slušaj asocijacije ostalih i uklopi se.";
        }
    } else {
        badge.textContent = "TAJNA RIJEČ";
        badge.className = "team-badge team-gradjani";
        wordEl.textContent = impState.currentWord.w;
        wordEl.className = "imp-word-display";
        hintEl.classList.add("hidden");
        descEl.textContent = "Zapamti riječ. Reci asocijaciju dovoljno jasnu drugima, ali ne previše očitu za Varalicu.";
    }
}

function impFlipCard() {
    if (impState.flipped || impState.transitioning) return;
    impState.flipped = true;
    document.getElementById("imp-card").classList.add("flipped");
    const btn = document.getElementById("imp-btn-next");
    btn.textContent = impState.revealIndex === impState.players.length - 1
        ? "ZAPOČNI RASPRAVU"
        : "SAKRIJ I PREDAJ DALJE";
    btn.classList.remove("hidden");
}

function impNextReveal() {
    if (impState.transitioning) return;
    impState.revealIndex++;
    if (impState.revealIndex < impState.players.length) {
        impState.transitioning = true;
        document.getElementById("imp-btn-next").classList.add("hidden");
        document.getElementById("imp-card").classList.remove("flipped");
        setTimeout(() => {
            impLoadRevealCard();
            impState.transitioning = false;
        }, 450);
    } else {
        const starter = impState.players[Math.floor(Math.random() * impState.players.length)];
        document.getElementById("imp-first-speaker").textContent = starter.name;
        resetTimer("imp", 120);
        showScreen("screen-impostor-play");
    }
}

function impStartVoting() {
    stopAllTimers();
    impState.voteIndex = 0;
    impState.votes = {};
    showScreen("screen-impostor-vote");
    impLoadVoteCover();
}

function impLoadVoteCover() {
    const voter = impState.players[impState.voteIndex];
    document.getElementById("imp-vote-name").textContent = voter.name;
    document.getElementById("imp-vote-cover").classList.remove("hidden");
    document.getElementById("imp-vote-action").classList.add("hidden");
}

function impOpenVoteChoices() {
    const voter = impState.players[impState.voteIndex];
    document.getElementById("imp-vote-cover").classList.add("hidden");
    document.getElementById("imp-vote-action").classList.remove("hidden");

    const targets = impState.players.filter(p => p.id !== voter.id);
    document.getElementById("imp-vote-targets").innerHTML = targets.map(t => `
        <button type="button" class="target-btn" onclick="impCastVote(${t.id})">
            ${escapeHtml(t.name)}
        </button>
    `).join("");
}

function impCastVote(targetId) {
    impState.votes[targetId] = (impState.votes[targetId] || 0) + 1;
    impState.voteIndex++;
    if (impState.voteIndex < impState.players.length) {
        impLoadVoteCover();
    } else {
        const entries = Object.entries(impState.votes).sort((a, b) => b[1] - a[1]);
        let accused = null;
        if (entries.length > 0) {
            const topCount = entries[0][1];
            const tied = entries.filter(e => e[1] === topCount);
            if (tied.length === 1) {
                accused = impState.players.find(p => p.id === Number(entries[0][0]));
            }
        }
        impRevealEnd({ accused, entries });
    }
}

function impRevealEnd(voteResult) {
    stopAllTimers();
    const impostors = impState.players.filter(p => p.isImpostor);

    document.getElementById("imp-res-word").textContent = impState.currentWord.w;
    document.getElementById("imp-res-hint").textContent = `Hint: ${impState.currentWord.h}`;

    document.getElementById("imp-res-impostors").innerHTML = impostors.length > 0
        ? impostors.map(p => `
            <div class="narrator-row">
                <strong>${escapeHtml(p.name)}</strong>
                <span>🎭 Impostor / Varalica</span>
            </div>
        `).join("")
        : `<div class="narrator-row"><strong>Niko!</strong><span>😇 Svi su znali riječ (0 varalica)</span></div>`;

    const tallyCard = document.getElementById("imp-res-tally-card");

    if (!voteResult) {
        document.getElementById("imp-res-icon").textContent = "🎭";
        document.getElementById("imp-res-title").textContent = "Otkrivanje Varalice";
        document.getElementById("imp-res-desc").textContent = "Evo ko je bio Impostor i koja je bila tajna riječ!";
        tallyCard.classList.add("hidden");
    } else {
        const { accused, entries } = voteResult;
        if (accused && accused.isImpostor) {
            document.getElementById("imp-res-icon").textContent = "🏆";
            document.getElementById("imp-res-title").textContent = "VARALICA OTKRIVENA!";
            document.getElementById("imp-res-desc").textContent = `Građani su pogodili i izglasali ${accused.name}!`;
        } else if (accused) {
            document.getElementById("imp-res-icon").textContent = "😈";
            document.getElementById("imp-res-title").textContent = "VARALICA POBJEĐUJE!";
            document.getElementById("imp-res-desc").textContent = `Izglasali ste ${accused.name}, a taj igrač nije bio Impostor!`;
        } else {
            document.getElementById("imp-res-icon").textContent = "🤝";
            document.getElementById("imp-res-title").textContent = "NERIJEŠENO!";
            document.getElementById("imp-res-desc").textContent = "Glasovi su bili izjednačeni — Impostor se izvukao!";
        }

        tallyCard.classList.remove("hidden");
        document.getElementById("imp-res-tally").innerHTML = entries.map(([id, count]) => {
            const p = impState.players.find(x => x.id === Number(id));
            return `<div class="tally-row"><span>${escapeHtml(p.name)}</span><strong>${count} glas(a)</strong></div>`;
        }).join("");
    }

    showScreen("screen-impostor-result");
}