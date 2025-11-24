import './style.css';

// Simple scroll reveal
function revealOnScroll() {
  const reveals = document.querySelectorAll('[data-reveal]');
  const windowHeight = window.innerHeight;
  reveals.forEach(el => {
    const elementTop = el.getBoundingClientRect().top;
    if (elementTop < windowHeight - 100) {
      el.classList.add('revealed');
    }
  });
}
window.addEventListener('scroll', revealOnScroll);
revealOnScroll();

// Launch countdown (7 days from now)
function startCountdown() {
  const timerEl = document.getElementById('launch-timer');
  if (!timerEl) return;
  const target = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  function update() {
    const now = new Date();
    const diff = target - now;
    if (diff <= 0) {
      timerEl.textContent = '00:00:00';
      return;
    }
    const hrs = String(Math.floor(diff / 3600000)).padStart(2, '0');
    const mins = String(Math.floor((diff % 3600000) / 60000)).padStart(2, '0');
    const secs = String(Math.floor((diff % 60000) / 1000)).padStart(2, '0');
    timerEl.textContent = `${hrs}:${mins}:${secs}`;
    requestAnimationFrame(update);
  }
  update();
}
startCountdown();

// Form submission handling
const form = document.querySelector('.signup-form');
if (form) {
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    try {
      const res = await fetch('http://localhost:3000/api/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      const result = await res.json();
      if (res.ok) {
        alert('✅ Submission saved!');
        form.reset();
      } else {
        alert('❌ Error: ' + (result.error || 'Unknown'));
      }
    } catch (err) {
      alert('❌ Network error: ' + err.message);
    }
  });
}


// Simple scroll reveal
function revealOnScroll() {
  const reveals = document.querySelectorAll('[data-reveal]');
  const windowHeight = window.innerHeight;
  reveals.forEach(el => {
    const elementTop = el.getBoundingClientRect().top;
    if (elementTop < windowHeight - 100) {
      el.classList.add('revealed');
    }
  });
}
window.addEventListener('scroll', revealOnScroll);
revealOnScroll();

// Launch countdown (7 days from now)
function startCountdown() {
  const timerEl = document.getElementById('launch-timer');
  if (!timerEl) return;
  const target = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  function update() {
    const now = new Date();
    const diff = target - now;
    if (diff <= 0) {
      timerEl.textContent = '00:00:00';
      return;
    }
    const hrs = String(Math.floor(diff / 3600000)).padStart(2, '0');
    const mins = String(Math.floor((diff % 3600000) / 60000)).padStart(2, '0');
    const secs = String(Math.floor((diff % 60000) / 1000)).padStart(2, '0');
    timerEl.textContent = `${hrs}:${mins}:${secs}`;
    requestAnimationFrame(update);
  }
  update();
}
startCountdown();
