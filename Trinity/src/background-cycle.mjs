const labels = {health:'Kontrola služieb', incident:'Incidenty', brain:'Analýza úloh', evolution:'Poučenia z chýb', scan:'Kontrola kódu'};
const statuses = new Set(['operational','no_failures','already_analyzed','evolution_cycle_completed','not_configured','scheduled','already_running','no_sources','model_non_json','proposal_prepared','checked','db_not_available','healthy','degraded','returned','failed','skipped','unknown']);

export async function runBackgroundCycle(env, controller, tasks) {
  const results = {};
  const failures = [];
  async function step(name, work) {
    try {
      const value = await work();
      if (value?.proposal?.status === 'failed') throw new Error('Proposal failed');
      const status = value?.status ?? value?.brain_status ?? 'returned';
      results[name] = statuses.has(status) ? status : 'unknown';
      if (['failed','db_not_available','model_non_json'].includes(status)) failures.push(name);
      return value;
    } catch {
      failures.push(name);
      results[name] = 'failed';
    }
  }
  const health = await step('health', () => tasks.health(env, controller.cron));
  if (health) {
    results.health = health.healthy ? 'healthy' : 'degraded';
    await step('incident', () => tasks.incident(env, health));
  } else results.incident = 'skipped';

  if (controller.cron === '*/30 * * * *') {
    for (const name of ['brain','evolution','scan']) await step(name, () => tasks[name](env));
    const details = JSON.stringify({scheduledAt:controller.scheduledTime, results});
    const receipt = await env.DB.prepare("INSERT INTO ops_events(action,details) VALUES('background_cycle',?)").bind(details).run();
    if (!receipt.success) failures.push('audit');
  }
  if (failures.length) throw new Error('Background cycle failed: ' + failures.join(', '));
}

export async function backgroundReport(db) {
  try {
    const row = await db.prepare("SELECT details FROM ops_events WHERE action='background_cycle' ORDER BY id DESC LIMIT 1").first();
    const {scheduledAt, results} = JSON.parse(row.details);
    if (!Number.isFinite(scheduledAt)) throw new Error();
    const lines = Object.entries(labels).map(([key,label]) =>
      label + ': ' + (statuses.has(results[key]) ? results[key] : 'unknown'));
    return ['Posledný záznam polhodinového cyklu pre ' + new Date(scheduledAt).toISOString(),
      ...lines, 'Záznam nepotvrdzuje ďalšie spustenie ani nasadenie zmien.'].join('\n');
  } catch {
    return 'Posledný cyklus neviem overiť. Plán každých 30 minút sám nepotvrdzuje spustenie.';
  }
}
