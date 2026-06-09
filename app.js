/**
 * DONE. — app.js
 * Routing, Data Management, UI Logic, Pattern Engine
 */

// ═══════════════════════════════════════════════════════════════════
// SECTION 1 — CONSTANTS
// ═══════════════════════════════════════════════════════════════════

const STORAGE_KEY = "done_app_data";
const DRAFT_KEY_PREFIX = "done_draft_";
const ONBOARDED_KEY = "done_onboarded";

const BLOCKER_TAGS = [
  { id: "meetings",          label: "Meetings",           icon: "🗓" },
  { id: "low_energy",        label: "Low Energy",         icon: "🔋" },
  { id: "unclear_scope",     label: "Unclear Scope",      icon: "🌫" },
  { id: "interruptions",     label: "Interruptions",      icon: "⚡" },
  { id: "waiting_on_others", label: "Waiting on Others",  icon: "⏳" },
  { id: "tech_debt",         label: "Tech Debt",          icon: "🔧" },
  { id: "context_switching", label: "Context Switching",  icon: "🔄" },
  { id: "custom",            label: "+ Custom",           icon: "✏️" }
];

const COMPLETION_PLACEHOLDERS = [
  [
    "Shipped the onboarding redesign",
    "Reviewed Q3 financial projections",
    "Fixed the auth bug in prod"
  ],
  [
    "Merged the billing system refactor",
    "Drafted client update newsletter",
    "Configured staging SSL certificates"
  ],
  [
    "Designed new dashboard components",
    "Ran performance profiling on landing page",
    "Aligned team on API schema contract"
  ],
  [
    "Resolved memory leak in worker script",
    "Prepared slide deck for board meeting",
    "Reviewed candidate take-home projects"
  ]
];

// ═══════════════════════════════════════════════════════════════════
// SECTION 2 — STORAGE LAYER
// ═══════════════════════════════════════════════════════════════════

/**
 * Loads the core data from localStorage. Creates schema if empty.
 */
function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = {
        version: "1.0.0",
        entries: {},
        settings: { userName: "", timezone: "auto" },
        meta: { createdAt: Date.now(), lastSaved: Date.now() }
      };
      saveData(initial);
      return initial;
    }
    return JSON.parse(raw);
  } catch (e) {
    console.error("Failed to load app data", e);
    return { version: "1.0.0", entries: {}, settings: { userName: "" }, meta: {} };
  }
}

/**
 * Saves core data to localStorage.
 */
