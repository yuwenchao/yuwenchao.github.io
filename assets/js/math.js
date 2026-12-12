/* Renders the \( … \) and \[ … \] delimiters that kramdown emits for $$ … $$
   with KaTeX. Loaded only on posts that contain math (see _layouts/post.html). */
document.addEventListener('DOMContentLoaded', function () {
  if (!window.renderMathInElement) return;
  renderMathInElement(document.querySelector('.post-body') || document.body, {
    delimiters: [
      { left: '\\[', right: '\\]', display: true },
      { left: '\\(', right: '\\)', display: false },
      { left: '$$', right: '$$', display: true }
    ],
    throwOnError: false,
    strict: 'ignore'
  });
});
