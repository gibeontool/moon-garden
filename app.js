"use strict";

(() => {
  const STORAGE_KEY = "moon-garden-save-v1";
  const SEEN_KEY = "moon-garden-welcome-v1";
  const BEST_KEY = "moon-garden-best-v1";
  const SPECIES = {
    moonbell: { name: "Moonbell", need: 2, points: 10, color: "#b9a8d1" },
    poppy: { name: "Lunar poppy", need: 2, points: 10, color: "#edb09a" },
    starflower: { name: "Starflower", need: 3, points: 20, color: "#eedca1" },
  };
  const LIGHT = [
    [1, 2],
    [2, 3],
    [3, 4],
    [0, 4],
    [0, 1],
    [1, 2],
    [2, 3],
  ];
  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => [...document.querySelectorAll(selector)];
  const clone = (value) => JSON.parse(JSON.stringify(value));
  const store = {
    get(key) {
      try {
        return localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    set(key, value) {
      try {
        localStorage.setItem(key, value);
        return true;
      } catch {
        return false;
      }
    },
  };
  let state,
    history = [],
    tool = "moonbell",
    focusIndex = 0,
    busy = false,
    sound = store.get("moon-garden-sound") === "yes",
    audio,
    toastTimer,
    announceTimer,
    transitionTimer;
  let saveWarningShown = false,
    guideFromWelcome = false;

  function freshState() {
    const plants = Array(20).fill(null);
    plants[6] = { type: "moonbell", growth: 1, watered: false };
    plants[12] = { type: "poppy", growth: 0, watered: false };
    plants[18] = { type: "starflower", growth: 1, watered: false };
    return { night: 1, actions: 3, plants, finished: false };
  }

  function validState(candidate) {
    return (
      candidate &&
      Number.isInteger(candidate.night) &&
      candidate.night >= 1 &&
      candidate.night <= 7 &&
      Number.isInteger(candidate.actions) &&
      candidate.actions >= 0 &&
      candidate.actions <= 3 &&
      typeof candidate.finished === "boolean" &&
      (!candidate.finished || candidate.night === 7) &&
      Array.isArray(candidate.plants) &&
      candidate.plants.length === 20 &&
      candidate.plants.every(
        (p) =>
          p === null ||
          (p &&
            Object.hasOwn(SPECIES, p.type) &&
            Number.isInteger(p.growth) &&
            p.growth >= 0 &&
            p.growth <= SPECIES[p.type].need &&
            typeof p.watered === "boolean"),
      )
    );
  }

  function load() {
    try {
      const saved = JSON.parse(store.get(STORAGE_KEY));
      if (validState(saved?.state)) {
        state = saved.state;
        history = Array.isArray(saved.history)
          ? saved.history
              .filter(validState)
              .filter((s) => s.night === state.night && !s.finished)
              .slice(-3)
          : [];
        if (["moonbell", "poppy", "starflower", "water"].includes(saved.tool))
          tool = saved.tool;
        return;
      }
    } catch {}
    state = freshState();
  }

  function save() {
    if (
      !store.set(STORAGE_KEY, JSON.stringify({ state, history, tool })) &&
      !saveWarningShown
    ) {
      saveWarningShown = true;
      toast(
        "Your browser cannot save progress. This garden will last for this visit.",
      );
    }
  }

  function stats() {
    const bloomed = state.plants.filter(
      (p) => p && p.growth >= SPECIES[p.type].need,
    );
    const variety = new Set(bloomed.map((p) => p.type)).size;
    return {
      blooms: bloomed.length,
      variety,
      bonus: variety === 3 ? 30 : 0,
      score:
        bloomed.reduce((sum, p) => sum + SPECIES[p.type].points, 0) +
        (variety === 3 ? 30 : 0),
    };
  }

  function plantSVG(type, growth = 3, standalone = false) {
    const mature = growth >= SPECIES[type].need;
    const growing = growth > 0;
    const stemColor = "#94ab8b";
    let top = "";
    if (!growing) {
      top = `<path d="M50 86Q49 68 45 62" stroke="${stemColor}" stroke-width="4" fill="none"/><path d="M47 73Q25 71 25 54Q44 51 47 73" fill="#a9ba98"/><path d="M49 80Q70 78 72 60Q53 57 49 80" fill="#8fa882"/>`;
    } else {
      const y = mature ? 37 : 48;
      top = `<path d="M50 91Q54 64 49 ${y}" fill="none" stroke="${stemColor}" stroke-width="3.5"/><path d="M51 78Q27 79 26 59Q46 58 51 78" fill="#8fa682"/><path d="M52 68Q73 66 75 49Q55 48 52 68" fill="#adbc96"/>`;
      if (!mature) {
        const c = SPECIES[type].color;
        top += `<path d="M49 57Q32 49 38 36Q47 34 49 43Q53 31 61 37Q65 51 49 57" fill="${c}"/><path d="M42 51Q48 59 57 49L52 59Z" fill="#a1b38b"/>`;
      } else if (type === "moonbell") {
        top +=
          '<path d="M49 41Q37 19 29 27Q25 30 28 38" fill="none" stroke="#a6b794" stroke-width="3"/><path d="M27 26Q11 27 13 42L9 47Q21 55 35 46L31 42Q37 30 27 26" fill="#b9a8d1"/><path d="M49 25Q54 14 63 24L65 40Q56 47 43 41L46 35Z" fill="#ccbadb"/><path d="M65 39Q74 31 83 42L88 56Q77 64 65 55L68 49Z" fill="#a99ac1"/><path d="M14 46Q23 51 33 45M45 40Q55 44 63 39M68 55Q77 59 86 54" stroke="#e3d2eb" stroke-width="2" fill="none"/><circle cx="22" cy="50" r="2" fill="#eadba9"/><circle cx="55" cy="44" r="2" fill="#eadba9"/><circle cx="78" cy="60" r="2" fill="#eadba9"/>';
      } else if (type === "poppy") {
        top +=
          '<path d="M48 38Q20 46 19 24Q21 10 37 19Q35 0 50 7Q63 1 64 18Q84 10 83 27Q82 43 59 42Z" fill="#e8a48f"/><path d="M49 36Q29 30 31 16Q43 9 49 24Q59 7 69 19Q75 34 57 39Z" fill="#f2baa1"/><path d="M40 41Q24 33 24 24Q40 22 48 33Q59 21 76 26Q74 40 58 44Z" fill="#d98d81"/><ellipse cx="50" cy="37" rx="9" ry="7" fill="#565268"/><path d="M45 35l3 4m6-5-2 6m-3-8 1 7" stroke="#e5d39d" stroke-width="1.4"/>';
      } else {
        top +=
          '<path d="M49 5L56 23L74 13L66 33L86 39L65 45L73 64L54 53L45 72L42 51L22 58L33 42L15 32L37 29L33 10L45 23Z" fill="#e7d498"/><path d="M49 18L54 31L68 27L60 39L68 48L54 46L48 59L43 45L29 46L39 37L32 27L45 30Z" fill="#f3e4b0"/><circle cx="49" cy="39" r="8" fill="#a89a6b"/><circle cx="48" cy="37" r="5" fill="#c5b47c"/><circle cx="47" cy="35" r="1.2" fill="#f6e9b8"/>';
      }
    }
    return `<svg ${standalone ? "" : `class="plant-art ${mature ? "is-bloom" : ""}"`} viewBox="0 0 100 100" aria-hidden="true" focusable="false"><path d="M31 91Q48 86 68 91Q54 97 31 91" fill="#273f3030"/>${top}</svg>`;
  }

  function announce(message) {
    clearTimeout(announceTimer);
    $("#announcer").textContent = "";
    announceTimer = setTimeout(() => {
      $("#announcer").textContent = message;
    }, 30);
  }

  function toast(message) {
    const target = $("#garden-toast");
    target.textContent = message;
    target.classList.add("visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => target.classList.remove("visible"), 3300);
    announce(message);
  }

  function chime(kind = "plant") {
    if (!sound) return;
    try {
      audio ||= new (window.AudioContext || window.webkitAudioContext)();
      audio.resume();
      const notes =
        kind === "bloom"
          ? [523.25, 659.25, 783.99, 1046.5]
          : kind === "night"
            ? [293.66, 440, 587.33]
            : kind === "water"
              ? [783.99, 659.25]
              : [440, 587.33];
      notes.forEach((frequency, index) => {
        const oscillator = audio.createOscillator(),
          gain = audio.createGain();
        const start = audio.currentTime + index * 0.11;
        oscillator.type = "sine";
        oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(0, start);
        gain.gain.linearRampToValueAtTime(0.045, start + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.6);
        oscillator.connect(gain);
        gain.connect(audio.destination);
        oscillator.start(start);
        oscillator.stop(start + 0.65);
      });
    } catch {
      sound = false;
      updateSound();
    }
  }

  function updateSound() {
    $("#sound-button").setAttribute("aria-pressed", String(sound));
    $("#sound-button").setAttribute(
      "aria-label",
      `Turn sound ${sound ? "off" : "on"}`,
    );
    $("#sound-button").title = `Sound ${sound ? "on" : "off"}`;
    $(".sound-label").textContent = `Sound ${sound ? "on" : "off"}`;
    $("#sound-icon").textContent = sound ? "♫" : "♪";
  }

  function createBoard() {
    const fragment = document.createDocumentFragment();
    for (let index = 0; index < 20; index++) {
      const button = document.createElement("button");
      button.className = "plot";
      button.type = "button";
      button.dataset.index = index;
      button.tabIndex = index === focusIndex ? 0 : -1;
      button.addEventListener("click", () => {
        focusIndex = index;
        useTool(index);
      });
      button.addEventListener("focus", () => {
        focusIndex = index;
        $$(".plot").forEach((plot, i) => {
          plot.tabIndex = i === index ? 0 : -1;
        });
      });
      button.addEventListener("keydown", (event) => {
        let next = index;
        if (event.key === "ArrowRight")
          next = index % 5 === 4 ? index - 4 : index + 1;
        else if (event.key === "ArrowLeft")
          next = index % 5 === 0 ? index + 4 : index - 1;
        else if (event.key === "ArrowDown") next = (index + 5) % 20;
        else if (event.key === "ArrowUp") next = (index + 15) % 20;
        else if (event.key === "Home")
          next = event.ctrlKey ? 0 : Math.floor(index / 5) * 5;
        else if (event.key === "End")
          next = event.ctrlKey ? 19 : Math.floor(index / 5) * 5 + 4;
        else return;
        event.preventDefault();
        $$(".plot")[next].focus();
      });
      fragment.append(button);
    }
    $("#garden").append(fragment);
  }

  function render() {
    const current = stats(),
      light = LIGHT[state.night - 1];
    $("#night-number").textContent = String(state.night).padStart(2, "0");
    const captions = [
      "a quiet place to begin",
      "little roots, little wonders",
      "something good is growing",
      "under a generous moon",
      "a little taller, a little brighter",
      "the night is full of possibility",
      "one last wish before morning",
    ];
    $(".scene-caption").textContent = state.finished
      ? "a small garden, a beautiful morning"
      : captions[state.night - 1];
    $(".moon-paper").style.setProperty(
      "--moon-cut",
      `${[38, 50, 68, 110, 68, 50, 38][state.night - 1]}px`,
    );
    $("#light-description").textContent = state.finished
      ? "The sun is rising. Look what you grew."
      : `Moonlight is falling on columns ${light[0] + 1} & ${light[1] + 1}`;
    $("#next-light").textContent = state.finished
      ? "Your garden, saved with care"
      : state.night === 7
        ? "The last night. Make it lovely."
        : `Next night: columns ${LIGHT[state.night][0] + 1} & ${LIGHT[state.night][1] + 1}`;
    $("#bloom-count").textContent = current.blooms;
    $("#mobile-goal").textContent = `${current.blooms} / 8 blooms`;
    $("#score-label").textContent = `${current.score} pts`;
    $("#progress-fill").style.width =
      `${Math.min(100, (current.blooms / 8) * 100)}%`;
    $(".progress-track").setAttribute(
      "aria-valuenow",
      String(Math.min(8, current.blooms)),
    );
    $(".progress-track").setAttribute(
      "aria-valuetext",
      `${current.blooms} of 8 flowers bloomed`,
    );
    $("#actions-count").textContent = state.finished ? 0 : state.actions;
    $$(".action-dots i").forEach((dot, index) =>
      dot.classList.toggle("used", index >= state.actions || state.finished),
    );
    $$(".column-labels span").forEach((label, col) =>
      label.classList.toggle("lit-label", light.includes(col)),
    );
    $$(".plot").forEach((button, index) => {
      const plant = state.plants[index],
        lit = light.includes(index % 5),
        bloomed = plant && plant.growth >= SPECIES[plant.type].need;
      button.classList.toggle("lit", lit);
      button.classList.toggle("empty", !plant);
      button.classList.toggle("bloomed", Boolean(bloomed));
      // Keep native buttons available for inspection and keyboard navigation after dawn.
      button.setAttribute(
        "aria-disabled",
        String(state.finished || busy || state.actions === 0),
      );
      const plotDescription =
        `Row ${Math.floor(index / 5) + 1}, column ${(index % 5) + 1}. ${lit ? "Moonlit" : "Shaded"}. ` +
        (!plant
          ? "Empty plot."
          : `${SPECIES[plant.type].name}. ${bloomed ? "Fully bloomed." : `${plant.growth} of ${SPECIES[plant.type].need} growth.${plant.watered ? " Watered for this night." : ""}`}`);
      button.setAttribute("aria-label", plotDescription);
      button.title = plotDescription;
      const visualKey = plant
        ? `${plant.type}-${plant.growth}-${plant.watered}`
        : `empty-${tool}`;
      if (button.dataset.visual !== visualKey) {
        button.innerHTML = plant
          ? plantSVG(plant.type, plant.growth) +
            (bloomed
              ? '<span class="bloom-mark" aria-hidden="true">✦</span>'
              : `<span class="growth-dots" aria-hidden="true">${Array.from({ length: SPECIES[plant.type].need }, (_, i) => `<i class="${i < plant.growth ? "filled" : ""}"></i>`).join("")}</span>`) +
            (plant.watered
              ? '<span class="watered-mark" aria-hidden="true"><svg viewBox="0 0 12 16"><path d="M6 0C5 4 0 7 0 10a6 6 0 0 0 12 0C12 7 7 4 6 0" fill="currentColor"/></svg></span>'
              : "")
          : '<span class="empty-mark" aria-hidden="true">+</span>' +
            (tool !== "water"
              ? plantSVG(tool, 3).replace(
                  "plant-art is-bloom",
                  "plant-art ghost-plant",
                )
              : "");
        button.dataset.visual = visualKey;
      }
    });
    $$("[data-tool]").forEach((button) => {
      const selected = button.dataset.tool === tool;
      button.classList.toggle("selected", selected);
      button.setAttribute("aria-pressed", String(selected));
      button.disabled = state.finished || busy;
    });
    $(".garden-scene").classList.toggle("tool-water", tool === "water");
    $("#undo-button").disabled = history.length === 0 || busy || state.finished;
    $("#reset-button").disabled = busy;
    $("#end-night-button").disabled = busy;
    $("#end-night-button span:first-child").textContent = state.finished
      ? "See your garden story"
      : state.night === 7
        ? "Welcome the dawn"
        : state.actions === 0
          ? "Let the moon work · end night"
          : "Let the moon work";
    $("#action-instruction").textContent = state.finished
      ? "Seven nights. A garden all your own."
      : state.actions === 0
        ? "All tended to. Time for a little moonlight."
        : tool === "water"
          ? "Click a growing plant to give it water."
          : "Choose a seed. Click an empty plot.";
    $("#dock-tool-name").textContent = state.finished
      ? "Your garden is complete"
      : tool === "water"
        ? "A little water · +1 growth"
        : `${SPECIES[tool].name} · ${SPECIES[tool].need} light to bloom`;
    $("#dock-actions").textContent = state.finished
      ? `${current.blooms} blooms`
      : `${state.actions} ${state.actions === 1 ? "action" : "actions"} left`;
    $("#dock-end-night").disabled = busy;
    $("#dock-end-night").innerHTML = state.finished
      ? 'Your story <span aria-hidden="true">☾</span>'
      : state.night === 7
        ? 'Dawn <span aria-hidden="true">☾</span>'
        : 'End night <span aria-hidden="true">☾</span>';
    $(".garden-scene").classList.toggle("at-dawn", state.finished);
  }

  function selectTool(next) {
    if (state.finished || busy) return;
    tool = next;
    render();
    save();
    announce(
      next === "water"
        ? "Water selected. Click a growing plant. Uses one action."
        : `${SPECIES[next].name} selected. Click an empty plot. Uses one action.`,
    );
  }

  function useTool(index) {
    if (busy) return;
    if (state.finished) {
      toast("Your garden is complete. Admire it, or start a new one with ↺.");
      return;
    }
    if (state.actions === 0) {
      toast(
        "All three actions are used. Let the moon work to begin the next night.",
      );
      return;
    }
    const plant = state.plants[index];
    if (tool === "water") {
      if (!plant) {
        toast("A little water needs a little seed. Plant here first.");
        return;
      }
      if (plant.growth >= SPECIES[plant.type].need) {
        toast(
          "This flower is already blooming. Save your water for a seedling.",
        );
        return;
      }
      if (plant.watered) {
        toast("Already watered for tonight. One drink is just enough.");
        return;
      }
      history.push(clone(state));
      plant.watered = true;
      state.actions--;
      chime("water");
      toast(
        `${SPECIES[plant.type].name} watered. +1 growth at night’s end. ${state.actions} actions left.`,
      );
    } else {
      if (plant) {
        toast(
          "Something is already growing here. Try an empty patch, or give it water.",
        );
        return;
      }
      history.push(clone(state));
      state.plants[index] = { type: tool, growth: 0, watered: false };
      state.actions--;
      chime();
      toast(
        `${SPECIES[tool].name} planted. ${LIGHT[state.night - 1].includes(index % 5) ? "A lovely spot in the moonlight." : "In the shade tonight. Water it, or wait for the moon."} ${state.actions} actions left.`,
      );
    }
    save();
    render();
  }

  function undo() {
    if (busy || state.finished || history.length === 0) return;
    const undoHadFocus = document.activeElement === $("#undo-button");
    state = history.pop();
    save();
    render();
    toast("One little step back. Your action is restored.");
    if (undoHadFocus && $("#undo-button").disabled)
      $$(".plot")[focusIndex].focus({ preventScroll: true });
  }

  function endNight() {
    if (busy) return;
    if (state.finished) {
      showResult();
      return;
    }
    const transitionFocus = document.activeElement;
    busy = true;
    const before = stats().blooms;
    const light = LIGHT[state.night - 1];
    state.plants.forEach((plant, index) => {
      if (!plant) return;
      const growth =
        (light.includes(index % 5) ? 1 : 0) + (plant.watered ? 1 : 0);
      plant.growth = Math.min(SPECIES[plant.type].need, plant.growth + growth);
      plant.watered = false;
    });
    const current = stats(),
      newBlooms = current.blooms - before;
    history = [];
    if (state.night === 7) {
      state.finished = true;
      state.actions = 0;
    } else {
      state.night++;
      state.actions = 3;
    }
    $(".garden-scene").classList.add("night-changing");
    const flash = document.createElement("div");
    flash.className = "night-flash";
    $(".garden-scene").append(flash);
    save();
    render();
    chime(newBlooms ? "bloom" : "night");
    const bloomText = newBlooms
      ? `${newBlooms} new ${newBlooms === 1 ? "bloom" : "blooms"}! `
      : "A little taller. A little closer. ";
    toast(
      bloomText +
        (state.finished
          ? "The dawn is here."
          : current.blooms >= 8 && before < 8
            ? "Your goal is reached! Keep growing until dawn."
            : `Night ${state.night} begins. Three fresh actions. Moonlight: columns ${LIGHT[state.night - 1].map((c) => c + 1).join(" and ")}.`),
    );
    transitionTimer = setTimeout(
      () => {
        busy = false;
        flash.remove();
        $(".garden-scene").classList.remove("night-changing");
        render();
        if (state.finished) showResult(transitionFocus);
        else if (
          transitionFocus?.isConnected &&
          !transitionFocus.disabled &&
          !$("dialog[open]") &&
          (document.activeElement === document.body ||
            document.activeElement === transitionFocus)
        )
          transitionFocus.focus({ preventScroll: true });
      },
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 60 : 700,
    );
  }

  function openDialog(id) {
    const dialog = document.getElementById(id);
    if (!dialog.open) dialog.showModal();
  }

  function showResult(preferredFocus) {
    $$("dialog[open]").forEach((dialog) => {
      if (dialog.id !== "result-dialog") dialog.close();
    });
    // Native dialogs restore their opener. Give automatic dawn results an opener too.
    if (preferredFocus?.isConnected && !preferredFocus.disabled) {
      preferredFocus.focus({ preventScroll: true });
    } else if (document.activeElement === document.body) {
      $(
        window.matchMedia("(max-width: 720px)").matches
          ? "#dock-end-night"
          : "#end-night-button",
      ).focus({ preventScroll: true });
    }
    const current = stats(),
      won = current.blooms >= 8;
    const storedBest = Number(store.get(BEST_KEY));
    const previousBest =
      Number.isFinite(storedBest) && storedBest > 0 ? storedBest : 0;
    const best = Math.max(previousBest, current.score);
    store.set(BEST_KEY, String(best));
    $("#result-eyebrow").textContent = won
      ? "A LITTLE GARDEN. A LOVELY SUCCESS."
      : "EVERY GARDEN IS A BEGINNING";
    $("#result-title").innerHTML = won
      ? "Look what<br><em>you grew.</em>"
      : "Some things<br><em>take practice.</em>";
    $("#result-message").textContent = won
      ? `Eight was the wish. ${current.blooms} was your magic. You made a little corner of the night come alive.`
      : `${current.blooms} of 8 flowers bloomed. Try planting in the current and upcoming moonlit columns, then water for a little extra growth.`;
    $("#result-blooms").textContent = current.blooms;
    $("#result-score").textContent = current.score;
    $("#result-best").textContent = best;
    $("#result-bonus").textContent = current.bonus
      ? "All three flowers bloomed. +30 points for a little variety."
      : "A garden with all three kinds of bloom earns 30 bonus points.";
    $("#result-art").innerHTML =
      plantSVG("moonbell", 3, true) +
      plantSVG("poppy", 3, true) +
      plantSVG("starflower", 3, true);
    openDialog("result-dialog");
  }

  function restart() {
    clearTimeout(transitionTimer);
    $$(".night-flash").forEach((flash) => flash.remove());
    $(".garden-scene").classList.remove("night-changing");
    state = freshState();
    history = [];
    tool = "moonbell";
    busy = false;
    focusIndex = 0;
    $$("dialog[open]").forEach((dialog) => dialog.close());
    clearTimeout(toastTimer);
    $("#garden-toast").classList.remove("visible");
    $$(".plot").forEach((button, index) => {
      button.tabIndex = index === 0 ? 0 : -1;
    });
    save();
    render();
    $(".plot").focus();
    announce(
      "A fresh garden. Night one. Three actions. Plant eight blooms in seven nights.",
    );
  }

  load();
  createBoard();
  Object.keys(SPECIES).forEach((type) => {
    $(`#${type}-art`).innerHTML = plantSVG(type, 3, true);
  });
  $("#welcome-flower").innerHTML = plantSVG("poppy", 3, true);
  $$(".dock-tool").forEach((button) => {
    button.innerHTML =
      button.dataset.tool === "water"
        ? $(".water-art").innerHTML
        : plantSVG(button.dataset.tool, 3, true);
  });
  $$("[data-tool]").forEach((button) =>
    button.addEventListener("click", () => selectTool(button.dataset.tool)),
  );
  $("#end-night-button").addEventListener("click", endNight);
  $("#dock-end-night").addEventListener("click", endNight);
  $("#undo-button").addEventListener("click", undo);
  $("#help-button").addEventListener("click", () => openDialog("help-dialog"));
  $("#reset-button").addEventListener("click", () =>
    openDialog("reset-dialog"),
  );
  $("#confirm-reset").addEventListener("click", restart);
  $("#play-again").addEventListener("click", restart);
  $("#sound-button").addEventListener("click", () => {
    sound = !sound;
    store.set("moon-garden-sound", sound ? "yes" : "no");
    updateSound();
    if (sound) chime("bloom");
  });
  $$("[data-close]").forEach((button) =>
    button.addEventListener("click", () =>
      document.getElementById(button.dataset.close).close(),
    ),
  );
  $("#begin-button").addEventListener("click", () => {
    store.set(SEEN_KEY, "yes");
    $("#welcome-dialog").close();
    tool = "water";
    render();
    save();
    $$(".plot")[12].focus({ preventScroll: true });
    toast(
      "Water is ready. Give the poppy in row 3, column 3 a drink. Light + water makes a bloom.",
    );
  });
  $("#welcome-help").addEventListener("click", () => {
    store.set(SEEN_KEY, "yes");
    guideFromWelcome = true;
    $("#welcome-dialog").close();
    openDialog("help-dialog");
  });
  $("#help-dialog").addEventListener("close", () => {
    if (guideFromWelcome) {
      guideFromWelcome = false;
      $$(".plot")[focusIndex].focus({ preventScroll: true });
    }
  });
  $("#welcome-dialog").addEventListener("cancel", () =>
    store.set(SEEN_KEY, "yes"),
  );
  document.addEventListener("keydown", (event) => {
    if (
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      event.repeat ||
      $("dialog[open]") ||
      /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName)
    )
      return;
    const shortcuts = {
      1: "moonbell",
      2: "poppy",
      3: "starflower",
      4: "water",
    };
    if (shortcuts[event.key]) {
      event.preventDefault();
      selectTool(shortcuts[event.key]);
    } else if (event.key.toLowerCase() === "z") {
      event.preventDefault();
      undo();
    } else if (event.key.toLowerCase() === "n") {
      event.preventDefault();
      endNight();
    } else if (event.key === "?") {
      event.preventDefault();
      openDialog("help-dialog");
    }
  });
  updateSound();
  render();
  if (!store.get(SEEN_KEY)) openDialog("welcome-dialog");
})();