function saveData(data) {
  try {
    data.meta.lastSaved = Date.now();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (e) {
    console.error("Failed to save app data", e);
  }
}

/**
 * Draft operations
 */
function loadDraft(dateKey) {
  try {
    const raw = localStorage.getItem(DRAFT_KEY_PREFIX + dateKey);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

function saveDraft(dateKey, draftData) {
  try {
    localStorage.setItem(DRAFT_KEY_PREFIX + dateKey, JSON.stringify(draftData));
  } catch (e) {}
}

function clearDraft(dateKey) {
  try {
    localStorage.removeItem(DRAFT_KEY_PREFIX + dateKey);
  } catch (e) {}
}

// ═══════════════════════════════════════════════════════════════════
// SECTION 3 — DATE UTILITIES
// ═══════════════════════════════════════════════════════════════════

function getTodayKey() {
  return new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD
}

function getYesterdayKey() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.toLocaleDateString('en-CA');
}

function getPreviousDayKey(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  d.setDate(d.getDate() - 1);
  return d.toLocaleDateString('en-CA');
}

function getNextDayKey(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  d.setDate(d.getDate() + 1);
  return d.toLocaleDateString('en-CA');
}

/**
 * Outputs "MONDAY, JANUARY 15, 2025" or "MONDAY, JANUARY 15"
 */
function formatDateDisplay(dateStr, showYear = false) {
  const date = new Date(dateStr + 'T00:00:00');
  const weekday = date.toLocaleDateString('en-US', { weekday: 'long' }).toUpperCase();
  const month = date.toLocaleDateString('en-US', { month: 'long' }).toUpperCase();
  const day = date.getDate();
  const year = date.getFullYear();

  // If Jan 1, or requested, show the year
  const isJan1 = (date.getMonth() === 0 && date.getDate() === 1);
  if (showYear || isJan1) {
    return `${weekday}, ${month} ${day}, ${year}`;
  }
  return `${weekday}, ${month} ${day}`;
}

/**
 * Returns YYYY-MM-DD array for the past 7 days relative to currentOffset (0 = this week, -1 = last week)
 */
function getWeekDays(weekOffset = 0) {
  const today = new Date();
  // We want to find the current week's start (let's say Monday is first day of week)
  const currentDay = today.getDay(); // 0 is Sunday, 1 is Monday...
  const distanceToMonday = currentDay === 0 ? -6 : 1 - currentDay;
  
  const mondayOfOffset = new Date(today);
  mondayOfOffset.setDate(today.getDate() + distanceToMonday + (weekOffset * 7));

  const days = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(mondayOfOffset);
    d.setDate(mondayOfOffset.getDate() + i);
    days.push(d.toLocaleDateString('en-CA'));
  }
  return days;
}

// ═══════════════════════════════════════════════════════════════════
// SECTION 4 — ANALYTICS ENGINE
// ═══════════════════════════════════════════════════════════════════

/**
 * Calculates current streak based on consecutive non-partial entries
 */
function calculateStreak(entries) {
  const today = getTodayKey();
  const yesterday = getYesterdayKey();
  
  let streak = 0;
  let checkDate = today;
  
  if (!entries[today]) {
    if (!entries[yesterday]) return 0;
    checkDate = yesterday;
  }
  
  while (entries[checkDate] && !entries[checkDate].isPartial) {
    streak++;
    checkDate = getPreviousDayKey(checkDate);
  }
  
  return streak;
}

/**
 * Calculates longest historical streak
 */
function calculateLongestStreak(entries) {
  const sortedDates = Object.keys(entries).sort();
  if (sortedDates.length === 0) return 0;

  let maxStreak = 0;
  let currentStreak = 0;
  let expectedDate = null;

  for (const dateStr of sortedDates) {
    const entry = entries[dateStr];
    if (entry.isPartial) {
      currentStreak = 0;
      expectedDate = null;
      continue;
    }

    if (expectedDate === null) {
      currentStreak = 1;
    } else if (dateStr === expectedDate) {
      currentStreak++;
    } else if (dateStr === getNextDayKey(getPreviousDayKey(dateStr))) {
      // If there are gaps in dates logged, the streak breaks
      currentStreak = 1;
    } else {
      currentStreak = 1;
    }

    if (currentStreak > maxStreak) {
      maxStreak = currentStreak;
    }

    expectedDate = getNextDayKey(dateStr);
  }

  return maxStreak;
}

/**
 * Returns days of week where streaks were broken (i.e. first missed day after a streak of >= 2 days)
 */
function findStreakBreakDays(entries) {
  const sortedDates = Object.keys(entries).sort();
  const breaksByDay = { "Monday": 0, "Tuesday": 0, "Wednesday": 0, "Thursday": 0, "Friday": 0, "Saturday": 0, "Sunday": 0 };
  
  if (sortedDates.length < 2) return ["Friday"]; // Fallback default
  
  let currentStreak = 0;
  for (let i = 0; i < sortedDates.length; i++) {
    const current = sortedDates[i];
    const entry = entries[current];
    
    if (!entry.isPartial) {
      currentStreak++;
    } else {
      if (currentStreak >= 2) {
        const breakDayName = new Date(current + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long' });
        breaksByDay[breakDayName]++;
      }
      currentStreak = 0;
    }
    
    // Check if there is a gap to the next date
    if (i < sortedDates.length - 1) {
      const nextDate = sortedDates[i + 1];
      const nextExpected = getNextDayKey(current);
      if (nextDate !== nextExpected && currentStreak >= 2) {
        const breakDayName = new Date(nextExpected + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long' });
        breaksByDay[breakDayName]++;
        currentStreak = 0;
      }
    }
  }
  
  const sortedBreaks = Object.entries(breaksByDay).sort((a, b) => b[1] - a[1]);
  if (sortedBreaks[0][1] === 0) return ["Friday"]; // Fallback if no logged breaks
  return sortedBreaks.map(item => item[0]);
}

/**
 * Counts completions by day of week
 */
function countCompletionsByDayOfWeek(daysWithEntries) {
  const counts = { "Monday": 0, "Tuesday": 0, "Wednesday": 0, "Thursday": 0, "Friday": 0, "Saturday": 0, "Sunday": 0 };
  daysWithEntries.forEach(e => {
    const dayName = new Date(e.date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long' });
    const completedCount = e.completions.filter(c => c.trim() !== "").length;
    counts[dayName] = (counts[dayName] || 0) + completedCount;
  });
  return counts;
}

/**
 * Gets best day of week based on completion counts
 */
function getBestDayOfWeek(completionsByDayOfWeek) {
  const sorted = Object.entries(completionsByDayOfWeek).sort((a, b) => b[1] - a[1]);
  return sorted[0][0];
}

/**
 * Counts frequency of blocker tags
 */
function countBlockerTags(daysWithEntries) {
  const frequencies = {};
  daysWithEntries.forEach(e => {
    if (e.blocker && e.blocker.tag) {
      const tagLabel = e.blocker.tag === "custom" && e.blocker.customTag 
        ? e.blocker.customTag.toLowerCase()
        : getBlockerLabel(e.blocker.tag);
      if (tagLabel) {
        frequencies[tagLabel] = (frequencies[tagLabel] || 0) + 1;
      }
    }
  });
  return frequencies;
}

function getBlockerLabel(id) {
  const match = BLOCKER_TAGS.find(t => t.id === id);
  return match ? match.label : "";
}

/**
 * Analytics on note correlation
 */
function calculateNoteCorrelation(daysWithEntries) {
  let sampleSize = 0;
  let specificCount = 0; // note length > 20
  let specificSuccess = 0; // next day got 3 completions
  let vagueCount = 0; // note length <= 10
  let vagueSuccess = 0; // next day got 3 completions

  daysWithEntries.forEach(e => {
    const tomorrowKey = getNextDayKey(e.date);
    const rawData = loadData();
    const nextDayEntry = rawData.entries[tomorrowKey];
    
    if (nextDayEntry) {
      sampleSize++;
      const noteLength = e.tomorrowNote ? e.tomorrowNote.trim().length : 0;
      const nextDayCompletions = nextDayEntry.completions.filter(c => c.trim() !== "").length;
      const didCompleteAll = nextDayCompletions === 3;

      if (noteLength > 20) {
        specificCount++;
        if (didCompleteAll) specificSuccess++;
      } else if (noteLength > 0 && noteLength < 10) {
        vagueCount++;
        if (didCompleteAll) vagueSuccess++;
      }
    }
  });

  return {
    sampleSize,
    specificRate: specificCount > 0 ? Math.round((specificSuccess / specificCount) * 100) : 0,
    vagueRate: vagueCount > 0 ? Math.round((vagueSuccess / vagueCount) * 100) : 0
  };
}

/**
 * Monthly consistency rate
 */
function getMonthlyRate(entries, monthOffset) {
  const targetDate = new Date();
  targetDate.setMonth(targetDate.getMonth() + monthOffset);
  const targetYear = targetDate.getFullYear();
  const targetMonth = targetDate.getMonth(); // 0-11

  let daysInMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
  
  // If we are looking at current month, cap total days to today's date
  const now = new Date();
  if (targetYear === now.getFullYear() && targetMonth === now.getMonth()) {
    daysInMonth = now.getDate();
  }

  let loggedCount = 0;
  Object.values(entries).forEach(e => {
    const entryDate = new Date(e.date + 'T00:00:00');
    if (entryDate.getFullYear() === targetYear && entryDate.getMonth() === targetMonth && !e.isPartial) {
      loggedCount++;
    }
  });

  return daysInMonth > 0 ? Math.round((loggedCount / daysInMonth) * 100) : 0;
}

/**
 * Assembles dynamic insights list
 */
function generateInsights(entries) {
  const insightsList = [];
  const daysWithEntries = Object.values(entries);
  
  if (daysWithEntries.length < 3) {
    return [{
      type: "onboarding",
      icon: "✨",
      headline: "ONBOARDING PATTERNS",
      body: `Log at least <strong>3 entries</strong> to unlock your first personalized EOD clarity insight.`
    }];
  }

  // Insight 1: Power Day
  const completionsByDay = countCompletionsByDayOfWeek(daysWithEntries);
  const bestDay = getBestDayOfWeek(completionsByDay);
  const bestDayCount = completionsByDay[bestDay];
  if (bestDayCount > 0) {
    insightsList.push({
      type: "power_window",
      icon: "⚡",
      headline: "YOUR POWER WINDOW",
      body: `You finalize the highest volume of work on <strong>${bestDay}s</strong>. Focus deep work windows on this day.`,
      sub: "Calculated across your historical completions ledger"
    });
  }

  // Insight 2: Recurring Blocker
  const blockers = countBlockerTags(daysWithEntries);
  const sortedBlockers = Object.entries(blockers).sort((a,b) => b[1] - a[1]);
  if (sortedBlockers.length > 0 && sortedBlockers[0][1] >= 2) {
    const topBlocker = sortedBlockers[0][0];
    const topCount = sortedBlockers[0][1];
    const pct = Math.round((topCount / daysWithEntries.length) * 100);
    insightsList.push({
      type: "recurring_friction",
      icon: "🚧",
      headline: "RECURRING FRICTION",
      body: `<strong>"${topBlocker}"</strong> is your top bottleneck, disrupting <strong>${pct}%</strong> of recorded days. Consider re-evaluating your environment when this occurs.`,
      sub: `Logged as blocker ${topCount} times`
    });
  }

  // Insight 3: Tomorrow Note Correlation
  const correlation = calculateNoteCorrelation(daysWithEntries);
  if (correlation.sampleSize >= 3) {
    insightsList.push({
      type: "momentum_pattern",
      icon: "📈",
      headline: "MOMENTUM PATTERN",
      body: `Detailed notes (>20 chars) correlate with a <strong>${correlation.specificRate}%</strong> task completion rate tomorrow, compared to <strong>${correlation.vagueRate}%</strong> when vague.`,
      sub: `Based on correlation analysis of ${correlation.sampleSize} adjacent days`
    });
  }

  // Insight 4: Streak Break Days
  const streakBreaks = findStreakBreakDays(entries);
  if (streakBreaks.length > 0) {
    insightsList.push({
      type: "streak_health",
      icon: "🔥",
      headline: "STREAK HEALTH",
      body: `You are most prone to breaking productive streaks on <strong>${streakBreaks[0]}s</strong>. Allocate lighter lists or extra padding on these days.`,
      sub: `Streak break frequency is highest on this day`
    });
  }

  // Insight 5: Consistency MoM
  const thisMonth = getMonthlyRate(entries, 0);
  const lastMonth = getMonthlyRate(entries, -1);
  const trendSymbol = thisMonth >= lastMonth ? "↑" : "↓";
  const trendLabel = thisMonth >= lastMonth ? "Improving" : "Declining";
  insightsList.push({
    type: "consistency_score",
    icon: "🗓️",
    headline: "CONSISTENCY SCORE",
    body: `Your EOD logging consistency rate is <strong>${thisMonth}%</strong> this month compared to <strong>${lastMonth}%</strong> last month.`,
    sub: `${trendSymbol} ${trendLabel} trend indicators`
  });

  return insightsList;
}

// ═══════════════════════════════════════════════════════════════════
// SECTION 5 — SVG HELPERS
// ═══════════════════════════════════════════════════════════════════

/**
 * Builds the progress ring SVG
 */
function buildProgressRing(percent, streak) {
  const circumference = 2 * Math.PI * 50; // radius = 50 -> ~314
  const offset = circumference - (percent / 100) * circumference;
  const isZero = streak === 0 && percent === 0;

  return `
    <div class="streak-ring-wrap">
      <svg class="streak-ring-svg" viewBox="0 0 116 116">
        <defs>
          <linearGradient id="ringGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="var(--color-accent-primary)" />
            <stop offset="100%" stop-color="var(--color-green)" />
          </linearGradient>
        </defs>
        <circle class="streak-ring__track" cx="58" cy="58" r="50"></circle>
        <circle class="streak-ring__fill ${percent === 100 ? 'streak-ring__fill--complete' : ''} ${isZero ? 'streak-ring__fill--zero' : ''}" 
                cx="58" cy="58" r="50"
                style="stroke-dashoffset: ${isZero ? 0 : offset};"></circle>
      </svg>
      <div class="streak-ring__inner">
        <div class="streak-ring__number">${streak}</div>
        <div class="streak-ring__label">day streak</div>
      </div>
    </div>
  `;
}

/**
 * Hand-coded bar chart generator
 */
function buildBarChart(data) {
  // data = [ { day: 'MON', count: 2 }, ... ]
  const height = 140;
  const width = 600;
  const maxVal = 3;
  const padding = 20;

  let barsHTML = "";
  data.forEach((d, i) => {
    const colWidth = (width - padding * 2) / 7;
    const barWidth = 32;
    const x = padding + i * colWidth + (colWidth - barWidth) / 2;
    const barHeight = d.count === 0 ? 0 : (d.count / maxVal) * (height - 40);
    const y = height - 30 - barHeight;

    const todayDateKey = getTodayKey();
    const targetDayName = new Date(d.date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase();
    const isToday = d.date === todayDateKey;
    const fillOpacity = isToday ? "1.0" : "0.12";
    const strokeWidth = isToday ? "0" : "0";

    barsHTML += `
      <g class="chart-bar" data-date="${d.date}" data-info="${d.count} completions on ${targetDayName}">
        <!-- Transparent hover target -->
        <rect x="${x - 10}" y="10" width="${barWidth + 20}" height="${height - 30}" fill="transparent" cursor="pointer"></rect>
        
        <!-- The actual bar -->
        <rect x="${x}" y="${y}" width="${barWidth}" height="${barHeight}" 
              rx="4" ry="4" 
              fill="var(--color-accent-primary)" 
              fill-opacity="${fillOpacity}"
              style="transform-origin: ${x + barWidth/2}px ${height - 30}px; transform: scaleY(0); animation: barGrow 0.5s var(--ease-out-expo) ${i * 60}ms forwards;">
        </rect>
        <text x="${x + barWidth/2}" y="${height - 10}" 
              font-family="JetBrains Mono, monospace" 
              font-size="10" 
              fill="${isToday ? 'var(--color-text-primary)' : 'var(--color-text-tertiary)'}" 
              text-anchor="middle">${d.day}</text>
      </g>
    `;
  });

  return `
    <svg class="bar-chart-svg" viewBox="0 0 ${width} ${height}">
      <style>
        @keyframes barGrow { to { transform: scaleY(1); } }
      </style>
      <!-- Y-Axis Gridlines -->
      <line x1="${padding}" y1="${height - 30}" x2="${width - padding}" y2="${height - 30}" stroke="var(--color-border)" stroke-width="1"></line>
      <line x1="${padding}" y1="${height - 30 - (1/3)*(height-40)}" x2="${width - padding}" y2="${height - 30 - (1/3)*(height-40)}" stroke="var(--color-border)" stroke-opacity="0.3" stroke-width="1" stroke-dasharray="4 4"></line>
      <line x1="${padding}" y1="${height - 30 - (2/3)*(height-40)}" x2="${width - padding}" y2="${height - 30 - (2/3)*(height-40)}" stroke="var(--color-border)" stroke-opacity="0.3" stroke-width="1" stroke-dasharray="4 4"></line>
      <line x1="${padding}" y1="10" x2="${width - padding}" y2="10" stroke="var(--color-border)" stroke-opacity="0.3" stroke-width="1" stroke-dasharray="4 4"></line>
      
      <!-- Axis Labels -->
      <text x="${padding - 5}" y="${height - 26}" font-family="JetBrains Mono" font-size="9" fill="var(--color-text-tertiary)" text-anchor="end">0</text>
      <text x="${padding - 5}" y="${height - 26 - (1/3)*(height-40)}" font-family="JetBrains Mono" font-size="9" fill="var(--color-text-tertiary)" text-anchor="end">1</text>
      <text x="${padding - 5}" y="${height - 26 - (2/3)*(height-40)}" font-family="JetBrains Mono" font-size="9" fill="var(--color-text-tertiary)" text-anchor="end">2</text>
      <text x="${padding - 5}" y="${14}" font-family="JetBrains Mono" font-size="9" fill="var(--color-text-tertiary)" text-anchor="end">3</text>

      ${barsHTML}
    </svg>
  `;
}

/**
 * Sparkline month-over-month builder
 */
function buildSparkline(monthlyData) {
  // monthlyData = [ { label: 'Oct', count: 12 }, ... ]
  const width = 600;
  const height = 120;
  const padding = 30;

  if (monthlyData.length < 2) {
    return `<div class="empty-state-label">Need at least 2 months of entries to map trendlines.</div>`;
  }

  const maxVal = Math.max(...monthlyData.map(d => d.count), 1);
  const points = [];
  const colWidth = (width - padding * 2) / (monthlyData.length - 1);

  monthlyData.forEach((d, i) => {
    const x = padding + i * colWidth;
    const y = height - 20 - (d.count / maxVal) * (height - 40);
    points.push({ x, y, label: d.label, count: d.count });
  });

  const polylinePoints = points.map(p => `${p.x},${p.y}`).join(' ');
  const areaPoints = `${points[0].x},${height - 20} ` + polylinePoints + ` ${points[points.length - 1].x},${height - 20}`;

  let axisHTML = "";
  let dotsHTML = "";

  points.forEach((p) => {
    axisHTML += `
      <text x="${p.x}" y="${height - 2}" 
            font-family="JetBrains Mono" font-size="9" 
            fill="var(--color-text-tertiary)" text-anchor="middle">${p.label}</text>
    `;
    dotsHTML += `
      <circle cx="${p.x}" cy="${p.y}" r="4" fill="var(--color-accent-primary)" class="sparkline-dot" data-info="${p.count} entries in ${p.label}" cursor="pointer"></circle>
    `;
  });

  return `
    <svg class="sparkline-svg" viewBox="0 0 ${width} ${height}">
      <defs>
        <linearGradient id="sparklineGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="var(--color-accent-primary)" stop-opacity="0.15" />
          <stop offset="100%" stop-color="var(--color-accent-primary)" stop-opacity="0" />
        </linearGradient>
      </defs>
      
      <!-- Base Line -->
      <line x1="${padding}" y1="${height - 20}" x2="${width - padding}" y2="${height - 20}" stroke="var(--color-border)" stroke-width="1"></line>

      <!-- Gradient Area -->
      <polygon points="${areaPoints}" fill="url(#sparklineGrad)"></polygon>

      <!-- Line -->
      <polyline points="${polylinePoints}" fill="none" stroke="var(--color-accent-primary)" stroke-width="2"></polyline>

      <!-- Grid lines -->
      ${points.map(p => `<line x1="${p.x}" y1="10" x2="${p.x}" y2="${height-20}" stroke="var(--color-border)" stroke-opacity="0.1" stroke-width="1"></line>`).join('')}

      <!-- Dots & Labels -->
      ${axisHTML}
      ${dotsHTML}
    </svg>
  `;
}

/**
 * Builds the GitHub-style annual heatmap
 */
function buildHeatmapGrid(entries) {
  const totalWeeks = 53;
  const daysInWeek = 7;
  
  // Build data map representing the past year (364 days) leading up to today
  const cellsMap = {};
  const today = new Date();
  
  // Calculate back 53 weeks to start on a Monday
  const startDate = new Date();
  startDate.setDate(today.getDate() - (totalWeeks * 7) + 1);

  // Group cells by month to output header labels properly
  const cols = [];
  const monthLabels = [];
  let currentMonthName = "";

  const checkDate = new Date(startDate);
  for (let w = 0; w < totalWeeks; w++) {
    const weekCells = [];
    let weekMonthLabel = "";
    
    for (let d = 0; d < daysInWeek; d++) {
      const dateKey = checkDate.toLocaleDateString('en-CA');
      const entry = entries[dateKey];
      
      let level = 0;
      if (entry) {
        if (entry.isPartial) level = 1;
        else {
          const comps = entry.completions.filter(c => c.trim() !== "").length;
          if (comps < 3) level = 2;
          else level = 3;
        }
      }

      weekCells.push({ dateKey, level, dateObj: new Date(checkDate) });

      // Identify the dominant month label for this column
      if (d === 0) {
        const mName = checkDate.toLocaleDateString('en-US', { month: 'short' });
        if (mName !== currentMonthName) {
          weekMonthLabel = mName;
          currentMonthName = mName;
        }
      }
      checkDate.setDate(checkDate.getDate() + 1);
    }
    cols.push({ cells: weekCells, label: weekMonthLabel });
  }

  let html = `<div class="activity-heatmap">`;
  
  // Month Labels Row offsets (since we have a flex column structure, we render columns)
  cols.forEach((col, idx) => {
    html += `<div class="activity-heatmap__month-col">`;
    html += `<div class="activity-heatmap__month-label">${col.label || '&nbsp;'}</div>`;
    html += `<div class="activity-heatmap__week">`;
    
    col.cells.forEach((cell, cellIdx) => {
      const formattedDate = cell.dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
      let statusStr = "No entry logged";
      if (cell.level === 1) statusStr = "Partial entry logged";
      if (cell.level === 2) statusStr = "Entry logged";
      if (cell.level === 3) statusStr = "Proof of Work Complete (3/3)";

      const staggerDelay = idx * 6 + cellIdx * 2;

      html += `
        <div class="activity-heatmap__cell activity-heatmap__cell--l${cell.level}"
             style="animation-delay: ${staggerDelay}ms"
             data-info="${formattedDate} : ${statusStr}">
        </div>
      `;
    });

    html += `</div>`;
    html += `</div>`;
  });

  html += `</div>`;
  return html;
}

// ═══════════════════════════════════════════════════════════════════
// SECTION 6 — RENDERERS
// ═══════════════════════════════════════════════════════════════════

const appContainer = document.getElementById("app");

function renderToday() {
  const data = loadData();
  const todayKey = getTodayKey();
  const entry = data.entries[todayKey];
  const draft = loadDraft(todayKey);

  const displayDate = formatDateDisplay(todayKey);
  const totalDaysCount = Object.keys(data.entries).length;
  const streak = calculateStreak(data.entries);

  // If saved today, render read-only state directly
  if (entry) {
    showReadOnlyEntry(entry, totalDaysCount, streak);
    return;
  }

  // Else, render form
  appContainer.innerHTML = `
    <div class="page-container page-enter">
      <header class="today-header anim-item" style="animation-delay: 100ms">
        <div class="today-header__top-row">
          <time datetime="${todayKey}" class="today-header__date">${displayDate}</time>
          <div class="today-header__day-count">DAY ${totalDaysCount + 1}</div>
        </div>
        <div class="today-header__divider"></div>
        <div class="streak-ring-container">
          <div id="ring-target"></div>
          <p class="today-greeting" id="greeting-target"></p>
        </div>
      </header>

      <form id="today-form" class="entry-form">
        <!-- Completions Card -->
        <section class="entry-card anim-item" id="card-completions" style="animation-delay: 300ms">
          <div class="entry-card__header">
            <div class="entry-card__icon entry-card__icon--green" aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M3 8.5L6.5 12L13 5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
            </div>
            <h2 class="entry-card__title" id="completions-title">What did you finish today?</h2>
            <div class="entry-card__counter" id="completions-counter">0 of 3</div>
          </div>
          <div class="completion-rows" role="group" aria-labelledby="completions-title">
            <div class="completion-row" data-row-idx="0">
              <span class="completion-row__ordinal" aria-hidden="true">01</span>
              <input type="text" class="completion-row__input" data-idx="0" placeholder="Shipped the onboarding redesign" aria-label="First completion" />
              <div class="completion-row__check" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 16 16" fill="none"><path d="M3 8.5L6.5 12L13 5" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
              </div>
            </div>
            <div class="completion-row" data-row-idx="1">
              <span class="completion-row__ordinal" aria-hidden="true">02</span>
              <input type="text" class="completion-row__input" data-idx="1" placeholder="Reviewed Q3 financial projections" aria-label="Second completion" />
              <div class="completion-row__check" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 16 16" fill="none"><path d="M3 8.5L6.5 12L13 5" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
              </div>
            </div>
            <div class="completion-row" data-row-idx="2">
              <span class="completion-row__ordinal" aria-hidden="true">03</span>
              <input type="text" class="completion-row__input" data-idx="2" placeholder="Fixed the auth bug in prod" aria-label="Third completion" />
              <div class="completion-row__check" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 16 16" fill="none"><path d="M3 8.5L6.5 12L13 5" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
              </div>
            </div>
          </div>
        </section>

        <!-- Blocker Card -->
        <section class="entry-card anim-item" id="card-blockers" style="animation-delay: 420ms">
          <div class="entry-card__header">
            <div class="entry-card__icon entry-card__icon--amber" aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><rect x="7" y="3" width="2" height="6" rx="1" fill="currentColor"/><rect x="7" y="11" width="2" height="2" rx="1" fill="currentColor"/></svg>
            </div>
            <h2 class="entry-card__title">What blocked you?</h2>
          </div>
          <div class="blocker-tags" role="radiogroup" aria-label="Select blocker category">
            ${BLOCKER_TAGS.map(t => `
              <button type="button" class="blocker-tag" data-tag-id="${t.id}" role="radio" aria-checked="false">
                ${t.icon} ${t.label}
              </button>
            `).join('')}
          </div>
          <div id="custom-tag-wrap" class="blocker-custom-wrap">
            <input type="text" id="custom-tag-input" class="blocker-custom-input" placeholder="Type custom blocker name..." maxlength="24" aria-label="Custom blocker tag" />
          </div>
          <textarea id="blocker-note" class="blocker-note-textarea" placeholder="Any context? (optional)" maxlength="200" aria-label="Blocker details"></textarea>
        </section>

        <!-- Tomorrow's Note Card -->
        <section class="entry-card anim-item" style="animation-delay: 540ms">
          <div class="entry-card__header">
            <div class="entry-card__icon entry-card__icon--blue" aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M3 4h10M3 8h7M3 12h5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
            </div>
            <h2 class="entry-card__title">What should tomorrow-you know?</h2>
          </div>
          <div class="tomorrow-textarea-wrap">
            <textarea id="tomorrow-note" class="tomorrow-textarea" placeholder="Tomorrow's most important context..." maxlength="280" aria-label="Notes for tomorrow"></textarea>
            <div id="tomorrow-charcount" class="tomorrow-charcount">0 / 280</div>
          </div>
        </section>

        <!-- Action / Save Row -->
        <div class="save-btn-wrap anim-item" style="animation-delay: 650ms">
          <button type="submit" id="save-btn" class="save-btn" disabled>
            <span>Save Today's Entry</span>
          </button>
          <div id="draft-whisper" class="save-draft-whisper">Draft saved</div>
          <div id="validation-msg" class="validation-msg"></div>
        </div>
      </form>
    </div>
  `;

  // Apply Username to greeting
  const greetingEl = document.getElementById("greeting-target");
  if (data.settings.userName) {
    greetingEl.innerHTML = `hi, ${data.settings.userName}. Let's summarize the ledger.`;
  } else {
    greetingEl.innerHTML = `Let's summarize the ledger.`;
  }

  // Pre-fill fields from Draft or set up default state
  initTodayForm(draft, streak);
}

function renderLog() {
  const data = loadData();
  const entries = Object.values(data.entries).sort((a,b) => b.completedAt - a.completedAt);
  const totalCount = entries.length;

  if (totalCount === 0) {
    appContainer.innerHTML = `
      <div class="page-container page-enter">
        <header class="log-header">
          <h1 class="log-header__title">Your Log</h1>
          <p class="log-header__meta">0 entries logged</p>
        </header>
        <div class="empty-state">
          <div class="empty-state__illustration" aria-hidden="true">
            <svg width="100" height="80" viewBox="0 0 100 80" fill="none">
              <rect x="10" y="10" width="80" height="60" rx="4" stroke="currentColor" stroke-width="2" stroke-opacity="0.3"></rect>
              <line x1="24" y1="26" x2="76" y2="26" stroke="currentColor" stroke-width="2" stroke-opacity="0.2"></line>
              <line x1="24" y1="38" x2="76" y2="38" stroke="currentColor" stroke-width="2" stroke-opacity="0.2"></line>
              <line x1="24" y1="50" x2="56" y2="50" stroke="currentColor" stroke-width="2" stroke-opacity="0.2"></line>
            </svg>
          </div>
          <h2 class="empty-state__title">Nothing here yet.</h2>
          <p class="empty-state__body">Your chronological EOD ledger will materialize once you finalize your first logged day.</p>
        </div>
      </div>
    `;
    return;
  }

  // Count elements this month
  const currentMonthNum = new Date().getMonth();
  const currentYear = new Date().getFullYear();
  const entriesThisMonth = entries.filter(e => {
    const d = new Date(e.date + 'T00:00:00');
    return d.getMonth() === currentMonthNum && d.getFullYear() === currentYear;
  }).length;

  // Group by Month/Year
  const monthGroups = {};
  entries.forEach(e => {
    const d = new Date(e.date + 'T00:00:00');
    const label = d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }).toUpperCase();
    if (!monthGroups[label]) monthGroups[label] = [];
    monthGroups[label].push(e);
  });

  let groupsHTML = "";
  Object.entries(monthGroups).forEach(([monthLabel, monthEntries]) => {
    groupsHTML += `
      <section class="log-month-group" aria-label="${monthLabel}">
        <div class="log-month-header" aria-hidden="true">
          <div class="log-month-header__label">${monthLabel}</div>
          <div class="log-month-header__line"></div>
          <div class="log-month-header__count">(${monthEntries.length} ${monthEntries.length === 1 ? 'entry' : 'entries'})</div>
        </div>
        <div class="log-month-list">
          ${monthEntries.map(e => buildLogEntryRow(e)).join('')}
        </div>
      </section>
    `;
  });

  appContainer.innerHTML = `
    <div class="page-container page-enter">
      <header class="log-header">
        <h1 class="log-header__title">Your Log</h1>
        <p class="log-header__meta">${totalCount} ${totalCount === 1 ? 'entry' : 'entries'} · ${entriesThisMonth} this month</p>
      </header>
      <div class="log-ledger-wrap">
        ${groupsHTML}
      </div>
    </div>
  `;

  // Attach event listeners to expanded rows
  attachLogEvents();
}

/**
 * Renders the weekly overview dashboard
 */
let currentWeekOffset = 0; // State persistent across clicks while on week page

function renderWeek() {
  renderWeekView(currentWeekOffset);
}

function renderWeekView(offset) {
  const data = loadData();
  const weekDays = getWeekDays(offset);
  const todayStr = getTodayKey();

  const mondayStr = formatDateDisplay(weekDays[0], true);
  const sundayStr = formatDateDisplay(weekDays[6], true);
  const selectorLabel = `${weekDays[0].split('-')[1]}/${weekDays[0].split('-')[2]} – ${weekDays[6].split('-')[1]}/${weekDays[6].split('-')[2]}`;

  // Gather entries in this week range
  let completeCount = 0;
  let totalTasks = 0;
  let activeEntryCount = 0;
  
  const weeklyData = weekDays.map((dateStr) => {
    const entry = data.entries[dateStr];
    const dObj = new Date(dateStr + 'T00:00:00');
    const dayAbbr = dObj.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase();
    const dateNum = dObj.getDate();

    let status = "empty";
    let taskCount = 0;

    if (entry) {
      activeEntryCount++;
      if (entry.isPartial) {
        status = "partial";
        taskCount = entry.completions.filter(c => c.trim() !== "").length;
      } else {
        status = "complete";
        taskCount = 3;
        completeCount++;
      }
      totalTasks += taskCount;
    }

    return { date: dateStr, day: dayAbbr, num: dateNum, status, count: taskCount };
  });

  const hasAnyData = activeEntryCount > 0;

  // Blocker Counts
  const blockerCounts = {};
  weekDays.forEach(dateStr => {
    const entry = data.entries[dateStr];
    if (entry && entry.blocker && entry.blocker.tag) {
      const tagLabel = entry.blocker.tag === "custom" && entry.blocker.customTag
        ? entry.blocker.customTag.toLowerCase()
        : getBlockerLabel(entry.blocker.tag);
      if (tagLabel) {
        blockerCounts[tagLabel] = (blockerCounts[tagLabel] || 0) + 1;
      }
    }
  });

  const topBlockerSorted = Object.entries(blockerCounts).sort((a,b) => b[1] - a[1]);
  const topBlockerVal = topBlockerSorted.length > 0 ? topBlockerSorted[0][0] : "None";

  // Best day of all time calculation
  const completionsByDay = countCompletionsByDayOfWeek(Object.values(data.entries));
  const bestDay = Object.keys(data.entries).length > 0 ? getBestDayOfWeek(completionsByDay) : "None";

  // Render Layout
  appContainer.innerHTML = `
    <div class="page-container page-enter">
      <header class="week-header">
        <h1 class="week-header__title">Weekly Review</h1>
        <div class="week-selector">
          <button id="week-prev" class="week-nav-btn" aria-label="Previous week">
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M9 1l-5 6 5 6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </button>
          <div class="week-selector__wrap">
            <div class="week-selector__label">${selectorLabel}</div>
            ${offset === 0 ? '<div class="week-selector__current-label">Current Week</div>' : ''}
          </div>
          <button id="week-next" class="week-nav-btn" ${offset === 0 ? 'disabled' : ''} aria-label="Next week">
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M5 1l5 6-5 6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </button>
        </div>
      </header>

      <!-- Heatmap strip -->
      <div class="week-heatmap" role="group" aria-label="Weekly completion status">
        ${weeklyData.map(d => {
          const isToday = d.date === todayStr;
          const statusClass = d.status === "complete" ? "week-heatmap__square--complete" : 
                              d.status === "partial" ? "week-heatmap__square--partial" : "";
          const todayClass = isToday ? "week-heatmap__square--today" : "";
          
          let tooltipText = `${formatDateDisplay(d.date)}: `;
          if (d.status === "complete") tooltipText += "Completed (3/3)";
          else if (d.status === "partial") tooltipText += `Partial completion (${d.count}/3)`;
          else tooltipText += "No entry logged";

          return `
            <div class="week-heatmap__cell">
              <div class="week-heatmap__square ${statusClass} ${todayClass}" data-info="${tooltipText}"></div>
              <span class="week-heatmap__day-label">${d.day}</span>
              <span class="week-heatmap__date-num">${d.num}</span>
            </div>
          `;
        }).join('')}
      </div>

      ${!hasAnyData ? `
        <div class="empty-state">
          <div class="empty-state__illustration" aria-hidden="true">
            <svg width="100" height="80" viewBox="0 0 100 80" fill="none">
              <rect x="15" y="15" width="70" height="50" rx="6" stroke="currentColor" stroke-width="2" stroke-opacity="0.3"/>
              <path d="M30 40h40" stroke="currentColor" stroke-width="2" stroke-opacity="0.2"/>
            </svg>
          </div>
          <h2 class="empty-state__title">No entries this week.</h2>
          <p class="empty-state__body">Every streak has to start somewhere. Log today's progress to begin building data indicators.</p>
        </div>
      ` : `
        <!-- Stats cards grid -->
        <div class="week-stats-grid">
          <div class="stat-card">
            <div class="stat-card__number">${activeEntryCount}</div>
            <div class="stat-card__label">entries logged</div>
          </div>
          <div class="stat-card">
            <div class="stat-card__number">${totalTasks}</div>
            <div class="stat-card__label">tasks done</div>
          </div>
          <div class="stat-card">
            <div class="stat-card__value" style="font-size: ${topBlockerVal.length > 12 ? 'var(--text-xs)' : 'var(--text-base)'}">${topBlockerVal}</div>
            <div class="stat-card__label">top blocker</div>
          </div>
          <div class="stat-card">
            <div class="stat-card__value">${bestDay}</div>
            <div class="stat-card__label">best day</div>
          </div>
        </div>

        <!-- Completions Chart Card -->
        <section class="chart-section" aria-label="Daily Completion Chart">
          <h2 class="chart-section__title">Completions per day this week</h2>
          ${buildBarChart(weeklyData)}
        </section>

        <!-- Blocker breakdown & Tomorrow notes columns -->
        <div style="display: grid; grid-template-columns: 1fr; gap: var(--space-5); margin-top: var(--space-5);">
          <!-- Blockers Card -->
          <section class="chart-section" aria-label="Blockers frequency chart">
            <h2 class="chart-section__title">Blockers this week</h2>
            <div id="blockers-bars-container">
              ${buildWeeklyBlockerBars(blockerCounts)}
            </div>
          </section>

          <!-- Notes Card -->
          <section class="chart-section" aria-label="Tomorrow's notes list">
            <h2 class="chart-section__title">Notes from this week</h2>
            <div class="tomorrow-notes-list">
              ${weekDays.map(dateStr => {
                const entry = data.entries[dateStr];
                const dObj = new Date(dateStr + 'T00:00:00');
                const dayAbbr = dObj.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase();
                const noteText = entry && entry.tomorrowNote ? entry.tomorrowNote.trim() : "";
                
                return `
                  <div class="tomorrow-note-item">
                    <span class="tomorrow-note-item__day">${dayAbbr}</span>
                    <span class="tomorrow-note-item__arrow">→</span>
                    <span class="tomorrow-note-item__text ${noteText === "" ? 'tomorrow-note-item__text--empty' : ''}">
                      ${noteText || '—'}
                    </span>
                  </div>
                `;
              }).join('')}
            </div>
          </section>
        </div>
      `}
    </div>
  `;

  // Attach nav handlers for week navigation
  document.getElementById("week-prev").addEventListener("click", () => {
    currentWeekOffset--;
    renderWeekView(currentWeekOffset);
  });
  
  const nextBtn = document.getElementById("week-next");
  if (nextBtn) {
    nextBtn.addEventListener("click", () => {
      if (currentWeekOffset < 0) {
        currentWeekOffset++;
        renderWeekView(currentWeekOffset);
      }
    });
  }

  setupHeatmapTooltips();
}

/**
 * Builds horizontal blocker tag frequency bars for the week review page
 */
function buildWeeklyBlockerBars(blockerCounts) {
  const sorted = Object.entries(blockerCounts).sort((a,b) => b[1] - a[1]);
  if (sorted.length === 0) {
    return `
      <div class="empty-state" style="padding: var(--space-6) 0;">
        <p class="empty-state__body">No blockers logged this week.</p>
      </div>
    `;
  }

  const maxVal = sorted[0][1];

  return sorted.map(([tag, count], idx) => {
    const percentage = Math.round((count / maxVal) * 100);
    // Trigger animation frame after rendering
    setTimeout(() => {
      const fillEl = document.getElementById(`weekly-blocker-fill-${idx}`);
      if (fillEl) fillEl.style.width = `${percentage}%`;
    }, 50);

    return `
      <div class="blocker-bar-row">
        <span class="blocker-bar-row__label">${tag}</span>
        <div class="blocker-bar-row__track">
          <div id="weekly-blocker-fill-${idx}" class="blocker-bar-row__fill"></div>
        </div>
        <span class="blocker-bar-row__count">${count}</span>
      </div>
    `;
  }).join('');
}

/**
 * Renders the Insights Pattern Engine page
 */
function renderInsights() {
  const data = loadData();
  const entries = Object.values(data.entries);
  const totalEntries = entries.length;

  if (totalEntries < 3) {
    appContainer.innerHTML = `
      <div class="page-container page-enter">
        <header class="insights-header">
          <h1 class="insights-header__title">Insights</h1>
          <p class="insights-header__meta">Based on all logs</p>
        </header>
        <div class="empty-state">
          <div class="empty-state__illustration" aria-hidden="true">
            <svg width="100" height="80" viewBox="0 0 100 80" fill="none">
              <path d="M50 15v50M25 40h50" stroke="currentColor" stroke-width="2" stroke-opacity="0.3" stroke-linecap="round"/>
              <circle cx="50" cy="40" r="25" stroke="currentColor" stroke-width="2" stroke-opacity="0.1"/>
            </svg>
          </div>
          <h2 class="empty-state__title">Keep logging.</h2>
          <p class="empty-state__body">Insights analyze patterns in completions, blockers, and notes. This engine unlocks once you hit <strong>3 entries</strong> (${totalEntries}/3 logged).</p>
        </div>
      </div>
    `;
    return;
  }

  const currentStreak = calculateStreak(data.entries);
  const longestStreak = calculateLongestStreak(data.entries);
  const generatedInsights = generateInsights(data.entries);

  // Group blockers all-time to build cloud
  const allTimeBlockers = countBlockerTags(entries);
  const sortedAllTimeBlockers = Object.entries(allTimeBlockers).sort((a,b) => b[1] - a[1]);

  // Build sparkline data: entries per month for last 6 months (sorted chronologically)
  const monthlyCounts = {};
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  
  // Initialize last 6 months
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const tempDate = new Date();
    tempDate.setMonth(now.getMonth() - i);
    const label = `${monthNames[tempDate.getMonth()]} ${tempDate.getFullYear().toString().substring(2)}`;
    monthlyCounts[label] = { count: 0, sortKey: tempDate.getFullYear() * 100 + tempDate.getMonth() };
  }

  // Populate data
  entries.forEach(e => {
    const eDate = new Date(e.date + 'T00:00:00');
    const label = `${monthNames[eDate.getMonth()]} ${eDate.getFullYear().toString().substring(2)}`;
    if (monthlyCounts[label]) {
      monthlyCounts[label].count++;
    }
  });

  const sparklineData = Object.entries(monthlyCounts)
    .map(([label, val]) => ({ label, count: val.count, sortKey: val.sortKey }))
    .sort((a,b) => a.sortKey - b.sortKey);

  // Trigger streak bars animation
  setTimeout(() => {
    const currentBar = document.getElementById("insights-current-bar");
    const recordBar = document.getElementById("insights-record-bar");
    if (currentBar && recordBar) {
      const maxStreak = Math.max(longestStreak, 1);
      currentBar.style.width = `${(currentStreak / maxStreak) * 100}%`;
      recordBar.style.width = `100%`;
    }
  }, 50);

  appContainer.innerHTML = `
    <div class="page-container page-enter">
      <header class="insights-header">
        <h1 class="insights-header__title">Insights</h1>
        <p class="insights-header__meta">Based on your historical ledger data</p>
      </header>

      <!-- Streak Banner -->
      <section class="streak-banner anim-item" style="animation-delay: 80ms" aria-label="Streak summaries">
        <div class="streak-banner__item">
          <div class="streak-banner__label">Current Streak</div>
          <div class="streak-banner__number">${currentStreak} days</div>
          <div class="streak-banner__bar-track">
            <div id="insights-current-bar" class="streak-banner__bar-fill"></div>
          </div>
        </div>
        <div class="streak-banner__item">
          <div class="streak-banner__label">Longest Streak</div>
          <div class="streak-banner__number">${longestStreak} days</div>
          <div class="streak-banner__bar-track">
            <div id="insights-record-bar" class="streak-banner__bar-fill" style="background: var(--color-green);"></div>
          </div>
        </div>
        <div class="streak-banner__item">
          <div class="streak-banner__label">Total Entries</div>
          <div class="streak-banner__number">${totalEntries}</div>
        </div>
      </section>

      <!-- GitHub Heatmap -->
      <section class="activity-heatmap-wrap anim-item" style="animation-delay: 150ms">
        <h2 class="activity-heatmap-title">Activity Ledger</h2>
        ${buildHeatmapGrid(data.entries)}
      </section>

      <!-- Pattern Cards -->
      <section class="insight-cards anim-item" style="animation-delay: 220ms" aria-label="Behavioral patterns">
        ${generatedInsights.map(insight => `
          <div class="insight-card">
            <div class="insight-card__icon" aria-hidden="true">${insight.icon}</div>
            <div class="insight-card__content">
              <h3 class="insight-card__headline">${insight.headline}</h3>
              <p class="insight-card__body">${insight.body}</p>
              ${insight.sub ? `<div class="insight-card__sub">${insight.sub}</div>` : ''}
            </div>
          </div>
        `).join('')}
      </section>

      <div style="display: grid; grid-template-columns: 1fr; gap: var(--space-5);">
        <!-- Blocker tag cloud -->
        <section class="chart-section anim-item" style="animation-delay: 280ms" aria-label="Blocker tag cloud">
          <h2 class="chart-section__title">All-Time Blocker Frequencies</h2>
          <div class="tag-cloud">
            ${sortedAllTimeBlockers.length === 0 ? `
              <div class="empty-state" style="padding: var(--space-6) 0;">
                <p class="empty-state__body">No blocker tags logged yet.</p>
              </div>
            ` : buildTagCloud(sortedAllTimeBlockers)}
          </div>
        </section>

        <!-- Sparkline Trend Chart -->
        <section class="chart-section anim-item" style="animation-delay: 340ms" aria-label="Monthly logging trendline">
          <h2 class="chart-section__title">Entries per Month (Last 6 Months)</h2>
          ${buildSparkline(sparklineData)}
        </section>
      </div>
    </div>
  `;

  setupHeatmapTooltips();
}

/**
 * Builds proportional cloud tags for Insights view
 */
function buildTagCloud(sortedAllTimeBlockers) {
  if (sortedAllTimeBlockers.length === 0) return "";
  const maxFreq = sortedAllTimeBlockers[0][1];

  return sortedAllTimeBlockers.map(([tag, count]) => {
    // Proportional font sizing between 11px and 22px
    const minSize = 11;
    const maxSize = 20;
    const fontSize = maxFreq === 1 ? minSize : minSize + ((count - 1) / (maxFreq - 1)) * (maxSize - minSize);
    
    // Proportional styling intensities
    let colorStyle = "var(--color-text-secondary)";
    let borderStyle = "var(--color-border)";
    let bgStyle = "var(--color-bg-tertiary)";

    if (count === maxFreq) {
      colorStyle = "var(--color-amber)";
      borderStyle = "var(--color-amber-border)";
      bgStyle = "var(--color-amber-dim)";
    } else if (count >= maxFreq / 2) {
      colorStyle = "var(--color-text-primary)";
      borderStyle = "var(--color-border-active)";
    }

    return `
      <span class="tag-cloud__pill" 
            style="font-size: ${fontSize}px; color: ${colorStyle}; border-color: ${borderStyle}; background: ${bgStyle};"
            title="Logged ${count} times">
        ${tag}
      </span>
    `;
  }).join('');
}

// ═══════════════════════════════════════════════════════════════════
// SECTION 7 — TODAY PAGE FORM & ACTION LOGIC
// ═══════════════════════════════════════════════════════════════════

let selectedBlockerTag = null;

function initTodayForm(draftData, streak) {
  const form = document.getElementById("today-form");
  if (!form) return;

  const comps = document.querySelectorAll(".completion-row__input");
  const blockerButtons = document.querySelectorAll(".blocker-tag");
  const customTagWrap = document.getElementById("custom-tag-wrap");
  const customTagInput = document.getElementById("custom-tag-input");
  const blockerNote = document.getElementById("blocker-note");
  const tomorrowNote = document.getElementById("tomorrow-note");
  const saveBtn = document.getElementById("save-btn");

  // Load rotation placeholders randomly
  const placeholderGroup = COMPLETION_PLACEHOLDERS[Math.floor(Math.random() * COMPLETION_PLACEHOLDERS.length)];
  comps.forEach((el, idx) => {
    el.placeholder = placeholderGroup[idx] || "";
  });

  // Pre-populate if Draft exists
  if (draftData) {
    if (draftData.completions) {
      comps.forEach((el, idx) => {
        el.value = draftData.completions[idx] || "";
        updateRowFilledState(el);
      });
    }

    if (draftData.blocker) {
      const block = draftData.blocker;
      if (block.tag) {
        selectBlockerButton(block.tag);
        if (block.tag === "custom") {
          customTagWrap.classList.add("blocker-custom-wrap--visible");
          customTagInput.value = block.customTag || "";
        }
      }
      blockerNote.value = block.note || "";
    }

    if (draftData.tomorrowNote) {
      tomorrowNote.value = draftData.tomorrowNote;
      updateTomorrowCharCount(draftData.tomorrowNote);
    }
  }

  // Render initial ring status
  updateFormCompletionRing(streak);

  // Completions inputs handlers
  comps.forEach(el => {
    el.addEventListener("input", () => {
      debouncedDraftSave();
      updateFormCompletionRing(streak);
    });

    el.addEventListener("blur", () => {
      updateRowFilledState(el);
      debouncedDraftSave();
    });

    el.addEventListener("focus", () => {
      el.parentElement.classList.add("completion-row--focused");
    });

    el.addEventListener("blur", () => {
      el.parentElement.classList.remove("completion-row--focused");
    });
  });

  // Blocker buttons handlers
  blockerButtons.forEach(btn => {
    btn.addEventListener("click", () => {
      const tagId = btn.getAttribute("data-tag-id");
      
      if (selectedBlockerTag === tagId) {
        // Toggle off
        selectedBlockerTag = null;
        btn.setAttribute("aria-checked", "false");
        btn.classList.remove("blocker-tag--selected");
        customTagWrap.classList.remove("blocker-custom-wrap--visible");
      } else {
        selectedBlockerTag = tagId;
        blockerButtons.forEach(b => {
          b.setAttribute("aria-checked", b === btn ? "true" : "false");
          b.classList.toggle("blocker-tag--selected", b === btn);
        });

        if (tagId === "custom") {
          customTagWrap.classList.add("blocker-custom-wrap--visible");
          customTagInput.focus();
        } else {
          customTagWrap.classList.remove("blocker-custom-wrap--visible");
        }
      }

      debouncedDraftSave();
      updateFormCompletionRing(streak);
    });
  });

  customTagInput.addEventListener("input", () => {
    debouncedDraftSave();
    updateFormCompletionRing(streak);
  });

  blockerNote.addEventListener("input", debouncedDraftSave);

  // Tomorrow notes handlers
  tomorrowNote.addEventListener("input", () => {
    updateTomorrowCharCount(tomorrowNote.value);
    debouncedDraftSave();
    updateFormCompletionRing(streak);
  });

  // Handle Form Submission
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    handleSave(streak);
  });
}

