import { mountChrome } from '../../shared/js/chrome.js';
import { loadProgress, saveProgress } from '../../shared/js/progress.js';
import { LEVELS } from './data.js';

mountChrome('academy');

let level = LEVELS[0];
let lesson = level.lessons[0];

function progress() {
  return loadProgress().academy || {};
}

function renderProgress() {
  const done = Object.keys(progress()).length;
  const total = LEVELS.reduce((n, item) => n + item.lessons.length, 0);
  document.getElementById('progress').textContent = `Completed quizzes: ${done} of ${total}`;
}

document.getElementById('levels').innerHTML = LEVELS.map((item) => `<button type="button" data-level="${item.id}">Level ${item.id} · ${item.title}</button>`).join('');
document.getElementById('levels').addEventListener('click', (event) => {
  const btn = event.target.closest('[data-level]');
  if (!btn) return;
  level = LEVELS.find((item) => item.id === Number(btn.dataset.level));
  lesson = level.lessons[0];
  renderLessons();
});

function renderLessons() {
  document.getElementById('lessons').innerHTML = level.lessons.map((item) => `
    <button type="button" class="card" data-lesson="${item.id}"><h3>${item.title}</h3><p>${progress()[item.id] ? 'Completed' : 'Open lesson'}</p></button>
  `).join('');
  showLesson();
}

function showLesson() {
  document.getElementById('lesson').innerHTML = `
    <h2>${lesson.title}</h2>
    <p class="explain">${lesson.body}</p>
    <p><a href="${lesson.lab}">Open the related laboratory</a></p>
    <p><strong>Quiz.</strong> ${lesson.quiz.q}</p>
    <div class="row">${lesson.quiz.choices.map((choice, i) => `<button type="button" data-answer="${i}">${choice}</button>`).join('')}</div>
    <p id="quiz-note" class="feedback"></p>
  `;
}

document.getElementById('lessons').addEventListener('click', (event) => {
  const btn = event.target.closest('[data-lesson]');
  if (!btn) return;
  lesson = level.lessons.find((item) => item.id === btn.dataset.lesson);
  showLesson();
});

document.getElementById('lesson').addEventListener('click', (event) => {
  const btn = event.target.closest('[data-answer]');
  if (!btn) return;
  const ok = Number(btn.dataset.answer) === lesson.quiz.answer;
  const note = document.getElementById('quiz-note');
  note.textContent = ok ? 'Correct. You can revisit this lesson any time.' : 'Not yet. Read the lesson and try again.';
  note.className = `feedback ${ok ? 'ok' : 'bad'}`;
  if (ok) {
    saveProgress({ academy: { ...progress(), [lesson.id]: true } });
    renderProgress();
    document.getElementById('lessons').innerHTML = level.lessons.map((item) => `
    <button type="button" class="card" data-lesson="${item.id}"><h3>${item.title}</h3><p>${progress()[item.id] ? 'Completed' : 'Open lesson'}</p></button>
  `).join('');
  }
});

renderProgress();
renderLessons();
