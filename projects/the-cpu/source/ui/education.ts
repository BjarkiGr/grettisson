import { LESSONS, type Lesson, type LessonStep } from '../edu/lessons';

export interface EducationApi {
  open: (lessonId?: string) => void;
  close: () => void;
  visible: () => boolean;
  onStep: (cb: (lesson: Lesson, step: LessonStep, index: number) => void) => void;
  onClose: (cb: () => void) => void;
}

export function bindEducation(): EducationApi {
  const panel = document.getElementById('edu-panel');
  const title = document.getElementById('edu-title');
  const body = document.getElementById('edu-body');
  const stepLabel = document.getElementById('edu-step');
  const list = document.getElementById('edu-lessons');
  const prevBtn = document.getElementById('edu-prev') as HTMLButtonElement | null;
  const nextBtn = document.getElementById('edu-next') as HTMLButtonElement | null;
  const closeBtn = document.getElementById('edu-close') as HTMLButtonElement | null;

  let lesson: Lesson = LESSONS[0];
  let index = 0;
  let stepCb: ((lesson: Lesson, step: LessonStep, index: number) => void) | null = null;
  let closeCb: (() => void) | null = null;

  if (list) {
    list.innerHTML = LESSONS.map(
      (l) => `<button type="button" class="edu-lesson" data-id="${l.id}"><strong>${l.title}</strong><span>${l.summary}</span></button>`
    ).join('');
    list.addEventListener('click', (event) => {
      const btn = (event.target as HTMLElement).closest('[data-id]') as HTMLElement | null;
      if (!btn?.dataset.id) return;
      const found = LESSONS.find((l) => l.id === btn.dataset.id);
      if (!found) return;
      lesson = found;
      index = 0;
      render();
    });
  }

  function render(): void {
    if (!panel || !title || !body || !stepLabel) return;
    const step = lesson.steps[index];
    title.textContent = lesson.title;
    body.textContent = step.body;
    stepLabel.textContent = `${index + 1} / ${lesson.steps.length} — ${step.title}`;
    if (prevBtn) prevBtn.disabled = index === 0;
    if (nextBtn) nextBtn.textContent = index >= lesson.steps.length - 1 ? 'Done' : 'Next';
    stepCb?.(lesson, step, index);
  }

  prevBtn?.addEventListener('click', () => {
    index = Math.max(0, index - 1);
    render();
  });

  nextBtn?.addEventListener('click', () => {
    if (index >= lesson.steps.length - 1) {
      if (panel) panel.hidden = true;
      closeCb?.();
      return;
    }
    index += 1;
    render();
  });

  closeBtn?.addEventListener('click', () => {
    if (panel) panel.hidden = true;
    closeCb?.();
  });

  return {
    open(lessonId) {
      if (lessonId) {
        const found = LESSONS.find((l) => l.id === lessonId);
        if (found) lesson = found;
      }
      index = 0;
      if (panel) panel.hidden = false;
      render();
    },
    close() {
      if (panel) panel.hidden = true;
      closeCb?.();
    },
    visible() {
      return !!panel && !panel.hidden;
    },
    onStep(cb) {
      stepCb = cb;
    },
    onClose(cb) {
      closeCb = cb;
    }
  };
}