function updateRowFilledState(inputEl) {
  const isFilled = inputEl.value.trim() !== "";
  inputEl.parentElement.classList.toggle("completion-row--filled", isFilled);
}

function selectBlockerButton(tagId) {
  selectedBlockerTag = tagId;
  const buttons = document.querySelectorAll(".blocker-tag");
  buttons.forEach(btn => {
    const bid = btn.getAttribute("data-tag-id");
    const check = bid === tagId;
    btn.setAttribute("aria-checked", check ? "true" : "false");
    btn.classList.toggle("blocker-tag--selected", check);
  });
}

function updateTomorrowCharCount(val) {
  const countEl = document.getElementById("tomorrow-charcount");
  if (!countEl) return;
  const len = val.length;
  countEl.innerText = `${len} / 280`;
  countEl.classList.toggle("tomorrow-charcount--warn", len > 260);
}

/**
 * Calculates current form percentage and sets the progress ring
 */
function updateFormCompletionRing(streak) {
  const comps = document.querySelectorAll(".completion-row__input");
  const customTagInput = document.getElementById("custom-tag-input");
  const tomorrowNote = document.getElementById("tomorrow-note");
  
  let filledCount = 0;
  comps.forEach(c => {
    if (c.value.trim() !== "") filledCount++;
  });

  let percent = filledCount * 20; // max 60%

  // Blocker selection adds 20% (if custom, it must also have text)
  if (selectedBlockerTag) {
    if (selectedBlockerTag === "custom") {
      if (customTagInput.value.trim() !== "") percent += 20;
    } else {
      percent += 20;
    }
  }

  // Tomorrow note adds 20%
  if (tomorrowNote && tomorrowNote.value.trim() !== "") {
    percent += 20;
  }

  // Update ring element
  const ringTarget = document.getElementById("ring-target");
  if (ringTarget) {
    ringTarget.innerHTML = buildProgressRing(percent, streak);
  }

  // Update completions card counts
  const countEl = document.getElementById("completions-counter");
  if (countEl) {
    countEl.innerText = `${filledCount} of 3`;
  }
  const compsCard = document.getElementById("card-completions");
  if (compsCard) {
    compsCard.classList.toggle("entry-card--complete", filledCount === 3);
  }

  // Update blocker card counts
  const blockersCard = document.getElementById("card-blockers");
  if (blockersCard) {
    const isBlockerComplete = selectedBlockerTag && (selectedBlockerTag !== "custom" || customTagInput.value.trim() !== "");
    blockersCard.classList.toggle("entry-card--complete-amber", isBlockerComplete);
  }

  // Enable/disable submit button
  // Requirements: at least one completion filled, and blocker tag selected
  const hasOneCompletion = filledCount >= 1;
  const isBlockerSelected = selectedBlockerTag && (selectedBlockerTag !== "custom" || customTagInput.value.trim() !== "");
  const canSave = hasOneCompletion && isBlockerSelected;
  
  const saveBtn = document.getElementById("save-btn");
  if (saveBtn) {
    const wasDisabled = saveBtn.disabled;
    saveBtn.disabled = !canSave;
    if (wasDisabled && canSave) {
      saveBtn.classList.add("save-btn--enabled-pulse");
      setTimeout(() => saveBtn.classList.remove("save-btn--enabled-pulse"), 400);
    }
  }

  // Reset validations
  const valMsg = document.getElementById("validation-msg");
  if (valMsg) valMsg.innerText = "";
}

