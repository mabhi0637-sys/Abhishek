window.startTypewriter = function (onDone) {
  const lines = [
    "Welcome to ABHISHEK MISHRA's Global Flight Radar — built for real-time tracking, coding, and smart systems.",
    "Need password to open."
  ];
  let lineIdx = 0;
  let charIdx = 0;
  const el = document.getElementById("typeText");
  if (!el) return;

  function step() {
    if (lineIdx >= lines.length) {
      if (typeof onDone === "function") onDone();
      return;
    }
    const line = lines[lineIdx];
    if (charIdx < line.length) {
      el.appendChild(document.createTextNode(line.charAt(charIdx)));
      charIdx++;
      setTimeout(step, 26);
    } else {
      lineIdx++;
      charIdx = 0;
      if (lineIdx < lines.length) {
        el.appendChild(document.createElement("br"));
        el.appendChild(document.createElement("br"));
        setTimeout(step, 240);
      } else if (typeof onDone === "function") {
        onDone();
      }
    }
  }
  step();
};
