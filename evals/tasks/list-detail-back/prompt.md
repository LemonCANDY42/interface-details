This folder is a small notes web app (index.html, app.js, style.css; plain HTML, CSS and JavaScript, no build step). It shows a list of notes loaded with loadNotes(); loadNote(id) loads one note. A static server serves index.html for any path.

Clicking a note in the list should open its detail page at /item/<id> using the History API (no full page reload). The detail page shows the note's title and summary and a 返回 link back to the list. The browser's Back button must work too. Don't add dependencies. Make the change directly; don't ask questions.
