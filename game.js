/* game.js — полностью локальная, без ограничений на количество стикеров */

const CONFIG = {
    spawnRate: 1000,          // 1 секунда
    cols: 4,
    rows: 5
};

const LEVELS = {
    1: ["🧠", "🏀", "🙂", "👤", "🚪"],
    2: ["📫", "🎁", "⚡", "⛰️", "🔴", "🆗"],
    3: ["🟩", "🟥", "🟨", "🟪", "🟧", "⬜", "🌈"],
    4: ["📦", "🎆", "🎁", "💸", "💰", "🧀"],
    5: ["⚒️", "🏎️", "😓", "🧑", "🧠", "🚪"],
    "endless": ["🍏","🍋","🍌","🍉","🍇","🍓","🍒","🍑","🥥","🥝","🍅","🍆","🥑","🥕","🌽"]
};

const LANG = {
    ru: { play: "Играть", lvl: "Уровни", score: "Очки", money: "Монеты", hint: "Подсказка", merge: "Все", back: "Назад", ad: "+500 Монет", watch: "Получить", over: "Конец", win: "Победа!" },
    en: { play: "Play", lvl: "Levels", score: "Score", money: "Money", hint: "Hint", merge: "All", back: "Back", ad: "+500 Coins", watch: "Get", over: "Game Over", win: "Victory!" }
};

let G = {
    money: 0,
    unlocked: 1,
    grid: Array(20).fill(null),
    score: 0,
    level: 1,
    active: false,
    selected: null,
    timer: null,
    lang: 'ru'
};

const UI = {
    loading: document.getElementById('loading-screen'),
    menu: document.getElementById('main-menu'),
    lvlMenu: document.getElementById('level-menu'),
    end: document.getElementById('end-screen'),
    grid: document.getElementById('grid-container'),
    score: document.getElementById('score-value'),
    money: document.getElementById('money-value')
};

// --- Загрузка сохранений из localStorage ---
function loadGame() {
    try {
        const saved = localStorage.getItem('sticker_game_data');
        if (saved) {
            const data = JSON.parse(saved);
            G.money = data.money || 0;
            G.unlocked = data.unlocked || 1;
        }
    } catch (e) {
        console.warn('Не удалось загрузить сохранение');
    }

    // Определяем язык браузера
    const browserLang = navigator.language || navigator.userLanguage;
    G.lang = browserLang.startsWith('ru') ? 'ru' : 'en';

    applyText();
    updateStats();
    UI.loading.style.display = 'none';
}

// --- Сохранение в localStorage ---
function saveGame() {
    try {
        localStorage.setItem('sticker_game_data', JSON.stringify({
            money: G.money,
            unlocked: G.unlocked
        }));
    } catch (e) {}
}

// --- Заглушки для будущей рекламы (сейчас просто сразу выполняют действие) ---
function showAd(callback) {
    console.log('📺 Реклама (пропущена)');
    if (callback) callback();
}

function showReward(onReward, onClose) {
    console.log('🎁 Награда без просмотра');
    if (onReward) onReward();
    if (onClose) onClose();
}

// --- Применение языка интерфейса ---
function applyText() {
    const t = LANG[G.lang];
    document.getElementById('score-label').innerText = t.score + ":";
    document.getElementById('money-label').innerText = t.money + ":";
    document.getElementById('btn-play').innerText = "▶ " + t.play;
    document.getElementById('btn-levels').innerText = "📂 " + t.lvl;
    document.getElementById('btn-back').innerText = "⬅ " + t.back;
    document.getElementById('ad-text').innerText = t.ad;
    document.getElementById('btn-watch-ad').innerText = "🎬 " + t.watch;
    document.getElementById('txt-hint').innerText = t.hint;
    document.getElementById('txt-merge').innerText = t.merge;
    document.getElementById('lang-btn').innerText = "🌐 " + G.lang.toUpperCase();
}

// --- Обработчик смены языка ---
document.getElementById('lang-btn').onclick = () => {
    G.lang = G.lang === 'ru' ? 'en' : 'ru';
    applyText();
};

// --- Игровой цикл ---
function startGame(lvl) {
    G.level = lvl;
    G.score = 0;
    G.grid.fill(null);
    G.active = true;
    G.selected = null;

    UI.menu.classList.add('hidden');
    UI.lvlMenu.classList.add('hidden');
    UI.end.classList.add('hidden');

    render();
    updateStats();

    // Начальные стикеры
    spawn(); spawn(); spawn();

    if (G.timer) clearInterval(G.timer);
    G.timer = setInterval(tick, CONFIG.spawnRate);
}

function tick() {
    if (!G.active) return;

    // Если нет свободных ячеек — проигрыш
    const empty = G.grid.filter(x => x === null).length;
    if (empty === 0) {
        gameOver(false);
        return;
    }

    spawn();
}

function spawn() {
    const empties = [];
    G.grid.forEach((v, i) => { if (v === null) empties.push(i); });
    if (empties.length > 0) {
        const idx = empties[Math.floor(Math.random() * empties.length)];
        G.grid[idx] = 0; // всегда уровень 0
        renderCell(idx, true);
    }
}

function render() {
    UI.grid.innerHTML = '';
    const icons = LEVELS[G.level];

    G.grid.forEach((val, i) => {
        const d = document.createElement('div');
        d.className = 'cell';
        d.id = `c-${i}`;
        if (val !== null) {
            d.innerText = icons[val];
            d.onclick = () => click(i);
        }
        if (G.selected === i) d.classList.add('selected');
        UI.grid.appendChild(d);
    });
}

function renderCell(idx, anim) {
    render(); // полный рендер проще и безопаснее
    if (anim) {
        const el = document.getElementById(`c-${idx}`);
        if (el) {
            el.classList.add('pop');
            setTimeout(() => el.classList.remove('pop'), 300);
        }
    }
}