/**
 * Handle form submission
 */
function handleSave(streak) {
  const comps = document.querySelectorAll(".completion-row__input");
  const customTagInput = document.getElementById("custom-tag-input");
  const blockerNote = document.getElementById("blocker-note");
  const tomorrowNote = document.getElementById("tomorrow-note");
  const saveBtn = document.getElementById("save-btn");
  const valMsg = document.getElementById("validation-msg");

  const completionsArr = Array.from(comps).map(c => c.value.trim());
  const filledCount = completionsArr.filter(c => c !== "").length;

  if (filledCount === 0) {
    valMsg.innerText = "Add at least one thing you finished today.";
    return;
  }

  if (!selectedBlockerTag || (selectedBlockerTag === "custom" && customTagInput.value.trim() === "")) {
    valMsg.innerText = "Select a blocker tag to continue.";
    return;
  }

  // Gather payload
  const todayKey = getTodayKey();
  const isPartial = filledCount < 3;

  const entryPayload = {
    date: todayKey,
    completedAt: Date.now(),
    completions: completionsArr,
    blocker: {
      tag: selectedBlockerTag,
      customTag: selectedBlockerTag === "custom" ? customTagInput.value.trim() : "",
      note: blockerNote.value.trim()
    },
    tomorrowNote: tomorrowNote.value.trim(),
    isPartial: isPartial
  };

  // Loading animation
  const btnSpan = saveBtn.querySelector("span");
  btnSpan.innerText = "Saving...";
  saveBtn.disabled = true;

  setTimeout(() => {
    // Write data
    const data = loadData();
    data.entries[todayKey] = entryPayload;
    saveData(data);
    
    // Clear draft
    clearDraft(todayKey);

    // Success styling state
    saveBtn.classList.add("save-btn--success");
    btnSpan.innerText = "✓ Saved";

    // Confetti
    triggerConfetti(saveBtn);

    setTimeout(() => {
      // Re-render
      renderToday();
      updateNavigationDots();
    }, 800);

  }, 400); // intentional micro-delay
}

