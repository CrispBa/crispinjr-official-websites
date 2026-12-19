
    const APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbyB4TOszZzbiljGdN9WXvSzqwqJlMjsvsYUotIubERrDVY3lSkS6EBax1rNb15e96Hl/exec";


let globalData = {};
let chartInstance = null;

async function unlockDashboard() {
  const input = document.getElementById('adminPassword');
  const errorDiv = document.getElementById('errorMsg');
  const btn = document.getElementById('unlockBtn');
  const password = input.value.trim();
  if (!password) { errorDiv.textContent = 'Please enter your PIN'; errorDiv.classList.add('show'); return; }
  const originalBtnText = btn.innerHTML;
  btn.innerHTML = `<div class="spinner" style="width:18px;height:18px;border-width:2px;margin:0"></div> Verifying...`;
  btn.disabled = true;
  try {
    const result = await callScript('verifyPassword', { password: password });
    if (result && result.valid === true) {
      errorDiv.classList.remove('show');
      document.getElementById('lockScreen').classList.add('hidden');
      document.getElementById('optionsScreen').classList.remove('hidden');
    } else {
      throw new Error(result.message || 'Incorrect PIN');
    }
  } catch (err) {
    errorDiv.textContent = err.message || 'Verification failed. Try again.';
    errorDiv.classList.add('show'); input.value = ''; input.focus();
  } finally { btn.innerHTML = originalBtnText; btn.disabled = false; }
}

function showDPProject() {
  document.getElementById('optionsScreen').classList.add('hidden');
  document.getElementById('dashboard').classList.remove('hidden');
  document.getElementById('xworld-dashboard').classList.add('hidden');
  document.getElementById('refreshBtn').classList.remove('hidden');
  
  // Ensure content is hidden and loading shows immediately
  document.getElementById('content').classList.add('hidden');
  document.getElementById('loading').classList.remove('hidden');
  document.getElementById('errorBox').classList.add('hidden');
  
  setTimeout(loadData, 100);
}

