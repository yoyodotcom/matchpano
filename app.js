const galleries = window.MATCH_PANO_DATA?.galleries || [];
const FIELD_CONFIG = [
  {
    key: "category",
    title: "Which category are you looking for?",
    subtitle: "",
  },
  {
    key: "niche",
    title: "Which standard or niche interests you?",
    subtitle: "This is taken directly from the standard/niche column in the sheet.",
  },
  {
    key: "level",
    title: "What level are you aiming for?",
    subtitle: "This is the raw level value from the level column.",
  },
];

const QUESTIONS = buildQuestions(galleries);
const MAX_GALLERIES_ON_MAP = 6;
const DEFAULT_MAP_QUERY = "Paris, France";

const state = {
  category: null,
  niche: null,
  level: null,
  visitorPlace: "",
  activeMapQuery: "",
  profileComplete: false,
};

let stepIndex = 0;

const stageNode = document.querySelector("#question-stage");
const wizardNode = document.querySelector("#wizard");
const controlsNode = document.querySelector("#wizard-controls");
const progressTextNode = document.querySelector("#progress-text");
const progressBarNode = document.querySelector("#progress-bar");
const resultsShellNode = document.querySelector("#results-shell");
const resultsNode = document.querySelector("#results");
const resultStatsNode = document.querySelector("#result-stats");
const resultsSummaryNode = document.querySelector("#results-summary");
const locationFormNode = document.querySelector("#visitor-location-form");
const locationInputNode = document.querySelector("#visitor-location-input");
const locateButtonNode = document.querySelector("#locate-button");
const mapStatusNode = document.querySelector("#map-status");
const mapListNode = document.querySelector("#map-list");
const mapFrameNode = document.querySelector("#gallery-map");

if (!galleries.length) {
  stageNode.innerHTML = `
    <article class="question-card">
      <p class="question-subtitle">The gallery data did not load. Make sure <code>data/galleries-data.js</code> is present next to this page.</p>
    </article>
  `;
} else {
  initializeMapControls();
  render();
}

function render() {
  renderWizard();
  renderResults();
  renderMap();
}

function renderWizard() {
  if (state.profileComplete) {
    wizardNode.hidden = true;
    return;
  }

  wizardNode.hidden = false;
  renderProgress();
  renderQuestion();
  renderControls();
}

function renderProgress() {
  const count = QUESTIONS.length;
  const current = stepIndex + 1;
  progressTextNode.textContent = `Step ${current} of ${count}`;
  progressBarNode.style.width = `${(current / count) * 100}%`;
}

function renderQuestion() {
  const question = QUESTIONS[stepIndex];
  const selected = state[question.key];

  stageNode.innerHTML = `
    <article class="question-card">
      <p class="section-label">Question ${stepIndex + 1}</p>
      <h3>${question.title}</h3>
      <p class="question-subtitle">${question.subtitle}</p>
      <div class="option-list">
        ${question.options
          .map(
            (option) => `
              <button
                class="option-card${selected === option.value ? " is-selected" : ""}"
                type="button"
                data-value="${option.value}"
              >
                <span class="option-title">${option.label}</span>
                <span class="option-copy">${option.description}</span>
              </button>
            `,
          )
          .join("")}
      </div>
    </article>
  `;

  stageNode.querySelectorAll(".option-card").forEach((button) => {
    button.addEventListener("click", () => {
      state[question.key] = button.dataset.value;
      if (stepIndex < QUESTIONS.length - 1) {
        stepIndex += 1;
        render();
        scrollToWizard();
      } else {
        state.profileComplete = true;
        render();
        scrollToMap();
      }
    });
  });
}

function renderControls() {
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === QUESTIONS.length - 1;
  const question = QUESTIONS[stepIndex];
  const hasSelection = Boolean(state[question.key]);

  controlsNode.innerHTML = `
    <button class="control-button${isFirst ? " is-hidden" : ""}" type="button" data-action="back">Back</button>
    <button class="control-button control-button-strong" type="button" data-action="next">
      ${isLast ? "See my matches" : hasSelection ? "Continue" : "Skip for now"}
    </button>
  `;

  controlsNode.querySelector("[data-action='back']")?.addEventListener("click", () => {
    if (stepIndex > 0) {
      stepIndex -= 1;
      render();
      scrollToWizard();
    }
  });

  controlsNode.querySelector("[data-action='next']")?.addEventListener("click", () => {
    if (stepIndex < QUESTIONS.length - 1) {
      stepIndex += 1;
      render();
      scrollToWizard();
    } else {
      state.profileComplete = true;
      render();
      scrollToMap();
    }
  });
}