/**
 * Custom debounce helper for draft saving
 */
let draftDebounceTimer = null;
function debouncedDraftSave() {
  clearTimeout(draftDebounceTimer);
  
  // Show draft saving whisper state
  const whisper = document.getElementById("draft-whisper");
  if (whisper) whisper.classList.add("save-draft-whisper--visible");

  draftDebounceTimer = setTimeout(() => {
    const comps = document.querySelectorAll(".completion-row__input");
    const customTagInput = document.getElementById("custom-tag-input");
    const blockerNote = document.getElementById("blocker-note");
    const tomorrowNote = document.getElementById("tomorrow-note");

    const todayKey = getTodayKey();
    const draftPayload = {
      completions: Array.from(comps).map(c => c.value.trim()),
      blocker: {
        tag: selectedBlockerTag,
        customTag: selectedBlockerTag === "custom" ? customTagInput.value.trim() : "",
        note: blockerNote ? blockerNote.value.trim() : ""
      },
      tomorrowNote: tomorrowNote ? tomorrowNote.value.trim() : ""
    };

    saveDraft(todayKey, draftPayload);

    setTimeout(() => {
      if (whisper) whisper.classList.remove("save-draft-whisper--visible");
    }, 1000);
  }, 500);
}

/**
 * CSS Confetti particle generator
 */
