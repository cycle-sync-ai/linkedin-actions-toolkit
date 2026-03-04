/**
 * Generate timestamps per action type over WORKING HOURS only.
 * Lognormal delay_config should be chosen so that mean interval ≈ working_minutes / daily_limit,
 * so we can perform up to daily_limit actions within the working window.
 * Reads config/action-rate-limit-config.json, outputs action-rate-limits-generated.json.
 */
const fs = require('fs');
const path = require('path');
const quantile = require('@stdlib/stats-base-dists-lognormal-quantile');

const CONFIG_PATH = path.join('config', 'action-rate-limit-config.json');
const OUT_PATH = path.join('output', 'action-rate-limits-generated.json');

fs.mkdirSync('output', { recursive: true });

function sampleIntervalMinutes(delayConfig) {
  const { median_seconds, sigma, min_interval_minutes, max_interval_minutes } = delayConfig;
  const mu = Math.log(median_seconds);
  const p = Math.random();
  const xSeconds = quantile(p, mu, sigma);
  let xMin = xSeconds / 60;
  const minM = min_interval_minutes ?? 0.5;
  const maxM = max_interval_minutes ?? Infinity;
  xMin = Math.min(maxM, Math.max(minM, xMin));
  return xMin;
}

function generateOverWorkingHours(delayConfig, dailyLimit, workStartMin, workEndMin) {
  const timestamps = [];
  const intervalsMinutes = [];
  let currentMin = workStartMin;

  while (currentMin < workEndMin && timestamps.length < dailyLimit) {
    const interval = sampleIntervalMinutes(delayConfig);
    currentMin += interval;
    if (currentMin >= workEndMin) break;

    const hours = Math.floor(currentMin / 60);
    const mins = Math.round((currentMin / 60 - hours) * 60);
    const timeStr = `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
    timestamps.push({ time: timeStr, minutesFromMidnight: currentMin });
    intervalsMinutes.push(interval);
  }

  return { timestamps, intervalsMinutes };
}

const config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
const workingHours = config.working_hours ?? { start_hour: 9, end_hour: 17 };
const workStartMin = workingHours.start_hour * 60;
const workEndMin = workingHours.end_hour * 60;
const workingDurationMin = workEndMin - workStartMin;

const result = {
  generatedAt: new Date().toISOString(),
  working_hours: { start_hour: workingHours.start_hour, end_hour: workingHours.end_hour, duration_minutes: workingDurationMin },
  actions: {},
};

for (const [actionType, actionConfig] of Object.entries(config)) {
  if (actionType === 'working_hours') continue;

  const { delay_config, daily_limit } = actionConfig;
  const { timestamps, intervalsMinutes } = generateOverWorkingHours(
    delay_config,
    daily_limit,
    workStartMin,
    workEndMin
  );
  const meanInterval = intervalsMinutes.length
    ? intervalsMinutes.reduce((a, b) => a + b, 0) / intervalsMinutes.length
    : 0;
  // So that we can hit daily_limit over working hours: target mean interval = working_min / daily_limit
  const targetMeanIntervalMin = workingDurationMin / daily_limit;
  // Lognormal mean = median_seconds * exp(σ²/2) => suggested median = target_mean_seconds / exp(σ²/2)
  const targetMeanSeconds = targetMeanIntervalMin * 60;
  const sigma = delay_config.sigma ?? 1;
  const suggestedMedianSeconds = targetMeanSeconds / Math.exp((sigma * sigma) / 2);

  result.actions[actionType] = {
    delay_config: delay_config,
    daily_limit,
    weekly_limit: actionConfig.weekly_limit,
    target_mean_interval_minutes: Math.round(targetMeanIntervalMin * 100) / 100,
    suggested_median_seconds: Math.round(suggestedMedianSeconds),
    count: timestamps.length,
    intervalsMinutes,
    timestamps,
    stats: {
      meanIntervalMin: Math.round(meanInterval * 100) / 100,
      minIntervalMin: intervalsMinutes.length ? Math.min(...intervalsMinutes).toFixed(2) : null,
      maxIntervalMin: intervalsMinutes.length ? Math.max(...intervalsMinutes).toFixed(2) : null,
    },
  };
  console.log(
    `${actionType}: ${timestamps.length}/${daily_limit} events (target mean ${result.actions[actionType].target_mean_interval_minutes}m), actual mean ${result.actions[actionType].stats.meanIntervalMin}m`
  );
}

fs.writeFileSync(OUT_PATH, JSON.stringify(result, null, 2), 'utf8');
console.log(`\nWritten -> ${OUT_PATH}`);