function click(idx) {
    if (!G.active) return;
    const val = G.grid[idx];

    if (G.selected === null) {
        G.selected = idx;
    } else if (G.selected === idx) {
        G.selected = null;
    } else {
        const sVal = G.grid[G.selected];
        if (sVal === val) {
            merge(G.selected, idx);
        } else {
            G.selected = idx;
        }
    }
    render();
}

function merge(from, to) {
    const val = G.grid[from];
    const icons = LEVELS[G.level];
    const max = icons.length - 1;

    G.grid[from] = null;
    G.grid[to] = null;
    G.selected = null;

    if (val < max) {
        const newVal = val + 1;
        G.grid[to] = newVal;
        G.score += (newVal + 1) * 10;
        G.money += 1;

        if (G.level !== 'endless' && newVal === max) {
            setTimeout(() => gameOver(true), 500);
        }
    } else {
        // Достигнут максимальный уровень — стикер исчезает, начисляются бонусы
        G.score += 500;
        G.money += 10;
    }

    saveGame();
    updateStats();
    renderCell(to, true);
}

function gameOver(win) {
    G.active = false;
    clearInterval(G.timer);
    UI.end.classList.remove('hidden');

    const t = LANG[G.lang];
    const title = document.getElementById('end-title');

    if (win) {
        title.innerText = t.win;
        title.style.color = '#2ecc71';
        if (typeof G.level === 'number' && G.level === G.unlocked && G.unlocked < 5) {
            G.unlocked++;
        }
        if (G.level === 5) { G.money += 5000; }
    } else {
        title.innerText = t.over;
        title.style.color = '#e74c3c';
    }

    document.getElementById('final-score-val').innerText = G.score;
    saveGame();
    // Показ рекламы убран, можно будет добавить позже через showAd
    // showAd();
}

function updateStats() {
    UI.score.innerText = G.score;
    UI.money.innerText = G.money;

    document.getElementById('btn-hint').style.opacity = G.money >= 100 ? 1 : 0.5;
    document.getElementById('btn-merge-all').style.opacity = G.money >= 850 ? 1 : 0.5;
}

// --- Кнопки управления ---
document.getElementById('btn-play').onclick = () => startGame('endless');
document.getElementById('btn-restart').onclick = () => startGame(G.level);
document.getElementById('menu-btn').onclick = () => {
    G.active = false;
    UI.menu.classList.remove('hidden');
    UI.end.classList.add('hidden');
    // showAd(); // убрано
};
document.getElementById('btn-home-end').onclick = () => {
    UI.end.classList.add('hidden');
    UI.menu.classList.remove('hidden');
    // showAd(); // убрано
};

document.getElementById('btn-levels').onclick = () => {
    UI.menu.classList.add('hidden');
    UI.lvlMenu.classList.remove('hidden');
    const c = document.querySelector('.levels-grid');
    c.innerHTML = '';
    for (let i = 1; i <= 5; i++) {
        const b = document.createElement('button');
        b.className = 'lvl-btn';
        if (i > G.unlocked) {
            b.classList.add('locked');
            b.innerText = '🔒';
        } else {
            b.innerText = i;
            b.onclick = () => startGame(i);
        }
        c.appendChild(b);
    }
};

document.getElementById('btn-back').onclick = () => {
    UI.lvlMenu.classList.add('hidden');
    UI.menu.classList.remove('hidden');
};

// Кнопка "Получить монеты" (без реальной рекламы)
document.getElementById('btn-watch-ad').onclick = () => {
    showReward(
        () => { G.money += 500; saveGame(); updateStats(); },
        () => {}
    );
};

document.getElementById('btn-hint').onclick = () => {
    if (!G.active || G.money < 100) return;
    for (let i = 0; i < 20; i++) {
        for (let j = i + 1; j < 20; j++) {
            if (G.grid[i] !== null && G.grid[i] === G.grid[j]) {
                G.money -= 100;
                saveGame();
                updateStats();
                document.getElementById(`c-${i}`).style.background = '#f1c40f';
                document.getElementById(`c-${j}`).style.background = '#f1c40f';
                setTimeout(render, 500);
                return;
            }
        }
    }
};

document.getElementById('btn-merge-all').onclick = () => {
    if (!G.active || G.money < 850) return;
    G.money -= 850;
    saveGame();
    updateStats();

    // Собираем индексы по значениям
    let map = {};
    G.grid.forEach((v, i) => {
        if (v !== null) {
            if (!map[v]) map[v] = [];
            map[v].push(i);
        }
    });

    let changed = false;
    // Сортируем ключи, чтобы обрабатывать от меньших к большим (необязательно)
    const keys = Object.keys(map).map(Number).sort((a,b) => a - b);
    for (let k of keys) {
        let arr = map[k];
        while (arr.length >= 2) {
            let i1 = arr.pop();
            let i2 = arr.pop();
            const val = G.grid[i1]; // k
            const icons = LEVELS[G.level];
            const max = icons.length - 1;

            G.grid[i1] = null;

            if (val < max) {
                const newVal = val + 1;
                G.grid[i2] = newVal;
                G.score += (newVal + 1) * 10;
                G.money += 1;
                // Добавляем новый индекс в соответствующую группу для дальнейшей обработки в этом же цикле
                if (!map[newVal]) map[newVal] = [];
                map[newVal].push(i2);
            } else {
                G.grid[i2] = null;
                G.score += 500;
                G.money += 10;
            }
            changed = true;
        }
    }
    if (changed) {
        saveGame();
        updateStats();
        render();
    }
};

// --- Старт приложения ---
window.onload = loadGame;