function triggerConfetti(btnElement) {
  const rect = btnElement.getBoundingClientRect();
  const btnX = rect.left + rect.width / 2;
  const btnY = rect.top + rect.height / 2;

  const count = 12;
  const colors = ["var(--color-accent-primary)", "var(--color-green)", "var(--color-blue)", "var(--color-amber)"];

  for (let i = 0; i < count; i++) {
    const el = document.createElement("div");
    el.className = "confetti-particle";
    el.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
    
    // Position near center of button
    el.style.left = `${btnX + (Math.random() * 80 - 40)}px`;
    el.style.top = `${btnY + (Math.random() * 20 - 10)}px`;

    // Randomized trajectories via custom properties used in standard animations
    const xDist = (Math.random() * 200 - 100);
    const rotation = (Math.random() * 360);
    el.style.setProperty("--x-dist", `${xDist}px`);

    document.body.appendChild(el);
    setTimeout(() => el.remove(), 900);
  }
}

// ═══════════════════════════════════════════════════════════════════
// SECTION 8 — TODAY PAGE READ-ONLY STATE
// ═══════════════════════════════════════════════════════════════════

function showReadOnlyEntry(entry, totalDaysCount, streak) {
  const displayDate = formatDateDisplay(entry.date);
  const blockerText = entry.blocker.tag === "custom" ? entry.blocker.customTag : getBlockerLabel(entry.blocker.tag);

  appContainer.innerHTML = `
    <div class="page-container page-enter">
      <header class="today-header">
        <div class="today-header__top-row">
          <time datetime="${entry.date}" class="today-header__date">${displayDate}</time>
          <div class="today-header__day-count">DAY ${totalDaysCount}</div>
        </div>
        <div class="today-header__divider"></div>
        <div class="streak-ring-container">
          ${buildProgressRing(100, streak)}
          <p class="today-greeting">Entry locked. The ledger remains consistent.</p>
        </div>
      </header>

      <div class="readonly-entry">
        <div class="readonly-entry__header">
          <span class="readonly-entry__date">Today's Receipt</span>
          <div class="readonly-entry__actions">
            <button id="edit-today-btn" class="btn btn--secondary btn--ghost">Edit Entry</button>
          </div>
        </div>

        <!-- Completions Section -->
        <section class="readonly-section" aria-label="Completed accomplishments">
          <div class="readonly-section__label">
            <svg width="12" height="12" viewBox="0 0 16 16" fill="none" style="color:var(--color-green);"><path d="M3 8.5L6.5 12L13 5" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
            Completions
          </div>
          <div class="readonly-completions">
            ${entry.completions.filter(c => c.trim() !== "").map((c, idx) => `
              <div class="readonly-completion-item">
                <span class="readonly-ordinal">0${idx+1}</span>
                <span>${c}</span>
              </div>
            `).join('')}
          </div>
        </section>

        <!-- Blocker Section -->
        <section class="readonly-section" aria-label="Blockers encountered">
          <div class="readonly-section__label">
            <svg width="12" height="12" viewBox="0 0 16 16" fill="none" style="color:var(--color-amber);"><rect x="7" y="3" width="2" height="6" rx="1" fill="currentColor"/><rect x="7" y="11" width="2" height="2" rx="1" fill="currentColor"/></svg>
            Blocker
          </div>
          <div class="blocker-tags">
            <span class="blocker-tag blocker-tag--selected" style="cursor:default;">
              ${blockerText}
            </span>
          </div>
          ${entry.blocker.note ? `
            <div class="log-accordion__note" style="margin-top:var(--space-2); font-style:normal;">
              “${entry.blocker.note}”
            </div>
          ` : ''}
        </section>

        <!-- Tomorrow's Note -->
        <section class="readonly-section" aria-label="Notes for tomorrow">
          <div class="readonly-section__label">
            <svg width="12" height="12" viewBox="0 0 16 16" fill="none" style="color:var(--color-blue);"><path d="M3 4h10M3 8h7M3 12h5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
            Tomorrow's Context
          </div>
          <div class="log-accordion__note" style="font-style:normal; color:var(--color-text-primary);">
            ${entry.tomorrowNote ? `“${entry.tomorrowNote}”` : '<span style="color:var(--color-text-tertiary);">No context note recorded.</span>'}
          </div>
        </section>
      </div>
    </div>
  `;

  // Attach Edit logic
  document.getElementById("edit-today-btn").addEventListener("click", () => {
    // Delete entry temporarily to trigger standard form input rendering populated by it
    const data = loadData();
    const currentEntry = data.entries[entry.date];
    delete data.entries[entry.date];
    saveData(data);
    
    // Save draft based on current values
    saveDraft(entry.date, {
      completions: currentEntry.completions,
      blocker: currentEntry.blocker,
      tomorrowNote: currentEntry.tomorrowNote
    });

    renderToday();
    updateNavigationDots();
  });
}

