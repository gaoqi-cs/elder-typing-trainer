const app = document.querySelector('#app');
const homeTemplate = document.querySelector('#homeTemplate');
const homeButton = document.querySelector('#homeButton');
const soundButton = document.querySelector('#soundButton');

const modes = {
  nine: { name: '九键', hint: '先在九键上找拼音，再从候选字中选择。' },
  full: { name: '二十六键', hint: '按拼音中的字母顺序输入，再从候选字中选择。' }
};

const practiceTasks = [
  { target: '家', tip: '输入拼音 jia，然后选择“家”。' },
  { target: '你好', tip: '依次输入 ni 和 hao。' },
  { target: '记得吃药', tip: '慢慢输入，每完成一个字就检查一次。' },
  { target: '今天天气很好', tip: '遇到错字时，先删除错字再继续。' },
  { target: '我下午三点到家', tip: '文字和数字都要与题目一致。' }
];

const testTasks = [
  { title: '第一关 · 单字', target: '家人平安好', limit: 90 },
  { title: '第二关 · 生活词语', target: '按时吃药', limit: 90 },
  { title: '第三关 · 完整句子', target: '我今天感觉很好', limit: 120 },
  { title: '第四关 · 时间数字', target: '明天下午3点见', limit: 120 },
  { title: '第五关 · 家庭聊天', target: '我已经到家了，请放心', limit: 180 }
];

let state = { screen: 'home', mode: null, kind: null, index: 0, correct: 0, attempts: 0, startedAt: 0, timer: null };

function loadRecords() {
  try { return JSON.parse(localStorage.getItem('elderTypingRecords')) || {}; }
  catch { return {}; }
}

function saveRecord(mode, result) {
  const records = loadRecords();
  records[mode] = { ...result, date: new Date().toLocaleDateString('zh-CN') };
  localStorage.setItem('elderTypingRecords', JSON.stringify(records));
}

function speak(text) {
  if (window.AndroidTTS?.speak) {
    window.AndroidTTS.speak(text);
    return;
  }
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'zh-CN';
  utterance.rate = 0.82;
  speechSynthesis.speak(utterance);
}

function showHome() {
  clearInterval(state.timer);
  state = { ...state, screen: 'home', index: 0, timer: null };
  app.replaceChildren(homeTemplate.content.cloneNode(true));
  const records = loadRecords();
  const summary = document.querySelector('#savedSummary');
  const passed = Object.entries(records).filter(([, value]) => value.passed);
  summary.textContent = passed.length ? `已通过：${passed.map(([key]) => modes[key].name + '打字能力测试').join('、')}` : '还没有测试记录，从第一次练习开始吧。';
  document.querySelectorAll('[data-mode]').forEach(button => button.addEventListener('click', () => showMode(button.dataset.mode)));
}

function showMode(mode) {
  state.mode = mode;
  state.screen = 'mode';
  const record = loadRecords()[mode];
  app.innerHTML = `
    <section>
      <p class="eyebrow">${modes[mode].name}路线</p>
      <h1>先练习，再测试</h1>
      <p class="lead">练习没有时间限制。五项测试全部完成，即可获得能力证明。</p>
      <div class="path-actions">
        <article class="action-panel">
          <h2>基础练习</h2>
          <p>从单字到生活句子，随时可以重来。</p>
          <button class="primary" data-start="practice">开始练习</button>
        </article>
        <article class="action-panel">
          <h2>五关测试</h2>
          <p>${record ? `上次成绩：${record.correct}/5 关，${record.passed ? '已通过' : '需要再练习'}` : '测试输入、纠错和日常聊天能力。'}</p>
          <button class="secondary" data-start="test">参加测试</button>
        </article>
      </div>
    </section>`;
  document.querySelectorAll('[data-start]').forEach(button => button.addEventListener('click', () => startTasks(button.dataset.start)));
}

function startTasks(kind) {
  state = { ...state, screen: 'task', kind, index: 0, correct: 0, attempts: 0, startedAt: Date.now() };
  renderTask();
}

