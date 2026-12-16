const stories = [...document.querySelectorAll('.story')];
const progress = document.getElementById('progress');
const nextButton = document.getElementById('next');
const prevButton = document.getElementById('prev');
const hint = document.getElementById('hint');
let current = 0;
let touchStartX = 0;

const DEFAULT_STATS = {
  total: 112,
  booksPerWeek: 2.2,
  author: 'Cassandra Clare',
  authorCount: 20,
  topAuthors: [['Cassandra Clare', 20], ['Tahereh Mafi', 12], ['Shannon Messenger', 9]],
  genre: 'Fantasy',
  genreCount: 87,
  genrePercent: 78,
  topGenres: [['Fantasy', 87], ['Sci‑Fi / Dystopian', 15], ['Romance', 6]],
  topMonth: 6,
  topMonthCount: 20,
  months: new Map([[1,3],[2,7],[3,10],[4,15],[5,9],[6,20],[7,9],[8,6],[9,18],[10,9],[11,5],[12,1]]),
  ratedCount: 58,
  ratingAverage: 4.38,
};

let currentStats = DEFAULT_STATS;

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
  hint.hidden = current === stories.length - 1;
  hint.textContent = current === stories.length - 1
    ? 'Download your favorite'
    : current === 0
      ? 'Tap right to continue'
      : 'Tap left or right';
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
  const ranked = map => [...map.entries()].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0])));
  const topAuthors = ranked(counts(books.map(book => book.author))).slice(0, 3);
  const topGenres = ranked(counts(books.map(getGenre))).slice(0, 3);
  const [author, authorCount] = topAuthors[0];
  const [genre, genreCount] = topGenres[0];
  const months = counts(books.map(book => Number(book.date_read.slice(5, 7))));
  const [topMonth, topMonthCount] = ranked(months)[0];
  const ratings = books.map(book => Number(book.olivia_rating)).filter(rating => Number.isFinite(rating) && rating > 0);
  const ratingAverage = ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length;
  return {
    total: books.length,
    booksPerWeek: books.length / 52,
    author,
    authorCount,
    topAuthors,
    genre,
    genreCount,
    genrePercent: Math.round(genreCount / books.length * 100),
    topGenres,
    topMonth,
    topMonthCount,
    months,
    ratedCount: ratings.length,
    ratingAverage,
  };
}

function renderStats(stats, books = []) {
  currentStats = stats;
  const monthNames = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const monthLong = new Date(2026, stats.topMonth - 1).toLocaleString('en', { month: 'long' });
  document.getElementById('book-count').textContent = stats.total;
  document.getElementById('final-book-count').textContent = stats.total;
  document.getElementById('books-per-week').textContent = stats.booksPerWeek.toFixed(1);
  const authorHeading = document.getElementById('top-author');
  authorHeading.replaceChildren();
  stats.author.split(/\s+/).forEach((part, index) => {
    if (index) authorHeading.append(document.createElement('br'));
    authorHeading.append(document.createTextNode(part));
  });
  document.getElementById('top-author-count').textContent = stats.authorCount;
  document.getElementById('top-genre').textContent = stats.genre.toUpperCase();
  document.getElementById('top-genre-count').textContent = stats.genreCount;
  document.getElementById('top-genre-pct').textContent = stats.genrePercent;
  document.getElementById('top-month').textContent = monthLong;
  document.getElementById('top-month-count').textContent = stats.topMonthCount;
  document.getElementById('rating-average').textContent = stats.ratingAverage.toFixed(1);
  document.getElementById('rated-count').textContent = stats.ratedCount;

  const renderRanking = (target, entries) => {
    target.replaceChildren(...entries.map(([name, count]) => {
      const item = document.createElement('li');
      const label = document.createElement('span');
      const value = document.createElement('b');
      label.textContent = name;
      value.textContent = `${count} books`;
      item.append(label, value);
      return item;
    }));
  };
  renderRanking(document.getElementById('top-authors'), stats.topAuthors);
  renderRanking(document.getElementById('top-genres'), stats.topGenres);

  document.querySelector('.card-electric .preview-number').textContent = stats.total;
  const metrics = document.querySelectorAll('.card-electric .preview-metrics b');
  metrics[0].textContent = `${stats.ratingAverage.toFixed(1)} ★`;
  metrics[1].textContent = `${stats.booksPerWeek.toFixed(1)} / WEEK`;
  const rankings = document.getElementById('preview-rankings');
  rankings.replaceChildren();
  [['TOP AUTHORS', stats.topAuthors], ['TOP GENRES', stats.topGenres]].forEach(([label, entries]) => {
    const group = document.createElement('span');
    const heading = document.createElement('b');
    heading.textContent = label;
    group.append(heading, ...entries.map(([name, count], index) => {
      const line = document.createElement('span');
      line.textContent = `${index + 1} ${name} · ${count}`;
      return line;
    }));
    rankings.append(group);
  });
  document.getElementById('preview-peak-month').textContent = monthLong.toUpperCase();
  document.getElementById('preview-peak-count').textContent = stats.topMonthCount;
  const previewBars = document.getElementById('preview-month-bars');
  previewBars.replaceChildren();
  monthNames.forEach((name, i) => {
    const value = stats.months.get(i + 1) || 0;
    const bar = document.createElement('i');
    bar.style.height = `${Math.max(6, value / Math.max(...stats.months.values()) * 100)}%`;
    bar.classList.toggle('is-peak', i + 1 === stats.topMonth);
    bar.title = `${name}: ${value}`;
    previewBars.append(bar);
  });

  const maxMonth = Math.max(...stats.months.values());
  const bars = document.getElementById('month-bars');
  bars.replaceChildren();
  monthNames.forEach((name, i) => {
    const value = stats.months.get(i + 1) || 0;
    const bar = document.createElement('div');
    bar.className = `month-bar${i + 1 === stats.topMonth ? ' is-top' : ''}`;
    bar.style.height = `${Math.max(5, value / maxMonth * 100)}%`;
    bar.setAttribute('aria-label', `${name}: ${value} books`);
    bar.innerHTML = `<i>${value}</i><span>${name[0]}</span>`;
    bars.append(bar);
  });

  const colors = ['#ff3d2e','#1959ff','#ff8ee6','#d8ff42','#6d35dc','#70f2c4','#ff9d2e'];
  const spines = document.getElementById('book-spines');
  spines.replaceChildren();
  Array.from({ length: stats.total }, (_, i) => {
    const spine = document.createElement('span');
    spine.style.height = `${42 + ((i * 19) % 58)}%`;
    spine.style.background = colors[i % colors.length];
    if (books[i]) spine.title = books[i].title;
    spines.append(spine);
  });
}

function roundedRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function fitText(ctx, text, maxWidth, startSize, font = 'Arial Black') {
  let size = startSize;
  do {
    ctx.font = `900 ${size}px "${font}", Arial, sans-serif`;
    if (ctx.measureText(text).width <= maxWidth) return size;
    size -= 4;
  } while (size > 32);
  return size;
}

function drawBlob(ctx, x, y, radius, colors, rotation = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  const gradient = ctx.createConicGradient(0, 0, 0);
  colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color));
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.moveTo(0, -radius);
  ctx.bezierCurveTo(radius * .7, -radius, radius, -radius * .25, radius * .72, radius * .5);
  ctx.bezierCurveTo(radius * .4, radius, -radius * .45, radius * .95, -radius * .8, radius * .4);
  ctx.bezierCurveTo(-radius, -radius * .2, -radius * .55, -radius * .9, 0, -radius);
  ctx.fill();
  ctx.restore();
}

function drawTube(ctx, points, color, width) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = width + 24;
  ctx.strokeStyle = 'rgba(11,7,18,.24)';
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  ctx.bezierCurveTo(...points.slice(2));
  ctx.stroke();
  const gradient = ctx.createLinearGradient(0, 0, 1080, 1920);
  gradient.addColorStop(0, '#ffffff');
  gradient.addColorStop(.28, color);
  gradient.addColorStop(.62, '#ffffff');
  gradient.addColorStop(1, color);
  ctx.lineWidth = width;
  ctx.strokeStyle = gradient;
  ctx.stroke();
  ctx.restore();
}