function showXWorld() {
  document.getElementById('optionsScreen').classList.add('hidden');
  document.getElementById('dashboard').classList.add('hidden');
  document.getElementById('xworld-dashboard').classList.remove('hidden');
  document.getElementById('refreshBtn').classList.add('hidden');
  
  // Ensure content is hidden and loading shows immediately
  document.getElementById('xw-content').classList.add('hidden');
  document.getElementById('xw-loading').classList.remove('hidden');
  document.getElementById('xw-errorBox').classList.add('hidden');
  
  setTimeout(xwLoadData, 100);
}
function goBackToOptions() {
  document.getElementById('dashboard').classList.add('hidden');
  document.getElementById('xworld-dashboard').classList.add('hidden');
  document.getElementById('optionsScreen').classList.remove('hidden');
  document.getElementById('refreshBtn').classList.add('hidden');
}
document.getElementById('adminPassword').addEventListener('keypress', (e) => {
  if (e.key === 'Enter') unlockDashboard();
});    
    function callScript(action, extraParams = {}) {
      return new Promise((resolve, reject) => {
        if (APPS_SCRIPT_URL.includes("YOUR_APPS_SCRIPT_URL_HERE")) {
          reject(new Error('Please set your APPS_SCRIPT_URL in the code'));
          return;
        }
        
        const script = document.createElement('script');
        const callbackName = 'dpCallback_' + Date.now();
        
        window[callbackName] = function(response) {
          cleanup();
          if (response && response.success === false) {
            reject(new Error(response.message || 'Server error'));
          } else {
            resolve(response && response.data !== undefined ? response.data : response);
          }
        };
        function cleanup() {
          delete window[callbackName];
          if (script.parentNode) document.head.removeChild(script);
        }
        
        script.onerror = () => {
          cleanup();
          reject(new Error('Failed to connect to Google Script'));
        };
        
        const timeout = setTimeout(() => {
          cleanup();
          reject(new Error('Connection timeout'));
        }, 15000);
        
        const orig = window[callbackName];
        window[callbackName] = function(data) {
          clearTimeout(timeout);
          orig(data);
        };
        
        let url = APPS_SCRIPT_URL + '?action=' + encodeURIComponent(action) + '&callback=' + callbackName;
        for (const [key, value] of Object.entries(extraParams)) {
          url += '&' + encodeURIComponent(key) + '=' + encodeURIComponent(value);
        }
        
        script.src = url;
        document.head.appendChild(script);
      });
    }
    
   async function loadData() {
  document.getElementById('loading').classList.remove('hidden');
  document.getElementById('errorBox').classList.add('hidden');
  document.getElementById('content').classList.add('hidden');
  
  try {
    const data = await callScript('getSheetData');
    let liveRate = null;
    try {
      liveRate = await fetchLiveRate();
    } catch(e) {
      console.log('Live rate fetch failed:', e);
    }
    renderDashboard(data, liveRate);
  } catch(err) {
    document.getElementById('loading').classList.add('hidden');
    document.getElementById('errorBox').classList.remove('hidden');
    document.getElementById('errorText').textContent = err.message;
    showToast(err.message, 'error');
  }
}
    
   function renderDashboard(data, liveRate = null) {
  globalData = data;
  
  document.getElementById('loading').classList.add('hidden');
  document.getElementById('errorBox').classList.add('hidden');
  document.getElementById('content').classList.remove('hidden');

  // Use live rate if available, otherwise sheet rate
  let exchangeRate = parseFloat(data.exchangeRate || 0);
  let isLive = false;
  if (liveRate && liveRate > 0) {
    exchangeRate = liveRate;
    isLive = true;
  }

  document.getElementById('currentPHP').textContent = '₱' + parseInt(data.currentPricePHP).toLocaleString();
  document.getElementById('currentUSD').textContent = '≈ $' + data.currentPriceUSD;
  document.getElementById('targetUSD').textContent = '$' + data.targetPriceUSD;
  document.getElementById('targetPHP').textContent = '≈ ₱' + parseInt(data.targetPricePHP).toLocaleString();
  document.getElementById('gcashPHP').textContent = '₱' + parseInt(data.gcashPHP).toLocaleString();
  document.getElementById('paypalPHP').textContent = '₱' + parseInt(data.paypalPHP).toLocaleString();
  

  const rateEl = document.getElementById('exchangeRate');
  if (isLive) {
    rateEl.innerHTML = '₱' + exchangeRate.toFixed(2) + 
      '<span class="live-dot"><span class="pulse"></span></span>';
  } else {
    rateEl.textContent = '₱' + exchangeRate.toFixed(2);
  }
  
  const remUSD = parseFloat(data.remainingUSD);
  const remEl = document.getElementById('remainingUSD');
  const remPHPEl = document.getElementById('remainingPHP');
  
  if (remUSD <= 0) {
    remEl.textContent = 'TARGET REACHED!';
    remEl.className = 'value success';
    remPHPEl.textContent = 'Goal achieved!';
  } else {
    remEl.textContent = '$' + data.remainingUSD;
    remEl.className = 'value danger';
    remPHPEl.textContent = '₱' + parseInt(data.remainingPHP).toLocaleString();
  }
  
  const pct = parseFloat(data.progressPercent);
  document.getElementById('progressPercent').textContent = pct + '%';
  document.getElementById('progressBar').style.width = Math.min(pct, 100) + '%';
  document.getElementById('progressBar').textContent = pct >= 10 ? pct + '%' : '';
  document.getElementById('progressStart').textContent = '₱' + parseInt(data.currentPricePHP).toLocaleString() + ' earned';
  document.getElementById('progressEnd').textContent = '₱' + parseInt(data.targetPricePHP).toLocaleString() + ' goal';
  
  renderChart(data.chartData);
  renderTable(data.surveyData);
}    
function renderChart(chartData) {
  const ctx = document.getElementById('earningsChart').getContext('2d');
  if (chartInstance) chartInstance.destroy();

  // Use numbers instead of dates for x-axis
  const labels = chartData.map((_, i) => (i + 1).toString());

  chartInstance = new Chart(ctx, {
    type: 'line',
    data: {
      labels: labels,
      datasets: [
        {
          label: 'AttaPoll',
          data: chartData.map(d => d.attaPoll),
          borderColor: '#60a5fa',
          backgroundColor: 'rgba(96, 165, 250, 0.15)',
          tension: 0.4,
          fill: true,
          pointRadius: 4,
          pointHoverRadius: 6
        },
        {
          label: 'YouGov',
          data: chartData.map(d => d.youGov),
          borderColor: '#f87171',
          backgroundColor: 'rgba(248, 113, 113, 0.15)',
          tension: 0.4,
          fill: true,
          pointRadius: 4,
          pointHoverRadius: 6
        },
        {
          label: 'Surveyon',
          data: chartData.map(d => d.surveyon),
          borderColor: '#fbbf24',
          backgroundColor: 'rgba(251, 191, 36, 0.15)',
          tension: 0.4,
          fill: true,
          pointRadius: 4,
          pointHoverRadius: 6
        },
        {
          label: 'X World',
          data: chartData.map(d => d.xWorld),
          borderColor: '#34d399',
          backgroundColor: 'rgba(52, 211, 153, 0.15)',
          tension: 0.4,
          fill: true,
          pointRadius: 4,
          pointHoverRadius: 6
        },
        {
          label: 'TopSurveys',
          data: chartData.map(d => d.topSurveys),
          borderColor: '#fb923c',
          backgroundColor: 'rgba(251, 146, 60, 0.15)',
          tension: 0.4,
          fill: true,
          pointRadius: 4,
          pointHoverRadius: 6
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          labels: {
            color: '#94a3b8',
            usePointStyle: true,
            padding: 15,
            font: { size: 12 }
          }
        },
        tooltip: {
          backgroundColor: 'rgba(15, 23, 42, 0.95)',
          titleColor: '#e2e8f0',
          bodyColor: '#e2e8f0',
          borderColor: 'rgba(148, 163, 184, 0.2)',
          borderWidth: 1,
          padding: 12,
          cornerRadius: 10,
          callbacks: {
            title: function() { return ''; },  // Removes date from tooltip title
            label: function(context) {
              return context.dataset.label + ': ₱' + context.parsed.y.toLocaleString();
            }
          }
        }
      },
      scales: {
        x: {
          ticks: {
            color: '#64748b',
            maxRotation: 0,
            autoSkip: true,
            maxTicksLimit: 6,
            font: { size: 11 }
          },
          grid: { color: 'rgba(148, 163, 184, 0.1)' }
        },
        y: {
          ticks: {
            color: '#64748b',
            callback: function(value) { return '₱' + value.toLocaleString(); },
            font: { size: 11 }
          },
          grid: { color: 'rgba(148, 163, 184, 0.1)' },
          beginAtZero: true
        }
      }
    }
  });
}
  function renderTable(surveyData) {
      const tbody = document.getElementById('dataTable');
      tbody.innerHTML = '';
      
      surveyData.forEach((row, index) => {
        if (index === 0 || !row[0]) return;
        const sheetRow = 21 + index;
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td><input type="text" class="edit-input" value="${row[0]}" id="d_${sheetRow}_0"></td>
          <td>
            <div style="display:flex;align-items:center;gap:4px">
              <span class="peso-sign">₱</span>
              <input type="number" class="edit-input" value="${row[1]}" id="d_${sheetRow}_1" style="width:60px">
            </div>
          </td>
          <td>
            <div style="display:flex;align-items:center;gap:4px">
              <span class="peso-sign">₱</span>
              <input type="number" class="edit-input" value="${row[2]}" id="d_${sheetRow}_2" style="width:60px">
            </div>
          </td>
          <td>
            <div style="display:flex;align-items:center;gap:4px">
              <span class="peso-sign">₱</span>
              <input type="number" class="edit-input" value="${row[3]}" id="d_${sheetRow}_3" style="width:60px">
            </div>
          </td>
          <td>
            <div style="display:flex;align-items:center;gap:4px">
              <span class="peso-sign">₱</span>
              <input type="number" class="edit-input" value="${row[4]}" id="d_${sheetRow}_4" style="width:60px">
            </div>
          </td>
          <td>
            <div style="display:flex;align-items:center;gap:4px">
              <span class="peso-sign">₱</span>
              <input type="number" class="edit-input" value="${row[5]}" id="d_${sheetRow}_5" style="width:60px">
            </div>
          </td>
          <td>
            <button onclick="saveRow(${sheetRow})" class="save-icon-btnxw" title="Save Changes">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="20 6 9 17 4 12"></polyline>
              </svg>
            </button>
          </td>
        `;
        tbody.appendChild(tr);
      });
    }
    
       async function saveRow(sheetRow) {
      const params = {
        rowIndex: sheetRow,
        col0: document.getElementById(`d_${sheetRow}_0`).value,
        col1: document.getElementById(`d_${sheetRow}_1`).value,
        col2: document.getElementById(`d_${sheetRow}_2`).value,
        col3: document.getElementById(`d_${sheetRow}_3`).value,
        col4: document.getElementById(`d_${sheetRow}_4`).value,
        col5: document.getElementById(`d_${sheetRow}_5`).value
      };
      
      try {
        const result = await callScript('editRow', params);
        showToast(result.message || 'Saved!', 'success');
        loadData();
      } catch(err) {
        showToast(err.message, 'error');
      }
    }
    
            function showToast(message, type) {
      const toast = document.getElementById('toast');
      toast.innerHTML = type === 'success' 
        ? `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg> ${message}`
        : `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg> ${message}`;
      toast.className = 'toast toast-' + type;
      setTimeout(() => toast.classList.add('show'), 10);
      setTimeout(() => toast.classList.remove('show'), 3000);
    }

function insertNewRow() {
  const tbody = document.getElementById('dataTable');
  
  // Auto-generate date
  const today = new Date();
  const formattedDate = today.toLocaleDateString('en-US', { 
    month: 'short', day: '2-digit', year: 'numeric' 
  }).replace(',', ',');
  
  // Create new row
  const tr = document.createElement('tr');
  tr.id = 'newRowTemp';
  tr.innerHTML = `
    <td class="small" style="color:#60a5fa;font-weight:600">NEW</td>
    <td><input type="text" class="edit-input" value="${formattedDate}" id="new_date" style="width:90px"></td>
    <td>
      <div style="display:flex;align-items:center;gap:4px">
        <span class="peso-sign">₱</span>
        <input type="number" class="edit-input" value="" id="new_attaPoll" placeholder="0" style="width:70px">
      </div>
    </td>
    <td>
      <div style="display:flex;align-items:center;gap:4px">
        <span class="peso-sign">₱</span>
        <input type="number" class="edit-input" value="" id="new_youGov" placeholder="0" style="width:70px">
      </div>
    </td>
    <td>
      <div style="display:flex;align-items:center;gap:4px">
        <span class="peso-sign">₱</span>
        <input type="number" class="edit-input" value="" id="new_surveyon" placeholder="0" style="width:70px">
      </div>
    </td>
    <td>
      <div style="display:flex;align-items:center;gap:4px">
        <span class="peso-sign">₱</span>
        <input type="number" class="edit-input" value="" id="new_xWorld" placeholder="0" style="width:70px">
      </div>
    </td>
    <td>
      <div style="display:flex;align-items:center;gap:4px">
        <span class="peso-sign">₱</span>
        <input type="number" class="edit-input" value="" id="new_topSurveys" placeholder="0" style="width:70px">
      </div>
    </td>
    <td>
      <div class="dpsnr">
        <button onclick="saveNewRow()" class="save-icon-btndp" title="Save">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="20 6 9 17 4 12"></polyline>
          </svg>
        </button>
        <button onclick="cancelNewRow()" class="cancel-icon-btndp" title="Cancel">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>
      </div>
    </td>
  `;
  
  // Append to bottom
  tbody.appendChild(tr);
  
  // Scroll to new row
  tr.scrollIntoView({ behavior: 'smooth', block: 'center' });
  
  // Focus first input
  setTimeout(() => document.getElementById('new_attaPoll').focus(), 100);
}

function cancelNewRow() {
  const row = document.getElementById('newRowTemp');
  if (row) row.remove();
}

async function saveNewRow() {
  const params = {
    attaPoll: document.getElementById('new_attaPoll').value || 0,
    youGov: document.getElementById('new_youGov').value || 0,
    surveyon: document.getElementById('new_surveyon').value || 0,
    xWorld: document.getElementById('new_xWorld').value || 0,
    topSurveys: document.getElementById('new_topSurveys').value || 0
  };
  
  try {
    const result = await callScript('addEarning', params);
    showToast(result.message, 'success');
    loadData(); // Reload to show proper row number
  } catch(err) {
    showToast(err.message, 'error');
  }
}
let xwChartInstance = null;

async function xwLoadData() {
  document.getElementById('xw-loading').classList.remove('hidden');
  document.getElementById('xw-errorBox').classList.add('hidden');
  document.getElementById('xw-content').classList.add('hidden');
  try {
    const data = await callScript('getXWorldData');
    // Try to get live exchange rate
    let liveRate = null;
    try {
      liveRate = await fetchLiveRate();
    } catch(e) {
      console.log('Live rate fetch failed:', e);
    }
    xwRenderDashboard(data, liveRate);
  } catch(err) {
    document.getElementById('xw-loading').classList.add('hidden');
    document.getElementById('xw-errorBox').classList.remove('hidden');
    document.getElementById('xw-errorText').textContent = err.message;
    showToast(err.message, 'error');
  }
}
function xwRenderDashboard(data, liveRate = null) {
  globalData = data;
  document.getElementById('xw-loading').classList.add('hidden');
  document.getElementById('xw-errorBox').classList.add('hidden');
  document.getElementById('xw-content').classList.remove('hidden');

  // Conversion rate: 126.74961119751164 builds = ₱1
  const BUILDS_PER_PESO = 126.74961119751164;
  const PESO_PER_BUILD = 1 / BUILDS_PER_PESO;

  const totalBuilds = parseFloat(data.totalBuilds || 0);
  const targetBuild = parseFloat(data.targetBuild || 0);
  const remainingBuilds = parseFloat(data.remainingBuilds || 0);
  
  // Use live rate if provided, otherwise fall back to sheet rate
  let exchangeRate = parseFloat(data.exchangeRate || 0);
  let isLive = false;
  if (liveRate && liveRate > 0) {
    exchangeRate = liveRate;
    isLive = true;
  }

  // Total Builds
  document.getElementById('xw-totalBuilds').textContent = totalBuilds.toLocaleString();
  document.getElementById('xw-totalBuildsSub').textContent = '≈ ₱' + (totalBuilds * exchangeRate).toLocaleString(undefined, {maximumFractionDigits: 0});

  // Target Build
  document.getElementById('xw-targetBuild').textContent = targetBuild.toLocaleString();
  document.getElementById('xw-targetBuildSub').textContent = '≈ ₱' + (targetBuild * exchangeRate).toLocaleString(undefined, {maximumFractionDigits: 0}) + ' needed';

  // Remaining Builds
  const remEl = document.getElementById('xw-remainingBuilds');
  const remSub = document.getElementById('xw-remainingBuildsSub');
  if (remainingBuilds <= 0) {
    remEl.textContent = 'TARGET REACHED!';
    remEl.className = 'value success';
    remSub.textContent = 'Goal achieved!';
  } else {
    remEl.textContent = '$' + remainingBuilds.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2});
    remEl.className = 'value danger';
    remSub.textContent = '≈ ₱' + (remainingBuilds * exchangeRate).toLocaleString(undefined, {maximumFractionDigits: 0});
  }


    const rateEl = document.getElementById('xw-exchangeRate');
  if (isLive) {
    rateEl.innerHTML = '₱' + exchangeRate.toFixed(2) + 
      '<span class="live-dot"><span class="pulse"></span></span>';
  } else {
    rateEl.textContent = '₱' + exchangeRate.toFixed(2);
  }

  // Progress
  const pct = parseFloat(data.progressPercent);
  document.getElementById('xw-progressPercent2').textContent = pct + '%';
  document.getElementById('xw-progressBar').style.width = Math.min(pct, 100) + '%';
  document.getElementById('xw-progressBar').textContent = pct >= 10 ? pct + '%' : '';
  document.getElementById('xw-progressStart').textContent = '$' + totalBuilds.toLocaleString() + ' Balance | ₱' + (totalBuilds * exchangeRate).toLocaleString(undefined, {maximumFractionDigits: 0});
document.getElementById('xw-progressEnd').textContent = '$' + targetBuild.toLocaleString() + ' goal | ₱' + (targetBuild * exchangeRate).toLocaleString(undefined, {maximumFractionDigits: 0});


  xwRenderChart(data.chartData);
  xwRenderTable(data.buildData);
}
async function fetchLiveRate() {
  // 1. CoinGecko (USDT/PHP crypto rate, updates every 1-5 min)
  try {
    const res = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=tether&vs_currencies=php', { timeout: 8000 });
    if (res.ok) {
      const data = await res.json();
      if (data && data.tether && data.tether.php) {
        console.log('Live rate from CoinGecko:', data.tether.php);
        return data.tether.php;
      }
    }
  } catch(e) { console.log('CoinGecko failed:', e); }
  
  // 2. ExchangeRate-API Open Access (USD/PHP, daily but reliable)
  try {
    const res = await fetch('https://open.er-api.com/v6/latest/USD', { timeout: 8000 });
    if (res.ok) {
      const data = await res.json();
      if (data && data.rates && data.rates.PHP) {
        console.log('Live rate from ExchangeRate-API:', data.rates.PHP);
        return data.rates.PHP;
      }
    }
  } catch(e) { console.log('ExchangeRate-API failed:', e); }
  
  // 3. Frankfurter ECB (USD/PHP)
  try {
    const res = await fetch('https://api.frankfurter.app/latest?from=USD&to=PHP', { timeout: 8000 });
    if (res.ok) {
      const data = await res.json();
      if (data && data.rates && data.rates.PHP) {
        console.log('Live rate from Frankfurter:', data.rates.PHP);
        return data.rates.PHP;
      }
    }
  } catch(e) { console.log('Frankfurter failed:', e); }
  
  // All failed - use Apps Script fallback
  console.log('All live rate APIs failed, using Apps Script rate');
  return null;
}
function xwRenderChart(chartData) {
  const ctx = document.getElementById('xw-earningsChart').getContext('2d');
  if (xwChartInstance) xwChartInstance.destroy();
  const labels = chartData.map((_, i) => (i + 1).toString());
  xwChartInstance = new Chart(ctx, {
    type: 'line',
    data: {
      labels: labels,
      datasets: [{
        label: '$',
        data: chartData.map(d => d.builds),
        borderColor: '#34d399',
        backgroundColor: 'rgba(52, 211, 153, 0.15)',
        tension: 0.4,
        fill: true,
        pointRadius: 4,
        pointHoverRadius: 6
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
legend: {
  labels: {
    color: '#94a3b8',
    usePointStyle: true,
    padding: 15,
    font: { size: 12 }
          }
        },
        tooltip: {
          backgroundColor: 'rgba(15, 23, 42, 0.95)',
          titleColor: '#e2e8f0',
          bodyColor: '#e2e8f0',
          borderColor: 'rgba(148, 163, 184, 0.2)',
          borderWidth: 1,
          padding: 12,
          cornerRadius: 10,
          callbacks: {
            title: function() { return ''; },
            label: function(context) {
              const builds = context.parsed.y;
              const php = builds / 126.74961119751164;
                            return '$ ' + builds.toLocaleString() + ' (≈ ₱' + php.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2}) + ')';
            }
          }
        }
      },
      scales: {
        x: {
          ticks: {
            color: '#64748b',
            maxRotation: 0,
            autoSkip: true,
            maxTicksLimit: 6,
            font: { size: 11 }
          },
          grid: { color: 'rgba(148, 163, 184, 0.1)' }
        },
        y: {
          ticks: {
            color: '#64748b',
            callback: function(value) { return value.toLocaleString(); },
            font: { size: 11 }
          },
          grid: { color: 'rgba(148, 163, 184, 0.1)' },
          beginAtZero: true
        }
      }
    }
  });
}

function xwRenderTable(buildData) {
  const tbody = document.getElementById('xw-dataTable');
  tbody.innerHTML = '';
  buildData.forEach((row, index) => {
    if (index === 0 || !row[0]) return;
    const sheetRow = 1 + index;

    // Format date: 2026-05-13T16:23:11.000Z → May 13, 2026
    let dateValue = row[0];
    if (dateValue && String(dateValue).includes('T')) {
      const dateObj = new Date(dateValue);
      dateValue = dateObj.toLocaleDateString('en-US', {
        month: 'short', day: 'numeric', year: 'numeric'
      });
    }

    const fullBuilds = row[1] !== undefined && row[1] !== null ? String(row[1]).replace(/[$₱,\s]/g, '') : '';
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>
        <input type="text" class="xw-date-input" value="${dateValue}" id="xw_d_${sheetRow}_0">
      </td>
      <td>
        <input type="number" step="any" min="0" inputmode="decimal" class="xw-builds-input" value="${fullBuilds}" id="xw_d_${sheetRow}_1" title="${fullBuilds}" placeholder="0">
      </td>
      <td>
        <button onclick="xwSaveRow(${sheetRow})" class="save-icon-btnxw" title="Save Changes">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="20 6 9 17 4 12"></polyline>
          </svg>
        </button>
      </td>`;
    tbody.appendChild(tr);
  });
}