function renderTask() {
  clearInterval(state.timer);
  const tasks = state.kind === 'practice' ? practiceTasks : testTasks;
  const task = tasks[state.index];
  const title = state.kind === 'practice' ? `练习 ${state.index + 1}` : task.title;
  app.innerHTML = `
    <section>
      <div class="progress-row"><span>${title}</span><span>${state.index + 1} / ${tasks.length}</span></div>
      <div class="progress"><span style="width:${((state.index + 1) / tasks.length) * 100}%"></span></div>
      <div class="task">
        <p class="task-label">请在下面输入</p>
        <div class="target" id="currentTarget">${task.target}</div>
        <input class="typing-input" id="typingInput" type="text" inputmode="text" autocomplete="off" aria-label="在这里输入题目文字">
        <div class="feedback" id="feedback"></div>
        ${state.kind === 'practice' ? `<div class="tip">提示：${task.tip} ${modes[state.mode].hint}</div>` : `<div class="tip" id="timerText">本关剩余时间：${task.limit} 秒</div>`}
        <div class="task-actions">
          <button class="primary" id="checkButton">完成了，检查</button>
          ${state.kind === 'practice' ? '<button class="secondary" id="skipButton">跳过这一题</button>' : ''}
        </div>
      </div>
    </section>`;
  const input = document.querySelector('#typingInput');
  input.focus();
  document.querySelector('#checkButton').addEventListener('click', checkAnswer);
  input.addEventListener('keydown', event => { if (event.key === 'Enter') checkAnswer(); });
  document.querySelector('#skipButton')?.addEventListener('click', nextTask);
  if (state.kind === 'test') startTimer(task.limit);
  speak(`请输入，${task.target}`);
}

function startTimer(seconds) {
  let left = seconds;
  state.timer = setInterval(() => {
    left -= 1;
    const timerText = document.querySelector('#timerText');
    if (timerText) timerText.textContent = `本关剩余时间：${left} 秒`;
    if (left <= 0) {
      clearInterval(state.timer);
      state.attempts += 1;
      showFeedback('时间到了，这一关先记为未通过。', false, true);
    }
  }, 1000);
}

function checkAnswer() {
  const tasks = state.kind === 'practice' ? practiceTasks : testTasks;
  const input = document.querySelector('#typingInput');
  const value = input.value.trim();
  const correct = value === tasks[state.index].target;
  state.attempts += 1;
  if (correct) {
    clearInterval(state.timer);
    state.correct += 1;
    showFeedback('输入正确，做得很好。', true, true);
  } else {
    showFeedback(value ? '有些文字不一样，请对照题目修改。' : '还没有输入内容，请先试一试。', false, false);
    input.focus();
  }
}

function showFeedback(message, good, advance) {
  const feedback = document.querySelector('#feedback');
  feedback.textContent = message;
  feedback.className = `feedback ${good ? 'good' : 'bad'}`;
  speak(message);
  if (advance) {
    document.querySelector('#checkButton').disabled = true;
    setTimeout(nextTask, 1100);
  }
}

function nextTask() {
  const tasks = state.kind === 'practice' ? practiceTasks : testTasks;
  state.index += 1;
  if (state.index >= tasks.length) showResult(); else renderTask();
}

function showResult() {
  clearInterval(state.timer);
  const total = 5;
  const elapsed = Math.max(1, Math.round((Date.now() - state.startedAt) / 1000));
  const passed = state.kind === 'test' && state.correct === total;
  if (state.kind === 'test') saveRecord(state.mode, { correct: state.correct, total, passed, elapsed });
  app.innerHTML = `
    <section class="result">
      <div class="result-mark">${passed || state.kind === 'practice' ? '✓' : state.correct}</div>
      <h1>${state.kind === 'practice' ? '本轮练习完成' : passed ? '五关全部通过' : '已经完成测试'}</h1>
      <p class="lead">${state.kind === 'practice' ? '可以继续练习，也可以参加正式测试。' : passed ? `你已经具备使用${modes[state.mode].name}完成日常打字的基础能力。` : '没有通过的题目可以再练习，熟悉后重新测试。'}</p>
      <div class="stats">
        <div class="stat"><strong>${state.correct}/5</strong><span>正确题数</span></div>
        <div class="stat"><strong>${elapsed}秒</strong><span>本次用时</span></div>
        <div class="stat"><strong>${state.attempts}</strong><span>检查次数</span></div>
      </div>
      ${passed ? `<div class="certificate"><span>安心打字能力证明</span><strong>${modes[state.mode].name}日常打字能力</strong><small>${new Date().toLocaleDateString('zh-CN')} 通过</small></div>` : ''}
      <div class="task-actions">
        <button class="primary" id="againButton">${passed ? '再练习一次' : '重新练习'}</button>
        <button class="secondary" id="modeButton">返回选择</button>
      </div>
    </section>`;
  document.querySelector('#againButton').addEventListener('click', () => startTasks(passed ? 'practice' : state.kind));
  document.querySelector('#modeButton').addEventListener('click', () => showMode(state.mode));
  speak(document.querySelector('.result h1').textContent);
}

homeButton.addEventListener('click', showHome);
soundButton.addEventListener('click', () => {
  const target = document.querySelector('#currentTarget');
  speak(target ? `请输入，${target.textContent}` : '安心打字，长辈打字练习');
});

showHome();