function renderResults() {
  if (!state.profileComplete) {
    resultsShellNode.hidden = true;
    return;
  }

  resultsShellNode.hidden = false;
  const ranked = getRankedGalleries();

  resultsShellNode.classList.add("is-visible");

  const top = ranked[0]?.gallery;
  resultsSummaryNode.textContent = top
    ? `${ranked.length} exact matches found. ${top.gallery} is the strongest by impact.`
    : "No exact matches yet for the current combination.";

  resultStatsNode.innerHTML = ranked.length
    ? `
      <article class="stat-card">
        <span class="stat-value">${readableChoice("category", state.category) || "Open"}</span>
        <span class="stat-label">Category</span>
      </article>
      <article class="stat-card">
        <span class="stat-value">${readableChoice("niche", state.niche) || "Open"}</span>
        <span class="stat-label">Standard / niche</span>
      </article>
      <article class="stat-card">
        <span class="stat-value">${readableChoice("level", state.level) || "Open"}</span>
        <span class="stat-label">Level</span>
      </article>
      <button class="stat-card stat-button" type="button" data-action="edit-profile">
        <span class="stat-value">Edit</span>
        <span class="stat-label">Change answers</span>
      </button>
    `
    : "";

  resultStatsNode.querySelector("[data-action='edit-profile']")?.addEventListener("click", () => {
    state.profileComplete = false;
    render();
    scrollToWizard();
  });

  resultsNode.innerHTML = ranked
    .map(
      ({ gallery, score }) => `
        <article class="result-card">
          <div>
            <p class="match-score">${score}% match</p>
            <h4>${gallery.gallery}</h4>
          </div>
          <p class="result-copy">${gallery.followers ? `${Intl.NumberFormat("en-US").format(gallery.followers)} followers` : "No follower count"} · ${gallery.since ? `since ${gallery.since}` : "year unknown"}</p>
          <div class="result-links">
            ${gallery.website ? `<a href="https://${stripProtocol(gallery.website)}" target="_blank" rel="noreferrer">Website</a>` : ""}
            ${gallery.instagram ? `<a href="https://${stripProtocol(gallery.instagram)}" target="_blank" rel="noreferrer">Instagram</a>` : ""}
            ${gallery.email ? `<a href="mailto:${gallery.email}">Email</a>` : ""}
          </div>
        </article>
      `,
    )
    .join("");
}

function getRankedGalleries() {
  return galleries
    .filter(matchesSelections)
    .map((gallery) => ({
      gallery,
      score: scoreGallery(gallery),
    }))
    .sort((left, right) => {
      if (right.score !== left.score) {
        return right.score - left.score;
      }
      return right.gallery.impactScore - left.gallery.impactScore;
    });
}

function initializeMapControls() {
  locationFormNode?.addEventListener("submit", (event) => {
    event.preventDefault();
    const query = cleanValue(locationInputNode.value);
    if (!query) {
      setMapStatus("Enter an address or place first.");
      return;
    }

    state.visitorPlace = query;
    state.activeMapQuery = query;
    renderMap();
  });

  locateButtonNode?.addEventListener("click", () => {
    if (!navigator.geolocation) {
      setMapStatus("Your browser does not allow location lookup here.");
      return;
    }

    setMapStatus("Asking your browser for your location...");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        state.visitorPlace = `${position.coords.latitude},${position.coords.longitude}`;
        state.activeMapQuery = state.visitorPlace;
        renderMap();
      },
      () => setMapStatus("Location access was not available. You can type an address instead."),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  });
}