// ═══════════════════════════════════════════════════════════════════
// SECTION 9 — LOG PAGE ACCORDION LOGIC
// ═══════════════════════════════════════════════════════════════════

function buildLogEntryRow(e) {
  const d = new Date(e.date + 'T00:00:00');
  const dateStr = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }).toUpperCase();
  const dayStr = d.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase();

  const compCount = e.completions.filter(c => c.trim() !== "").length;
  let statusBadge = "";
  let barClass = "";
  let barWidth = "0%";

  if (e.isPartial) {
    statusBadge = `<span class="log-status-badge log-status-badge--partial">Partial</span>`;
    barClass = "log-entry-row__bar-fill--partial";
    barWidth = `${Math.round((compCount / 3) * 100)}%`;
  } else {
    statusBadge = `<span class="log-status-badge log-status-badge--complete">Complete</span>`;
    barWidth = "100%";
  }

  const blockerLabel = e.blocker.tag === "custom" ? e.blocker.customTag : getBlockerLabel(e.blocker.tag);

  return `
    <div class="log-entry-wrapper" id="log-wrapper-${e.date}">
      <div class="log-entry-row" data-date-key="${e.date}" role="button" aria-expanded="false" aria-controls="accordion-${e.date}">
        <div class="log-entry-row__date">${dateStr} &nbsp;${dayStr}</div>
        <div class="log-entry-row__bar-wrap">
          <div class="log-entry-row__bar-track">
            <div class="log-entry-row__bar-fill ${barClass}" style="width: ${barWidth};"></div>
          </div>
          ${statusBadge}
        </div>
      </div>
      
      <!-- Accordion Details Pane -->
      <div id="accordion-${e.date}" class="log-accordion" aria-label="Entry details">
        <div class="log-accordion__inner">
          <div class="log-accordion__top-row">
            <span class="log-accordion__date-label">${formatDateDisplay(e.date, true)}</span>
            <div class="log-accordion__actions">
              <button class="btn btn--secondary btn--ghost log-edit-btn" data-date-key="${e.date}">Edit</button>
              <button class="btn btn--destructive btn--ghost log-delete-btn" data-date-key="${e.date}">Delete</button>
            </div>
          </div>

          <!-- Completions -->
          <div class="log-accordion__section">
            <div class="log-accordion__section-label">
              <svg width="12" height="12" viewBox="0 0 16 16" fill="none" style="color:var(--color-green);"><path d="M3 8.5L6.5 12L13 5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
              Completions
            </div>
            <div class="log-accordion__completions-list">
              ${e.completions.filter(c => c.trim() !== "").map((c, idx) => `
                <div class="log-accordion__completion">
                  <span class="readonly-ordinal">0${idx+1}</span>
                  <span>${c}</span>
                </div>
              `).join('')}
            </div>
          </div>

          <!-- Blocker -->
          <div class="log-accordion__section">
            <div class="log-accordion__section-label">
              <svg width="12" height="12" viewBox="0 0 16 16" fill="none" style="color:var(--color-amber);"><rect x="7" y="3" width="2" height="6" rx="1" fill="currentColor"/><rect x="7" y="11" width="2" height="2" rx="1" fill="currentColor"/></svg>
              Blocker
            </div>
            <div class="log-accordion__blocker-tags">
              <span class="blocker-tag blocker-tag--selected" style="cursor:default; font-size: 0.62rem;">${blockerLabel}</span>
            </div>
            ${e.blocker.note ? `<p class="log-accordion__note">“${e.blocker.note}”</p>` : ''}
          </div>

          <!-- Tomorrow Notes -->
          <div class="log-accordion__section">
            <div class="log-accordion__section-label">
              <svg width="12" height="12" viewBox="0 0 16 16" fill="none" style="color:var(--color-blue);"><path d="M3 4h10M3 8h7M3 12h5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
              Notes for Tomorrow
            </div>
            <p class="log-accordion__note" style="color:var(--color-text-primary); font-style:normal;">
              ${e.tomorrowNote ? `“${e.tomorrowNote}”` : '<span style="color:var(--color-text-tertiary);">No context recorded.</span>'}
            </p>
          </div>

        </div>
      </div>
    </div>
  `;
}

function attachLogEvents() {
  const rows = document.querySelectorAll(".log-entry-row");
  rows.forEach(row => {
    row.addEventListener("click", () => {
      const dateKey = row.getAttribute("data-date-key");
      toggleAccordion(dateKey);
    });
  });

  // Edit / Delete button handlers inside accordion
  document.querySelectorAll(".log-edit-btn").forEach(btn => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const dateKey = btn.getAttribute("data-date-key");
      handleEditEntryFromLog(dateKey);
    });
  });

  document.querySelectorAll(".log-delete-btn").forEach(btn => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const dateKey = btn.getAttribute("data-date-key");
      handleDeleteEntryFromLog(dateKey);
    });
  });
}

function toggleAccordion(dateKey) {
  const row = document.querySelector(`.log-entry-row[data-date-key="${dateKey}"]`);
  const accordion = document.getElementById(`accordion-${dateKey}`);
  if (!row || !accordion) return;

  const isOpen = row.getAttribute("aria-expanded") === "true";
  
  if (isOpen) {
    row.setAttribute("aria-expanded", "false");
    accordion.classList.remove("log-accordion--open");
    accordion.style.maxHeight = "0";
  } else {
    // Close other open accordions first
    document.querySelectorAll(".log-entry-row[aria-expanded='true']").forEach(r => {
      const key = r.getAttribute("data-date-key");
      r.setAttribute("aria-expanded", "false");
      const acc = document.getElementById(`accordion-${key}`);
      if (acc) {
        acc.classList.remove("log-accordion--open");
        acc.style.maxHeight = "0";
      }
    });

    row.setAttribute("aria-expanded", "true");
    accordion.classList.add("log-accordion--open");
    // Measure natural height of inner block
    const inner = accordion.querySelector(".log-accordion__inner");
    accordion.style.maxHeight = `${inner.scrollHeight + 10}px`;
  }
}

function handleDeleteEntryFromLog(dateKey) {
  const data = loadData();
  if (!data.entries[dateKey]) return;

  // Render a temporary tombstone state
  const wrapper = document.getElementById(`log-wrapper-${dateKey}`);
  if (!wrapper) return;

  wrapper.innerHTML = `
    <div class="log-tombstone">
      Entry deleted from ledger.
    </div>
  `;

  setTimeout(() => {
    // Perform data modifications
    delete data.entries[dateKey];
    saveData(data);
    
    // Slide collapse wrapper off DOM
    wrapper.style.transition = "max-height 0.3s var(--ease-out-expo), opacity 0.3s";
    wrapper.style.maxHeight = "0px";
    wrapper.style.opacity = "0";
    setTimeout(() => {
      wrapper.remove();
      // If list is fully empty now, re-render to trigger empty states
      if (Object.keys(data.entries).length === 0) {
        renderLog();
      }
      updateNavigationDots();
    }, 300);
  }, 2000);
}

