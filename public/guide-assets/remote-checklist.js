(() => {
  const checklist = document.querySelector(".remote-check");
  const rows = [...checklist.querySelectorAll(".remote-row")];
  const result = checklist.querySelector(".remote-result");
  const count = result.querySelector("strong");
  const advice = result.querySelector('[role="status"] > div');
  const questions = result.querySelector("ul");
  const reset = result.querySelector("button");

  for (const row of rows) {
    const group = document.createElement("div");
    const id = row.querySelector("strong").id;
    group.setAttribute("role", "radiogroup");
    group.setAttribute("aria-labelledby", id);
    for (const choice of ["Fits", "Unsure", "Conflict"]) {
      const radio = document.createElement("input");
      radio.type = "radio";
      radio.name = id;
      radio.value = choice;
      const label = document.createElement("label");
      label.append(radio, choice);
      group.append(label);
    }
    row.append(group);
  }

  function update() {
    const selected = rows.filter(row => row.querySelector(":checked"));
    const conflicts = selected.filter(row => row.querySelector(":checked").value === "Conflict");
    const unsure = selected.filter(row => row.querySelector(":checked").value === "Unsure");
    count.textContent = selected.length + " of " + rows.length + " reviewed";
    advice.textContent = conflicts.length ? "Start with the conflict. Ask if there’s any flexibility before you apply."
      : unsure.length ? "Check the missing details with the hiring team."
      : selected.length === rows.length ? "All four fit your schedule and location. Check the role requirements next."
      : "Choose an answer for each part of the listing.";
    questions.replaceChildren(...[...conflicts, ...unsure].map(row => {
      const item = document.createElement("li");
      item.textContent = row.dataset.question;
      return item;
    }));
    questions.hidden = !questions.children.length;
    reset.hidden = !selected.length;
  }

  checklist.addEventListener("change", update);
  reset.addEventListener("click", () => {
    for (const radio of checklist.querySelectorAll(":checked")) radio.checked = false;
    checklist.querySelector("input").focus();
    update();
  });
  update();
  document.getElementById("remote-instructions").hidden = false;
  result.hidden = false;
})();
