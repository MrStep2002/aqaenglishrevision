const toggle = document.getElementById("shantaram-highlights");
const extract = document.getElementById("shantaram-extract");
const prompts = document.getElementById("possible-answer-3");

toggle.addEventListener("click", () => {
  const showingHighlights = extract.classList.toggle("is-highlighted");
  toggle.setAttribute("aria-pressed", String(showingHighlights));
  prompts.hidden = !showingHighlights;
});

toggle.hidden = false;
