/**
 * Banker's Algorithm — Visual Simulator
 * Safety Algorithm + Resource Request Algorithm
 */

// ==================== STATE ====================
const state = {
    numProcesses: 5,
    numResources: 3,
    allocation: [],
    max: [],
    available: [],
    need: [],
    safeSequence: [],
    isSafe: false,
};

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

// ==================== THEME ====================
function initTheme() {
    const saved = localStorage.getItem('banker-theme');
    if (saved) document.documentElement.setAttribute('data-theme', saved);
}
function toggleTheme() {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('banker-theme', next);
}

// ==================== NAVIGATION ====================
function initNavigation() {
    document.addEventListener('click', (e) => {
        const link = e.target.closest('[data-page]');
        if (!link) return;
        e.preventDefault();
        navigateTo(link.getAttribute('data-page'));
    });
    $('#mobileMenuBtn').addEventListener('click', () => $('#mobileMenu').classList.toggle('open'));
    window.addEventListener('hashchange', () => navigateTo(window.location.hash.replace('#', '') || 'home', false));
    navigateTo(window.location.hash.replace('#', '') || 'home', false);
}

function navigateTo(pageId, updateHash = true) {
    $$('.page').forEach((p) => p.classList.remove('active'));
    const target = $(`#${pageId}`);
    if (target) { target.classList.add('active'); target.style.animation = 'none'; target.offsetHeight; target.style.animation = ''; }
    $$('.nav-link').forEach((l) => l.classList.toggle('active', l.getAttribute('data-page') === pageId));
    $$('.mobile-link').forEach((l) => l.classList.toggle('active', l.getAttribute('data-page') === pageId));
    $('#mobileMenu').classList.remove('open');
    if (updateHash) history.pushState(null, '', `#${pageId}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });

    // Rebuild config panels when navigating to algorithm pages
    if (pageId === 'safety') buildConfigPanel('safetyConfig', 'safety');
    if (pageId === 'request') { buildConfigPanel('requestConfig', 'request'); buildRequestExtras(); }
}

// ==================== HELPERS ====================
function resLabels(count) {
    return Array.from({ length: count }, (_, i) => String.fromCharCode(65 + i));
}
function resizeMatrix(m) {
    while (m.length < state.numProcesses) m.push(new Array(state.numResources).fill(0));
    m.length = state.numProcesses;
    for (let i = 0; i < state.numProcesses; i++) {
        if (!Array.isArray(m[i])) m[i] = new Array(state.numResources).fill(0);
        while (m[i].length < state.numResources) m[i].push(0);
        m[i].length = state.numResources;
    }
}
function resizeAvailable() {
    while (state.available.length < state.numResources) state.available.push(0);
    state.available.length = state.numResources;
}
function ensureState() {
    resizeMatrix(state.allocation);
    resizeMatrix(state.max);
    resizeAvailable();
}

// ==================== CONFIG PANEL BUILDER ====================
function buildConfigPanel(containerId, pageId) {
    ensureState();
    const c = document.getElementById(containerId);
    const labels = resLabels(state.numResources);

    // Build available inputs
    const availHTML = labels.map((l, i) =>
        `<div class="avail-input-group"><span class="avail-label">${l}</span>
     <input type="number" class="avail-input" data-page="${pageId}" data-index="${i}" value="${state.available[i]}" min="0" max="99"></div>`
    ).join('');

    // Build matrix table
    function matrixHTML(name, matrix) {
        let h = `<thead><tr><th>Process</th>${labels.map(l => `<th>${l}</th>`).join('')}</tr></thead><tbody>`;
        for (let i = 0; i < state.numProcesses; i++) {
            h += `<tr><td>P${i}</td>`;
            for (let j = 0; j < state.numResources; j++) {
                h += `<td><input type="number" data-page="${pageId}" data-matrix="${name}" data-row="${i}" data-col="${j}" value="${matrix[i][j]}" min="0" max="99"></td>`;
            }
            h += '</tr>';
        }
        return h + '</tbody>';
    }

    c.innerHTML = `
    <div class="panel-header">
      <h2><span class="material-icons-round">tune</span> Configuration</h2>
      <div class="panel-actions">
        <button class="btn btn-sm btn-ghost" onclick="loadExample('${pageId}')"><span class="material-icons-round">dataset</span> Example</button>
        <button class="btn btn-sm btn-ghost" onclick="randomData('${pageId}')"><span class="material-icons-round">casino</span> Random</button>
        <button class="btn btn-sm btn-ghost" onclick="clearData('${pageId}')"><span class="material-icons-round">clear_all</span> Clear</button>
      </div>
    </div>
    <div class="config-row">
      <div class="config-field">
        <label><span class="material-icons-round">memory</span> Processes (P)</label>
        <div class="number-input">
          <button class="num-btn" onclick="changeCount('P',-1,'${pageId}')">−</button>
          <input type="number" id="${pageId}-numP" value="${state.numProcesses}" min="1" max="15" onchange="updateCount('${pageId}')">
          <button class="num-btn" onclick="changeCount('P',1,'${pageId}')">+</button>
        </div>
      </div>
      <div class="config-field">
        <label><span class="material-icons-round">storage</span> Resource Types (R)</label>
        <div class="number-input">
          <button class="num-btn" onclick="changeCount('R',-1,'${pageId}')">−</button>
          <input type="number" id="${pageId}-numR" value="${state.numResources}" min="1" max="10" onchange="updateCount('${pageId}')">
          <button class="num-btn" onclick="changeCount('R',1,'${pageId}')">+</button>
        </div>
      </div>
    </div>
    <div class="matrix-section">
      <h3 class="matrix-title"><span class="material-icons-round">inventory_2</span> Available Resources
        <span class="tooltip-trigger" data-tooltip="Currently available instances of each resource type."><span class="material-icons-round">info</span></span></h3>
      <div class="available-container">${availHTML}</div>
    </div>
    <div class="matrix-section">
      <h3 class="matrix-title"><span class="material-icons-round">grid_on</span> Allocation Matrix
        <span class="tooltip-trigger" data-tooltip="Resources currently allocated to each process."><span class="material-icons-round">info</span></span></h3>
      <div class="table-wrapper"><table class="matrix-table">${matrixHTML('allocation', state.allocation)}</table></div>
    </div>
    <div class="matrix-section">
      <h3 class="matrix-title"><span class="material-icons-round">grid_on</span> Maximum Matrix
        <span class="tooltip-trigger" data-tooltip="Maximum resources each process may request."><span class="material-icons-round">info</span></span></h3>
      <div class="table-wrapper"><table class="matrix-table">${matrixHTML('max', state.max)}</table></div>
    </div>`;
}

function buildRequestExtras() {
    const sel = $('#requestProcess');
    sel.innerHTML = '';
    for (let i = 0; i < state.numProcesses; i++) {
        sel.innerHTML += `<option value="${i}">P${i}</option>`;
    }
    const labels = resLabels(state.numResources);
    const rv = $('#requestVectorContainer');
    rv.innerHTML = labels.map((l, i) =>
        `<div class="avail-input-group"><span class="avail-label">${l}</span>
     <input type="number" class="avail-input request-vec-input" data-index="${i}" value="0" min="0" max="99"></div>`
    ).join('');
}

// ==================== INPUT READING ====================
function readInputsFrom(pageId) {
    document.querySelectorAll(`.avail-input[data-page="${pageId}"]`).forEach(inp => {
        state.available[parseInt(inp.dataset.index)] = parseInt(inp.value) || 0;
    });
    document.querySelectorAll(`input[data-page="${pageId}"][data-matrix="allocation"]`).forEach(inp => {
        const r = parseInt(inp.dataset.row), c = parseInt(inp.dataset.col);
        if (!state.allocation[r]) state.allocation[r] = [];
        state.allocation[r][c] = parseInt(inp.value) || 0;
    });
    document.querySelectorAll(`input[data-page="${pageId}"][data-matrix="max"]`).forEach(inp => {
        const r = parseInt(inp.dataset.row), c = parseInt(inp.dataset.col);
        if (!state.max[r]) state.max[r] = [];
        state.max[r][c] = parseInt(inp.value) || 0;
    });
}

// ==================== COUNT CONTROLS ====================
function changeCount(type, delta, pageId) {
    readInputsFrom(pageId);
    if (type === 'P') state.numProcesses = Math.max(1, Math.min(15, state.numProcesses + delta));
    else state.numResources = Math.max(1, Math.min(10, state.numResources + delta));
    ensureState();
    buildConfigPanel(pageId === 'safety' ? 'safetyConfig' : 'requestConfig', pageId);
    if (pageId === 'request') buildRequestExtras();
    hideResults(pageId);
}
function updateCount(pageId) {
    readInputsFrom(pageId);
    const pVal = parseInt($(`#${pageId}-numP`).value) || 1;
    const rVal = parseInt($(`#${pageId}-numR`).value) || 1;
    state.numProcesses = Math.max(1, Math.min(15, pVal));
    state.numResources = Math.max(1, Math.min(10, rVal));
    ensureState();
    buildConfigPanel(pageId === 'safety' ? 'safetyConfig' : 'requestConfig', pageId);
    if (pageId === 'request') buildRequestExtras();
    hideResults(pageId);
}

// ==================== DATA PRESETS ====================
function loadExample(pageId) {
    state.numProcesses = 5; state.numResources = 3;
    state.allocation = [[0, 1, 0], [2, 0, 0], [3, 0, 2], [2, 1, 1], [0, 0, 2]];
    state.max = [[7, 5, 3], [3, 2, 2], [9, 0, 2], [2, 2, 2], [4, 3, 3]];
    state.available = [3, 3, 2];
    buildConfigPanel(pageId === 'safety' ? 'safetyConfig' : 'requestConfig', pageId);
    if (pageId === 'request') {
        buildRequestExtras();
        // Set example request: P1 requests [1, 0, 2]
        setTimeout(() => {
            $('#requestProcess').value = '1';
            const vecInputs = $$('.request-vec-input');
            if (vecInputs[0]) vecInputs[0].value = 1;
            if (vecInputs[1]) vecInputs[1].value = 0;
            if (vecInputs[2]) vecInputs[2].value = 2;
        }, 50);
    }
    hideResults(pageId);
}
function randomData(pageId) {
    const p = state.numProcesses, r = state.numResources;
    state.available = Array.from({ length: r }, () => Math.floor(Math.random() * 8) + 1);
    state.allocation = []; state.max = [];
    for (let i = 0; i < p; i++) {
        state.allocation[i] = []; state.max[i] = [];
        for (let j = 0; j < r; j++) { const mx = Math.floor(Math.random() * 10) + 1; state.max[i][j] = mx; state.allocation[i][j] = Math.floor(Math.random() * (mx + 1)); }
    }
    buildConfigPanel(pageId === 'safety' ? 'safetyConfig' : 'requestConfig', pageId);
    if (pageId === 'request') buildRequestExtras();
    hideResults(pageId);
}
function clearData(pageId) {
    state.allocation = []; state.max = []; state.available = [];
    ensureState();
    buildConfigPanel(pageId === 'safety' ? 'safetyConfig' : 'requestConfig', pageId);
    if (pageId === 'request') buildRequestExtras();
    hideResults(pageId);
}
function hideResults(pageId) {
    const panel = $(pageId === 'safety' ? '#safetyResults' : '#requestResults');
    if (panel) panel.style.display = 'none';
}

// ==================== VALIDATION ====================
function validate() {
    for (let i = 0; i < state.numProcesses; i++)
        for (let j = 0; j < state.numResources; j++) {
            if (state.allocation[i][j] > state.max[i][j])
                return `Allocation[P${i}][${String.fromCharCode(65 + j)}] = ${state.allocation[i][j]} exceeds Max = ${state.max[i][j]}`;
            if (state.allocation[i][j] < 0 || state.max[i][j] < 0) return 'Negative values not allowed.';
        }
    for (let j = 0; j < state.numResources; j++) if (state.available[j] < 0) return 'Available must be non-negative.';
    return null;
}

function computeNeed() {
    state.need = [];
    for (let i = 0; i < state.numProcesses; i++) {
        state.need[i] = [];
        for (let j = 0; j < state.numResources; j++)
            state.need[i][j] = state.max[i][j] - state.allocation[i][j];
    }
}

// ==================== SAFETY ALGORITHM (DETAILED) ====================
function runSafetyDetailed(availOverride, allocOverride, needOverride) {
    const n = state.numProcesses, m = state.numResources;
    const avail = availOverride || [...state.available];
    const alloc = allocOverride || state.allocation.map(r => [...r]);
    const need = needOverride || state.need.map(r => [...r]);
    const work = [...avail];
    const finish = new Array(n).fill(false);
    const safeSeq = [];
    const steps = [];

    // Step 1: Init
    steps.push({ type: 'init', stepNum: 1, m, n, work: [...work], finish: [...finish] });

    let stepNum = 2;
    let found = true;
    while (found && safeSeq.length < n) {
        found = false;
        for (let i = 0; i < n; i++) {
            if (finish[i]) continue;
            let canExec = true;
            for (let j = 0; j < m; j++) { if (need[i][j] > work[j]) { canExec = false; break; } }

            const stepData = {
                type: 'check', stepNum: stepNum++, processIndex: i,
                need: [...need[i]], work: [...work], finishVal: finish[i], canExec
            };

            if (canExec) {
                const oldWork = [...work];
                for (let j = 0; j < m; j++) work[j] += alloc[i][j];
                finish[i] = true;
                safeSeq.push(i);
                found = true;
                stepData.oldWork = oldWork;
                stepData.allocRow = [...alloc[i]];
                stepData.newWork = [...work];
                stepData.newFinish = [...finish];
            }
            steps.push(stepData);
            if (canExec) break;
        }
    }

    const isSafe = safeSeq.length === n;
    steps.push({ type: 'result', stepNum, isSafe, safeSeq: [...safeSeq], finalWork: [...work], finalFinish: [...finish] });

    return { steps, safeSeq, isSafe };
}

// ==================== RENDER DETAIL STEPS ====================
function renderDetailSteps(steps) {
    const m = state.numResources, n = state.numProcesses;
    const labels = resLabels(m);
    let html = '';

    for (const s of steps) {
        if (s.type === 'init') {
            html += `<div class="step-table-card step-init"><table class="step-detail-table"><tbody>
        <tr class="step-header-row"><td class="step-num-cell">Step ${s.stepNum}</td><td colspan="${Math.max(m, n)}" class="step-meta-cell">m=${s.m} , n=${s.n}</td></tr>
        <tr class="step-desc-row"><td colspan="${Math.max(m, n) + 1}">Work = Available</td></tr>
        <tr><td class="step-label-cell">Work =</td>${s.work.map(v => `<td class="step-val-cell">${v}</td>`).join('')}${m < n ? `<td colspan="${n - m}"></td>` : ''}</tr>
        <tr><td class="step-label-cell">Process</td>${Array.from({ length: n }, (_, i) => `<td class="step-val-cell">${i}</td>`).join('')}${n < m ? `<td colspan="${m - n}"></td>` : ''}</tr>
        <tr><td class="step-label-cell">Finish=</td>${s.finish.map(v => `<td class="step-val-cell ${v ? 'val-true' : 'val-false'}">${v}</td>`).join('')}${n < m ? `<td colspan="${m - n}"></td>` : ''}</tr>
      </tbody></table></div>`;

        } else if (s.type === 'check') {
            const comp = s.canExec ? '≤' : '>';
            const needStr = s.need.join(', ');
            const workStr = s.work.join(', ');
            const cardClass = s.canExec ? 'step-success' : 'step-wait';
            let extra = '';
            if (s.canExec) {
                extra = `
          <tr class="step-newwork-row"><td class="step-label-cell">New Work=</td>${s.newWork.map(v => `<td class="step-val-cell val-highlight">${v}</td>`).join('')}</tr>
          <tr><td colspan="${m + 1}" class="step-info-cell">Work = [${s.oldWork.join(', ')}] + Allocation[P${s.processIndex}] = [${s.allocRow.join(', ')}] = [${s.newWork.join(', ')}]</td></tr>
          <tr><td colspan="${m + 1}" class="step-info-cell">Finish[${s.processIndex}] = <span class="val-true">true</span></td></tr>`;
            }
            html += `<div class="step-table-card ${cardClass}"><table class="step-detail-table"><tbody>
        <tr class="step-header-row"><td class="step-num-cell">Step ${s.stepNum}</td><td class="step-process-cell">P${s.processIndex}</td><td colspan="${m - 1}" class="step-meta-cell">for i=${s.processIndex}</td></tr>
        <tr><td class="step-label-cell">Need${s.processIndex}=</td>${s.need.map(v => `<td class="step-val-cell">${v}</td>`).join('')}</tr>
        <tr><td colspan="${m + 1}" class="step-compare-cell">${needStr} ${comp} ${workStr}</td></tr>
        <tr><td colspan="${m + 1}" class="step-info-cell">Finish[${s.processIndex}] = ${s.finishVal} and Need${s.processIndex} ${comp} Work</td></tr>
        <tr><td colspan="${m + 1}" class="step-result-cell ${s.canExec ? 'result-can' : 'result-wait'}">${s.canExec ? `P${s.processIndex} executes ✓` : `P${s.processIndex} must wait`}</td></tr>
        ${extra}
      </tbody></table></div>`;

        } else if (s.type === 'result') {
            const cls = s.isSafe ? 'step-result-safe' : 'step-result-unsafe';
            html += `<div class="step-table-card ${cls}"><table class="step-detail-table"><tbody>
        <tr><td colspan="${m + 1}" class="step-final-cell ${s.isSafe ? 'final-safe' : 'final-unsafe'}">
          ${s.isSafe ? '✓ System is in a SAFE STATE' : '✗ System is in an UNSAFE STATE — Deadlock may occur'}
        </td></tr>
        ${s.isSafe ? `<tr><td colspan="${m + 1}" class="step-seq-cell">Safe Sequence: ${s.safeSeq.map(p => `P${p}`).join(' → ')}</td></tr>` :
                    `<tr><td colspan="${m + 1}" class="step-info-cell">No safe sequence exists. Not all processes can complete.</td></tr>`}
      </tbody></table></div>`;
        }
    }
    return html;
}

// ==================== NEED MATRIX TABLE ====================
function renderNeedTable() {
    const labels = resLabels(state.numResources);
    let h = `<table class="matrix-table result-table"><thead><tr><th>Process</th>${labels.map(l => `<th>${l}</th>`).join('')}</tr></thead><tbody>`;
    for (let i = 0; i < state.numProcesses; i++) {
        h += `<tr><td>P${i}</td>${state.need[i].map(v => `<td>${v}</td>`).join('')}</tr>`;
    }
    return h + '</tbody></table>';
}

// ==================== RUN SAFETY ALGORITHM ====================
function runSafety() {
    readInputsFrom('safety');
    const err = validate();
    if (err) { showError(err); return; }
    computeNeed();
    const { steps, safeSeq, isSafe } = runSafetyDetailed();

    const panel = $('#safetyResults');
    panel.style.display = 'flex';
    panel.innerHTML = `
    <div class="state-banner ${isSafe ? 'safe' : 'unsafe'}">
      <span class="material-icons-round state-icon">${isSafe ? 'check_circle' : 'cancel'}</span>
      <div class="state-label">${isSafe ? 'Safe State' : 'Unsafe State'}</div>
      ${isSafe ? `<div class="state-seq">${safeSeq.map(p => `P${p}`).join(' → ')}</div>` : '<div class="state-seq" style="color:var(--danger)">No safe sequence exists</div>'}
    </div>
    <div class="result-card">
      <div class="result-section-header"><span class="material-icons-round">functions</span> Need Matrix <span class="badge badge-info">Need = Max − Allocation</span></div>
      <div class="table-wrapper">${renderNeedTable()}</div>
    </div>
    <div class="result-card">
      <div class="result-section-header"><span class="material-icons-round">list_alt</span> Step-by-Step Execution</div>
      <div class="detail-steps-container">${renderDetailSteps(steps)}</div>
    </div>
    <div class="export-btn-row">
      <button class="btn btn-ghost" onclick="exportPDF('safety')"><span class="material-icons-round">picture_as_pdf</span> Export PDF</button>
    </div>`;

    setTimeout(() => panel.scrollIntoView({ behavior: 'smooth', block: 'start' }), 200);
}

// ==================== RESOURCE REQUEST ALGORITHM ====================
function runRequest() {
    readInputsFrom('request');
    const err = validate();
    if (err) { showError(err); return; }
    computeNeed();

    const pi = parseInt($('#requestProcess').value);
    const request = [];
    $$('.request-vec-input').forEach(inp => { request[parseInt(inp.dataset.index)] = parseInt(inp.value) || 0; });

    const m = state.numResources;
    const labels = resLabels(m);
    const panel = $('#requestResults');
    let resultHTML = '';

    // Step 1: Check Request ≤ Need[pi]
    let reqLeqNeed = true;
    for (let j = 0; j < m; j++) { if (request[j] > state.need[pi][j]) { reqLeqNeed = false; break; } }

    resultHTML += `<div class="result-card">
    <div class="result-section-header"><span class="material-icons-round">checklist</span> Step 1: Check Request ≤ Need[P${pi}]</div>
    <div class="step-table-card ${reqLeqNeed ? 'step-success' : 'step-fail'}"><table class="step-detail-table"><tbody>
      <tr><td class="step-label-cell">Request =</td>${request.map(v => `<td class="step-val-cell">${v}</td>`).join('')}</tr>
      <tr><td class="step-label-cell">Need[P${pi}]=</td>${state.need[pi].map(v => `<td class="step-val-cell">${v}</td>`).join('')}</tr>
      <tr><td colspan="${m + 1}" class="step-compare-cell">[${request.join(', ')}] ${reqLeqNeed ? '≤' : '>'} [${state.need[pi].join(', ')}]</td></tr>
      <tr><td colspan="${m + 1}" class="step-result-cell ${reqLeqNeed ? 'result-can' : 'result-error'}">${reqLeqNeed ? '✓ Request is within maximum claim' : '✗ ERROR: Process has exceeded its maximum claim!'}</td></tr>
    </tbody></table></div></div>`;

    if (!reqLeqNeed) {
        resultHTML = `<div class="state-banner denied"><span class="material-icons-round state-icon">cancel</span><div class="state-label">Request Denied</div><div class="state-seq" style="color:var(--danger)">Process P${pi} exceeded its maximum claim</div></div>` + resultHTML;
        panel.innerHTML = resultHTML; panel.style.display = 'flex';
        setTimeout(() => panel.scrollIntoView({ behavior: 'smooth', block: 'start' }), 200);
        return;
    }

    // Step 2: Check Request ≤ Available
    let reqLeqAvail = true;
    for (let j = 0; j < m; j++) { if (request[j] > state.available[j]) { reqLeqAvail = false; break; } }

    resultHTML += `<div class="result-card">
    <div class="result-section-header"><span class="material-icons-round">checklist</span> Step 2: Check Request ≤ Available</div>
    <div class="step-table-card ${reqLeqAvail ? 'step-success' : 'step-wait'}"><table class="step-detail-table"><tbody>
      <tr><td class="step-label-cell">Request =</td>${request.map(v => `<td class="step-val-cell">${v}</td>`).join('')}</tr>
      <tr><td class="step-label-cell">Available=</td>${state.available.map(v => `<td class="step-val-cell">${v}</td>`).join('')}</tr>
      <tr><td colspan="${m + 1}" class="step-compare-cell">[${request.join(', ')}] ${reqLeqAvail ? '≤' : '>'} [${state.available.join(', ')}]</td></tr>
      <tr><td colspan="${m + 1}" class="step-result-cell ${reqLeqAvail ? 'result-can' : 'result-wait'}">${reqLeqAvail ? '✓ Resources are available' : '⏳ P' + pi + ' must WAIT — resources not available'}</td></tr>
    </tbody></table></div></div>`;

    if (!reqLeqAvail) {
        resultHTML = `<div class="state-banner denied"><span class="material-icons-round state-icon">hourglass_empty</span><div class="state-label">Process Must Wait</div><div class="state-seq" style="color:var(--warning)">Resources not currently available for P${pi}</div></div>` + resultHTML;
        panel.innerHTML = resultHTML; panel.style.display = 'flex';
        setTimeout(() => panel.scrollIntoView({ behavior: 'smooth', block: 'start' }), 200);
        return;
    }

    // Step 3: Pretend to allocate
    const newAvail = state.available.map((v, j) => v - request[j]);
    const newAlloc = state.allocation.map(r => [...r]);
    newAlloc[pi] = newAlloc[pi].map((v, j) => v + request[j]);
    const newNeed = state.need.map(r => [...r]);
    newNeed[pi] = newNeed[pi].map((v, j) => v - request[j]);

    resultHTML += `<div class="result-card">
    <div class="result-section-header"><span class="material-icons-round">swap_horiz</span> Step 3: Pretend to Allocate</div>
    <div class="step-table-card step-init"><table class="step-detail-table"><tbody>
      <tr class="step-desc-row"><td colspan="${m + 1}">Available = Available − Request</td></tr>
      <tr><td class="step-label-cell">New Available=</td>${newAvail.map(v => `<td class="step-val-cell val-highlight">${v}</td>`).join('')}</tr>
      <tr class="step-desc-row"><td colspan="${m + 1}">Allocation[P${pi}] = Allocation[P${pi}] + Request</td></tr>
      <tr><td class="step-label-cell">New Alloc[P${pi}]=</td>${newAlloc[pi].map(v => `<td class="step-val-cell val-highlight">${v}</td>`).join('')}</tr>
      <tr class="step-desc-row"><td colspan="${m + 1}">Need[P${pi}] = Need[P${pi}] − Request</td></tr>
      <tr><td class="step-label-cell">New Need[P${pi}]=</td>${newNeed[pi].map(v => `<td class="step-val-cell val-highlight">${v}</td>`).join('')}</tr>
    </tbody></table></div></div>`;

    // Step 4: Run safety algorithm on new state
    const { steps, safeSeq, isSafe } = runSafetyDetailed(newAvail, newAlloc, newNeed);

    resultHTML += `<div class="result-card">
    <div class="result-section-header"><span class="material-icons-round">verified_user</span> Step 4: Run Safety Algorithm on New State</div>
    <div class="detail-steps-container">${renderDetailSteps(steps)}</div></div>`;

    // Final verdict
    const verdict = isSafe ? 'granted' : 'denied';
    resultHTML = `<div class="state-banner ${verdict}">
    <span class="material-icons-round state-icon">${isSafe ? 'check_circle' : 'cancel'}</span>
    <div class="state-label">Request ${isSafe ? 'Granted' : 'Denied'}</div>
    <div class="state-seq" style="color:${isSafe ? 'var(--success)' : 'var(--danger)'}">${isSafe ? `New state is safe. Sequence: ${safeSeq.map(p => 'P' + p).join(' → ')}` : 'New state is UNSAFE — request cannot be granted'}</div>
  </div>` + resultHTML;

    resultHTML += `<div class="export-btn-row"><button class="btn btn-ghost" onclick="exportPDF('request')"><span class="material-icons-round">picture_as_pdf</span> Export PDF</button></div>`;

    panel.innerHTML = resultHTML;
    panel.style.display = 'flex';
    setTimeout(() => panel.scrollIntoView({ behavior: 'smooth', block: 'start' }), 200);
}

// ==================== PDF EXPORT ====================
function exportPDF(pageId) {
    const resultPanel = $(pageId === 'safety' ? '#safetyResults' : '#requestResults');
    const content = resultPanel ? resultPanel.innerHTML : '';
    const w = window.open('', '_blank');
    w.document.write(`<!DOCTYPE html><html><head><title>Banker's Algorithm — ${pageId === 'safety' ? 'Safety' : 'Resource Request'} Results</title>
    <style>body{font-family:'Segoe UI',Arial,sans-serif;padding:40px;color:#1a1a2e;max-width:900px;margin:0 auto}
    h1{color:#4361ee;margin-bottom:4px}table{border-collapse:collapse;margin:12px 0;width:100%}
    td,th{border:1px solid #ddd;padding:8px 12px;text-align:center;font-size:14px}th{background:#f0f4ff;color:#4361ee}
    .step-table-card{margin:10px 0;border:2px solid #ddd;border-radius:8px;overflow:hidden}
    .step-header-row td{background:#f0f4ff;font-weight:bold}.step-num-cell{color:#4361ee}
    .step-process-cell{color:#22c55e}.result-can{background:#dcfce7;color:#16a34a}.result-wait{background:#fef3c7;color:#d97706}
    .result-error{background:#fee2e2;color:#dc2626}.val-highlight{color:#4361ee;font-weight:bold}
    .val-true{color:#22c55e}.val-false{color:#ef4444}.step-desc-row td{background:#f8fafc;text-align:center;font-weight:600}
    .step-newwork-row td{background:#f0fdf4}.state-banner{text-align:center;padding:20px;border:2px solid;border-radius:12px;margin-bottom:20px}
    .final-safe{color:#22c55e;font-size:18px;font-weight:800}.final-unsafe{color:#ef4444;font-size:18px;font-weight:800}
    .step-seq-cell{color:#4361ee;font-weight:700;font-size:16px}
    .badge{display:inline-block;padding:2px 10px;background:#e0e7ff;color:#4361ee;border-radius:12px;font-size:12px;font-weight:600}
    .footer{margin-top:40px;font-size:12px;color:#888;border-top:1px solid #ddd;padding-top:10px}</style></head><body>
    <h1>Banker's Algorithm — ${pageId === 'safety' ? 'Safety Algorithm' : 'Resource Request Algorithm'} Results</h1>
    <p style="color:#666">Generated on ${new Date().toLocaleString()}</p>${content}
    <div class="footer">Banker's Algorithm Visual Simulator — Exported Report</div></body></html>`);
    w.document.close(); w.focus(); setTimeout(() => w.print(), 500);
}

// ==================== TOOLTIPS ====================
function initTooltips() {
    const tip = $('#tooltip');
    document.addEventListener('mouseover', e => {
        const t = e.target.closest('.tooltip-trigger');
        if (!t) return;
        const rect = t.getBoundingClientRect();
        tip.textContent = t.getAttribute('data-tooltip');
        tip.classList.add('visible');
        tip.style.left = `${rect.left + rect.width / 2 - 140}px`;
        tip.style.top = `${rect.bottom + 8}px`;
    });
    document.addEventListener('mouseout', e => { if (e.target.closest('.tooltip-trigger')) tip.classList.remove('visible'); });
}

// ==================== ERROR TOAST ====================
function showError(msg) {
    const toast = document.createElement('div');
    toast.style.cssText = 'position:fixed;bottom:30px;left:50%;transform:translateX(-50%);background:var(--danger);color:#fff;padding:14px 28px;border-radius:12px;font-size:0.9rem;font-weight:600;z-index:9999;box-shadow:0 8px 30px rgba(239,68,68,0.4);max-width:90vw;text-align:center;animation:slideUpFade 0.3s ease';
    toast.textContent = `⚠ ${msg}`;
    document.body.appendChild(toast);
    setTimeout(() => { toast.style.opacity = '0'; toast.style.transition = 'opacity 0.3s'; setTimeout(() => toast.remove(), 300); }, 3500);
}

// ==================== INIT ====================
function init() {
    initTheme();
    initNavigation();
    initTooltips();
    $('#themeToggle').addEventListener('click', toggleTheme);
    $('#runSafetyBtn').addEventListener('click', runSafety);
    $('#runRequestBtn').addEventListener('click', runRequest);
    if ($('#tryExampleSafety')) $('#tryExampleSafety').addEventListener('click', () => setTimeout(() => loadExample('safety'), 300));
    if ($('#tryExampleRequest')) $('#tryExampleRequest').addEventListener('click', () => setTimeout(() => loadExample('request'), 300));
}
document.addEventListener('DOMContentLoaded', init);