function updateBuildsDisplay() {
  // No-op: keep full numeric value intact so saved rows stay accurately editable
}


// Listen for resize
window.addEventListener('resize', updateBuildsDisplay);
function parseBalanceInput(raw) {
  const v = String(raw).trim();
  if (!v) return null;
  // Allow only digits, optional decimal point, and strip any commas/spaces
  const cleaned = v.replace(/[,\s]/g, '');
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return null;
  const num = parseFloat(cleaned);
  return (isNaN(num) || num < 0) ? null : num;
}

async function xwSaveRow(sheetRow) {
  const dateEl = document.getElementById(`xw_d_${sheetRow}_0`);
  const buildsEl = document.getElementById(`xw_d_${sheetRow}_1`);
  if (!dateEl || !buildsEl) return;

  const builds = parseBalanceInput(buildsEl.value);
  if (builds === null) {
    showToast('Please enter a valid number for Balance (e.g. 100 or 25.50)', 'error');
    buildsEl.focus();
    return;
  }

  const params = {
    rowIndex: sheetRow,
    date: dateEl.value.trim(),
    builds: builds
  };

  try {
    const result = await callScript('editXWorldRow', params);
    showToast(result.message || 'Saved!', 'success');
    xwLoadData();
  } catch (err) {
    showToast(err.message, 'error');
  }
}
function xwInsertNewRow() {
  if (document.getElementById('xwNewRowTemp')) {
    document.getElementById('xw_new_builds').focus();
    return;
  }
  const tbody = document.getElementById('xw-dataTable');
  const today = new Date();
  const formattedDate = today.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const tr = document.createElement('tr');
  tr.id = 'xwNewRowTemp';
  tr.innerHTML = `
    <td>
      <input type="text" class="xw-date-input" value="${formattedDate}" id="xw_new_date">
    </td>
    <td>
      <div style="display:flex;align-items:center;gap:4px;justify-content:center;">
        <input type="number" step="any" min="0" inputmode="decimal" class="xw-builds-input" value="" id="xw_new_builds" placeholder="0">
      </div>
    </td>
    <td>
      <div style="display:inline-flex;gap:6px;justify-content:center;align-items:center;">
        <button onclick="xwSaveNewRow()" class="save-icon-btnxw" title="Save">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="20 6 9 17 4 12"></polyline>
          </svg>
        </button>
        <button onclick="xwCancelNewRow()" class="cancel-icon-btnxw" title="Cancel">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>
      </div>
    </td>`;
  tbody.appendChild(tr);
  tr.scrollIntoView({ behavior: 'smooth', block: 'center' });
  setTimeout(() => document.getElementById('xw_new_builds').focus(), 100);
}

function xwCancelNewRow() {
  const row = document.getElementById('xwNewRowTemp');
  if (row) row.remove();
}

async function xwSaveNewRow() {
  const buildsEl = document.getElementById('xw_new_builds');
  const builds = parseBalanceInput(buildsEl.value);
  if (builds === null) {
    showToast('Please enter a valid number for Balance (e.g. 100 or 25.50)', 'error');
    buildsEl.focus();
    return;
  }

  const params = {
    date: document.getElementById('xw_new_date').value.trim(),
    builds: builds
  };

  try {
    const result = await callScript('addXWorldBuild', params);
    showToast(result.message || 'Added!', 'success');
    xwLoadData();
  } catch (err) {
    showToast(err.message, 'error');
  }
}