function handleEditEntryFromLog(dateKey) {
  const data = loadData();
  const entry = data.entries[dateKey];
  if (!entry) return;

  // Make editable by moving payload values into today's form setup view
  // Prompt states that all form inputs are handled under Today screen
  delete data.entries[dateKey];
  saveData(data);

  // Transfer entry data into a draft for today
  saveDraft(getTodayKey(), {
    completions: entry.completions,
    blocker: entry.blocker,
    tomorrowNote: entry.tomorrowNote
  });

  window.location.hash = "#today";
}

// ═══════════════════════════════════════════════════════════════════
// SECTION 10 — ROUTING ENGINE
// ═══════════════════════════════════════════════════════════════════

const ROUTES = {
  '#today':    renderToday,
  '#log':      renderLog,
  '#week':     renderWeek,
  '#insights': renderInsights,
  '':          renderToday,
  '#':         renderToday
};

function handleRouteChange() {
  const rawHash = window.location.hash || '';
  const cleanHash = rawHash === '' || rawHash === '#' ? '#today' : rawHash;
  const renderFn = ROUTES[cleanHash] || renderToday;

  const activeLink = document.querySelector(`.nav__link[href="${cleanHash}"]`);
  updateNavActiveState(activeLink);

  // Close shortcuts and settings panels when navigating
  closeAllOverlays();

  const appEl = document.getElementById("app");
  appEl.classList.add("page-exit");

  setTimeout(() => {
    renderFn();
    appEl.classList.remove("page-exit");
    appEl.classList.add("page-enter");
    setTimeout(() => appEl.classList.remove("page-enter"), 500);
  }, 150);
}

function updateNavActiveState(activeLinkElement) {
  const links = document.querySelectorAll(".nav__link");
  links.forEach(l => l.classList.remove("active"));
  
  if (activeLinkElement) {
    activeLinkElement.classList.add("active");
    
    // Animate sliding underline indicator
    const indicator = document.getElementById("nav-indicator");
    const rect = activeLinkElement.getBoundingClientRect();
    const navRect = activeLinkElement.closest(".nav").getBoundingClientRect();
    
    indicator.style.opacity = "1";
    indicator.style.left = `${rect.left - navRect.left}px`;
    indicator.style.width = `${rect.width}px`;
  }
}

function closeAllOverlays() {
  document.getElementById("shortcuts-modal").hidden = true;
  document.getElementById("settings-panel").hidden = true;
  document.getElementById("settings-backdrop").hidden = true;
  document.getElementById("clear-modal").hidden = true;
}

// ═══════════════════════════════════════════════════════════════════
// SECTION 11 — KEYBOARD SHORTCUTS
// ═══════════════════════════════════════════════════════════════════

function initKeyboardShortcuts() {
  window.addEventListener("keydown", (e) => {
    // Ignore keyboard shortcuts if user is typing inside text input/textarea elements
    const activeTagName = document.activeElement.tagName.toLowerCase();
    if (activeTagName === "input" || activeTagName === "textarea") {
      // Allow escape key to unfocus
      if (e.key === "Escape") {
        document.activeElement.blur();
      }
      // Allow Ctrl+Enter to save form from inside textareas
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
        const form = document.getElementById("today-form");
        if (form) {
          e.preventDefault();
          const streak = calculateStreak(loadData().entries);
          handleSave(streak);
        }
      }
      return;
    }

    switch (e.key) {
      case "1":
        window.location.hash = "#today";
        break;
      case "2":
        window.location.hash = "#log";
        break;
      case "3":
        window.location.hash = "#week";
        break;
      case "4":
        window.location.hash = "#insights";
        break;
      case "?":
        toggleShortcutsModal();
        break;
      case "Escape":
        closeAllOverlays();
        break;
    }
  });

  // Attach elements click events
  document.getElementById("shortcuts-btn").addEventListener("click", toggleShortcutsModal);
  document.getElementById("shortcuts-close-btn").addEventListener("click", () => {
    document.getElementById("shortcuts-modal").hidden = true;
  });
}

function toggleShortcutsModal() {
  const modal = document.getElementById("shortcuts-modal");
  modal.hidden = !modal.hidden;
}

// ═══════════════════════════════════════════════════════════════════
// SECTION 12 — SETTINGS PANEL, IMPORT/EXPORT
// ═══════════════════════════════════════════════════════════════════

function initSettingsPanel() {
  const panel = document.getElementById("settings-panel");
  const backdrop = document.getElementById("settings-backdrop");
  const btn = document.getElementById("settings-btn");
  const closeBtn = document.getElementById("settings-close-btn");
  const nameInput = document.getElementById("settings-name-input");
  
  // Toggle
  btn.addEventListener("click", () => {
    const isHidden = panel.hidden;
    panel.hidden = !isHidden;
    backdrop.hidden = !isHidden;
    if (!isHidden) {
      const data = loadData();
      nameInput.value = data.settings.userName || "";
    }
  });

  backdrop.addEventListener("click", closeAllOverlays);
  closeBtn.addEventListener("click", closeAllOverlays);

  // Username changes listener
  nameInput.addEventListener("input", () => {
    const data = loadData();
    data.settings.userName = nameInput.value.trim();
    saveData(data);
    
    // Dynamically update greeting text on Today view if visible
    const greetingEl = document.getElementById("greeting-target");
    if (greetingEl) {
      greetingEl.innerHTML = data.settings.userName 
        ? `hi, ${data.settings.userName}. Let's summarize the ledger.`
        : "Let's summarize the ledger.";
    }
  });

  // Data Actions
  document.getElementById("export-btn").addEventListener("click", exportData);
  document.getElementById("import-input").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (file) importData(file);
  });
  
  // Clear modal hooks
  document.getElementById("clear-data-btn").addEventListener("click", () => {
    document.getElementById("clear-modal").hidden = false;
  });
  document.getElementById("clear-cancel-btn").addEventListener("click", () => {
    document.getElementById("clear-modal").hidden = true;
  });
  document.getElementById("clear-modal-close").addEventListener("click", () => {
    document.getElementById("clear-modal").hidden = true;
  });
  document.getElementById("clear-confirm-btn").addEventListener("click", clearAllData);
}

function exportData() {
  const data = loadData();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `done_export_${getTodayKey()}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function importData(file) {
  const reader = new FileReader();
  reader.onload = function(e) {
    try {
      const parsed = JSON.parse(e.target.result);
      
      // Basic validations on schema
      if (parsed.version && parsed.entries) {
        const local = loadData();
        
        // Merge entries
        local.entries = { ...local.entries, ...parsed.entries };
        if (parsed.settings) {
          local.settings = { ...local.settings, ...parsed.settings };
        }
        
        saveData(local);
        alert("Data successfully imported and merged!");
        closeAllOverlays();
        handleRouteChange(); // refresh current view
      } else {
        alert("Invalid export schema. Failed to import.");
      }
    } catch (err) {
      alert("Failed to parse JSON file.");
    }
  };
  reader.readAsText(file);
}

function clearAllData() {
  localStorage.clear();
  alert("All local data cleared successfully.");
  window.location.hash = "#today";
  window.location.reload();
}

// ═══════════════════════════════════════════════════════════════════
// SECTION 13 — ONBOARDING OVERLAY
// ═══════════════════════════════════════════════════════════════════

function initOnboarding() {
  const isOnboarded = localStorage.getItem(ONBOARDED_KEY);
  if (isOnboarded === "true") return;

  const overlay = document.getElementById("onboarding-overlay");
  const nameInput = document.getElementById("onboarding-name");
  const startBtn = document.getElementById("onboarding-start-btn");

  overlay.removeAttribute("hidden");
  overlay.focus();

  startBtn.addEventListener("click", () => {
    const nameVal = nameInput.value.trim();
    const data = loadData();
    data.settings.userName = nameVal;
    saveData(data);

    localStorage.setItem(ONBOARDED_KEY, "true");
    
    overlay.style.transition = "opacity 0.4s ease-out";
    overlay.style.opacity = "0";
    setTimeout(() => {
      overlay.setAttribute("hidden", "true");
      renderToday();
    }, 400);
  });
}

// ═══════════════════════════════════════════════════════════════════
// SECTION 14 — NAVIGATION STATUS DOT
// ═══════════════════════════════════════════════════════════════════

function updateNavigationDots() {
  const data = loadData();
  const todayKey = getTodayKey();
  const dot = document.getElementById("nav-status-dot");
  if (!dot) return;

  const hasEntry = data.entries[todayKey] && !data.entries[todayKey].isPartial;
  
  if (hasEntry) {
    dot.className = "nav__status-dot nav__status-dot--complete";
    dot.setAttribute("aria-label", "Today's entry completed");
    dot.title = "Today's proof of work is logged.";
  } else {
    dot.className = "nav__status-dot";
    dot.setAttribute("aria-label", "Today's entry not yet completed");
    dot.title = "Today's entry is not yet completed.";
  }
}

// ═══════════════════════════════════════════════════════════════════
// SECTION 15 — GLOBAL TOOLTIPS & MOUSE MOVEMENT
// ═══════════════════════════════════════════════════════════════════

const tooltip = document.getElementById("global-tooltip");

function setupHeatmapTooltips() {
  const cells = document.querySelectorAll("[data-info]");
  cells.forEach(c => {
    c.addEventListener("mouseenter", (e) => {
      const text = c.getAttribute("data-info");
      tooltip.innerText = text;
      tooltip.removeAttribute("hidden");
    });

    c.addEventListener("mousemove", (e) => {
      tooltip.style.left = `${e.clientX + 14}px`;
      tooltip.style.top = `${e.clientY + 14}px`;
    });

    c.addEventListener("mouseleave", () => {
      tooltip.setAttribute("hidden", "true");
    });
  });
}

// ═══════════════════════════════════════════════════════════════════
// SECTION 16 — APP BOOTSTRAPPING
// ═══════════════════════════════════════════════════════════════════

function init() {
  initKeyboardShortcuts();
  initSettingsPanel();
  initOnboarding();
  updateNavigationDots();

  // Listen to hash change routing
  window.addEventListener('hashchange', handleRouteChange);
  // Run on initial load
  handleRouteChange();

  // Resize navigation indicators cleanly when window width adjustments occur
  window.addEventListener("resize", () => {
    const rawHash = window.location.hash || '';
    const cleanHash = rawHash === '' || rawHash === '#' ? '#today' : rawHash;
    const activeLink = document.querySelector(`.nav__link[href="${cleanHash}"]`);
    updateNavActiveState(activeLink);
  });
}

document.addEventListener("DOMContentLoaded", init);