function renderMap() {
  if (!mapFrameNode) {
    return;
  }

  const ranked = getRankedGalleries();
  const addressMatches = ranked
    .map((item) => item.gallery)
    .filter((gallery) => cleanValue(gallery.address));
  const visibleGalleries = addressMatches.slice(0, MAX_GALLERIES_ON_MAP);
  const fallbackQuery = visibleGalleries[0]
    ? `${visibleGalleries[0].gallery}, ${visibleGalleries[0].address}, Paris`
    : DEFAULT_MAP_QUERY;

  mapFrameNode.src = googleMapsEmbedUrl(state.activeMapQuery || fallbackQuery);
  renderMapList(visibleGalleries);

  const countText = addressMatches.length === 1 ? "1 current match has an address" : `${addressMatches.length} current matches have addresses`;
  setMapStatus(state.visitorPlace ? `${countText}. Select a gallery below for Google Maps directions.` : `${countText}. Enter your place or select a gallery.`);
}

function renderMapList(locations) {
  mapListNode.innerHTML = locations
    .map((gallery) => {
      const galleryQuery = `${gallery.gallery}, ${gallery.address}, Paris`;
      const mapsUrl = state.visitorPlace
        ? googleMapsDirectionsUrl(state.visitorPlace, galleryQuery)
        : googleMapsSearchUrl(galleryQuery);
      return `
        <article class="map-list-item">
          <div>
            <p class="map-list-title">${escapeHtml(gallery.gallery)}</p>
            <p class="map-list-meta">${escapeHtml(gallery.address)}</p>
          </div>
          <button class="map-list-link" type="button" data-map-query="${escapeHtml(galleryQuery)}">Show</button>
          <a class="map-list-link" href="${mapsUrl}" target="_blank" rel="noreferrer">${state.visitorPlace ? "Route" : "Open"}</a>
        </article>
      `;
    })
    .join("");

  mapListNode.querySelectorAll("[data-map-query]").forEach((button) => {
    button.addEventListener("click", () => {
      state.activeMapQuery = button.dataset.mapQuery;
      renderMap();
    });
  });
}

function googleMapsEmbedUrl(query) {
  return `https://maps.google.com/maps?q=${encodeURIComponent(query)}&z=14&output=embed`;
}

function googleMapsSearchUrl(query) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

function googleMapsDirectionsUrl(origin, destination) {
  return `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(destination)}`;
}

function setMapStatus(message) {
  mapStatusNode.textContent = message;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function scoreGallery(gallery) {
  const selectedFields = ["category", "niche", "level"].filter((key) => state[key]);
  if (!selectedFields.length) {
    return 100;
  }
  const matchedFields = selectedFields.filter((key) => gallery[key] === state[key]);
  return Math.round((matchedFields.length / selectedFields.length) * 100);
}

function stripProtocol(value) {
  return value.replace(/^https?:\/\//, "");
}

function scrollToWizard() {
  document.querySelector("#wizard")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function scrollToResults() {
  document.querySelector("#results-shell")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function scrollToMap() {
  document.querySelector(".map-panel")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function buildQuestions(entries) {
  return FIELD_CONFIG.map((field) => ({
    ...field,
    options: buildOptions(entries, field.key),
  }));
}

function buildOptions(entries, key) {
  const counts = new Map();
  entries.forEach((entry) => {
    const value = cleanValue(entry[key]);
    if (!value) {
      return;
    }
    counts.set(value, (counts.get(value) || 0) + 1);
  });

  const options = [...counts.entries()]
    .sort((left, right) => {
      if (right[1] !== left[1]) {
        return right[1] - left[1];
      }
      return left[0].localeCompare(right[0]);
    })
    .map(([value, count]) => ({
      value,
      label: value,
      description: "",
    }));

  return [
    {
      value: "",
      label: "No preference",
      description: "",
    },
    ...options,
  ];
}

function cleanValue(value) {
  if (value === null || value === undefined) {
    return "";
  }
  const text = String(value).trim();
  if (!text || text === "None") {
    return "";
  }
  return text;
}

function readableChoice(key, value) {
  if (!value) {
    return "";
  }
  const question = QUESTIONS.find((item) => item.key === key);
  const option = question?.options.find((item) => item.value === value);
  return option?.label || value;
}

function matchesSelections(gallery) {
  if (state.category && gallery.category !== state.category) {
    return false;
  }
  if (state.niche && gallery.niche !== state.niche) {
    return false;
  }
  if (state.level && gallery.level !== state.level) {
    return false;
  }
  return true;
}