function drawElectric(ctx, stats) {
  const bg = ctx.createLinearGradient(0, 0, 1080, 1920);
  bg.addColorStop(0, '#ff6d55');
  bg.addColorStop(.54, '#ff8bd8');
  bg.addColorStop(1, '#d8ff42');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1080, 1920);
  drawBlob(ctx, 950, 100, 300, ['#ff3d2e','#ffe34d','#42ef9a','#2dbbff','#7b42ff','#ff56c7','#ff3d2e'], .3);
  drawBlob(ctx, 80, 1760, 250, ['#3157ff','#52ebff','#d8ff42','#ff56c7','#3157ff'], -.2);
  drawTube(ctx, [-120,560,180,350,360,790,590,530], '#d9dce4', 46);

  ctx.fillStyle = '#15101f';
  ctx.font = '900 38px Arial, sans-serif';
  ctx.fillText('OLIVIA’S 2026', 76, 110);
  ctx.font = '900 132px "Arial Black", Arial, sans-serif';
  ctx.fillText('GOODREADS', 64, 340);
  ctx.fillText('WRAPPED', 64, 470);

  fitText(ctx, String(stats.total), 920, 530);
  ctx.fillStyle = '#15101f';
  ctx.fillText(String(stats.total), 48, 1115);
  ctx.font = '900 42px Arial, sans-serif';
  ctx.fillText('BOOKS READ', 76, 1195);

  ctx.fillStyle = '#ffffff';
  roundedRect(ctx, 70, 1290, 940, 235, 44);
  ctx.fill();
  ctx.fillStyle = '#15101f';
  ctx.font = '900 31px Arial, sans-serif';
  ctx.fillText('AVERAGE RATING', 118, 1362);
  ctx.fillText('BOOKS PER WEEK', 578, 1362);
  ctx.font = '900 92px "Arial Black", Arial, sans-serif';
  ctx.fillText(`${stats.ratingAverage.toFixed(1)} ★`, 112, 1472);
  ctx.fillText(stats.booksPerWeek.toFixed(1), 570, 1472);

  ctx.fillStyle = '#15101f';
  ctx.font = '900 104px "Arial Black", Arial, sans-serif';
  ctx.fillText('BOOKED', 66, 1740);
  ctx.fillText('& BUSY', 66, 1840);
}

