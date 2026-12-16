const stories = [...document.querySelectorAll('.story')];
const progress = document.getElementById('progress');
const nextButton = document.getElementById('next');
const prevButton = document.getElementById('prev');
const hint = document.getElementById('hint');
let current = 0;
let touchStartX = 0;

const genreRules = [
  { test: /Extra Yarn/i, genre: 'Children’s' },
  { test: /Samantha: The Next Chapter/i, genre: 'Historical' },
  { test: /Things We Leave Unfinished|Echoes of the Sea|Healing Hearts|Sheriffs of Savage Wells|Friends and Foes|Kiss of a Stranger/i, genre: 'Romance' },
  { test: /Shatter Me|Restore Me|Ignite Me|Unravel Me|Unite Me|Believe Me|Imagine Me|Defy Me|Find Me|Release Me|Escape Me|Watch Me|Renegades|Archenemies|Supernova/i, genre: 'Sci‑Fi / Dystopian' },
  { test: /Escape Game|Gilded Blade/i, genre: 'Mystery' },
];

const getGenre = book => genreRules.find(rule => rule.test.test(book.title))?.genre || 'Fantasy';

for (let i = 0; i < stories.length; i++) progress.append(document.createElement('span'));

function showStory(index) {
  current = Math.max(0, Math.min(index, stories.length - 1));
  stories.forEach((story, i) => {
    story.classList.toggle('active', i === current);
    story.classList.toggle('exit-left', i < current);
    story.setAttribute('aria-hidden', i === current ? 'false' : 'true');
  });
  [...progress.children].forEach((segment, i) => {
    segment.classList.toggle('done', i < current);
    segment.classList.toggle('active', i === current);
  });
  prevButton.hidden = current === 0;
  nextButton.hidden = current === stories.length - 1;
  hint.textContent = current === stories.length - 1 ? 'The end. Iconic.' : current === 0 ? 'Tap right to continue' : 'Tap left or right';
}

function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i], next = text[i + 1];
    if (char === '"' && quoted && next === '"') { cell += '"'; i++; }
    else if (char === '"') quoted = !quoted;
    else if (char === ',' && !quoted) { row.push(cell); cell = ''; }
    else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && next === '\n') i++;
      row.push(cell); cell = '';
      if (row.some(value => value !== '')) rows.push(row);
      row = [];
    } else cell += char;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const headers = rows.shift();
  return rows.map(values => Object.fromEntries(headers.map((header, i) => [header, values[i] || ''])));
}

function computeStats(books) {
  const counts = list => list.reduce((map, item) => map.set(item, (map.get(item) || 0) + 1), new Map());
  const top = map => [...map.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  const authorTop = top(counts(books.map(book => book.author)));
  const genreTop = top(counts(books.map(getGenre)));
  const months = counts(books.map(book => Number(book.date_read.slice(5, 7))));
  const monthTop = top(months);
  const ratings = books.map(book => Number(book.olivia_rating)).filter(Boolean);
  const average = ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length;
  return { authorTop, genreTop, months, monthTop, ratings, average };
}

function renderStats(books) {
  const stats = computeStats(books);
  const monthNames = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  document.getElementById('book-count').textContent = books.length;
  document.getElementById('books-per-week').textContent = (books.length / 52).toFixed(1);
  document.getElementById('top-author-count').textContent = stats.authorTop[1];
  document.getElementById('top-genre').textContent = stats.genreTop[0].toUpperCase();
  document.getElementById('top-genre-count').textContent = stats.genreTop[1];
  document.getElementById('top-genre-pct').textContent = Math.round(stats.genreTop[1] / books.length * 100);
  document.getElementById('top-month').textContent = new Date(2026, stats.monthTop[0] - 1).toLocaleString('en', { month: 'long' });
  document.getElementById('top-month-count').textContent = stats.monthTop[1];
  document.getElementById('rating-average').textContent = stats.average.toFixed(1);
  document.getElementById('rated-count').textContent = stats.ratings.length;

  const maxMonth = Math.max(...stats.months.values());
  const bars = document.getElementById('month-bars');
  monthNames.forEach((name, i) => {
    const value = stats.months.get(i + 1) || 0;
    const bar = document.createElement('div');
    bar.className = 'month-bar';
    bar.style.height = `${Math.max(5, value / maxMonth * 100)}%`;
    bar.title = `${name}: ${value} books`;
    bar.innerHTML = `<span>${name[0]}</span>`;
    bars.append(bar);
  });

  const colors = ['#ff3d2e','#1959ff','#ff8ee6','#d8ff42','#6d35dc','#70f2c4','#ff9d2e'];
  const spines = document.getElementById('book-spines');
  books.forEach((book, i) => {
    const spine = document.createElement('span');
    spine.style.height = `${42 + ((i * 19) % 58)}%`;
    spine.style.background = colors[i % colors.length];
    spine.title = book.title;
    spines.append(spine);
  });
}

fetch('data/books.csv')
  .then(response => response.ok ? response.text() : Promise.reject(new Error('Book data did not load')))
  .then(text => renderStats(parseCsv(text)))
  .catch(() => document.body.classList.add('data-error'));

nextButton.addEventListener('click', () => showStory(current + 1));
prevButton.addEventListener('click', () => showStory(current - 1));
document.querySelectorAll('[data-next]').forEach(button => button.addEventListener('click', event => { event.stopPropagation(); showStory(current + 1); }));
document.getElementById('restart-button').addEventListener('click', event => { event.stopPropagation(); showStory(0); });
document.getElementById('share-button').addEventListener('click', async event => {
  event.stopPropagation();
  const shareData = { title: "Olivia's 2026 Reading Wrapped", text: '112 books. Zero chill. Elite year.', url: location.href };
  if (navigator.share) await navigator.share(shareData).catch(() => {});
  else {
    await navigator.clipboard.writeText(location.href);
    event.currentTarget.textContent = 'Link copied';
  }
});

document.addEventListener('keydown', event => {
  if (['ArrowRight',' ','Enter'].includes(event.key)) showStory(current + 1);
  if (['ArrowLeft','Backspace'].includes(event.key)) showStory(current - 1);
});
document.addEventListener('touchstart', event => { touchStartX = event.changedTouches[0].clientX; }, { passive: true });
document.addEventListener('touchend', event => {
  const delta = event.changedTouches[0].clientX - touchStartX;
  if (Math.abs(delta) > 45) showStory(current + (delta < 0 ? 1 : -1));
}, { passive: true });

showStory(0);
