/* 重启计划 · Vue 3 单页应用 */
(function () {
  const DATA = window.HEALTH_DATA;
  const { createApp, reactive, ref, computed, watch, onMounted, onBeforeUnmount, nextTick } = Vue;

  const STORAGE_KEY = 'restart20-health-v3';
  const SYNC_SETTINGS_KEY = 'restart20-sync-v1';
  const SYNC_API_BASE = 'https://api.github.com';
  const SYNC_FILE_PATH = 'sync/health-data.json';
  const SYNC_DEFAULTS = { owner: 'fikongwilliam-cmd', repo: 'restart-plan-sync', branch: 'main' };
  const EXERCISE_IDS = Object.keys(DATA.exercises);
  const DRILL_IDS = DATA.drills.map(function (d) { return d.id; });
  const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

  function pad2(n) { return String(n).padStart(2, '0'); }
  function toISO(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function parseISO(s) { const p = String(s).split('-').map(Number); return new Date(p[0], p[1] - 1, p[2], 12); }
  function addDays(s, n) { const d = parseISO(s); d.setDate(d.getDate() + n); return toISO(d); }
  function weekdayOf(s) { return parseISO(s).getDay(); }
  function shortDate(s) { const d = parseISO(s); return (d.getMonth() + 1) + '月' + d.getDate() + '日'; }
  function selectedDateLabelOf(s) { return shortDate(s) + ' · ' + WEEKDAYS[weekdayOf(s)]; }
  function clamp(n, min, max) { return Math.min(max, Math.max(min, n)); }
  const TODAY = toISO(new Date());

  function blankSets() {
    return [0, 1, 2].map(function () { return { value: '', load: '', done: false }; });
  }

  function blankLog() {
    const exercises = {};
    EXERCISE_IDS.forEach(function (id) { exercises[id] = blankSets(); });
    const reaction = {};
    DRILL_IDS.forEach(function (id) { reaction[id] = false; });
    return {
      metrics: { sleep: '', energy: '', focus: '', steps: '', note: '' },
      diet: {
        water: 0,
        protein: '',
        meals: {
          breakfast: { protein: false, veg: false, carb: false, note: '' },
          lunch: { protein: false, veg: false, carb: false, note: '' },
          dinner: { protein: false, veg: false, carb: false, note: '' },
          snack: { protein: false, note: '' }
        },
        noSugary: false,
        noFried: false
      },
      body: {
        exercises: exercises,
        reaction: reaction,
        cardio: { type: '快走', minutes: '', rpe: '', done: false },
        warmupDone: false,
        stretchDone: false,
        note: ''
      },
      brain: {
        focusMinutes: 0,
        skillMinutes: 0,
        reading: false,
        recall: '',
        phoneAway: false,
        shortVideoMin: '',
        schulteBest: null,
        memoryRounds: 0,
        memoryBest: null,
        memoryLast: null,
        reactionRounds: 0,
        reactionBestMs: null,
        reactionLastMs: null
      }
    };
  }

  function normalizeLog(raw) {
    const out = blankLog();
    if (!raw || typeof raw !== 'object') return out;
    out.metrics = Object.assign(out.metrics, raw.metrics || {});
    out.diet = Object.assign(out.diet, raw.diet || {});
    out.diet.meals = Object.assign({}, out.diet.meals, raw.diet && raw.diet.meals ? raw.diet.meals : {});
    ['breakfast', 'lunch', 'dinner'].forEach(function (k) {
      out.diet.meals[k] = Object.assign({ protein: false, veg: false, carb: false, note: '' }, out.diet.meals[k] || {});
    });
    out.diet.meals.snack = Object.assign({ protein: false, note: '' }, out.diet.meals.snack || {});
    out.body = Object.assign(out.body, raw.body || {});
    out.body.cardio = Object.assign(blankLog().body.cardio, raw.body && raw.body.cardio ? raw.body.cardio : {});
    out.body.reaction = Object.assign({}, out.body.reaction, raw.body && raw.body.reaction ? raw.body.reaction : {});
    const rawEx = raw.body && raw.body.exercises ? raw.body.exercises : {};
    const mergedEx = {};
    EXERCISE_IDS.forEach(function (id) {
      const arr = Array.isArray(rawEx[id]) ? rawEx[id] : [];
      mergedEx[id] = [0, 1, 2].map(function (i) {
        return Object.assign({ value: '', load: '', done: false }, arr[i] || {});
      });
    });
    out.body.exercises = mergedEx;
    out.brain = Object.assign(out.brain, raw.brain || {});
    return out;
  }

  function blankPhaseRow() {
    return { date: '', plank: '', singleLeg: '', pushups: '', walk: '', schulte: '' };
  }
  function blankPhaseTests() {
    return { w1: blankPhaseRow(), w4: blankPhaseRow(), w8: blankPhaseRow(), w12: blankPhaseRow() };
  }
  function normalizePhaseTests(raw) {
    const base = blankPhaseTests();
    if (!raw || typeof raw !== 'object') return base;
    ['w1', 'w4', 'w8', 'w12'].forEach(function (k) {
      base[k] = Object.assign(base[k], raw[k] && typeof raw[k] === 'object' ? raw[k] : {});
    });
    return base;
  }

  const BRAIN_TIMER_KEY = 'restart20-brain-timer-v1';
  const VALORANT_SEED = (window.HEALTH_VALORANT_SEED && typeof window.HEALTH_VALORANT_SEED === 'object') ? window.HEALTH_VALORANT_SEED : { version: 0, logs: {} };
  const VALORANT_PROJECTS = DATA.valorantProjects || [];
  const VALORANT_PROJECT_MAP = {};
  VALORANT_PROJECTS.forEach(function (p) { VALORANT_PROJECT_MAP[p.id] = p; });

  function parseValorantAttempts(raw) {
    if (Array.isArray(raw)) return raw.map(Number).filter(function (n) { return Number.isFinite(n); });
    if (raw === null || raw === undefined) return [];
    const nums = String(raw).replace(/[sS秒个]/g, ' ').match(/-?\d+(?:\.\d+)?/g);
    if (!nums) return [];
    return nums.map(Number).filter(function (n) { return Number.isFinite(n); });
  }
  function valorantDailyBest(project, raw) {
    const nums = parseValorantAttempts(raw);
    if (!nums.length) return null;
    return project.better === 'higher' ? Math.max.apply(null, nums) : Math.min.apply(null, nums);
  }
  function valorantNumberText(value, digits) {
    if (value === null || value === undefined || !Number.isFinite(Number(value))) return '—';
    const n = Number(value);
    if (digits && Math.abs(n - Math.round(n)) > 0.001) return n.toFixed(digits).replace(/\.0$/, '');
    return String(Math.round(n * 10) / 10);
  }
  function normalizeValorantLogs(raw) {
    const out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    Object.keys(raw).forEach(function (date) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !raw[date] || typeof raw[date] !== 'object') return;
      const day = {};
      Object.keys(raw[date]).forEach(function (pid) {
        if (!/^[A-Za-z0-9_-]{1,64}$/.test(pid)) return;
        const v = raw[date][pid];
        if (v === null || v === undefined || String(v).trim() === '') return;
        day[pid] = String(v).trim();
      });
      if (Object.keys(day).length) out[date] = day;
    });
    return out;
  }
  function normalizeValorantCustomProjects(raw) {
    const out = [];
    if (!Array.isArray(raw)) return out;
    const seen = {};
    raw.forEach(function (p) {
      if (!p || typeof p !== 'object') return;
      const id = String(p.id || '').trim();
      const name = String(p.name || '').trim().slice(0, 24);
      if (!/^custom-[A-Za-z0-9_-]{1,40}$/.test(id) || !name || seen[id]) return;
      const type = p.type === 'count' ? 'count' : 'time';
      seen[id] = true;
      out.push({
        id: id,
        name: name,
        type: type,
        better: type === 'time' ? 'lower' : 'higher',
        measure: type === 'time' ? '秒' : '个',
        hint: type === 'time' ? '自定义计时项目；越小越好。' : '自定义计数项目；越大越好。',
        custom: true
      });
    });
    return out;
  }
  function hasValorantAttempts(raw) {
    return Object.keys(raw || {}).some(function (pid) { return parseValorantAttempts(raw[pid]).length > 0; });
  }

  const DIET_FOOD_WORDS = {
    protein: ['鸡蛋', '蛋', '牛奶', '酸奶', '奶酪', '豆浆', '豆腐', '豆干', '腐竹', '黄豆', '黑豆', '毛豆', '鸡胸', '鸡肉', '鸡腿', '鸡翅', '牛肉', '猪肉', '瘦肉', '里脊', '排骨', '鱼肉', '鱼', '虾', '三文鱼', '金枪鱼', '海鲜', '贝', '鱿鱼', '火腿', '培根', '午餐肉', '蛋白粉', '豆制品'],
    veg: ['青菜', '蔬菜', '西兰花', '生菜', '菠菜', '番茄', '西红柿', '黄瓜', '胡萝卜', '彩椒', '青椒', '茄子', '豆角', '蘑菇', '木耳', '海带', '白菜', '包菜', '花菜', '油麦菜', '空心菜', '卷心菜', '芹菜', '冬瓜', '南瓜', '西葫芦', '洋葱', '萝卜', '豆芽', '秋葵', '芦笋', '紫甘蓝', '菜'],
    carb: ['米饭', '炒饭', '盖饭', '饭团', '拌饭', '饭', '面条', '拉面', '拌面', '面', '馒头', '包子', '面包', '吐司', '燕麦', '麦片', '粥', '稀饭', '玉米', '红薯', '土豆', '山药', '紫薯', '饺子', '馄饨', '河粉', '米粉', '粉条', '藜麦', '糙米', '全麦', '饼'],
    fruit: ['苹果', '香蕉', '橙子', '橘子', '蓝莓', '草莓', '葡萄', '西瓜', '梨', '桃子', '猕猴桃', '芒果', '火龙果', '柚子', '樱桃', '水果'],
    sweet: ['奶茶', '可乐', '雪碧', '含糖', '饮料', '果汁', '蛋糕', '甜点', '甜品', '糖果', '巧克力', '饼干', '冰淇淋', '糖水', '冰激凌', '果茶', '奶昔'],
    fried: ['炸', '油炸', '薯条', '炸鸡', '烧烤', '油条', '方便面', '泡面', '夜宵', '酥', '煎炸']
  };
  function containsAny(text, words) {
    const s = String(text || '');
    if (!s.trim()) return false;
    return words.some(function (w) { return s.indexOf(w) !== -1; });
  }
  function analyzeMealText(text) {
    const t = String(text || '').trim();
    const empty = !t;
    return {
      text: t,
      empty: empty,
      protein: !empty && containsAny(t, DIET_FOOD_WORDS.protein),
      veg: !empty && containsAny(t, DIET_FOOD_WORDS.veg),
      carb: !empty && containsAny(t, DIET_FOOD_WORDS.carb),
      fruit: !empty && containsAny(t, DIET_FOOD_WORDS.fruit),
      sweet: !empty && containsAny(t, DIET_FOOD_WORDS.sweet),
      fried: !empty && containsAny(t, DIET_FOOD_WORDS.fried)
    };
  }
  const DIET_MEAL_LABELS = { breakfast: '早餐', lunch: '午餐', dinner: '晚餐', snack: '加餐' };
  function analyzeDiet(log) {
    const d = log && log.diet ? log.diet : { meals: {} };
    const mainKeys = ['breakfast', 'lunch', 'dinner'];
    const meals = mainKeys.map(function (key) {
      const raw = d.meals && d.meals[key] ? d.meals[key] : {};
      const a = analyzeMealText(raw.note || '');
      return Object.assign({ key: key, label: DIET_MEAL_LABELS[key] }, a);
    });
    const snackRaw = d.meals && d.meals.snack ? d.meals.snack : {};
    const snack = Object.assign({ key: 'snack', label: '加餐' }, analyzeMealText(snackRaw.note || ''));
    const logged = meals.filter(function (m) { return !m.empty; }).length;
    const coverage = { protein: 0, veg: 0, carb: 0, fruit: 0 };
    meals.forEach(function (m) {
      if (m.protein) coverage.protein += 1;
      if (m.veg) coverage.veg += 1;
      if (m.carb) coverage.carb += 1;
      if (m.fruit) coverage.fruit += 1;
    });
    const missing = [];
    meals.forEach(function (m) {
      if (m.empty) { missing.push(m.label + '还没记录'); return; }
      const groups = [];
      if (!m.protein) groups.push('蛋白质');
      if (!m.veg) groups.push('蔬菜');
      if (!m.carb) groups.push('主食');
      if (groups.length) missing.push(m.label + '缺' + groups.join('、'));
      else missing.push(m.label + '结构齐了');
    });
    const flagged = [];
    meals.concat([snack]).forEach(function (m) {
      if (m.sweet) flagged.push(m.label + '含糖饮料/甜食');
      if (m.fried) flagged.push(m.label + '油炸/夜宵');
    });
    const tips = [];
    if (logged === 0) {
      tips.push('在早、午、晚三个框里写下吃了什么，我会自动分析缺什么。');
    } else {
      if (logged < 3) tips.push('还有 ' + (3 - logged) + ' 餐没记，记完后分析会更准确。');
      if (coverage.protein < logged) tips.push('蛋白质只出现在 ' + coverage.protein + '/' + logged + ' 餐：下餐加一掌心鸡蛋、牛奶、瘦肉、鱼或豆腐。');
      if (coverage.veg < logged) tips.push('蔬菜只出现在 ' + coverage.veg + '/' + logged + ' 餐：午晚各补两拳蔬菜，深色蔬菜优先。');
      if (coverage.carb < logged) tips.push('主食只出现在 ' + coverage.carb + '/' + logged + ' 餐：每餐一拳，训练日别把主食减太狠。');
      if (logged === 3 && meals.every(function (m) { return m.protein && m.veg && m.carb; })) tips.push('三餐结构齐了，接下来看烹饪方式：少油炸、少含糖饮料。');
      if (coverage.fruit === 0 && logged === 3) tips.push('今天还没记水果；水果不是必须，想加就在加餐里写一个拳头大小的水果。');
      if (flagged.length) tips.push('自动识别到：' + flagged.join('、') + '。今天尽量少碰含糖饮料和油炸夜宵。');
    }
    return {
      meals: meals,
      snack: snack,
      logged: logged,
      complete: logged === 3,
      coverage: coverage,
      missing: missing,
      flagged: flagged,
      tips: tips,
      badge: logged === 3 ? '三餐已记录' : '已记 ' + logged + '/3 餐'
    };
  }

  function loadSaved() {
    let raw = null;
    try { raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null'); } catch (e) { raw = null; }
    const logs = {};
    if (raw && raw.logs && typeof raw.logs === 'object') {
      Object.keys(raw.logs).forEach(function (date) { logs[date] = normalizeLog(raw.logs[date]); });
    }
    return {
      profile: { weight: raw && raw.profile && raw.profile.weight ? raw.profile.weight : 68 },
      week: clamp(Number(raw && raw.week) || 1, 1, 12),
      tab: raw && ['diet', 'body', 'brain'].includes(raw.tab) ? raw.tab : 'body',
      logs: logs,
      phaseTests: normalizePhaseTests(raw && raw.phaseTests),
      advancedLunge: !!(raw && raw.advancedLunge),
      valorantLogs: normalizeValorantLogs(raw && raw.valorantLogs),
      valorantSeedVersion: Number(raw && raw.valorantSeedVersion) || 0,
      valorantCustomProjects: normalizeValorantCustomProjects(raw && raw.valorantCustomProjects),
      updatedAt: Number(raw && raw.updatedAt) || 0
    };
  }

  const saved = loadSaved();
  const store = reactive({
    profile: saved.profile,
    week: saved.week,
    tab: saved.tab,
    selectedDate: TODAY,
    logs: saved.logs,
    phaseTests: saved.phaseTests,
    advancedLunge: saved.advancedLunge,
    valorantLogs: saved.valorantLogs,
    valorantSeedVersion: saved.valorantSeedVersion,
    valorantCustomProjects: saved.valorantCustomProjects
  });
  function mergeValorantSeedIntoStore() {
    if (!VALORANT_PROJECTS.length) return;
    const seedVersion = Number(VALORANT_SEED.version || 0);
    const hasAny = Object.keys(store.valorantLogs || {}).some(function (date) { return hasValorantAttempts(store.valorantLogs[date]); });
    if (hasAny && Number(store.valorantSeedVersion) >= seedVersion) return;
    Object.keys(VALORANT_SEED.logs || {}).forEach(function (date) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !VALORANT_SEED.logs[date] || typeof VALORANT_SEED.logs[date] !== 'object') return;
      if (!store.valorantLogs[date]) store.valorantLogs[date] = {};
      VALORANT_PROJECTS.forEach(function (p) {
        const incoming = VALORANT_SEED.logs[date][p.id];
        if (incoming === null || incoming === undefined) return;
        const current = store.valorantLogs[date][p.id];
        if (current === null || current === undefined || String(current).trim() === '') {
          store.valorantLogs[date][p.id] = String(incoming);
        }
      });
      if (!Object.keys(store.valorantLogs[date]).length) delete store.valorantLogs[date];
    });
    store.valorantSeedVersion = Math.max(Number(store.valorantSeedVersion) || 0, seedVersion);
  }
  mergeValorantSeedIntoStore();

  function ensureValorantDay(date) {
    if (!store.valorantLogs[date]) store.valorantLogs[date] = {};
    return store.valorantLogs[date];
  }
  function hasValorantFor(date) {
    return hasValorantAttempts(store.valorantLogs[date] || {});
  }

  function ensureLog(date) {
    if (!store.logs[date]) store.logs[date] = blankLog();
    return store.logs[date];
  }
  ensureLog(TODAY);

  const currentLog = computed(function () { return store.logs[store.selectedDate] || ensureLog(store.selectedDate); });
  const selectedDateLabel = computed(function () { return selectedDateLabelOf(store.selectedDate); });
  const isToday = computed(function () { return store.selectedDate === TODAY; });

  function planFor(date, week) {
    const wd = weekdayOf(date);
    const odd = week % 2 === 1;
    const strengthTitle = '全身 ' + (odd ? 'A' : 'B');
    if (wd === 1) return { type: 'strength', key: odd ? 'A' : 'B', title: strengthTitle, subtitle: '推 · 拉 · 蹲 · 核心', tag: '居家训练', week: week };
    if (wd === 2) return { type: 'cardio', key: 'zone2', title: 'Zone 2 有氧', subtitle: '30 分钟 · 能说完整句子，但不能唱歌', tag: '恢复性有氧', week: week };
    if (wd === 3) return { type: 'strength', key: odd ? 'B' : 'A', title: '全身 ' + (odd ? 'B' : 'A'), subtitle: '单腿稳定 · 背部 · 核心', tag: '居家训练', week: week };
    if (wd === 4) return { type: 'rest', key: 'thu', title: '恢复日', subtitle: '完全休息 · 可拉伸 10 分钟', tag: '不训练', week: week };
    if (wd === 5) return { type: 'strength', key: odd ? 'A' : 'B', title: '全身 ' + (odd ? 'A' : 'B'), subtitle: '第三次全身训练 · 动作质量优先', tag: '居家训练', week: week };
    if (wd === 6) return {
      type: 'cardio', key: 'outdoor',
      title: week >= 4 ? '户外 / 球类 / 间歇' : '户外 / 球类 / 徒步',
      subtitle: week >= 4 ? '45–60 分钟 · 可把一次换成间歇' : '45–60 分钟 · RPE 5–6 · 不冲刺',
      tag: '户外活动', week: week
    };
    return { type: 'rest', key: 'sun', title: '周日休息', subtitle: '拉伸 + 备餐 + 周复盘', tag: '不训练', week: week };
  }

  const currentPlan = computed(function () { return planFor(store.selectedDate, store.week); });
  const strengthExercises = computed(function () {
    const p = currentPlan.value;
    if (p.type !== 'strength') return [];
    const ids = p.key === 'A' ? DATA.routineA : DATA.routineB;
    return ids.map(function (id) { return DATA.exercises[id]; }).filter(Boolean);
  });
  const currentCardio = computed(function () {
    const p = currentPlan.value;
    return p.type === 'cardio' ? DATA.cardio[p.key] : null;
  });
  const drillDoneCount = computed(function () {
    return DATA.drills.filter(function (d) { return !!currentLog.value.body.reaction[d.id]; }).length;
  });

  const proteinTarget = computed(function () {
    const w = Number(store.profile.weight);
    return w > 0 ? Math.round(w * DATA.proteinFactor) : 0;
  });

  const dietSummary = computed(function () {
    const d = currentLog.value.diet;
    const water = clamp(Number(d.water) || 0, 0, 8);
    const protein = Number(d.protein) || 0;
    const target = proteinTarget.value;
    const analysis = analyzeDiet(currentLog.value);
    const waterPart = Math.min(water / 8, 1);
    const proteinPart = target > 0 ? Math.min(protein / target, 1) : 0;
    const mealPart = Math.min(analysis.logged / 3, 1);
    return {
      water: water,
      waterMl: water * 250,
      protein: protein,
      target: target,
      mealsLogged: analysis.logged,
      mealsHit: analysis.logged,
      analysis: analysis,
      percent: Math.round(waterPart * 35 + proteinPart * 35 + mealPart * 30)
    };
  });

  function getBrainTasks(log) {
    const b = log.brain;
    const focus = Number(b.focusMinutes) || 0;
    const skill = Number(b.skillMinutes) || 0;
    const recall = String(b.recall || '').trim();
    const readDone = !!b.reading && recall.length >= 5;
    const videoVal = b.shortVideoMin;
    const videoNum = Number(videoVal);
    const videoDone = videoVal !== '' && videoVal !== null && videoVal !== undefined && videoNum >= 0 && videoNum <= 30;
    const memoryRounds = Number(b.memoryRounds) || 0;
    const memoryBest = b.memoryBest === null || b.memoryBest === undefined || b.memoryBest === '' ? null : Number(b.memoryBest);
    const valorantDone = hasValorantFor(store.selectedDate);
    return [
      { key: 'focus50', track: 'focus', label: '专注 50 分钟', done: focus >= 50, hint: focus + ' / 50 分钟' },
      { key: 'phone', track: 'focus', label: '手机不进卧室', done: !!b.phoneAway, hint: b.phoneAway ? '已做到' : '睡前放客厅' },
      { key: 'video', track: 'focus', label: '短视频 ≤30 分钟', done: videoDone, hint: (videoVal === '' || videoVal === null || videoVal === undefined) ? '待记录' : (videoNum <= 30 ? videoNum + ' 分钟 · 达标' : videoNum + ' 分钟 · 超标') },
      { key: 'read', track: 'memory', label: '阅读 + 3 句话', done: readDone, hint: readDone ? '已记录' : '10–15 页 + 复述' },
      { key: 'skill', track: 'memory', label: '新技能 20 分钟', done: skill >= 20, hint: skill + ' / 20 分钟' },
      { key: 'memoryGame', track: 'memory', label: '词表回忆 1 轮', done: memoryRounds >= 1, hint: memoryRounds >= 1 ? ('最高 ' + (memoryBest !== null ? memoryBest + '/8' : '已完成')) : '8 个词 · 20 秒' },
      { key: 'valorant', track: 'valorant', label: '靶场记录 1 项', done: valorantDone, hint: valorantDone ? '今天已有靶场成绩' : '记一项 100bot 或中等靶' }
    ];
  }

  const brainSummary = computed(function () {
    const items = getBrainTasks(currentLog.value);
    const trackDefs = [
      { key: 'focus', name: '专注线', short: '专注', mark: '专', sub: '50 分钟专注 · 数字护栏' },
      { key: 'memory', name: '记忆线', short: '记忆', mark: '记', sub: '阅读输出 · 新技能 · 词表' },
      { key: 'valorant', name: '无畏契约', short: '靶场', mark: '瓦', sub: '靶场 · 100bot · 中等靶' }
    ];
    const tracks = trackDefs.map(function (d) {
      const tasks = items.filter(function (i) { return i.track === d.key; });
      const doneCount = tasks.filter(function (i) { return i.done; }).length;
      return Object.assign({}, d, { tasks: tasks, doneCount: doneCount, total: tasks.length, done: doneCount === tasks.length });
    });
    const done = items.filter(function (i) { return i.done; }).length;
    return {
      items: items,
      tracks: tracks,
      done: done,
      total: items.length,
      percent: Math.round(done / items.length * 100),
      lineSummary: tracks.map(function (t) { return t.short + t.doneCount + '/' + t.total; }).join(' · ')
    };
  });

  const bodySummary = computed(function () {
    const p = currentPlan.value;
    const log = currentLog.value;
    if (p.type === 'strength') {
      const plan = strengthExercises.value.length * 3;
      let done = 0;
      strengthExercises.value.forEach(function (ex) {
        const sets = log.body.exercises[ex.id] || [];
        sets.forEach(function (s) { if (s.done) done += 1; });
      });
      return {
        title: '全身 ' + p.key,
        sub: done + '/' + plan + ' 组 · 反应 ' + drillDoneCount.value + '/' + DATA.drills.length,
        percent: plan > 0 ? Math.round(done / plan * 100) : 0
      };
    }
    if (p.type === 'cardio') {
      const c = log.body.cardio;
      const mins = Number(c.minutes) || 0;
      const targetMin = p.key === 'zone2' ? 30 : 45;
      return {
        title: p.key === 'zone2' ? 'Zone 2' : '户外/球类',
        sub: (mins ? mins + ' 分钟' : '未记录') + (c.done ? ' · 已完成' : ''),
        percent: c.done ? 100 : clamp(Math.round(mins / targetMin * 100), 0, 99)
      };
    }
    return {
      title: '恢复日',
      sub: log.body.stretchDone ? '拉伸完成 · 好好恢复' : '休息日 · 可拉伸 10 分钟',
      percent: 100
    };
  });

  const weeklyDates = computed(function () {
    const arr = [];
    for (let i = 6; i >= 0; i -= 1) arr.push(addDays(store.selectedDate, -i));
    return arr;
  });

  function makeBars(getter, formatter) {
    return computed(function () {
      return weeklyDates.value.map(function (d) {
        const value = Number(getter(d)) || 0;
        return {
          label: WEEKDAYS[weekdayOf(d)].slice(1),
          value: value,
          display: value ? formatter(value) : ''
        };
      });
    });
  }

  const proteinBars = makeBars(function (d) { return store.logs[d] && store.logs[d].diet ? store.logs[d].diet.protein : 0; }, function (v) { return Math.round(v) + 'g'; });
  const stepBars = makeBars(function (d) { return store.logs[d] && store.logs[d].metrics ? store.logs[d].metrics.steps : 0; }, function (v) { return v >= 1000 ? (v / 1000).toFixed(1) + 'k' : String(v); });
  const focusBars = makeBars(function (d) { return store.logs[d] && store.logs[d].brain ? store.logs[d].brain.focusMinutes : 0; }, function (v) { return v + '′'; });

  function switchTab(tab) {
    store.tab = tab;
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function setDate(date) {
    if (!date) return;
    ensureLog(date);
    store.selectedDate = date;
  }
  function shiftDate(delta) { setDate(addDays(store.selectedDate, delta)); }
  function goToday() { setDate(TODAY); }
  function changeWeek(delta) { store.week = clamp(store.week + delta, 1, 12); }

  function setWater(n) { currentLog.value.diet.water = clamp(Number(n) || 0, 0, 8); }
  function toggleWater(index) {
    const cur = Number(currentLog.value.diet.water) || 0;
    setWater(cur === index + 1 ? index : index + 1);
  }
  function addProtein(grams) {
    const cur = Number(currentLog.value.diet.protein) || 0;
    currentLog.value.diet.protein = Math.round((cur + grams) * 10) / 10;
  }
  function toggleMeal(mealKey, field) {
    const m = currentLog.value.diet.meals[mealKey];
    if (m) m[field] = !m[field];
  }
  function mealDone(mealKey) {
    const m = currentLog.value.diet.meals[mealKey];
    return !!(m && m.protein && m.veg && m.carb);
  }
  function setWeight(value) {
    const n = Number(String(value).replace(',', '.'));
    store.profile.weight = Number.isFinite(n) && n > 0 ? n : '';
  }

  const toastState = reactive({ msg: '' });
  let toastTimer = null;
  function toast(msg) {
    toastState.msg = msg;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastState.msg = ''; }, 2400);
  }

  function exportData() {
    const payload = {
      app: '重启计划',
      version: 5,
      exportedAt: new Date().toISOString(),
      profile: store.profile,
      week: store.week,
      logs: store.logs,
      phaseTests: store.phaseTests,
      advancedLunge: store.advancedLunge,
      valorantLogs: store.valorantLogs,
      valorantSeedVersion: store.valorantSeedVersion,
      valorantCustomProjects: store.valorantCustomProjects
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = '重启计划记录-' + TODAY + '.json';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      a.remove();
      URL.revokeObjectURL(url);
    }, 30000);
    toast('记录已导出');
  }

  function beep() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      if (!osc || !gain || !ctx.destination) {
        try { ctx.close(); } catch (e) { /* ignore */ }
        return;
      }
      osc.type = 'sine';
      osc.frequency.value = 660;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.10, ctx.currentTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.5);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.55);
      setTimeout(function () { try { ctx.close(); } catch (e) {} }, 900);
    } catch (e) { /* 声音不可用时忽略 */ }
  }

  /* ---------- GitHub 云同步（客户端加密） ---------- */
  function bytesToB64(bytes) {
    let bin = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(bin);
  }
  function b64ToBytes(b64) {
    const bin = atob(String(b64 || ''));
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) arr[i] = bin.charCodeAt(i);
    return arr;
  }
  function bytesToHex(bytes) {
    let out = '';
    for (let i = 0; i < bytes.length; i += 1) out += bytes[i].toString(16).padStart(2, '0');
    return out;
  }
  async function deriveSyncKey(code, salt) {
    const baseKey = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), { name: 'PBKDF2' }, false, ['deriveKey']);
    return crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt: salt, iterations: 210000, hash: 'SHA-256' },
      baseKey,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }
  async function encryptSyncData(data, code) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveSyncKey(code, salt);
    const plain = new TextEncoder().encode(JSON.stringify(data));
    const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, plain);
    return JSON.stringify({
      v: 1,
      alg: 'AES-GCM',
      kdf: 'PBKDF2-SHA256',
      iter: 210000,
      salt: bytesToB64(salt),
      iv: bytesToB64(iv),
      data: bytesToB64(new Uint8Array(cipher))
    });
  }
  async function decryptSyncData(text, code) {
    let obj;
    try { obj = JSON.parse(String(text || '')); } catch (e) { throw new Error('SYNC_DATA_INVALID'); }
    if (!obj || obj.v !== 1 || obj.iter !== 210000 || !obj.salt || !obj.iv || !obj.data) throw new Error('SYNC_DATA_INVALID');
    const salt = b64ToBytes(obj.salt);
    const iv = b64ToBytes(obj.iv);
    const key = await deriveSyncKey(code, salt);
    let plain;
    try {
      plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv }, key, b64ToBytes(obj.data));
    } catch (e) {
      throw new Error('SYNC_CODE_WRONG');
    }
    try { return JSON.parse(new TextDecoder().decode(plain)); } catch (e) { throw new Error('SYNC_DATA_INVALID'); }
  }
  function syncHeaders(token) {
    return {
      'Accept': 'application/vnd.github+json',
      'Authorization': 'Bearer ' + token,
      'X-GitHub-Api-Version': '2022-11-28'
    };
  }
  function syncRepoBase(config) {
    return SYNC_API_BASE + '/repos/' + encodeURIComponent(config.owner) + '/' + encodeURIComponent(config.repo);
  }
  function syncContentUrl(config, path) {
    return syncRepoBase(config) + '/contents/' + path.split('/').map(encodeURIComponent).join('/');
  }
  async function fetchRemoteSync(config, path) {
    const res = await fetch(syncContentUrl(config, path) + '?ref=' + encodeURIComponent(config.branch), {
      method: 'GET',
      headers: syncHeaders(config.token),
      cache: 'no-store'
    });
    if (res.status === 404) return { exists: false };
    if (res.status === 401) throw new Error('TOKEN_INVALID');
    if (res.status === 403) throw new Error('TOKEN_FORBIDDEN');
    if (!res.ok) throw new Error('GITHUB_HTTP_' + res.status);
    const data = await res.json();
    const content = new TextDecoder().decode(b64ToBytes(String(data.content || '').replace(/\n/g, '')));
    return { exists: true, sha: data.sha, content: content };
  }
  async function pushRemoteSync(config, path, sha, ciphertext) {
    const body = {
      message: 'sync: update health records',
      content: bytesToB64(new TextEncoder().encode(ciphertext)),
      branch: config.branch
    };
    if (sha) body.sha = sha;
    const res = await fetch(syncContentUrl(config, path), {
      method: 'PUT',
      headers: Object.assign({ 'Content-Type': 'application/json' }, syncHeaders(config.token)),
      body: JSON.stringify(body)
    });
    if (res.status === 409) throw new Error('SYNC_CONFLICT');
    if (res.status === 401) throw new Error('TOKEN_INVALID');
    if (res.status === 403) throw new Error('TOKEN_FORBIDDEN');
    if (res.status === 404) throw new Error('REPO_NOT_FOUND');
    if (res.status === 422) throw new Error('SYNC_REPO_INVALID');
    if (!res.ok) throw new Error('GITHUB_HTTP_' + res.status);
    return res.json();
  }
  function syncErrorText(code) {
    const map = {
      TOKEN_INVALID: 'Token 无效或已过期，请重新生成并填写',
      TOKEN_FORBIDDEN: 'Token 权限不足：需要给同步私有仓库 Contents 读写权限',
      REPO_NOT_FOUND: '找不到同步私有仓库或分支，或 Token 没有该仓库权限',
      SYNC_REPO_INVALID: '同步仓库还没初始化：请确认仓库已有 README / main 分支',
      SYNC_CONFLICT: '云端刚被另一台设备更新，稍后会自动重试',
      SYNC_CODE_WRONG: '同步码不对，无法解密云端数据',
      SYNC_DATA_INVALID: '云端数据格式无法识别',
      SYNC_FIELDS: '请把 GitHub 用户名、同步仓库名、分支、Token 和同步码填完整',
      SYNC_HTTPS: '云同步需要在 HTTPS 页面使用（请用 GitHub Pages 的 https 链接打开）',
      NETWORK: '连不上 GitHub，请检查网络或代理后重试'
    };
    return map[code] || '同步失败，请稍后重试';
  }

  /* ---------- 小组件 ---------- */

  const Ring = {
    props: {
      value: { type: Number, default: 0 },
      size: { type: Number, default: 52 },
      stroke: { type: Number, default: 6 },
      color: { type: String, default: '#1b8a6b' },
      track: { type: String, default: '#e8f0ea' }
    },
    computed: {
      radius: function () { return (this.size - this.stroke) / 2; },
      circumference: function () { return 2 * Math.PI * this.radius; },
      dash: function () {
        const v = clamp(this.value, 0, 100);
        return this.circumference * (1 - v / 100);
      }
    },
    template: '<div class="ring" :style="{ width: size + \'px\', height: size + \'px\' }">' +
      '<svg :width="size" :height="size" :viewBox="\'0 0 \' + size + \' \' + size">' +
      '<circle :cx="size / 2" :cy="size / 2" :r="radius" fill="none" :stroke="track" :stroke-width="stroke" />' +
      '<circle class="ring-progress" :cx="size / 2" :cy="size / 2" :r="radius" fill="none" :stroke="color" :stroke-width="stroke" stroke-linecap="round" :stroke-dasharray="circumference" :stroke-dashoffset="dash" :transform="\'rotate(-90 \' + size / 2 + \' \' + size / 2 + \')\'" />' +
      '</svg><div class="ring-center"><slot></slot></div></div>'
  };

  const MiniBars = {
    props: {
      items: { type: Array, default: function () { return []; } },
      color: { type: String, default: '#1b8a6b' },
      target: { type: Number, default: 0 },
      unit: { type: String, default: '' }
    },
    computed: {
      max: function () {
        const nums = this.items.map(function (i) { return Number(i.value) || 0; });
        return Math.max(this.target || 0, Math.max.apply(null, nums.concat([1])));
      },
      targetPct: function () { return this.target ? clamp(Math.round(this.target / this.max * 100), 0, 100) : 0; }
    },
    methods: {
      height: function (v) {
        const n = Number(v) || 0;
        if (n <= 0) return '0%';
        return Math.max(6, Math.round(n / this.max * 100)) + '%';
      }
    },
    template: '<div class="mini-bars">' +
      '<div class="bar-values"><span v-for="(it, i) in items" :key="i">{{ it.display || "" }}</span></div>' +
      '<div class="bars-plot">' +
      '<div v-if="target" class="bar-target" :style="{ bottom: targetPct + \'%\' }" :title="\'目标 \' + target + unit"></div>' +
      '<div class="bar-col" v-for="(it, i) in items" :key="i"><div class="bar-fill" :style="{ height: height(it.value), background: color }" :title="it.label + \' \' + it.value + unit"></div></div>' +
      '</div>' +
      '<div class="bar-labels"><span v-for="(it, i) in items" :key="i">{{ it.label }}</span></div>' +
      '</div>'
  };

  const DemoCanvas = {
    props: { demo: { type: String, required: true }, label: { type: String, default: '' } },
    setup: function (props) {
      const canvas = ref(null);
      const paused = ref(false);
      let raf = 0;
      let lastNow = 0;
      let lastDraw = 0;
      let elapsed = 0;
      let visible = true;
      let forceDraw = true;
      let io = null;

      function frame(now) {
        if (!lastNow) lastNow = now;
        const dt = Math.min(now - lastNow, 100);
        lastNow = now;
        const active = visible && !paused.value && !document.hidden;
        if (active) elapsed += dt;
        if (visible && canvas.value && (active || forceDraw) && (now - lastDraw >= 30 || forceDraw)) {
          const ctx = canvas.value.getContext('2d');
          if (ctx) window.drawHealthDemo(ctx, props.demo, elapsed / 1000);
          lastDraw = now;
          forceDraw = false;
        }
        raf = requestAnimationFrame(frame);
      }

      function toggle() {
        paused.value = !paused.value;
        forceDraw = true;
      }

      onMounted(function () {
        if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) paused.value = true;
        if ('IntersectionObserver' in window && canvas.value) {
          io = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
              visible = entry.isIntersecting;
              if (visible) forceDraw = true;
            });
          }, { threshold: 0.04 });
          io.observe(canvas.value);
        }
        raf = requestAnimationFrame(frame);
      });

      onBeforeUnmount(function () {
        cancelAnimationFrame(raf);
        if (io) io.disconnect();
      });

      return { canvas, paused, toggle };
    },
    template: '<div class="demo-wrap">' +
      '<canvas ref="canvas" width="720" height="480" role="img" :aria-label="\'动作循环演示：\' + (label || demo)"></canvas>' +
      '<button type="button" class="demo-toggle" @click="toggle" :title="paused ? \'播放演示\' : \'暂停演示\'" :aria-label="paused ? \'播放演示\' : \'暂停演示\'">{{ paused ? "▶" : "Ⅱ" }}</button>' +
      '</div>'
  };

  const DemoMedia = {
    props: { id: { type: String, required: true }, demo: { type: String, default: '' }, label: { type: String, default: '' } },
    setup: function (props) {
      const open = ref(false);
      const video = computed(function () {
        const map = window.HEALTH_VIDEOS || {};
        return map[props.id] || null;
      });
      const src = computed(function () {
        if (!video.value || !video.value.bvid) return '';
        return 'https://player.bilibili.com/player.html?bvid=' + encodeURIComponent(video.value.bvid) + '&page=1&high_quality=1&danmaku=0&autoplay=0';
      });
      function close() { open.value = false; }
      return { open, video, src, close };
    },
    template: `<div class="demo-media">
      <button v-if="video" type="button" class="demo-cover" @click="open = true" :aria-label="'播放真人示范：' + label">
        <span class="demo-play">▶</span>
        <span class="demo-cover-text"><strong>真人示范</strong><small>{{ label }}</small></span>
      </button>
      <demo-canvas v-else :demo="demo" :label="label"></demo-canvas>
      <span class="demo-badge">{{ video ? "真人视频" : "动作演示" }}</span>
      <teleport to="body">
        <div v-if="open" class="video-modal-mask" @click.self="close">
          <div class="video-modal-card" role="dialog" aria-modal="true" :aria-label="label + ' 真人示范视频'">
            <div class="video-modal-head"><div><strong>{{ label }}</strong><small>{{ video.title }}<template v-if="video.by"> · {{ video.by }}</template></small></div><button type="button" class="round-btn" @click="close" aria-label="关闭视频">×</button></div>
            <div class="video-modal-frame"><iframe :src="src" :title="label + ' 真人示范'" allowfullscreen scrolling="no" frameborder="0"></iframe></div>
          </div>
        </div>
      </teleport>
    </div>`
  };

  /* ---------- 训练动作卡片 ---------- */

  const ExerciseCard = {
    props: { exercise: { type: Object, required: true } },
    setup: function (props) {
      const tab = ref('cues');
      const sets = computed(function () {
        const log = currentLog.value;
        if (!log.body.exercises[props.exercise.id]) log.body.exercises[props.exercise.id] = blankSets();
        return log.body.exercises[props.exercise.id];
      });
      const doneCount = computed(function () { return sets.value.filter(function (s) { return s.done; }).length; });
      const allDone = computed(function () { return doneCount.value >= 3; });
      const measureLabel = computed(function () { return props.exercise.measure === '秒' ? '秒' : '次数'; });
      function toggleSet(set) { set.done = !set.done; }
      function completeAll() {
        sets.value.forEach(function (s) {
          s.done = true;
          if (s.value === '' || s.value === null || s.value === undefined) s.value = props.exercise.targetLow;
        });
      }
      return { tab, sets, doneCount, allDone, measureLabel, toggleSet, completeAll, store };
    },
    template: '<article class="exercise-card" :class="{ \'is-done\': allDone }">' +
      '<div class="demo-panel"><demo-media :id="exercise.id" :demo="exercise.demo" :label="exercise.name"></demo-media></div>' +
      '<div class="ex-main">' +
      '<header class="ex-head">' +
      '<div><h3>{{ exercise.name }}</h3><p class="ex-target">{{ exercise.target }}<span v-if="exercise.perSide"> · 每侧</span></p></div>' +
      '<span class="ex-count" :class="{ done: allDone }">{{ doneCount }}/3 组</span>' +
      '</header>' +
      '<div class="seg-tabs" role="tablist">' +
      '<button type="button" role="tab" :class="{ active: tab === \'cues\' }" @click="tab = \'cues\'">动作要点</button>' +
      '<button type="button" role="tab" :class="{ active: tab === \'mistakes\' }" @click="tab = \'mistakes\'">错误 &amp; 危害</button>' +
      '<button type="button" role="tab" :class="{ active: tab === \'more\' }" @click="tab = \'more\'">静音 / 替代</button>' +
      '</div>' +
      '<div class="ex-detail">' +
      '<ul v-if="tab === \'cues\'" class="cue-list"><li v-for="(cue, i) in exercise.cues" :key="i">{{ cue }}</li></ul>' +
      '<ul v-else-if="tab === \'mistakes\'" class="mistake-list"><li v-for="(m, i) in exercise.mistakes" :key="i">{{ m }}</li></ul>' +
      '<div v-else class="more-box"><p><strong>楼下友好：</strong>{{ exercise.quietNote }}</p><p><strong>替代 / 降级：</strong>{{ exercise.alternate }}</p></div>' +
      '</div>' +
      '<div class="set-table">' +
      '<div class="set-row" v-for="(set, i) in sets" :key="i">' +
      '<span class="set-index">组 {{ i + 1 }}</span>' +
      '<label class="mini-input"><span>{{ measureLabel }}</span><input type="number" inputmode="decimal" min="0" :placeholder="exercise.targetLow + \'\'" v-model.number="set.value"></label>' +
      '<label v-if="exercise.loadable" class="mini-input load"><span>负重kg</span><input type="number" inputmode="decimal" min="0" step="0.5" placeholder="0" v-model.number="set.load"></label>' +
      '<button type="button" class="set-done" :class="{ on: set.done }" @click="toggleSet(set)" :aria-label="\'第 \' + (i + 1) + \' 组完成\'">{{ set.done ? "✓ 完成" : "完成" }}</button>' +
      '</div>' +
      '</div>' +
      '<div class="ex-foot"><button type="button" class="link-btn" @click="completeAll">按计划全完成</button><span>单位：{{ exercise.measure }}{{ exercise.perSide ? " / 每侧" : "" }} · 点“按计划全完成”自动填入最低目标</span></div>' +
      '</div>' +
      '</article>'
  };

  const DrillCard = {
    props: { drill: { type: Object, required: true } },
    setup: function (props) {
      const done = computed({
        get: function () { return !!currentLog.value.body.reaction[props.drill.id]; },
        set: function (v) { currentLog.value.body.reaction[props.drill.id] = v; }
      });
      return { done };
    },
    template: '<article class="drill-card" :class="{ done: done }">' +
      '<div class="drill-demo"><demo-media :id="drill.id" :demo="drill.demo" :label="drill.name"></demo-media></div>' +
      '<div class="drill-main">' +
      '<header class="drill-head"><div><h3>{{ drill.name }}</h3><p>{{ drill.target }}</p></div>' +
      '<label class="check-pill"><input type="checkbox" v-model="done"><span>{{ done ? "已完成" : "完成" }}</span></label></header>' +
      '<ul class="cue-list small"><li v-for="(cue, i) in drill.cues" :key="i">{{ cue }}</li></ul>' +
      '<details class="mistake-details"><summary>常见错误 &amp; 危害</summary><ul class="mistake-list small"><li v-for="(m, i) in drill.mistakes" :key="i">{{ m }}</li></ul></details>' +
      '<p class="quiet-inline">楼下友好：{{ drill.quietNote }}</p>' +
      '</div>' +
      '</article>'
  };

  const CardioCard = {
    props: { cardio: { type: Object, required: true }, planKey: { type: String, default: '' } },
    setup: function (props) {
      const tab = ref('cues');
      const cardioLog = computed(function () { return currentLog.value.body.cardio; });
      return { tab, cardioLog, store };
    },
    template: '<div class="panel cardio-card">' +
      '<div class="cardio-demo"><demo-media :id="cardio.id" :demo="cardio.demo" :label="cardio.name"></demo-media></div>' +
      '<div class="cardio-main">' +
      '<header class="cardio-head"><div><h3>{{ cardio.name }}</h3><p>{{ cardio.target }}</p></div><span class="soft-tag">静音可做</span></header>' +
      '<p v-if="planKey === \'outdoor\' && store.week >= 4" class="coach-tip">第 4 周起：腿恢复轻松后，可把周六的球类/徒步换成间歇（热身 5 分钟 + 6 组 × 快 1 分钟 / 慢 1 分钟）；周四仍然休息，避免 6 连练。</p>' +
      '<div class="seg-tabs" role="tablist">' +
      '<button type="button" :class="{ active: tab === \'cues\' }" @click="tab = \'cues\'">动作要点</button>' +
      '<button type="button" :class="{ active: tab === \'mistakes\' }" @click="tab = \'mistakes\'">错误 &amp; 危害</button>' +
      '<button type="button" :class="{ active: tab === \'more\' }" @click="tab = \'more\'">静音 / 替代</button>' +
      '</div>' +
      '<div class="ex-detail">' +
      '<ul v-if="tab === \'cues\'" class="cue-list"><li v-for="(c, i) in cardio.cues" :key="i">{{ c }}</li></ul>' +
      '<ul v-else-if="tab === \'mistakes\'" class="mistake-list"><li v-for="(m, i) in cardio.mistakes" :key="i">{{ m }}</li></ul>' +
      '<div v-else class="more-box"><p><strong>楼下友好：</strong>{{ cardio.quietNote }}</p><p v-if="planKey === \'outdoor\' && store.week >= 4"><strong>第 4 周起：</strong>可把其中一次换成间歇：热身 5 分钟 + 6 组 ×（快 1 分钟 / 慢 1 分钟），和球类二选一。</p></div>' +
      '</div>' +
      '<div class="cardio-form">' +
      '<label class="field"><span>项目</span><select v-model="cardioLog.type"><option>快走</option><option>慢跑</option><option>骑车</option><option>原地轻踏步</option><option>球类</option><option>徒步</option><option>其他</option></select></label>' +
      '<label class="field"><span>时长（分钟）</span><input type="number" min="0" inputmode="numeric" placeholder="30" v-model.number="cardioLog.minutes"></label>' +
      '<label class="field"><span>RPE 1–10</span><input type="number" min="1" max="10" inputmode="numeric" placeholder="5" v-model.number="cardioLog.rpe"></label>' +
      '<button type="button" class="done-toggle" :class="{ on: cardioLog.done }" @click="cardioLog.done = !cardioLog.done">{{ cardioLog.done ? "✓ 已完成" : "标记完成" }}</button>' +
      '</div>' +
      '</div>' +
      '</div>'
  };

  /* ---------- 饮食模块 ---------- */

  const DietView = {
    setup: function () {
      const mealDefs = [
        { key: 'breakfast', label: '早餐', time: '7:30', mark: '早', placeholder: '例如：2 个鸡蛋 + 牛奶 250ml + 全麦面包' },
        { key: 'lunch', label: '午餐', time: '12:00', mark: '午', placeholder: '例如：米饭一拳 + 鸡胸肉一掌 + 西兰花两拳' },
        { key: 'dinner', label: '晚餐', time: '18:30', mark: '晚', placeholder: '例如：红薯一拳 + 鱼一条 + 青菜两拳' }
      ];
      const menuDay = ref(0);
      const proteinPct = computed(function () {
        const t = proteinTarget.value;
        return t > 0 ? clamp(Math.round((Number(currentLog.value.diet.protein) || 0) / t * 100), 0, 100) : 0;
      });
      const waterPct = computed(function () {
        return Math.round(clamp(Number(currentLog.value.diet.water) || 0, 0, 8) / 8 * 100);
      });
      function mealBrief(result) {
        if (!result || result.empty) return '待记录';
        const miss = [];
        if (!result.protein) miss.push('蛋白');
        if (!result.veg) miss.push('蔬菜');
        if (!result.carb) miss.push('主食');
        return miss.length ? '缺 ' + miss.join(' / ') : '结构齐了';
      }
      const analysis = computed(function () { return dietSummary.value.analysis; });
      const mealCards = computed(function () {
        return mealDefs.map(function (def) {
          const result = analysis.value.meals.find(function (m) { return m.key === def.key; }) || { empty: true, protein: false, veg: false, carb: false, sweet: false, fried: false };
          return Object.assign({}, def, { result: result, brief: mealBrief(result) });
        });
      });
      const snackBrief = computed(function () { return analysis.value.snack.empty ? '可选' : mealBrief(analysis.value.snack); });
      return {
        store, currentLog, dietSummary, proteinTarget, proteinPct, waterPct, proteinBars,
        takeout: DATA.takeout, menuDays: DATA.menuDays, quickProtein: DATA.quickProtein,
        menuDay, mealCards, analysis, snackBrief, setWeight, toggleWater, addProtein
      };
    },
    template: '<section class="view">' +
      '<div class="view-head">' +
      '<div><p class="eyebrow">DIET · 不称重也能执行</p><h2>饮食</h2><p class="view-sub">每餐 211：2 拳蔬菜、1 掌蛋白、1 拳主食。外食就记住“先菜、后肉、再饭”。</p></div>' +
      '<div class="weight-box"><span>体重</span><input type="number" step="0.5" min="30" max="250" :value="store.profile.weight" @input="setWeight($event.target.value)" aria-label="体重（公斤）"><em>kg</em><small>蛋白目标按 1.6g/kg 估算</small></div>' +
      '</div>' +
      '<div class="diet-top-grid">' +
      '<div class="panel diet-progress">' +
      '<div class="panel-head"><div><h3>今天的量</h3><p>目标不是完美，是三餐有蛋白、有菜、有主食。</p></div><span class="soft-tag">自动保存</span></div>' +
      '<div class="protein-row">' +
      '<div><span class="stat-label">蛋白质</span><div class="stat-line"><strong>{{ dietSummary.protein || 0 }}</strong><span>/ {{ dietSummary.target || "—" }} g</span></div></div>' +
      '<div class="stat-note">目标 {{ proteinTarget ? proteinTarget + "g" : "先填体重" }} · 约 1.6g/kg</div>' +
      '</div>' +
      '<div class="progress-bar pale-orange"><span :style="{ width: proteinPct + \'%\' }"></span></div>' +
      '<div class="quick-chips"><span>快捷记蛋白：</span><button type="button" v-for="q in quickProtein" :key="q.label" @click="addProtein(q.grams)">+{{ q.label }} {{ q.grams }}g</button></div>' +
      '<div class="protein-input-line"><label><span>已吃蛋白（g）</span><input type="number" min="0" inputmode="decimal" placeholder="例如 75" v-model.number="currentLog.diet.protein"></label><span class="tiny">不用精确，按食物估算即可</span></div>' +
      '<div class="divider"></div>' +
      '<div class="water-head"><div><span class="stat-label">喝水</span><div class="stat-line"><strong>{{ dietSummary.water }}</strong><span>/ 8 杯 · {{ dietSummary.waterMl }} ml</span></div></div><span class="soft-tag blue">每杯 250ml</span></div>' +
      '<div class="cups" role="group" aria-label="喝水杯数">' +
      '<button type="button" v-for="n in 8" :key="n" class="cup" :class="{ filled: currentLog.diet.water >= n }" @click="toggleWater(n - 1)" :aria-label="\'第 \' + n + \' 杯\'"><span class="cup-water" :style="{ height: (currentLog.diet.water >= n ? \'74%\' : \'0%\') }"></span><em>{{ n }}</em></button>' +
      '</div>' +
      '<div class="progress-bar pale-blue"><span :style="{ width: waterPct + \'%\' }"></span></div>' +
      '</div>' +
      '<div class="panel plate-panel">' +
      '<div class="panel-head"><div><h3>211 餐盘</h3><p>用手量，不看克数。</p></div></div>' +
      '<div class="plate-wrap"><div class="plate"><div class="plate-center"><strong>211</strong><span>每餐体积</span></div></div>' +
      '<div class="plate-legend"><div><i style="background:#73bd8d"></i><span><strong>2 拳</strong> 蔬菜</span></div><div><i style="background:#f08e66"></i><span><strong>1 掌</strong> 蛋白</span></div><div><i style="background:#e9c46a"></i><span><strong>1 拳</strong> 主食</span></div></div></div>' +
      '<div class="order-box"><span class="order-label">防犯困顺序</span><div class="order-steps"><span>先吃菜</span><b>→</b><span>再吃肉蛋豆</span><b>→</b><span>最后吃主食</span></div><p>午饭容易困：主食先减到 2/3 拳；训练日别减。白米饭不是问题，换一半杂粮是加分。</p></div>' +
      '</div>' +
      '</div>' +
      '<div class="panel meals-panel">' +
      '<div class="panel-head"><div><h3>三餐记录</h3><p>直接写吃了什么，自动判断缺什么；不用再选分类。</p></div><span class="soft-tag orange">{{ analysis.badge }}</span></div>' +
      '<div class="meals-grid">' +
      '<div class="meal-card" v-for="meal in mealCards" :key="meal.key" :class="{ complete: !meal.result.empty && meal.result.protein && meal.result.veg && meal.result.carb, empty: meal.result.empty }">' +
      '<div class="meal-head"><span class="meal-mark">{{ meal.mark }}</span><div><strong>{{ meal.label }}</strong><small>{{ meal.time }}</small></div><span class="meal-status" :class="{ ok: !meal.result.empty && meal.result.protein && meal.result.veg && meal.result.carb }">{{ meal.brief }}</span></div>' +
      '<textarea class="meal-note" rows="2" v-model="currentLog.diet.meals[meal.key].note" :placeholder="meal.placeholder"></textarea>' +
      '<div class="meal-tags" v-if="!meal.result.empty">' +
      '<span class="diet-tag" :class="{ on: meal.result.protein }">蛋白</span><span class="diet-tag" :class="{ on: meal.result.veg }">蔬菜</span><span class="diet-tag" :class="{ on: meal.result.carb }">主食</span>' +
      '<span class="diet-tag warn" v-if="meal.result.sweet">含糖</span><span class="diet-tag warn" v-if="meal.result.fried">油炸/夜宵</span>' +
      '</div>' +
      '</div>' +
      '</div>' +
      '<div class="snack-line"><span class="meal-mark small">加</span><span class="snack-label">加餐</span><textarea class="meal-note snack-note" rows="1" v-model="currentLog.diet.meals.snack.note" placeholder="无糖酸奶 / 水果 / 坚果（饿了再吃）"></textarea><span class="meal-status snack-status" :class="{ ok: analysis.snack.protein }">{{ snackBrief }}</span></div>' +
      '</div>' +
      '<div class="panel diet-analysis-panel">' +
      '<div class="panel-head"><div><h3>今日自动分析</h3><p>按你写进三餐的食物自动判断，写完会自动更新。</p></div><span class="soft-tag purple">{{ analysis.complete ? "分析完成" : "已记 " + analysis.logged + "/3 餐" }}</span></div>' +
      '<div class="analysis-meter-grid">' +
      '<div class="analysis-meter"><span>蛋白质</span><strong>{{ analysis.coverage.protein }}/3 餐</strong></div>' +
      '<div class="analysis-meter"><span>蔬菜</span><strong>{{ analysis.coverage.veg }}/3 餐</strong></div>' +
      '<div class="analysis-meter"><span>主食</span><strong>{{ analysis.coverage.carb }}/3 餐</strong></div>' +
      '<div class="analysis-meter"><span>水果</span><strong>{{ analysis.coverage.fruit }}/3 餐</strong></div>' +
      '</div>' +
      '<div class="analysis-grid">' +
      '<div class="analysis-box"><h4>缺什么 / 待补</h4><ul class="analysis-list"><li v-for="m in analysis.missing" :key="m">{{ m }}</li></ul></div>' +
      '<div class="analysis-box"><h4>建议</h4><ul class="analysis-list"><li v-for="t in analysis.tips" :key="t">{{ t }}</li></ul></div>' +
      '</div>' +
      '<p v-if="!analysis.complete" class="hint">三餐都填完后会给出完整总结；现在已记 {{ analysis.logged }}/3 餐。</p>' +
      '<p v-if="analysis.flagged.length" class="analysis-flag">自动识别：{{ analysis.flagged.join("、") }}</p>' +
      '</div>' +
      '<div class="diet-bottom-grid">' +
      '<div class="panel takeout-panel">' +
      '<div class="panel-head"><div><h3>外食 / 食堂点单卡</h3><p>不用称重，照着点。</p></div></div>' +
      '<div class="takeout-grid"><div class="takeout-card" v-for="item in takeout" :key="item.name"><strong>{{ item.name }}</strong><p v-for="(line, i) in item.lines" :key="i">{{ line }}</p></div></div>' +
      '</div>' +
      '<div class="panel menu-panel">' +
      '<div class="panel-head"><div><h3>自己做饭：3 天轮换</h3><p>想做饭时照着轮换，不强制；不称重也可以。</p></div></div>' +
      '<div class="menu-tabs"><button type="button" v-for="(day, i) in menuDays" :key="day.day" :class="{ active: menuDay === i }" @click="menuDay = i">{{ day.day }}</button></div>' +
      '<div class="menu-day"><div class="menu-row" v-for="(it, i) in menuDays[menuDay].items" :key="i"><span>{{ it.meal }}</span><p>{{ it.text }}</p></div></div>' +
      '</div>' +
      '</div>' +
      '<div class="panel chart-panel"><div class="panel-head"><div><h3>近 7 天蛋白质</h3><p>虚线为目标；看趋势，不纠结单日。</p></div><span class="soft-tag orange">目标 {{ dietSummary.target || "—" }}g</span></div><mini-bars :items="proteinBars" color="#e18147" :target="dietSummary.target" unit="g"></mini-bars></div>' +
      '</section>'
  };

  /* ---------- 无畏契约靶场记录面板 ---------- */
  const ValorantPanel = {
    setup: function () {
      const builtins = DATA.valorantProjects || [];
      const selectedProjectId = ref(builtins.length ? builtins[0].id : '');
      const showAdd = ref(false);
      const newProjectName = ref('');
      const newProjectType = ref('time');
      const newProjectError = ref('');
      const projects = computed(function () {
        return builtins.concat(Array.isArray(store.valorantCustomProjects) ? store.valorantCustomProjects : []);
      });
      function dayRaw(projectId) {
        const day = store.valorantLogs[store.selectedDate];
        return day && day[projectId] ? day[projectId] : '';
      }
      function setValue(projectId, value) {
        const day = ensureValorantDay(store.selectedDate);
        const str = String(value === null || value === undefined ? '' : value).trim();
        if (str) day[projectId] = str;
        else delete day[projectId];
        if (!Object.keys(day).length) delete store.valorantLogs[store.selectedDate];
      }
      const rows = computed(function () {
        return projects.value.map(function (p) {
          const dates = Object.keys(store.valorantLogs).filter(function (d) {
            const day = store.valorantLogs[d] || {};
            return valorantDailyBest(p, day[p.id]) !== null;
          }).sort();
          const daily = dates.map(function (d) { return valorantDailyBest(p, store.valorantLogs[d][p.id]); });
          let best = null;
          let average = null;
          let attempts = 0;
          if (daily.length) {
            best = daily.reduce(function (a, b) { return p.better === 'higher' ? Math.max(a, b) : Math.min(a, b); });
            average = daily.reduce(function (a, b) { return a + b; }, 0) / daily.length;
          }
          dates.forEach(function (d) { attempts += parseValorantAttempts(store.valorantLogs[d][p.id]).length; });
          return {
            project: p,
            raw: dayRaw(p.id),
            todayBest: valorantDailyBest(p, dayRaw(p.id)),
            best: best,
            average: average,
            latest: daily.length ? daily[daily.length - 1] : null,
            days: dates.length,
            attempts: attempts
          };
        });
      });
      function valueText(project, value, digits) {
        if (value === null || value === undefined || !Number.isFinite(Number(value))) return '—';
        return valorantNumberText(value, digits) + ' ' + project.measure;
      }
      function niceStep(raw) {
        const x = Math.max(Number(raw) || 0, 1e-6);
        const exp = Math.floor(Math.log10(x));
        const f = x / Math.pow(10, exp);
        let nf = 10;
        if (f <= 1) nf = 1; else if (f <= 2) nf = 2; else if (f <= 5) nf = 5;
        return nf * Math.pow(10, exp);
      }
      function axisLabel(value) {
        const n = Number(value);
        if (!Number.isFinite(n)) return '';
        if (Math.abs(n - Math.round(n)) < 0.001) return String(Math.round(n));
        return String(Number(n.toFixed(2)));
      }
      const selectedProject = computed(function () {
        return projects.value.find(function (p) { return p.id === selectedProjectId.value; }) || projects.value[0];
      });
      const trend = computed(function () {
        const p = selectedProject.value;
        const base = {
          project: p,
          points: [],
          line: '',
          area: '',
          dates: [],
          yTicks: [],
          xTicks: [],
          width: 560,
          height: 248,
          plot: { left: 54, top: 20, right: 540, bottom: 198 },
          min: null,
          max: null
        };
        if (!p) return base;
        const dates = Object.keys(store.valorantLogs).filter(function (d) {
          return valorantDailyBest(p, (store.valorantLogs[d] || {})[p.id]) !== null;
        }).sort().slice(-14);
        const values = dates.map(function (d) { return valorantDailyBest(p, store.valorantLogs[d][p.id]); });
        if (!values.length) return base;
        const minValue = Math.min.apply(null, values);
        const maxValue = Math.max.apply(null, values);
        const step = niceStep(Math.max(maxValue - minValue, 1e-6) / 4);
        let yMin = Math.floor(minValue / step) * step;
        let yMax = Math.ceil(maxValue / step) * step;
        if (yMax <= yMin) yMax = yMin + step;
        const plot = base.plot;
        const plotW = plot.right - plot.left;
        const plotH = plot.bottom - plot.top;
        const yFor = function (v) { return plot.bottom - (v - yMin) / (yMax - yMin) * plotH; };
        const points = values.map(function (v, i) {
          return {
            x: values.length === 1 ? plot.left + plotW / 2 : plot.left + i * plotW / (values.length - 1),
            y: yFor(v),
            value: v,
            date: dates[i],
            label: dates[i].slice(5)
          };
        });
        const yTicks = [];
        for (let v = yMin; v <= yMax + step * 0.001; v += step) {
          yTicks.push({ value: v, y: yFor(v), label: axisLabel(v) });
        }
        let xTicks = [];
        if (points.length <= 6) {
          xTicks = points.map(function (pt) { return { x: pt.x, label: pt.label }; });
        } else {
          const maxLabels = 6;
          for (let k = 0; k < maxLabels; k += 1) {
            const idx = Math.round(k * (points.length - 1) / (maxLabels - 1));
            xTicks.push({ x: points[idx].x, label: points[idx].label });
          }
        }
        return Object.assign({}, base, {
          points: points,
          dates: dates,
          yTicks: yTicks,
          xTicks: xTicks,
          min: minValue,
          max: maxValue,
          line: points.map(function (pt) { return pt.x.toFixed(1) + ',' + pt.y.toFixed(1); }).join(' '),
          area: 'M ' + points[0].x.toFixed(1) + ' ' + plot.bottom + ' L ' + points.map(function (pt) { return pt.x.toFixed(1) + ' ' + pt.y.toFixed(1); }).join(' L ') + ' L ' + points[points.length - 1].x.toFixed(1) + ' ' + plot.bottom + ' Z'
        });
      });
      const trendDirection = computed(function () {
        const p = selectedProject.value;
        return p ? (p.better === 'higher' ? '个数越多越好；线向上 = 变多' : '用时越短越好；线向下 = 变快') : '';
      });
      const todayCount = computed(function () {
        const day = store.valorantLogs[store.selectedDate] || {};
        let count = 0;
        projects.value.forEach(function (p) { if (valorantDailyBest(p, day[p.id]) !== null) count += 1; });
        return count;
      });
      const historyRows = computed(function () {
        const p = selectedProject.value;
        if (!p) return [];
        return Object.keys(store.valorantLogs).filter(function (d) {
          return valorantDailyBest(p, (store.valorantLogs[d] || {})[p.id]) !== null;
        }).sort().reverse().slice(0, 12).map(function (date) {
          const raw = store.valorantLogs[date][p.id];
          return { date: date, raw: raw, best: valorantDailyBest(p, raw) };
        });
      });
      function pickProject(id) { selectedProjectId.value = id; }
      function openAdd() {
        newProjectName.value = '';
        newProjectType.value = 'time';
        newProjectError.value = '';
        showAdd.value = true;
      }
      function closeAdd() { showAdd.value = false; }
      function addProject() {
        const name = String(newProjectName.value || '').trim().slice(0, 24);
        if (!name) { newProjectError.value = '请填写项目名称'; return; }
        if (projects.value.some(function (p) { return p.name === name; })) { newProjectError.value = '已经有同名项目了'; return; }
        const type = newProjectType.value === 'count' ? 'count' : 'time';
        const id = 'custom-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
        const project = {
          id: id,
          name: name,
          type: type,
          better: type === 'time' ? 'lower' : 'higher',
          measure: type === 'time' ? '秒' : '个',
          hint: type === 'time' ? '自定义计时项目；越小越好。' : '自定义计数项目；越大越好。',
          custom: true
        };
        if (!Array.isArray(store.valorantCustomProjects)) store.valorantCustomProjects = [];
        store.valorantCustomProjects.push(project);
        selectedProjectId.value = id;
        showAdd.value = false;
        toast('已新建项目：' + name);
      }
      function removeProject(project) {
        if (!project || !project.custom) return;
        if (typeof window !== 'undefined' && !window.confirm('删除项目「' + project.name + '」及它的所有记录？')) return;
        store.valorantCustomProjects = (store.valorantCustomProjects || []).filter(function (p) { return p.id !== project.id; });
        Object.keys(store.valorantLogs || {}).forEach(function (date) {
          const day = store.valorantLogs[date];
          if (day && Object.prototype.hasOwnProperty.call(day, project.id)) {
            delete day[project.id];
            if (!Object.keys(day).length) delete store.valorantLogs[date];
          }
        });
        if (selectedProjectId.value === project.id) {
          selectedProjectId.value = builtins.length ? builtins[0].id : ((projects.value[0] || {}).id || '');
        }
        toast('已删除项目：' + project.name);
      }
      return {
        store, projects, selectedProjectId, selectedProject, rows, trend, trendDirection, todayCount,
        valueText, setValue, pickProject, historyRows,
        showAdd, newProjectName, newProjectType, newProjectError, openAdd, closeAdd, addProject, removeProject
      };
    },
    template: `
      <div class="panel valorant-card">
        <div class="valorant-bg-mark" aria-hidden="true">V</div>
        <div class="panel-head">
          <div class="v-head-copy">
            <p class="v-kicker">VALORANT // RANGE LOG</p>
            <h3>无畏契约 · 靶场记录</h3>
            <p class="v-sub">一个格子可以填多次成绩，用 / 隔开；100bot 用时越短越好，中等靶个数越多越好。</p>
          </div>
          <div class="v-head-actions">
            <span class="soft-tag v-count-tag">当日已记 {{ todayCount }}/{{ projects.length }} 项</span>
            <button type="button" class="v-add-btn" @click="openAdd">＋ 新建项目</button>
          </div>
        </div>
        <p class="valorant-note">100bot = 靶场击杀 100 个机器人计时；中等靶 = 中等难度靶个数；无准星100bot = 隐藏准星练屏幕中心感。填你当天每次的成绩，下面自动算当日最好、历史最好和平均。</p>
        <div class="valorant-rows">
          <div class="valorant-row" v-for="row in rows" :key="row.project.id">
            <div class="v-title">
              <div class="v-title-top">
                <strong>{{ row.project.name }}</strong>
                <button v-if="row.project.custom" type="button" class="v-delete" @click="removeProject(row.project)" :aria-label="'删除项目 ' + row.project.name">×</button>
              </div>
              <small>{{ row.project.type === 'time' ? '秒 · 越小越好' : '个 · 越大越好' }}</small>
            </div>
            <div class="v-entry">
              <input type="text" inputmode="text" autocomplete="off" spellcheck="false" :value="row.raw" :placeholder="row.project.type === 'time' ? '如 127/130/140' : '如 21/22/25'" @input="setValue(row.project.id, $event.target.value)" :aria-label="row.project.name + ' 当日成绩'">
              <small>当日最好 <b>{{ valueText(row.project, row.todayBest) }}</b></small>
            </div>
            <div class="v-stats">
              <span>个人最好 <b>{{ valueText(row.project, row.best) }}</b></span>
              <span>平均 <b>{{ valueText(row.project, row.average, 1) }}</b></span>
              <span>记录 <b>{{ row.days }} 天 / {{ row.attempts }} 次</b></span>
            </div>
          </div>
        </div>
        <div class="valorant-trend">
          <div class="trend-head">
            <div><h4>趋势</h4><p>{{ trendDirection }} · 最近最多 14 个有记录的日子</p></div>
            <div class="trend-tabs">
              <button type="button" v-for="p in projects" :key="p.id" :class="{ active: selectedProjectId === p.id }" @click="pickProject(p.id)">{{ p.name }}</button>
            </div>
          </div>
          <div v-if="trend.points.length" class="trend-chart">
            <svg :viewBox="'0 0 ' + trend.width + ' ' + trend.height" role="img" :aria-label="selectedProject.name + ' 趋势图'">
              <defs>
                <linearGradient id="valorantAreaFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stop-color="#ff4655" stop-opacity="0.4"></stop>
                  <stop offset="100%" stop-color="#ff4655" stop-opacity="0"></stop>
                </linearGradient>
              </defs>
              <template v-for="tick in trend.yTicks" :key="'y' + tick.value">
                <line class="v-grid-line" :x1="trend.plot.left" :x2="trend.plot.right" :y1="tick.y" :y2="tick.y"></line>
                <text class="v-axis-text" :x="trend.plot.left - 9" :y="tick.y + 4" text-anchor="end">{{ tick.label }}</text>
              </template>
              <template v-for="tick in trend.xTicks" :key="'x' + tick.label">
                <line class="v-grid-line" :x1="tick.x" :x2="tick.x" :y1="trend.plot.bottom" :y2="trend.plot.bottom + 5"></line>
                <text class="v-axis-text" :x="tick.x" :y="trend.plot.bottom + 22" text-anchor="middle">{{ tick.label }}</text>
              </template>
              <line class="v-axis-line" :x1="trend.plot.left" :x2="trend.plot.right" :y1="trend.plot.bottom" :y2="trend.plot.bottom"></line>
              <line class="v-axis-line" :x1="trend.plot.left" :x2="trend.plot.left" :y1="trend.plot.top" :y2="trend.plot.bottom"></line>
              <text class="v-axis-unit" :x="trend.plot.left" :y="trend.plot.top - 7">{{ selectedProject.measure }}</text>
              <path :d="trend.area" fill="url(#valorantAreaFill)"></path>
              <polyline class="v-trend-line" :points="trend.line"></polyline>
              <circle v-for="pt in trend.points" :key="pt.date" class="v-trend-point" :cx="pt.x" :cy="pt.y" r="4">
                <title>{{ pt.label }}：{{ pt.value }} {{ trend.project.measure }}</title>
              </circle>
            </svg>
            <p class="trend-caption">横轴：日期 · 纵轴：成绩（{{ selectedProject.measure }}） · 共 {{ trend.points.length }} 天</p>
          </div>
          <p v-else class="hint">这个项目还没有成绩；填进上面的格子后会出现趋势。</p>
          <div v-if="historyRows.length" class="v-history">
            <h5>{{ selectedProject.name }} · 最近记录</h5>
            <div class="v-history-row" v-for="h in historyRows" :key="h.date">
              <span>{{ h.date }}</span>
              <em>{{ h.raw }}</em>
              <b>{{ valueText(selectedProject, h.best) }}</b>
            </div>
          </div>
        </div>
        <teleport to="body">
          <div v-if="showAdd" class="valorant-modal-mask" @click.self="closeAdd">
            <div class="valorant-modal" role="dialog" aria-modal="true" aria-labelledby="v-add-title">
              <div class="v-modal-head">
                <div class="v-modal-mark">V</div>
                <div><p class="v-kicker">VALORANT // NEW DRILL</p><h4 id="v-add-title">新建靶场项目</h4></div>
                <button type="button" class="v-modal-close" @click="closeAdd" aria-label="关闭">×</button>
              </div>
              <label class="v-field"><span>项目名称</span><input type="text" v-model="newProjectName" maxlength="24" placeholder="例如：侧面100bot" @keyup.enter="addProject"></label>
              <div class="v-field"><span>计分方式</span><div class="v-type-grid">
                <button type="button" :class="{ active: newProjectType === 'time' }" @click="newProjectType = 'time'">计时 · 秒<small>越小越好</small></button>
                <button type="button" :class="{ active: newProjectType === 'count' }" @click="newProjectType = 'count'">计数 · 个<small>越大越好</small></button>
              </div></div>
              <p v-if="newProjectError" class="v-form-error">{{ newProjectError }}</p>
              <div class="v-modal-actions">
                <button type="button" class="v-btn ghost" @click="closeAdd">取消</button>
                <button type="button" class="v-btn" @click="addProject">创建项目</button>
              </div>
            </div>
          </div>
        </teleport>
      </div>`
  };

  /* ---------- 脑子模块 ---------- */

  const TIMER_PANEL_HTML = `
    <div class="panel timer-panel">
      <div class="panel-head"><div><h3>专注 / 新技能计时器</h3><p>选好模式再开始；结束会自动记到当天。</p></div><span class="soft-tag purple">50 / 20 / 5</span></div>
      <div class="timer-modes">
        <button type="button" v-for="(m, key) in timerModes" :key="key" :class="{ active: timer.mode === key }" :disabled="timer.running" @click="setTimerMode(key)">{{ m.label }} {{ m.minutes }}′</button>
      </div>
      <div class="timer-stage">
        <ring :value="timerPercent" :size="206" :stroke="14" :color="timerColor" track="#eef0f7">
          <div class="timer-readout"><span class="timer-time">{{ timerDisplay }}</span><span class="timer-label">{{ timerLabel }}模式</span></div>
        </ring>
      </div>
      <div class="timer-actions">
        <button type="button" class="btn primary" @click="toggleTimer">{{ timer.running ? '暂停' : '开始' }}</button>
        <button type="button" class="btn" @click="finishTimer" :disabled="timerElapsed <= 0">结束并记录</button>
        <button type="button" class="btn ghost" @click="resetTimer">重置</button>
      </div>
      <p class="hint center">{{ timerHint }} 点开始后会一直走：切模块、锁屏、关闭浏览器再打开都继续；只有暂停或重置才会停。</p>
    </div>`;

  const BrainView = {
    setup: function () {
      const activeLine = ref('focus');
      const brainDone = computed(function () { return brainSummary.value.done; });

      /* 计时器：专注 / 新技能 / 休息 */
      const timerModes = {
        focus: { label: '专注', minutes: 50, color: '#5c6bd4', hint: '手机放另一个房间，只做一件事。结束后用 3 分钟回忆。' },
        skill: { label: '新技能', minutes: 20, color: '#d97a43', hint: '杂耍、外语、乐器、舞蹈，任选一个，练 20 分钟。' },
        rest: { label: '休息', minutes: 5, color: '#2e9b7c', hint: '闭眼、远眺或走动，不刷手机。' }
      };
      const timer = reactive({ mode: 'focus', duration: 50 * 60, remaining: 50 * 60, running: false, endAt: 0, targetDate: null });
      let timerHandle = null;
      const timerDisplay = computed(function () {
        const total = Math.max(0, timer.remaining);
        return pad2(Math.floor(total / 60)) + ':' + pad2(total % 60);
      });
      const timerPercent = computed(function () {
        return timer.duration > 0 ? clamp((1 - timer.remaining / timer.duration) * 100, 0, 100) : 0;
      });
      const timerElapsed = computed(function () { return timer.duration - timer.remaining; });
      const timerColor = computed(function () { return timerModes[timer.mode].color; });
      const timerHint = computed(function () { return timerModes[timer.mode].hint; });
      const timerLabel = computed(function () { return timerModes[timer.mode].label; });

      function stopTimerHandle() {
        if (timerHandle) { clearInterval(timerHandle); timerHandle = null; }
      }
      function startTimerHandle() {
        stopTimerHandle();
        timerHandle = setInterval(tickTimer, 200);
      }
      function saveTimerState() {
        try {
          localStorage.setItem(BRAIN_TIMER_KEY, JSON.stringify({
            mode: timer.mode,
            duration: timer.duration,
            remaining: timer.remaining,
            running: timer.running,
            endAt: timer.endAt,
            targetDate: timer.targetDate
          }));
        } catch (e) { /* 存储在禁用时忽略 */ }
      }
      function clearTimerState() {
        try { localStorage.removeItem(BRAIN_TIMER_KEY); } catch (e) { /* ignore */ }
      }
      function setTimerMode(mode) {
        if (!timerModes[mode] || timer.mode === mode) return;
        if (timer.running) { toast('先暂停或重置，再切换模式'); return; }
        stopTimerHandle();
        timer.mode = mode;
        timer.duration = timerModes[mode].minutes * 60;
        timer.remaining = timer.duration;
        timer.endAt = 0;
        timer.targetDate = null;
        clearTimerState();
      }
      function recordFocusMinutes(mode, mins, date) {
        const log = ensureLog(date || store.selectedDate);
        if (mode === 'focus') log.brain.focusMinutes = (Number(log.brain.focusMinutes) || 0) + mins;
        if (mode === 'skill') log.brain.skillMinutes = (Number(log.brain.skillMinutes) || 0) + mins;
      }
      function finishTimerAuto(silent) {
        stopTimerHandle();
        timer.running = false;
        const mode = timer.mode;
        const mins = timerModes[mode].minutes;
        if (mode === 'rest') {
          toast(silent ? '休息已结束（离线补记）' : '休息结束');
          beep();
        } else {
          recordFocusMinutes(mode, mins, timer.targetDate);
          toast(timerModes[mode].label + ' ' + mins + ' 分钟已记录' + (silent ? '（离线补记）' : ''));
          beep();
        }
        timer.remaining = timer.duration;
        timer.endAt = 0;
        timer.targetDate = null;
        clearTimerState();
      }
      function tickTimer() {
        if (!timer.running) return;
        const left = Math.max(0, Math.ceil((timer.endAt - Date.now()) / 1000));
        timer.remaining = left;
        if (left <= 0) finishTimerAuto();
      }
      function startTimer() {
        if (timer.remaining <= 0) timer.remaining = timer.duration;
        if (timer.running) return;
        stopTimerHandle();
        timer.targetDate = store.selectedDate;
        timer.endAt = Date.now() + timer.remaining * 1000;
        timer.running = true;
        startTimerHandle();
        saveTimerState();
      }
      function pauseTimer() {
        if (!timer.running) return;
        timer.remaining = Math.max(0, Math.ceil((timer.endAt - Date.now()) / 1000));
        stopTimerHandle();
        timer.running = false;
        saveTimerState();
      }
      function toggleTimer() {
        if (timer.running) pauseTimer(); else startTimer();
      }
      function finishTimer() {
        if (timer.running) pauseTimer();
        const elapsed = timer.duration - timer.remaining;
        if (elapsed <= 0) { toast('还没有开始计时'); return; }
        if (timer.mode === 'rest') {
          toast('休息完成');
        } else {
          const mins = Math.max(1, Math.round(elapsed / 60));
          recordFocusMinutes(timer.mode, mins, timer.targetDate || store.selectedDate);
          toast('已记录 ' + mins + ' 分钟');
        }
        timer.remaining = timer.duration;
        timer.endAt = 0;
        timer.targetDate = null;
        clearTimerState();
      }
      function resetTimer() {
        stopTimerHandle();
        timer.running = false;
        timer.remaining = timer.duration;
        timer.endAt = 0;
        timer.targetDate = null;
        clearTimerState();
      }
      function restoreTimer() {
        let raw = null;
        try { raw = JSON.parse(localStorage.getItem(BRAIN_TIMER_KEY) || 'null'); } catch (e) { raw = null; }
        if (!raw || !timerModes[raw.mode]) return;
        timer.mode = raw.mode;
        timer.duration = timerModes[raw.mode].minutes * 60;
        timer.targetDate = raw.targetDate || store.selectedDate || null;
        if (raw.running && Number(raw.endAt) > 0) {
          const left = Math.max(0, Math.ceil((Number(raw.endAt) - Date.now()) / 1000));
          timer.endAt = Number(raw.endAt);
          timer.remaining = Math.min(timer.duration, left);
          timer.running = true;
          if (left <= 0) {
            timer.remaining = 0;
            finishTimerAuto(true);
          } else {
            startTimerHandle();
          }
        } else {
          timer.remaining = Math.max(0, Math.min(timer.duration, Number(raw.remaining) || timer.duration));
          timer.running = false;
          timer.endAt = 0;
        }
      }

      /* 专注线：舒尔特方格 */
      const schulte = reactive({ started: false, done: false, numbers: [], next: 1, errors: 0, elapsedMs: 0, wrongNumber: 0, running: false });
      let schulteTimer = null;
      let schulteStart = 0;
      const schulteBest = computed(function () {
        const v = currentLog.value.brain.schulteBest;
        return v === null || v === undefined || v === '' ? null : Number(v);
      });
      function shuffle25() {
        const arr = [];
        for (let i = 1; i <= 25; i += 1) arr.push(i);
        for (let i = arr.length - 1; i > 0; i -= 1) {
          const j = Math.floor(Math.random() * (i + 1));
          const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
        }
        return arr;
      }
      function startSchulte() {
        if (schulteTimer) clearInterval(schulteTimer);
        schulte.numbers = shuffle25();
        schulte.next = 1;
        schulte.errors = 0;
        schulte.elapsedMs = 0;
        schulte.wrongNumber = 0;
        schulte.started = true;
        schulte.done = false;
        schulte.running = true;
        schulteStart = Date.now();
        schulteTimer = setInterval(function () { schulte.elapsedMs = Date.now() - schulteStart; }, 100);
      }
      function clickSchulte(n) {
        if (!schulte.running || n < schulte.next) return;
        if (n === schulte.next) {
          schulte.next += 1;
          if (schulte.next === 26) {
            if (schulteTimer) { clearInterval(schulteTimer); schulteTimer = null; }
            schulte.running = false;
            schulte.done = true;
            schulte.elapsedMs = Date.now() - schulteStart;
            const sec = Math.round(schulte.elapsedMs / 100) / 10;
            if (currentLog.value.brain.schulteBest === null || currentLog.value.brain.schulteBest === undefined || sec < currentLog.value.brain.schulteBest) {
              currentLog.value.brain.schulteBest = sec;
            }
            toast('舒尔特方格完成！用时 ' + sec.toFixed(1) + ' 秒');
            beep();
          }
        } else {
          schulte.errors += 1;
          schulte.wrongNumber = n;
          setTimeout(function () { if (schulte.wrongNumber === n) schulte.wrongNumber = 0; }, 350);
        }
      }
      function formatSec(ms) { return (Math.max(0, Number(ms) || 0) / 1000).toFixed(1) + 's'; }
      function resetSchulteState() {
        if (schulteTimer) { clearInterval(schulteTimer); schulteTimer = null; }
        schulte.started = false;
        schulte.done = false;
        schulte.numbers = [];
        schulte.next = 1;
        schulte.errors = 0;
        schulte.elapsedMs = 0;
        schulte.wrongNumber = 0;
        schulte.running = false;
      }

      /* 记忆线：词表回忆 */
      const WORD_BANK = ['苹果', '钥匙', '雨伞', '火车', '月亮', '医生', '森林', '信封', '镜子', '蜡烛', '河流', '书包', '眼镜', '面包', '飞机', '狐狸', '花园', '冰箱', '帽子', '石头', '沙漠', '音乐', '地图', '茶杯', '帆船', '蜜蜂', '窗帘', '日历', '木头', '冰淇淋'];
      function pickWords(count) {
        const arr = WORD_BANK.slice();
        for (let i = arr.length - 1; i > 0; i -= 1) {
          const j = Math.floor(Math.random() * (i + 1));
          const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
        }
        return arr.slice(0, count);
      }
      const memoryGame = reactive({ phase: 'idle', words: [], input: '', score: null, recalled: [], missed: [], timeLeft: 20 });
      let memoryInterval = null;
      let memoryEndAt = 0;
      const memoryBestLabel = computed(function () {
        const v = currentLog.value.brain.memoryBest;
        return v === null || v === undefined || v === '' ? '—' : v + '/8';
      });
      function stopMemoryTimers() {
        if (memoryInterval) { clearInterval(memoryInterval); memoryInterval = null; }
      }
      function startMemoryGame() {
        stopMemoryTimers();
        memoryGame.words = pickWords(8);
        memoryGame.input = '';
        memoryGame.score = null;
        memoryGame.recalled = [];
        memoryGame.missed = [];
        memoryGame.timeLeft = 20;
        memoryGame.phase = 'show';
        memoryEndAt = Date.now() + 20000;
        memoryInterval = setInterval(function () {
          const left = Math.max(0, Math.ceil((memoryEndAt - Date.now()) / 1000));
          memoryGame.timeLeft = left;
          if (left <= 0) {
            stopMemoryTimers();
            memoryGame.phase = 'recall';
          }
        }, 200);
      }
      function submitMemoryGame() {
        if (memoryGame.phase !== 'recall') return;
        const tokens = String(memoryGame.input || '').split(/[\s,，、;；]+/).map(function (w) { return w.trim(); }).filter(Boolean);
        const recalledSet = new Set(tokens);
        const recalled = memoryGame.words.filter(function (w) { return recalledSet.has(w); });
        const missed = memoryGame.words.filter(function (w) { return !recalledSet.has(w); });
        memoryGame.recalled = recalled;
        memoryGame.missed = missed;
        memoryGame.score = recalled.length;
        memoryGame.phase = 'done';
        const log = currentLog.value;
        log.brain.memoryRounds = (Number(log.brain.memoryRounds) || 0) + 1;
        if (log.brain.memoryBest === null || log.brain.memoryBest === undefined || recalled.length > Number(log.brain.memoryBest)) log.brain.memoryBest = recalled.length;
        log.brain.memoryLast = recalled.length;
        toast('词表回忆：记住 ' + recalled.length + ' / 8 个词');
        beep();
      }
      function resetMemoryGame() {
        stopMemoryTimers();
        memoryGame.phase = 'idle';
        memoryGame.words = [];
        memoryGame.input = '';
        memoryGame.score = null;
        memoryGame.recalled = [];
        memoryGame.missed = [];
      }

      /* 反应线：视觉反应 */
      const reaction = reactive({ phase: 'idle', trial: 0, total: 5, times: [], lastMs: null, medianMs: null, falseStarts: 0, message: '', goAt: 0 });
      let reactionWaitTimer = null;
      let reactionGoTimer = null;
      let reactionPauseTimer = null;
      const reactionBestText = computed(function () {
        const v = currentLog.value.brain.reactionBestMs;
        return v === null || v === undefined || v === '' ? '—' : Math.round(Number(v)) + ' ms';
      });
      const reactionRounds = computed(function () { return Number(currentLog.value.brain.reactionRounds) || 0; });
      function clearReactionTimers() {
        if (reactionWaitTimer) { clearTimeout(reactionWaitTimer); reactionWaitTimer = null; }
        if (reactionGoTimer) { clearTimeout(reactionGoTimer); reactionGoTimer = null; }
        if (reactionPauseTimer) { clearTimeout(reactionPauseTimer); reactionPauseTimer = null; }
      }
      function finishReaction() {
        const sorted = reaction.times.slice().sort(function (a, b) { return a - b; });
        if (!sorted.length) { resetReaction(); return; }
        const mid = Math.floor(sorted.length / 2);
        const median = sorted.length % 2 === 1 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
        reaction.medianMs = median;
        reaction.lastMs = median;
        reaction.phase = 'done';
        reaction.message = '';
        const log = currentLog.value;
        log.brain.reactionRounds = (Number(log.brain.reactionRounds) || 0) + 1;
        if (log.brain.reactionBestMs === null || log.brain.reactionBestMs === undefined || median < Number(log.brain.reactionBestMs)) log.brain.reactionBestMs = median;
        log.brain.reactionLastMs = median;
        toast('视觉反应完成：中位 ' + median + ' ms');
        beep();
      }
      function prepareReactionTrial() {
        clearReactionTimers();
        reaction.phase = 'waiting';
        reaction.message = '';
        reactionWaitTimer = setTimeout(function () {
          reactionWaitTimer = null;
          reaction.phase = 'go';
          reaction.goAt = performance.now();
          reactionGoTimer = setTimeout(function () {
            reactionGoTimer = null;
            if (reaction.phase !== 'go') return;
            reaction.message = '太慢了，这次重来';
            reaction.phase = 'pause';
            reactionPauseTimer = setTimeout(function () { reactionPauseTimer = null; prepareReactionTrial(); }, 900);
          }, 3000);
        }, 1000 + Math.random() * 1800);
      }
      function startReaction() {
        clearReactionTimers();
        reaction.times = [];
        reaction.trial = 0;
        reaction.falseStarts = 0;
        reaction.lastMs = null;
        reaction.medianMs = null;
        reaction.message = '';
        reaction.phase = 'idle';
        prepareReactionTrial();
      }
      function falseStartReaction() {
        clearReactionTimers();
        reaction.falseStarts += 1;
        reaction.message = '抢跑了！等变绿再点';
        reaction.phase = 'pause';
        reactionPauseTimer = setTimeout(function () { reactionPauseTimer = null; prepareReactionTrial(); }, 1000);
      }
      function reactionResponse() {
        if (reaction.phase === 'waiting') { falseStartReaction(); return; }
        if (reaction.phase !== 'go') return;
        const ms = Math.round(performance.now() - reaction.goAt);
        clearReactionTimers();
        reaction.times.push(ms);
        reaction.lastMs = ms;
        reaction.trial += 1;
        if (reaction.trial >= reaction.total) { finishReaction(); return; }
        reaction.phase = 'pause';
        reaction.message = '';
        reactionPauseTimer = setTimeout(function () { reactionPauseTimer = null; prepareReactionTrial(); }, 550);
      }
      function resetReaction() {
        clearReactionTimers();
        reaction.phase = 'idle';
        reaction.trial = 0;
        reaction.times = [];
        reaction.lastMs = null;
        reaction.medianMs = null;
        reaction.falseStarts = 0;
        reaction.message = '';
      }
      function onReactionKey(event) {
        if (store.tab !== 'brain' || activeLine.value !== 'reaction') return;
        if (reaction.phase !== 'waiting' && reaction.phase !== 'go') return;
        if (event.code !== 'Space' && event.key !== ' ') return;
        const t = event.target;
        if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
        event.preventDefault();
        reactionResponse();
      }

      function setLine(line) {
        if (activeLine.value === line) return;
        if (activeLine.value === 'reaction' && reaction.phase !== 'idle' && reaction.phase !== 'done') resetReaction();
        activeLine.value = line;
        if (line === 'focus' || line === 'memory') {
          if (!timer.running && timerElapsed.value <= 0) {
            if (line === 'focus' && timer.mode !== 'focus' && timer.mode !== 'rest') setTimerMode('focus');
            if (line === 'memory' && timer.mode !== 'skill' && timer.mode !== 'rest') setTimerMode('skill');
          }
        }
      }

      watch(function () { return store.tab; }, function (tab) {
        if (tab !== 'brain' && reaction.phase !== 'idle' && reaction.phase !== 'done') resetReaction();
      });
      watch(function () { return store.selectedDate; }, function () {
        resetSchulteState();
        resetMemoryGame();
        resetReaction();
      });

      function onTimerVisibility() {
        if (document.visibilityState === 'visible' && timer.running) tickTimer();
      }
      function onTimerFocus() {
        if (timer.running) tickTimer();
      }
      onMounted(function () {
        window.addEventListener('keydown', onReactionKey);
        window.addEventListener('focus', onTimerFocus);
        document.addEventListener('visibilitychange', onTimerVisibility);
        restoreTimer();
      });
      onBeforeUnmount(function () {
        window.removeEventListener('keydown', onReactionKey);
        window.removeEventListener('focus', onTimerFocus);
        document.removeEventListener('visibilitychange', onTimerVisibility);
        stopTimerHandle();
        stopMemoryTimers();
        if (schulteTimer) clearInterval(schulteTimer);
        clearReactionTimers();
      });

      return {
        store, currentLog, brainSummary, brainDone, activeLine, setLine,
        timerModes, timer, timerDisplay, timerPercent, timerElapsed, timerColor, timerHint, timerLabel,
        setTimerMode, toggleTimer, finishTimer, resetTimer,
        schulte, schulteBest, startSchulte, clickSchulte, formatSec,
        memoryGame, memoryBestLabel, startMemoryGame, submitMemoryGame, resetMemoryGame,
        reaction, reactionBestText, reactionRounds, startReaction, resetReaction, reactionResponse,
        focusBars
      };
    },
    template: `
      <section class="view">
        <div class="view-head">
          <div>
            <p class="eyebrow">BRAIN · 三条线分开练</p>
            <h2>脑子</h2>
            <p class="view-sub">专注、记忆、无畏契约靶场分开练。每天保底：50 分钟专注、20 分钟新技能、阅读复述、词表回忆和一项靶场成绩；不用再边走边算。</p>
          </div>
          <div class="head-ring"><ring :value="brainSummary.percent" :size="62" :stroke="7" color="#6c5bd4"><strong>{{ brainDone }}/{{ brainSummary.total }}</strong></ring><span>今日完成</span></div>
        </div>

        <div class="line-cards">
          <button type="button" v-for="track in brainSummary.tracks" :key="track.key" class="line-card" :class="[track.key, { active: activeLine === track.key, done: track.done }]" @click="setLine(track.key)">
            <span class="line-mark">{{ track.mark }}</span>
            <span class="line-copy"><strong>{{ track.name }}</strong><small>{{ track.sub }}</small></span>
            <span class="line-progress">{{ track.doneCount }}/{{ track.total }}</span>
          </button>
        </div>

        <template v-if="activeLine === 'focus'">
          <div class="brain-grid">
            ${TIMER_PANEL_HTML}
            <div class="panel game-card schulte-card">
              <div class="panel-head">
                <div><h3>舒尔特方格</h3><p>按 1 → 25 的顺序点击，练注意力扫描。1–2 分钟热身即可。</p></div>
                <span class="soft-tag purple">{{ schulteBest !== null ? "今日最佳 " + schulteBest.toFixed(1) + "s" : "5 × 5" }}</span>
              </div>
              <div v-if="!schulte.started" class="game-idle">
                <div class="schulte-preview"><span v-for="n in 25" :key="n">{{ n }}</span></div>
                <p>点击开始后计时，依次找出 1 到 25。</p>
                <button type="button" class="btn primary" @click="startSchulte">开始</button>
              </div>
              <div v-else class="game-play">
                <div class="game-meta"><span>下一个：{{ schulte.done ? "完成" : schulte.next }}</span><span>{{ formatSec(schulte.elapsedMs) }}</span></div>
                <div class="schulte-grid" :class="{ complete: schulte.done }">
                  <button type="button" v-for="n in schulte.numbers" :key="n" :class="{ found: n < schulte.next, wrong: schulte.wrongNumber === n }" :disabled="n < schulte.next" @click="clickSchulte(n)">{{ n }}</button>
                </div>
                <div class="game-foot"><span>错误 {{ schulte.errors }} 次</span><button type="button" class="link-btn" @click="startSchulte">{{ schulte.done ? "再来一次" : "重新开始" }}</button></div>
              </div>
            </div>
          </div>
          <div class="panel focus-rules">
            <div class="panel-head"><div><h3>专注记录 &amp; 数字护栏</h3><p>专注线的三个勾：专注 50 分钟、手机不进卧室、短视频 ≤30 分钟。</p></div><span class="soft-tag purple">专注线</span></div>
            <div class="rules-grid">
              <div class="record-line"><span>专注</span><input type="number" min="0" step="5" inputmode="numeric" v-model.number="currentLog.brain.focusMinutes"><em>/ 50 分钟</em><b :class="{ on: currentLog.brain.focusMinutes >= 50 }">{{ currentLog.brain.focusMinutes >= 50 ? "达标" : "未达标" }}</b></div>
              <label class="check-line"><input type="checkbox" v-model="currentLog.brain.phoneAway"><span>手机不进卧室</span></label>
              <div class="record-line short"><span>短视频</span><input type="number" min="0" inputmode="numeric" v-model.number="currentLog.brain.shortVideoMin" placeholder="0"><em>分钟/天</em><b :class="{ on: currentLog.brain.shortVideoMin !== '' && currentLog.brain.shortVideoMin !== null && Number(currentLog.brain.shortVideoMin) <= 30 }">{{ (currentLog.brain.shortVideoMin !== '' && currentLog.brain.shortVideoMin !== null && Number(currentLog.brain.shortVideoMin) <= 30) ? "达标" : "≤30 分钟" }}</b></div>
            </div>
            <p class="hint">每天保底 1 个 50 分钟；精力好做 2 个。50 分钟太长可拆成 2×25，但合计要够。手机放另一个房间，结束后用 3 分钟回忆再拿手机。</p>
          </div>
        </template>

        <template v-else-if="activeLine === 'memory'">
          <div class="brain-grid">
            ${TIMER_PANEL_HTML}
            <div class="panel brain-record">
              <div class="panel-head"><div><h3>学习与提取</h3><p>新技能 20 分钟 + 读完 10–15 页后合上书复述。</p></div><span class="soft-tag orange">记忆线</span></div>
              <div class="record-line"><span>新技能</span><input type="number" min="0" step="5" inputmode="numeric" v-model.number="currentLog.brain.skillMinutes"><em>/ 20 分钟</em><b :class="{ on: currentLog.brain.skillMinutes >= 20 }">{{ currentLog.brain.skillMinutes >= 20 ? "达标" : "未达标" }}</b></div>
              <div class="record-sep"></div>
              <label class="check-line"><input type="checkbox" v-model="currentLog.brain.reading"><span>读完 10–15 页非虚构或专业书</span></label>
              <textarea class="recall-box" v-model="currentLog.brain.recall" rows="4" placeholder="合上书，用 3 句话写下今天学到的…"></textarea>
              <div class="recall-foot"><span :class="{ ok: currentLog.brain.reading && currentLog.brain.recall.trim().length >= 5 }">{{ (currentLog.brain.reading && currentLog.brain.recall.trim().length >= 5) ? "阅读任务已完成" : "写完 3 句话才算完成" }}</span><small>{{ currentLog.brain.recall.trim().length }} 字</small></div>
              <p class="hint">记忆不是“再看一遍”，而是合上书把它取出来。词表回忆在下面，用来练编码和提取。</p>
            </div>
          </div>
          <div class="panel memory-game-card">
            <div class="panel-head">
              <div><h3>词表回忆</h3><p>先记 8 个词 20 秒，收起后写出你还记得的词；练“编码 → 提取”。</p></div>
              <span class="soft-tag orange">{{ currentLog.brain.memoryRounds ? "今日已练 " + currentLog.brain.memoryRounds + " 轮" : "约 1 分钟" }}</span>
            </div>
            <div v-if="memoryGame.phase === 'idle'" class="memory-idle">
              <p>一次记 8 个词，时间到会自动收起。可以试着把词串成一个小故事。</p>
              <button type="button" class="btn primary" @click="startMemoryGame">开始记忆</button>
            </div>
            <div v-else-if="memoryGame.phase === 'show'" class="memory-show">
              <div class="memory-meta"><span>记住这 8 个词</span><strong>剩余 {{ memoryGame.timeLeft }} 秒</strong></div>
              <div class="memory-words"><span v-for="w in memoryGame.words" :key="w">{{ w }}</span></div>
              <p class="hint center">时间到自动收起，不需要点任何按钮。</p>
            </div>
            <div v-else-if="memoryGame.phase === 'recall'" class="memory-recall">
              <div class="memory-meta"><span>时间到，词已收起</span><strong>写出你记得的词</strong></div>
              <textarea class="recall-box" rows="2" v-model="memoryGame.input" placeholder="用空格或逗号分隔，例如：苹果 钥匙 火车 …"></textarea>
              <div class="memory-actions"><button type="button" class="btn primary" @click="submitMemoryGame">提交回忆</button><button type="button" class="btn ghost" @click="resetMemoryGame">放弃这轮</button></div>
            </div>
            <div v-else class="memory-done">
              <div class="memory-result-head"><div class="done-mark orange">✓</div><div><h4>记住了 {{ memoryGame.score }} / 8 个词</h4><p>今日最高 {{ memoryBestLabel }} · 今日已练 {{ currentLog.brain.memoryRounds }} 轮</p></div></div>
              <div class="word-review"><span v-for="w in memoryGame.words" :key="w" class="word-chip" :class="{ found: memoryGame.recalled.includes(w), missed: !memoryGame.recalled.includes(w) }">{{ w }}{{ memoryGame.recalled.includes(w) ? " ✓" : "" }}</span></div>
              <div class="memory-actions"><button type="button" class="btn primary" @click="startMemoryGame">换一组再来</button><button type="button" class="btn ghost" @click="resetMemoryGame">收起</button></div>
            </div>
          </div>
        </template>

        <template v-else>
          <valorant-panel></valorant-panel>
        </template>

        <div class="panel chart-panel">
          <div class="panel-head"><div><h3>近 7 天专注分钟</h3><p>虚线是每天 50 分钟目标。</p></div><span class="soft-tag purple">每天 50′</span></div>
          <mini-bars :items="focusBars" color="#6c5bd4" :target="50" unit="分钟"></mini-bars>
        </div>
      </section>`
  };

  /* ---------- 体能模块 ---------- */

  const BodyView = {
    setup: function () {
      const doneSets = computed(function () {
        let done = 0;
        strengthExercises.value.forEach(function (ex) {
          const sets = currentLog.value.body.exercises[ex.id] || [];
          sets.forEach(function (s) { if (s.done) done += 1; });
        });
        return done;
      });
      const totalSets = computed(function () { return strengthExercises.value.length * 3; });
      const avgSteps = computed(function () {
        const total = stepBars.value.reduce(function (sum, item) { return sum + (Number(item.value) || 0); }, 0);
        return Math.round(total / 7);
      });
      const nextTraining = computed(function () {
        for (let i = 1; i <= 7; i += 1) {
          const d = addDays(store.selectedDate, i);
          const p = planFor(d, store.week);
          if (p.type === 'strength' || p.type === 'cardio') {
            return { date: d, label: shortDate(d) + ' · ' + WEEKDAYS[weekdayOf(d)], title: p.title };
          }
        }
        return null;
      });
      const bodySub = computed(function () {
        return store.week <= 3
          ? '前 3 周 70% 油门：练三休一，周四彻底休息。所有跳跃已移除，楼下友好。'
          : '第 4 周起：腿恢复轻松可把周六换成间歇；周四仍然休息。所有跳跃已移除，楼下友好。';
      });
      const strengthTip = computed(function () {
        if (store.week <= 2) return '前 2 周：每组留 3 个余力，喘就做 2 组；组间休息 60–75 秒。';
        if (store.week === 3) return '第 3 周仍按 70% 油门：留 2–3 个余力；组间休息 60–75 秒。';
        return '每组留 2–3 个余力，动作质量优先；组间休息 60–75 秒。';
      });
      function previewNextTraining() {
        if (!nextTraining.value) return;
        setDate(nextTraining.value.date);
        if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
      }

      /* 组间休息倒计时 */
      const restTimer = reactive({ phase: 'idle', remaining: 0, total: 0, endAt: 0 });
      let restHandle = null;
      const restDisplay = computed(function () {
        const s = Math.max(0, restTimer.remaining);
        return pad2(Math.floor(s / 60)) + ':' + pad2(s % 60);
      });
      function stopRestHandle() {
        if (restHandle) { clearInterval(restHandle); restHandle = null; }
      }
      function restTick() {
        if (restTimer.phase !== 'running') return;
        const left = Math.max(0, Math.ceil((restTimer.endAt - Date.now()) / 1000));
        restTimer.remaining = left;
        if (left <= 0) {
          stopRestHandle();
          restTimer.phase = 'done';
          restTimer.remaining = 0;
          beep();
          toast('休息结束，准备下一组');
        }
      }
      function startRest(seconds) {
        stopRestHandle();
        restTimer.total = seconds;
        restTimer.remaining = seconds;
        restTimer.endAt = Date.now() + seconds * 1000;
        restTimer.phase = 'running';
        restHandle = setInterval(restTick, 200);
      }
      function toggleRest() {
        if (restTimer.phase === 'running') {
          restTimer.remaining = Math.max(0, Math.ceil((restTimer.endAt - Date.now()) / 1000));
          stopRestHandle();
          restTimer.phase = 'paused';
        } else if (restTimer.phase === 'paused') {
          restTimer.endAt = Date.now() + restTimer.remaining * 1000;
          restTimer.phase = 'running';
          restHandle = setInterval(restTick, 200);
        }
      }
      function resetRest() {
        stopRestHandle();
        restTimer.phase = 'idle';
        restTimer.remaining = 0;
        restTimer.total = 0;
        restTimer.endAt = 0;
      }
      onBeforeUnmount(function () { stopRestHandle(); });
      watch(function () { return store.selectedDate; }, function () { resetRest(); });

      /* 睡不好自动降档提醒 */
      function metricNumber(value) {
        if (value === '' || value === null || value === undefined) return null;
        const n = Number(value);
        return Number.isFinite(n) ? n : null;
      }
      const recoveryNote = computed(function () {
        if (currentPlan.value.type !== 'strength') return null;
        const log = currentLog.value;
        const sleep = metricNumber(log.metrics.sleep);
        const energy = metricNumber(log.metrics.energy);
        const prevLog = store.logs[addDays(store.selectedDate, -1)];
        const prevSleep = prevLog ? metricNumber(prevLog.metrics.sleep) : null;
        const sleepLow = sleep !== null && sleep < 6.5;
        const energyLow = energy !== null && energy <= 4;
        const streak = sleepLow && prevSleep !== null && prevSleep < 6.5;
        if (!sleepLow && !energyLow && !streak) return null;
        const reasons = [];
        if (streak) reasons.push('连续两天睡眠不足 6.5 小时');
        else if (sleepLow) reasons.push('昨晚睡眠 ' + sleep + ' 小时');
        if (energyLow) reasons.push('精力 ' + energy + '/10');
        let title = '最近状态可能不够好，今天力量可以减 1 组，优先保动作质量。';
        if (sleepLow || streak) title = '最近睡得不够，今天力量可以减 1 组，优先保动作质量。';
        else if (energyLow) title = '今天精力偏低，今天力量可以减 1 组，优先保动作质量。';
        return { title: title, detail: reasons.join(' · ') };
      });

      /* 阶段测试：基线 vs 复测 */
      const phaseKeys = ['w1', 'w4', 'w8', 'w12'];
      const phaseLabels = { w1: '第 1 周基线', w4: '第 4 周复测', w8: '第 8 周复测', w12: '第 12 周复测' };
      const testMetrics = [
        { key: 'plank', label: '平板支撑', unit: '秒', better: 'up' },
        { key: 'singleLeg', label: '单脚站立（较差侧）', unit: '秒', better: 'up' },
        { key: 'pushups', label: '1 分钟俯卧撑', unit: '个', better: 'up' },
        { key: 'walk', label: '5 分钟快走', unit: '米', better: 'up' },
        { key: 'schulte', label: '舒尔特方格', unit: '秒', better: 'down' }
      ];
      const phaseOpen = ref(true);
      function phaseNumber(value) {
        if (value === '' || value === null || value === undefined) return null;
        const n = Number(value);
        return Number.isFinite(n) ? n : null;
      }
      const latestTestKey = computed(function () {
        const order = ['w12', 'w8', 'w4'];
        for (let i = 0; i < order.length; i += 1) {
          const row = store.phaseTests[order[i]];
          if (row && testMetrics.some(function (m) { return phaseNumber(row[m.key]) !== null; })) return order[i];
        }
        return null;
      });
      const phaseDeltas = computed(function () {
        if (!latestTestKey.value) return [];
        const base = store.phaseTests.w1;
        const latest = store.phaseTests[latestTestKey.value];
        return testMetrics.map(function (m) {
          const b = phaseNumber(base[m.key]);
          const l = phaseNumber(latest[m.key]);
          if (b === null || l === null) return null;
          const diff = Math.round((l - b) * 10) / 10;
          const improved = m.better === 'up' ? diff > 0 : diff < 0;
          const worse = m.better === 'up' ? diff < 0 : diff > 0;
          return {
            key: m.key,
            label: m.label,
            unit: m.unit,
            diff: diff,
            text: (diff > 0 ? '+' : '') + diff + ' ' + m.unit,
            cls: improved ? 'good' : (worse ? 'bad' : 'flat')
          };
        }).filter(Boolean);
      });
      const latestTestLabel = computed(function () { return latestTestKey.value ? phaseLabels[latestTestKey.value] : ''; });

      return {
        store, currentLog, currentPlan, strengthExercises, currentCardio, drillDoneCount,
        selectedDateLabel, bodySummary, stepBars, doneSets, totalSets, avgSteps, nextTraining,
        bodySub, strengthTip, changeWeek, previewNextTraining, DATA,
        restTimer, restDisplay, startRest, toggleRest, resetRest, recoveryNote,
        phaseKeys, phaseLabels, testMetrics, phaseOpen, latestTestKey, phaseDeltas, latestTestLabel
      };
    },
    template: '<section class="view">' +
      '<div class="view-head">' +
      '<div><p class="eyebrow">BODY · 静音居家</p><h2>体能</h2><p class="view-sub">{{ bodySub }}</p></div>' +
      '<div class="week-switch"><span>计划周</span><button type="button" @click="changeWeek(-1)" :disabled="store.week <= 1" aria-label="上一周">−</button><strong>第 {{ store.week }} 周</strong><button type="button" @click="changeWeek(1)" :disabled="store.week >= 12" aria-label="下一周">＋</button></div>' +
      '</div>' +
      `<div v-if="recoveryNote" class="recovery-note" role="status"><span class="recovery-mark">!</span><div><strong>{{ recoveryNote.title }}</strong><small>{{ recoveryNote.detail }}</small></div></div>` +
      '<div class="plan-banner">' +
      '<div class="plan-main">' +
      '<span class="plan-eyebrow">{{ selectedDateLabel }} · {{ store.week <= 3 ? "70% 油门" : "第 " + store.week + " 周" }}</span>' +
      '<h3>{{ currentPlan.title }}</h3>' +
      '<p>{{ currentPlan.subtitle }}</p>' +
      '<div class="plan-flow" v-if="currentPlan.type === \'strength\'"><span>热身 5′</span><i>→</i><span>反应 / 平衡 8′</span><i>→</i><span>全身训练 35′</span></div>' +
      '<div class="plan-flow" v-else-if="currentPlan.type === \'cardio\'"><span>{{ currentCardio.target }}</span><i>·</i><span>不用冲刺，能持续最重要</span></div>' +
      '<div class="plan-flow" v-else><span>睡够</span><i>·</i><span>吃够</span><i>·</i><span>走一走</span></div>' +
      '</div>' +
      '<div class="plan-side"><span class="quiet-chip">静音版 · 不扰楼下</span><div class="plan-stat" v-if="currentPlan.type === \'strength\'"><strong>6</strong><span>个动作</span></div><div class="plan-stat" v-else-if="currentPlan.type === \'cardio\'"><strong>{{ currentPlan.key === \'zone2\' ? "30" : "45–60" }}</strong><span>分钟</span></div><div class="plan-stat" v-else><strong>休</strong><span>恢复日</span></div></div>' +
      '</div>' +
      `<div v-if="currentPlan.type === 'strength'" class="rest-dock" :class="'phase-' + restTimer.phase" role="group" aria-label="组间休息计时器">
        <div class="rest-dock-copy"><span class="rest-dock-mark">息</span><div><strong>组间休息</strong><small>点一下开始，到时间响一声</small></div></div>
        <div class="rest-dock-controls">
          <template v-if="restTimer.phase === 'idle' || restTimer.phase === 'done'">
            <span v-if="restTimer.phase === 'done'" class="rest-done-tag">休息结束</span>
            <button type="button" class="rest-pill" @click="startRest(60)">60s</button>
            <button type="button" class="rest-pill" @click="startRest(75)">75s</button>
          </template>
          <template v-else>
            <strong class="rest-clock">{{ restDisplay }}</strong>
            <button type="button" class="rest-pill" @click="toggleRest">{{ restTimer.phase === 'running' ? '暂停' : '继续' }}</button>
            <button type="button" class="rest-pill ghost" @click="resetRest">结束</button>
          </template>
        </div>
      </div>` +
      '<div class="panel metrics-panel">' +
      '<div class="panel-head"><div><h3>今日状态</h3><p>睡眠和精力比训练数据更重要。</p></div><span class="soft-tag">自动保存</span></div>' +
      '<div class="metric-grid">' +
      '<label class="field"><span>睡眠（小时）</span><input type="number" step="0.5" min="0" max="16" placeholder="7.5" v-model.number="currentLog.metrics.sleep"></label>' +
      '<label class="field"><span>精力 1–10</span><input type="number" min="1" max="10" placeholder="6" v-model.number="currentLog.metrics.energy"></label>' +
      '<label class="field"><span>专注 1–10</span><input type="number" min="1" max="10" placeholder="6" v-model.number="currentLog.metrics.focus"></label>' +
      '<label class="field"><span>步数</span><input type="number" min="0" step="100" placeholder="7000" v-model.number="currentLog.metrics.steps"></label>' +
      '</div>' +
      '<label class="field full"><span>备注</span><input type="text" placeholder="今天哪里累？睡得好吗？" v-model="currentLog.metrics.note"></label>' +
      '</div>' +
      '<template v-if="currentPlan.type === \'strength\'">' +
      '<div class="panel warmup-panel"><div class="warmup-icon">热</div><div class="warmup-main"><div class="warmup-head"><h3>先热身 5 分钟</h3><span class="soft-tag">顺序：热身 → 反应/平衡 → 力量</span></div><div class="warmup-steps"><span>原地轻踏步 2 分钟</span><i>→</i><span>肩绕环 20 次</span><i>→</i><span>髋绕环 10 次/侧</span><i>→</i><span>徒手半蹲 10 次</span><i>→</i><span>踝关节 10 次/侧</span></div></div><label class="check-pill big"><input type="checkbox" v-model="currentLog.body.warmupDone"><span>{{ currentLog.body.warmupDone ? "热身完成" : "完成热身" }}</span></label></div>' +
      '<div class="section-head"><div><h3>反应 &amp; 平衡</h3><p>6–8 分钟 · 无跳跃 · 先做这个，再去练力量。</p></div><span class="section-count">{{ drillDoneCount }} / {{ DATA.drills.length }} 项</span></div>' +
      '<div class="drill-grid"><drill-card v-for="drill in DATA.drills" :key="drill.id" :drill="drill"></drill-card></div>' +
      '<div class="section-head"><div><h3>{{ currentPlan.key }} 日训练</h3><p>{{ strengthTip }}</p></div><span class="section-count">{{ doneSets }} / {{ totalSets }} 组</span></div>' +
      '<div class="exercise-grid"><exercise-card v-for="ex in strengthExercises" :key="ex.id" :exercise="ex"></exercise-card></div>' +
      '</template>' +
      '<template v-else-if="currentPlan.type === \'cardio\'">' +
      '<div class="section-head"><div><h3>今日有氧</h3><p>不要求跑得快，要求能持续、不伤膝、不扰民。</p></div></div>' +
      '<cardio-card :cardio="currentCardio" :plan-key="currentPlan.key"></cardio-card>' +
      '</template>' +
      '<template v-else>' +
      '<div class="panel rest-panel"><div class="rest-icon">休</div><div><h3>{{ currentPlan.title }}</h3><p>{{ currentPlan.subtitle }}。恢复日不用补练，睡够、吃够、走一走，比硬练更值。</p><div class="rest-actions"><label class="check-pill big"><input type="checkbox" v-model="currentLog.body.stretchDone"><span>{{ currentLog.body.stretchDone ? "拉伸已完成" : "完成 10 分钟拉伸" }}</span></label><button v-if="nextTraining" type="button" class="btn primary" @click="previewNextTraining">预览下一训练日 · {{ nextTraining.label }} · {{ nextTraining.title }}</button></div></div></div>' +
      '</template>' +
      '<div class="panel chart-panel"><div class="panel-head"><div><h3>近 7 天步数</h3><p>虚线 7000 步（目标下限 7000–8000）；先把日常走动加起来。</p></div><span class="soft-tag">平均 {{ avgSteps }} 步</span></div><mini-bars :items="stepBars" color="#1b8a6b" :target="7000" unit="步"></mini-bars></div>' +
      `<div class="panel phase-tests">
        <div class="phase-head">
          <div><h3>阶段测试：基线 vs 复测</h3><p>第 1 周填基线，第 4 / 8 / 12 周复测；只填做过的项目也可以。</p></div>
          <div class="phase-head-right"><span class="soft-tag">{{ latestTestKey ? latestTestLabel + ' vs 基线' : '尚未填基线' }}</span><button type="button" class="link-btn" @click="phaseOpen = !phaseOpen">{{ phaseOpen ? '收起' : '展开' }}</button></div>
        </div>
        <div v-show="phaseOpen" class="phase-body">
          <div v-if="phaseDeltas.length" class="phase-deltas">
            <div v-for="d in phaseDeltas" :key="d.key" class="delta-chip" :class="d.cls"><span>{{ d.label }}</span><strong>{{ d.text }}</strong><small>{{ latestTestLabel }} vs 基线</small></div>
          </div>
          <p v-else class="phase-empty">先在第 1 周填一组基线，至少填一项；之后填了复测，这里会自动算出变化。</p>
          <div class="phase-table-wrap">
            <table class="phase-table">
              <thead><tr><th>指标</th><th v-for="k in phaseKeys" :key="k">{{ phaseLabels[k] }}</th></tr></thead>
              <tbody>
                <tr class="phase-date-row"><td>测试日期</td><td v-for="k in phaseKeys" :key="k"><input type="date" v-model="store.phaseTests[k].date"></td></tr>
                <tr v-for="m in testMetrics" :key="m.key"><td>{{ m.label }}<small>{{ m.unit }}</small></td><td v-for="k in phaseKeys" :key="k"><input type="number" min="0" step="0.1" inputmode="decimal" v-model.number="store.phaseTests[k][m.key]" :placeholder="k === 'w1' ? '基线' : '复测'"></td></tr>
              </tbody>
            </table>
          </div>
          <p class="hint">单脚站立左右各测一次，填较差的那侧；舒尔特方格在脑子页做，填当天最快一次（越小越好）。第 12 周看到差值变化就是进步。</p>
        </div>
      </div>` +
      '</section>'
  };

  /* ---------- 根组件 ---------- */

  const App = {
    setup: function () {
      const lastSaved = ref('');
      const fileInput = ref(null);
      const importState = reactive({ open: false, fileName: '', days: 0, range: '', hasTests: false, raw: null });
      const sync = reactive({
        enabled: false,
        owner: SYNC_DEFAULTS.owner,
        repo: SYNC_DEFAULTS.repo,
        branch: SYNC_DEFAULTS.branch,
        token: '',
        code: '',
        busy: false,
        status: 'idle',
        message: '',
        lastSyncAt: '',
        modalOpen: false,
        pending: false
      });
      let applyingRemote = false;
      let syncTimer = null;
      let syncBusy = false;
      let localUpdatedAt = Number(saved.updatedAt) || 0;
      try {
        const sc = JSON.parse(localStorage.getItem(SYNC_SETTINGS_KEY) || 'null');
        if (sc && sc.enabled) {
          sync.owner = sc.owner || SYNC_DEFAULTS.owner;
          sync.repo = sc.repo || SYNC_DEFAULTS.repo;
          sync.branch = sc.branch || SYNC_DEFAULTS.branch;
          sync.token = sc.token || '';
          sync.code = sc.code || '';
          sync.lastSyncAt = sc.lastSyncAt || '';
          sync.enabled = !!(sync.owner && sync.repo && sync.branch && sync.token && sync.code);
        }
      } catch (e) { /* 忽略损坏的同步配置 */ }

      let saveTimer = null;
      function persist() {
        try {
          const payload = {
            version: 5,
            profile: store.profile,
            week: store.week,
            tab: store.tab,
            logs: store.logs,
            phaseTests: store.phaseTests,
            advancedLunge: store.advancedLunge,
            valorantLogs: store.valorantLogs,
            valorantSeedVersion: store.valorantSeedVersion,
            valorantCustomProjects: store.valorantCustomProjects,
            updatedAt: localUpdatedAt
          };
          localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
          lastSaved.value = new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
        } catch (e) { /* 浏览器禁用存储时忽略 */ }
      }
      watch(store, function () {
        if (!applyingRemote) {
          localUpdatedAt = Date.now();
          scheduleAutoSync();
        }
        if (saveTimer) clearTimeout(saveTimer);
        saveTimer = setTimeout(persist, 350);
      }, { deep: true });
      function onBeforeUnload() { persist(); }
      function onWindowFocus() { if (sync.enabled) scheduleAutoSync(300); }
      function onVisibilityChange() { if (document.visibilityState === 'visible' && sync.enabled) scheduleAutoSync(300); }
      onMounted(function () {
        window.addEventListener('beforeunload', onBeforeUnload);
        window.addEventListener('focus', onWindowFocus);
        document.addEventListener('visibilitychange', onVisibilityChange);
        if (sync.enabled) scheduleAutoSync(350);
      });
      onBeforeUnmount(function () {
        window.removeEventListener('beforeunload', onBeforeUnload);
        window.removeEventListener('focus', onWindowFocus);
        document.removeEventListener('visibilitychange', onVisibilityChange);
        if (saveTimer) clearTimeout(saveTimer);
        if (syncTimer) clearTimeout(syncTimer);
      });

      function resetFileInput() {
        if (fileInput.value) fileInput.value.value = '';
      }
      function triggerImport() {
        if (fileInput.value) fileInput.value.click();
      }
      function validateBackup(raw) {
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ok: false, error: '文件内容不是有效的记录备份' };
        const sourceLogs = raw.logs;
        if (!sourceLogs || typeof sourceLogs !== 'object' || Array.isArray(sourceLogs)) return { ok: false, error: '没有找到 logs 记录' };
        const dates = Object.keys(sourceLogs).filter(function (d) {
          return /^\d{4}-\d{2}-\d{2}$/.test(d) && sourceLogs[d] && typeof sourceLogs[d] === 'object';
        }).sort();
        if (!dates.length) return { ok: false, error: '没有可恢复的日期记录' };
        return { ok: true, dates: dates, data: sourceLogs };
      }
      function onImportFile(event) {
        const input = event.target;
        const file = input.files && input.files[0];
        if (!file) return;
        if (file.size > 8 * 1024 * 1024) {
          toast('文件太大，不像是本页导出的记录');
          input.value = '';
          return;
        }
        const reader = new FileReader();
        reader.onload = function () {
          let raw;
          try { raw = JSON.parse(String(reader.result).replace(/^\uFEFF/, '')); } catch (e) { toast('导入失败：不是有效的 JSON 文件'); input.value = ''; return; }
          const checked = validateBackup(raw);
          if (!checked.ok) { toast('导入失败：' + checked.error); input.value = ''; return; }
          const pt = raw.phaseTests;
          const hasTests = !!(pt && ['w1', 'w4', 'w8', 'w12'].some(function (k) {
            return pt[k] && Object.keys(pt[k]).some(function (f) {
              return f !== 'date' && pt[k][f] !== '' && pt[k][f] !== null && pt[k][f] !== undefined;
            });
          }));
          importState.fileName = file.name;
          importState.days = checked.dates.length;
          importState.range = checked.dates[0] + ' ~ ' + checked.dates[checked.dates.length - 1];
          importState.hasTests = hasTests;
          importState.raw = raw;
          importState.open = true;
        };
        reader.onerror = function () {
          toast('读取文件失败，请重试');
          input.value = '';
        };
        reader.readAsText(file, 'utf-8');
      }
      function cancelImport() {
        importState.open = false;
        importState.raw = null;
        resetFileInput();
      }
      function confirmImport() {
        const raw = importState.raw;
        if (!raw) return;
        const sourceLogs = raw.logs || {};
        const logs = {};
        Object.keys(sourceLogs).forEach(function (date) {
          if (/^\d{4}-\d{2}-\d{2}$/.test(date) && sourceLogs[date] && typeof sourceLogs[date] === 'object') {
            logs[date] = normalizeLog(sourceLogs[date]);
          }
        });
        const dates = Object.keys(logs).sort();
        if (!dates.length) { toast('没有可恢复的记录'); return; }
        store.logs = logs;
        const weight = raw.profile && Number(raw.profile.weight);
        if (weight && weight > 0) store.profile.weight = weight;
        if (raw.week) store.week = clamp(Number(raw.week) || 1, 1, 12);
        store.phaseTests = normalizePhaseTests(raw.phaseTests);
        store.advancedLunge = !!raw.advancedLunge;
        if (raw.valorantLogs && typeof raw.valorantLogs === 'object') {
          store.valorantLogs = normalizeValorantLogs(raw.valorantLogs);
          store.valorantSeedVersion = Number(raw.valorantSeedVersion) || store.valorantSeedVersion;
          if (Array.isArray(raw.valorantCustomProjects)) store.valorantCustomProjects = normalizeValorantCustomProjects(raw.valorantCustomProjects);
        }
        const latest = dates[dates.length - 1];
        ensureLog(latest);
        store.selectedDate = latest;
        importState.open = false;
        importState.raw = null;
        resetFileInput();
        localUpdatedAt = Date.now();
        persist();
        scheduleAutoSync(350);
        toast('已恢复 ' + dates.length + ' 天记录');
      }

      /* GitHub 云同步 */
      function saveSyncConfig() {
        try {
          localStorage.setItem(SYNC_SETTINGS_KEY, JSON.stringify({
            enabled: sync.enabled,
            owner: sync.owner.trim(),
            repo: sync.repo.trim(),
            branch: sync.branch.trim(),
            token: sync.token.trim(),
            code: sync.code,
            lastSyncAt: sync.lastSyncAt
          }));
        } catch (e) { /* ignore */ }
      }
      function scheduleAutoSync(delay) {
        if (!sync.enabled) return;
        if (syncTimer) clearTimeout(syncTimer);
        syncTimer = setTimeout(function () {
          syncTimer = null;
          if (sync.enabled) performSync();
        }, typeof delay === 'number' ? delay : 1400);
      }
      function syncFieldsReady() {
        return !!(String(sync.owner || '').trim() && String(sync.repo || '').trim() && String(sync.branch || '').trim() && String(sync.token || '').trim() && sync.code);
      }
      function buildSyncPayload() {
        return {
          app: '重启计划',
          version: 5,
          updatedAt: localUpdatedAt || Date.now(),
          profile: { weight: store.profile.weight },
          week: store.week,
          logs: store.logs,
          phaseTests: store.phaseTests,
          advancedLunge: store.advancedLunge,
          valorantLogs: store.valorantLogs,
          valorantSeedVersion: store.valorantSeedVersion,
          valorantCustomProjects: store.valorantCustomProjects
        };
      }
      function hasLocalRecords() {
        const blank = JSON.stringify(normalizeLog({}));
        const dates = Object.keys(store.logs || {});
        for (let i = 0; i < dates.length; i += 1) {
          if (JSON.stringify(normalizeLog(store.logs[dates[i]])) !== blank) return true;
        }
        const blankRow = JSON.stringify(blankPhaseRow());
        const pt = store.phaseTests || {};
        for (let i = 0; i < ['w1', 'w4', 'w8', 'w12'].length; i += 1) {
          const key = ['w1', 'w4', 'w8', 'w12'][i];
          if (JSON.stringify(pt[key] || blankPhaseRow()) !== blankRow) return true;
        }
        if (Number(store.profile.weight) > 0 && Number(store.profile.weight) !== 68) return true;
        if ((store.valorantCustomProjects || []).length) return true;
        if (Object.keys(store.valorantLogs || {}).some(function (d) { return hasValorantAttempts(store.valorantLogs[d]); })) return true;
        return !!store.advancedLunge;
      }
      async function applyRemotePayload(data) {
        if (!data || typeof data !== 'object' || !data.logs || typeof data.logs !== 'object') throw new Error('SYNC_DATA_INVALID');
        applyingRemote = true;
        try {
          const logs = {};
          Object.keys(data.logs).forEach(function (date) {
            if (/^\d{4}-\d{2}-\d{2}$/.test(date) && data.logs[date] && typeof data.logs[date] === 'object') {
              logs[date] = normalizeLog(data.logs[date]);
            }
          });
          store.logs = logs;
          const weight = data.profile && Number(data.profile.weight);
          if (weight && weight > 0) store.profile.weight = weight;
          if (data.week) store.week = clamp(Number(data.week) || 1, 1, 12);
          store.phaseTests = normalizePhaseTests(data.phaseTests);
          store.advancedLunge = !!data.advancedLunge;
          if (data.valorantLogs && typeof data.valorantLogs === 'object') {
            store.valorantLogs = normalizeValorantLogs(data.valorantLogs);
            store.valorantSeedVersion = Number(data.valorantSeedVersion) || store.valorantSeedVersion;
            if (Array.isArray(data.valorantCustomProjects)) store.valorantCustomProjects = normalizeValorantCustomProjects(data.valorantCustomProjects);
          }
          mergeValorantSeedIntoStore();
          localUpdatedAt = Number(data.updatedAt) || Date.now();
          ensureLog(store.selectedDate);
          await nextTick();
        } finally {
          applyingRemote = false;
        }
      }
      async function performSync() {
        if (syncBusy) { sync.pending = true; return { ok: false, busy: true }; }
        if (!syncFieldsReady()) {
          sync.status = 'error';
          sync.message = syncErrorText('SYNC_FIELDS');
          return { ok: false, error: sync.message, code: 'SYNC_FIELDS' };
        }
        if (typeof window === 'undefined' || !window.crypto || !window.crypto.subtle) {
          sync.status = 'error';
          sync.message = syncErrorText('SYNC_HTTPS');
          return { ok: false, error: sync.message, code: 'SYNC_HTTPS' };
        }
        syncBusy = true;
        sync.busy = true;
        sync.status = 'syncing';
        const config = {
          owner: String(sync.owner).trim(),
          repo: String(sync.repo).trim(),
          branch: String(sync.branch).trim() || 'main',
          token: String(sync.token).trim()
        };
        try {
          const path = SYNC_FILE_PATH;
          const remote = await fetchRemoteSync(config, path);
          let remotePayload = null;
          if (remote.exists) {
            try {
              remotePayload = await decryptSyncData(remote.content, sync.code);
            } catch (e) {
              const errCode = e && e.message && /^[A-Z0-9_]+$/.test(e.message) ? e.message : 'SYNC_DATA_INVALID';
              throw new Error(errCode);
            }
          }
          const remoteTime = remotePayload ? Number(remotePayload.updatedAt) || 0 : 0;
          const localTime = localUpdatedAt || 0;
          let result;
          if (!remote.exists && !hasLocalRecords()) {
            sync.status = 'ok';
            sync.message = '已连接；云端还没有记录，先在已有数据的设备上同步';
            sync.lastSyncAt = '';
            persist();
            return { ok: true, action: 'empty' };
          }
          if (remotePayload && remoteTime > localTime) {
            await applyRemotePayload(remotePayload);
            result = { ok: true, action: 'pulled' };
          } else {
            const payload = buildSyncPayload();
            localUpdatedAt = payload.updatedAt;
            const cipher = await encryptSyncData(payload, sync.code);
            await pushRemoteSync(config, path, remote.exists ? remote.sha : null, cipher);
            result = { ok: true, action: 'pushed' };
          }
          sync.status = 'ok';
          sync.message = result.action === 'pulled' ? '已从云端拉取最新数据' : '已上传本机最新数据';
          sync.lastSyncAt = new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
          if (sync.enabled) saveSyncConfig();
          persist();
          return result;
        } catch (err) {
          let code = err && err.message ? String(err.message) : 'NETWORK';
          if (!/^[A-Z0-9_]+$/.test(code)) code = 'NETWORK';
          const msg = syncErrorText(code);
          sync.status = 'error';
          sync.message = msg;
          return { ok: false, error: msg, code: code };
        } finally {
          syncBusy = false;
          sync.busy = false;
          if (sync.pending) {
            sync.pending = false;
            scheduleAutoSync(350);
          }
        }
      }
      async function connectSync() {
        const owner = String(sync.owner || '').trim();
        const repo = String(sync.repo || '').trim();
        const branch = String(sync.branch || '').trim() || 'main';
        const token = String(sync.token || '').trim();
        const code = sync.code;
        sync.owner = owner;
        sync.repo = repo;
        sync.branch = branch;
        sync.token = token;
        if (!owner || !repo || !token || !code) {
          sync.status = 'error';
          sync.message = syncErrorText('SYNC_FIELDS');
          toast(sync.message);
          return;
        }
        if (syncBusy) { toast('正在同步，请稍候'); return; }
        if (typeof window === 'undefined' || !window.crypto || !window.crypto.subtle) {
          sync.status = 'error';
          sync.message = syncErrorText('SYNC_HTTPS');
          toast(sync.message);
          return;
        }
        const wasEnabled = sync.enabled;
        sync.enabled = true;
        const result = await performSync();
        if (result.ok) {
          sync.enabled = true;
          saveSyncConfig();
          sync.modalOpen = false;
          toast(result.action === 'pulled' ? '云同步已连接：已拉取云端数据' : (result.action === 'empty' ? '云同步已连接；云端还没有记录' : '云同步已连接：已上传本机数据'));
        } else {
          sync.enabled = wasEnabled;
          if (!result.busy) toast('连接失败：' + (result.error || '请检查设置'));
        }
      }
      async function manualSync() {
        if (!sync.enabled) { toast('请先连接云同步'); return; }
        if (syncBusy) { toast('正在同步，请稍候'); return; }
        const result = await performSync();
        if (result.ok) toast(result.action === 'pulled' ? '已拉取云端最新数据' : (result.action === 'empty' ? '云端还没有记录' : '已上传本机最新数据'));
        else if (!result.busy) toast('同步失败：' + (result.error || '请稍后重试'));
      }
      function disconnectSync() {
        if (syncTimer) { clearTimeout(syncTimer); syncTimer = null; }
        sync.enabled = false;
        sync.busy = false;
        sync.status = 'idle';
        sync.message = '';
        sync.lastSyncAt = '';
        sync.token = '';
        sync.code = '';
        sync.modalOpen = false;
        try { localStorage.removeItem(SYNC_SETTINGS_KEY); } catch (e) { /* ignore */ }
        toast('已断开云同步，本机数据保留');
      }
      function openSyncModal() { sync.modalOpen = true; }
      function closeSyncModal() { sync.modalOpen = false; }
      function generateSyncCode() {
        try {
          const bytes = crypto.getRandomValues(new Uint8Array(16));
          sync.code = bytesToB64(bytes).replace(/[^A-Za-z0-9]/g, '').slice(0, 18);
        } catch (e) {
          toast('当前浏览器不支持生成随机同步码');
        }
      }

      return {
        store, currentLog, lastSaved, selectedDateLabel, isToday, dietSummary, bodySummary, brainSummary,
        shiftDate, setDate, goToday, switchTab, exportData, toastState,
        fileInput, importState, triggerImport, onImportFile, cancelImport, confirmImport,
        sync, openSyncModal, closeSyncModal, connectSync, manualSync, disconnectSync, generateSyncCode
      };
    },
    template: '<div class="app-shell">' +
      '<aside class="sidebar">' +
      '<div class="brand"><div class="brand-mark">重</div><div><h1>重启计划</h1><p>20+ 身体重启 · 居家静音版</p></div></div>' +
      '<nav class="nav" aria-label="主要模块">' +
      '<button type="button" class="nav-item diet" :class="{ active: store.tab === \'diet\' }" @click="switchTab(\'diet\')"><span class="nav-icon">食</span><span class="nav-copy"><b>饮食</b><small>211 · 蛋白 · 水</small></span><span class="nav-arrow">›</span></button>' +
      '<button type="button" class="nav-item body" :class="{ active: store.tab === \'body\' }" @click="switchTab(\'body\')"><span class="nav-icon">体</span><span class="nav-copy"><b>体能</b><small>居家训练 · 反应平衡</small></span><span class="nav-arrow">›</span></button>' +
      '<button type="button" class="nav-item brain" :class="{ active: store.tab === \'brain\' }" @click="switchTab(\'brain\')"><span class="nav-icon">脑</span><span class="nav-copy"><b>脑子</b><small>专注 · 记忆 · 靶场</small></span><span class="nav-arrow">›</span></button>' +
      '</nav>' +
      '<div class="sidebar-card"><div class="sidebar-card-title"><span class="pulse-dot"></span> 静音居家计划</div><p>跳跃动作已移除，换成平衡、抛接和慢速控制。练三休一，前 3 周 70% 油门。</p><div class="sidebar-meta"><span>0 器械</span><span>·</span><span>0 跳跃</span><span>·</span><span>每日 30–50 分钟</span></div></div>' +
      '<div class="sidebar-foot"><div class="sidebar-actions"><button type="button" class="export-btn" @click="triggerImport">导入记录</button><button type="button" class="export-btn" @click="exportData">导出记录</button></div><p>默认只存本机浏览器<br>云同步时只上传加密数据</p></div>' +
      '</aside>' +
      '<main class="main"><div class="main-inner">' +
      '<header class="topbar">' +
      '<div class="date-nav"><button type="button" class="round-btn" @click="shiftDate(-1)" aria-label="前一天">‹</button><div class="date-title"><strong>{{ selectedDateLabel }}</strong><span :class="{ today: isToday }">{{ isToday ? "今天" : "补记 / 查看" }}</span></div><button type="button" class="round-btn" @click="shiftDate(1)" aria-label="后一天">›</button><label class="date-picker"><span>选择日期</span><input type="date" :value="store.selectedDate" @change="setDate($event.target.value)"></label><button v-if="!isToday" type="button" class="btn ghost small" @click="goToday">回到今天</button></div>' +
      '<div class="topbar-right"><button type="button" class="sync-chip" :class="{ on: sync.enabled, busy: sync.busy, error: sync.status === \'error\' }" @click="openSyncModal" :title="sync.lastSyncAt ? \'上次同步 \' + sync.lastSyncAt : \'设置 GitHub 云同步\'"><span class="sync-dot"></span>{{ sync.busy ? "同步中…" : (sync.enabled ? (sync.status === "error" ? "同步异常" : (sync.lastSyncAt ? "已同步 " + sync.lastSyncAt : "云同步")) : "云同步") }}</button><span class="save-state"><span class="pulse-dot"></span>{{ lastSaved ? "已保存 " + lastSaved : "自动保存" }}</span><span class="quiet-pill">静音版</span></div>' +
      '</header>' +
      '<div class="summary-row">' +
      '<button type="button" class="summary-card summary-diet" :class="{ active: store.tab === \'diet\' }" @click="switchTab(\'diet\')"><ring :value="dietSummary.percent" :size="58" :stroke="7" color="#e18147" track="#f8e9df"><strong>{{ dietSummary.percent }}%</strong></ring><div class="summary-copy"><span class="summary-kicker">饮食</span><strong>{{ dietSummary.percent >= 100 ? "今天达标" : "今日进度" }}</strong><small>水 {{ dietSummary.water }}/8 杯 · 蛋白 {{ dietSummary.protein || 0 }}/{{ dietSummary.target || "—" }}g</small></div></button>' +
      '<button type="button" class="summary-card summary-body" :class="{ active: store.tab === \'body\' }" @click="switchTab(\'body\')"><ring :value="bodySummary.percent" :size="58" :stroke="7" color="#1b8a6b" track="#e2f1ea"><strong>{{ bodySummary.percent }}%</strong></ring><div class="summary-copy"><span class="summary-kicker">体能</span><strong>{{ bodySummary.title }}</strong><small>{{ bodySummary.sub }}</small></div></button>' +
      '<button type="button" class="summary-card summary-brain" :class="{ active: store.tab === \'brain\' }" @click="switchTab(\'brain\')"><ring :value="brainSummary.percent" :size="58" :stroke="7" color="#6c5bd4" track="#ebe8f8"><strong>{{ brainSummary.percent }}%</strong></ring><div class="summary-copy"><span class="summary-kicker">脑子</span><strong>{{ brainSummary.done }}/{{ brainSummary.total }} 项完成</strong><small>{{ brainSummary.lineSummary }}</small></div></button>' +
      '</div>' +
      '<diet-view v-show="store.tab === \'diet\'"></diet-view>' +
      '<body-view v-show="store.tab === \'body\'"></body-view>' +
      '<brain-view v-show="store.tab === \'brain\'"></brain-view>' +
      '<footer class="page-foot"><div class="footer-actions"><button type="button" class="btn ghost small" @click="triggerImport">导入记录</button><button type="button" class="btn ghost small" @click="exportData">导出记录</button></div><p>重启计划 · 居家静音版 · 如果脑雾、虚弱持续 2 周以上，请先查血常规、铁蛋白、甲功、维 D、B12、血糖。</p></footer>' +
      '</div></main>' +
      '<input ref="fileInput" type="file" accept=".json,application/json" class="sr-only" @change="onImportFile">' +
      `<div v-if="importState.open" class="modal-mask" @click.self="cancelImport">
        <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="import-title">
          <div class="modal-mark">导</div>
          <h3 id="import-title">恢复备份？</h3>
          <p class="modal-file">{{ importState.fileName }}</p>
          <dl class="import-summary">
            <div><dt>记录天数</dt><dd>{{ importState.days }} 天</dd></div>
            <div><dt>日期范围</dt><dd>{{ importState.range }}</dd></div>
            <div><dt>阶段测试</dt><dd>{{ importState.hasTests ? "有" : "无（保持空白）" }}</dd></div>
          </dl>
          <p class="modal-warning">确认后会用这个备份覆盖当前浏览器里的记录。如果当前数据还需要，请先取消并导出。</p>
          <div class="modal-actions"><button type="button" class="btn ghost" @click="cancelImport">取消</button><button type="button" class="btn primary" @click="confirmImport">确认恢复</button></div>
        </div>
      </div>` +
      `<div v-if="sync.modalOpen" class="modal-mask" @click.self="closeSyncModal">
        <div class="modal-card sync-modal" role="dialog" aria-modal="true" aria-labelledby="sync-title">
          <div class="modal-mark">云</div>
          <h3 id="sync-title">云同步 · GitHub 私有仓库</h3>
          <p class="modal-file">电脑、手机、平板用同一套设置；云端只存加密数据，GitHub 账号密码不会保存在这里。</p>
          <div class="sync-status-box" :class="sync.status">
            <span class="sync-dot"></span>
            <div><strong>{{ sync.enabled ? (sync.status === 'error' ? '同步异常' : (sync.busy ? '同步中…' : '已连接')) : '未连接' }}</strong><small>{{ sync.message || (sync.enabled && sync.lastSyncAt ? '上次同步 ' + sync.lastSyncAt : '填好下面的信息，点“连接并同步”') }}</small></div>
          </div>
          <div class="sync-form">
            <label class="field"><span>GitHub 用户名</span><input type="text" v-model="sync.owner" autocomplete="off" spellcheck="false" placeholder="fikongwilliam-cmd"></label>
            <label class="field"><span>同步私有仓库</span><input type="text" v-model="sync.repo" autocomplete="off" spellcheck="false" placeholder="restart-plan-sync"></label>
            <label class="field"><span>分支</span><input type="text" v-model="sync.branch" autocomplete="off" spellcheck="false" placeholder="main"></label>
            <label class="field"><span>Fine-grained Token</span><input type="password" v-model="sync.token" autocomplete="off" spellcheck="false" placeholder="github_pat_..."></label>
            <div class="field sync-code-field"><span>同步码（三台设备必须一致）</span><div class="sync-code-row"><input type="text" v-model="sync.code" autocomplete="off" spellcheck="false" placeholder="自己设一个，至少 10 位；或点右侧随机生成"><button type="button" class="btn ghost small" @click="generateSyncCode">随机生成</button></div></div>
          </div>
          <details class="sync-help">
            <summary>怎么创建私有仓库和 Token？</summary>
            <ol>
              <li>同步私有仓库已经建好：<code>fikongwilliam-cmd/restart-plan-sync</code>（上面已默认填好），里面只保存 <code>sync/health-data.json</code> 这个加密文件。</li>
              <li>打开 GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token。</li>
              <li>Repository access 选 Only select repositories，只勾选 <code>restart-plan-sync</code>；Permissions → Contents 设为 <strong>Read and write</strong>，Metadata 会自动设为只读。</li>
              <li>在这里填 Token，点“随机生成”或自己设一个同步码，然后点“连接并同步”。手机、平板填同一套 Token 和同步码即可。</li>
            </ol>
          </details>
          <p class="modal-warning">Token 和同步码只保存在这台设备的浏览器里。同步码请自己记牢：忘记后云端数据无法解密。不要把这个页面或 Token 发给别人。</p>
          <div class="modal-actions">
            <button v-if="sync.enabled" type="button" class="btn ghost disconnect-btn" @click="disconnectSync">断开同步</button>
            <button type="button" class="btn ghost" @click="closeSyncModal">关闭</button>
            <button v-if="sync.enabled" type="button" class="btn" @click="manualSync" :disabled="sync.busy">立即同步</button>
            <button type="button" class="btn primary" @click="connectSync" :disabled="sync.busy">{{ sync.enabled ? '重新连接' : '连接并同步' }}</button>
          </div>
        </div>
      </div>` +
      '<transition name="toast"><div v-if="toastState.msg" class="toast">{{ toastState.msg }}</div></transition>' +
      '</div>'
  };

  const app = createApp(App);
  app.component('ring', Ring);
  app.component('mini-bars', MiniBars);
  app.component('demo-canvas', DemoCanvas);
  app.component('demo-media', DemoMedia);
  app.component('exercise-card', ExerciseCard);
  app.component('drill-card', DrillCard);
  app.component('cardio-card', CardioCard);
  app.component('diet-view', DietView);
  app.component('body-view', BodyView);
  app.component('brain-view', BrainView);
  app.component('valorant-panel', ValorantPanel);
  app.mount('#app');
})();
