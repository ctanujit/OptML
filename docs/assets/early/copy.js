(() => {
  for (const button of document.querySelectorAll(".early-copy")) {
    button.addEventListener("click", async () => {
      const code = document.getElementById(button.dataset.copyId);
      const feedback = button.parentElement.querySelector('[role="status"]');
      try {
        await navigator.clipboard.writeText(code.textContent);
        feedback.textContent = "Copied.";
      } catch {
        const range = document.createRange();
        range.selectNodeContents(code);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        feedback.textContent = "Code selected. Press Ctrl+C or ⌘C to copy.";
      }
    });
  }
})();