function drawMidnight(ctx, stats) {
  const bg = ctx.createRadialGradient(820, 180, 20, 550, 800, 1550);
  bg.addColorStop(0, '#7040b8');
  bg.addColorStop(.42, '#261643');
  bg.addColorStop(1, '#100b1d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1080, 1920);

  ctx.strokeStyle = 'rgba(216,255,66,.45)';
  ctx.lineWidth = 5;
  for (let y = 80; y < 1900; y += 145) {
    for (let x = 70; x < 1050; x += 170) {
      ctx.beginPath();
      ctx.arc(x + (y % 290), y, 4, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  drawBlob(ctx, 930, 1690, 330, ['#d8ff42','#38ef9a','#2cbcff','#d8ff42'], .5);
  drawTube(ctx, [-180,360,210,130,420,620,820,350], '#ff56c7', 42);

  ctx.fillStyle = '#d8ff42';
  ctx.font = '900 34px Arial, sans-serif';
  ctx.fillText('OLIVIA’S GOODREADS WRAPPED · 2026', 72, 110);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 150px "Arial Black", Arial, sans-serif';
  ctx.fillText('THE LORE', 66, 390);
  ctx.fillText('GOBLIN', 66, 525);

  const drawRanks = (label, entries, y, accent) => {
    ctx.fillStyle = accent;
    ctx.font = '900 30px Arial, sans-serif';
    ctx.fillText(label, 74, y);
    entries.forEach(([name, count], index) => {
      const rowY = y + 92 + index * 138;
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 31px Arial, sans-serif';
      ctx.fillText(`0${index + 1}`, 76, rowY);
      fitText(ctx, name.toUpperCase(), 700, 57);
      ctx.fillText(name.toUpperCase(), 160, rowY);
      ctx.fillStyle = accent;
      ctx.font = '900 27px Arial, sans-serif';
      const countText = String(count);
      ctx.fillText(countText, 960 - ctx.measureText(countText).width, rowY);
      ctx.fillStyle = 'rgba(255,255,255,.25)';
      ctx.fillRect(76, rowY + 34, 884, 3);
    });
  };

  drawRanks('TOP AUTHORS', stats.topAuthors, 680, '#d8ff42');
  drawRanks('TOP GENRES', stats.topGenres, 1215, '#ff56c7');

  ctx.fillStyle = '#d8ff42';
  ctx.font = '900 28px Arial, sans-serif';
  ctx.fillText('KNOWS THE LORE. READS THE LORE.', 76, 1845);
}

function drawMonthly(ctx, stats) {
  const monthNames = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
  const monthLong = new Date(2026, stats.topMonth - 1).toLocaleString('en', { month: 'long' }).toUpperCase();
  const background = ctx.createLinearGradient(0, 0, 1080, 1920);
  background.addColorStop(0, '#70f2c4');
  background.addColorStop(.48, '#3157ff');
  background.addColorStop(1, '#171029');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, 1080, 1920);

  drawBlob(ctx, 1010, 30, 300, ['#ff3d2e','#ffe34d','#42ef9a','#2dbbff','#7b42ff','#ff56c7','#ff3d2e'], .2);
  drawTube(ctx, [-140,1660,190,1400,410,1880,760,1550], '#d9dce4', 40);

  ctx.fillStyle = '#15101f';
  ctx.font = '900 34px Arial, sans-serif';
  ctx.fillText('OLIVIA’S 2026 · GOODREADS WRAPPED', 72, 105);
  ctx.font = '900 132px "Arial Black", Arial, sans-serif';
  ctx.fillText('THE YEAR', 68, 320);
  ctx.fillText('IN BOOKS', 68, 445);

  ctx.fillStyle = '#d8ff42';
  roundedRect(ctx, 70, 525, 940, 245, 42);
  ctx.fill();
  ctx.fillStyle = '#15101f';
  fitText(ctx, `${monthLong} POPPED OFF`, 820, 92);
  ctx.fillText(`${monthLong} POPPED OFF`, 118, 640);
  ctx.font = '900 38px Arial, sans-serif';
  ctx.fillText(`${stats.topMonthCount} BOOKS · TOP MONTH`, 120, 715);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 36px Arial, sans-serif';
  ctx.fillText('BOOKS BY MONTH', 70, 875);

  const chartX = 70;
  const chartTop = 920;
  const chartHeight = 470;
  const slotWidth = 78;
  const barWidth = 54;
  const maxMonth = Math.max(...stats.months.values());
  monthNames.forEach((name, index) => {
    const value = stats.months.get(index + 1) || 0;
    const height = Math.max(20, value / maxMonth * chartHeight);
    const x = chartX + index * slotWidth;
    const y = chartTop + chartHeight - height;
    ctx.fillStyle = index + 1 === stats.topMonth ? '#d8ff42' : index % 2 ? '#ff8ee6' : '#ff9d2e';
    roundedRect(ctx, x, y, barWidth, height, 18);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 27px Arial, sans-serif';
    const countWidth = ctx.measureText(String(value)).width;
    ctx.fillText(String(value), x + barWidth / 2 - countWidth / 2, y - 16);
    ctx.font = '800 22px Arial, sans-serif';
    const labelWidth = ctx.measureText(name).width;
    ctx.fillText(name, x + barWidth / 2 - labelWidth / 2, chartTop + chartHeight + 48);
  });

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 30px Arial, sans-serif';
  ctx.fillText('ONE YEAR. TWELVE VERY DIFFERENT MOODS.', 70, 1770);
}

function downloadStoryCard(variant, button) {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext('2d');
  if (variant === 'electric') drawElectric(ctx, currentStats);
  else if (variant === 'midnight') drawMidnight(ctx, currentStats);
  else drawMonthly(ctx, currentStats);

  const status = document.getElementById('download-status');
  const original = button.textContent;
  button.textContent = 'Preparing…';
  canvas.toBlob(blob => {
    if (!blob) {
      button.textContent = original;
      status.textContent = 'That image did not render. Please try again.';
      return;
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `olivia-2026-reading-wrapped-${variant}.png`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    button.textContent = 'Downloaded ✓';
    const label = variant === 'electric' ? 'Electric' : variant === 'midnight' ? 'Midnight' : 'Monthly';
    status.textContent = `${label} saved as a 1080 × 1920 PNG.`;
    setTimeout(() => { button.textContent = original; }, 2200);
  }, 'image/png');
}

renderStats(DEFAULT_STATS);

fetch('data/books.csv')
  .then(response => response.ok ? response.text() : Promise.reject(new Error('Book data did not load')))
  .then(text => {
    const books = parseCsv(text);
    renderStats(computeStats(books), books);
  })
  .catch(() => document.body.classList.add('data-error'));

nextButton.addEventListener('click', () => showStory(current + 1));
prevButton.addEventListener('click', () => showStory(current - 1));
document.querySelectorAll('[data-next]').forEach(button => button.addEventListener('click', event => { event.stopPropagation(); showStory(current + 1); }));
document.getElementById('restart-button').addEventListener('click', event => { event.stopPropagation(); showStory(0); });
document.getElementById('share-button').addEventListener('click', event => { event.stopPropagation(); showStory(stories.length - 1); });
document.querySelectorAll('[data-download]').forEach(button => {
  button.addEventListener('click', event => {
    event.stopPropagation();
    downloadStoryCard(button.dataset.download, button);
  });
});

document.addEventListener('keydown', event => {
  if (['ArrowRight',' ','Enter'].includes(event.key) && !event.target.matches('button')) showStory(current + 1);
  if (['ArrowLeft','Backspace'].includes(event.key) && !event.target.matches('button')) showStory(current - 1);
});
document.addEventListener('touchstart', event => { touchStartX = event.changedTouches[0].clientX; }, { passive: true });
document.addEventListener('touchend', event => {
  if (event.target.closest('button')) return;
  const delta = event.changedTouches[0].clientX - touchStartX;
  if (Math.abs(delta) > 45) showStory(current + (delta < 0 ? 1 : -1));
}, { passive: true });

const requestedStory = Number(new URLSearchParams(location.search).get('slide'));
showStory(Number.isInteger(requestedStory) ? requestedStory : 0);
